/**
 * API client.
 *
 * The base URL comes from EXPO_PUBLIC_API_URL. On a physical device
 * 127.0.0.1 points at the phone, so the Android emulator gets 10.0.2.2 and
 * everything else falls back to localhost.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { File as FsFile, UploadType } from 'expo-file-system';
import { EncodingType, readAsStringAsync } from 'expo-file-system/legacy';

const DEFAULT_PORT = 4000;

function expoDevHost() {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const hostname = hostUri.split(':')[0];
    if (hostname && hostname !== 'localhost') return hostname;
  }
  const debuggerHost =
    Constants.expoGoConfig?.debuggerHost ??
    Constants.manifest2?.extra?.expoGo?.debuggerHost ??
    Constants.manifest?.debuggerHost;
  if (debuggerHost) return debuggerHost.split(':')[0];
  return null;
}

function resolveBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');

  const isPhysicalDevice = Constants.isDevice;
  const devHost = expoDevHost();

  if (Platform.OS === 'android') {
    // With `expo start --localhost`, run `adb reverse tcp:4000 tcp:4000` (see mobile npm run android).
    if (!isPhysicalDevice) return `http://127.0.0.1:${DEFAULT_PORT}`;
    if (devHost) return `http://${devHost}:${DEFAULT_PORT}`;
    return `http://10.0.2.2:${DEFAULT_PORT}`;
  }

  if (Platform.OS === 'ios') {
    if (!isPhysicalDevice) return `http://127.0.0.1:${DEFAULT_PORT}`;
    if (devHost) return `http://${devHost}:${DEFAULT_PORT}`;
    return `http://127.0.0.1:${DEFAULT_PORT}`;
  }

  return `http://127.0.0.1:${DEFAULT_PORT}`;
}

export const API_BASE = resolveBaseUrl();

export class ApiError extends Error {
  constructor(message, { status, code, errors } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors || null;
  }
}

let tokenProvider = () => null;
let onUnauthorized = () => {};

export function configureApi({ getToken, unauthorized }) {
  if (getToken) tokenProvider = getToken;
  if (unauthorized) onUnauthorized = unauthorized;
}

/**
 * File uploads on phones go through React Native's XMLHttpRequest.
 * Expo SDK 58 replaces the global fetch with expo/fetch, which cannot send
 * React Native's FormData file parts ({ uri, name, type }) and throws before
 * the request leaves the phone. XHR still streams those files natively.
 */
function sendForm(url, { method, headers, body, signal }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = 120000;
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.onload = () => {
      const text = xhr.responseText || '';
      resolve({ status: xhr.status, ok: xhr.status >= 200 && xhr.status < 300, text: async () => text });
    };
    xhr.onerror = () => reject(new TypeError(`Network request failed${xhr.responseText ? `: ${String(xhr.responseText).slice(0, 160)}` : ''}`));
    xhr.ontimeout = () => reject(new TypeError('Network request timed out'));
    xhr.onabort = () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    if (signal) {
      if (signal.aborted) return xhr.abort();
      signal.addEventListener('abort', () => xhr.abort());
    }
    xhr.send(body);
  });
}

/**
 * Phone uploads: expo-file-system's native uploader sends the file as
 * multipart/form-data without going through fetch or XHR. The other form
 * fields go along as multipart parameters. If it fails, XHR is tried next;
 * the reasons are kept so the error shown says what went wrong.
 */
/** Vercel refuses bodies over ~4.5 MB; base64 adds a third. */
const MAX_JSON_FILE_CHARS = 4_000_000;

async function uploadNative(url, { method, headers, formData, signal }) {
  const params = {};
  let filePart = null;
  let fieldName = 'file';
  for (const [name, value] of formData._parts || []) {
    if (value && typeof value === 'object' && value.uri) {
      filePart = value;
      fieldName = name;
    } else {
      params[name] = String(value);
    }
  }
  const reasons = [];
  if (filePart) {
    // 1) The file as base64 inside a plain JSON request — the same kind of
    //    request as login, which works on every phone. The server accepts
    //    <field>Base64 / <field>Name / <field>Type next to the other fields.
    let b64 = null;
    try {
      b64 = await readAsStringAsync(filePart.uri, { encoding: EncodingType.Base64 });
    } catch (e) {
      reasons.push(`read: ${e?.message || e}`);
    }
    if (b64 && b64.length > MAX_JSON_FILE_CHARS) {
      throw Object.assign(new Error('This file is too large. Please choose a smaller photo or PDF (under 3 MB).'), { code: 'TOO_BIG' });
    }
    if (b64) {
      try {
        return await fetch(url, {
          method,
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...params,
            [`${fieldName}Base64`]: b64,
            [`${fieldName}Name`]: filePart.name || 'upload.jpg',
            [`${fieldName}Type`]: filePart.type || 'image/jpeg',
          }),
          signal,
        });
      } catch (e) {
        if (e?.name === 'AbortError') throw e;
        reasons.push(`json: ${e?.message || e}`);
      }
    }
    // 2) Expo's native multipart uploader.
    try {
      const result = await new FsFile(filePart.uri).upload(url, {
        httpMethod: method,
        uploadType: UploadType.MULTIPART,
        fieldName,
        mimeType: filePart.type || 'image/jpeg',
        parameters: params,
        headers,
      });
      const text = result.body || '';
      return { status: result.status, ok: result.status >= 200 && result.status < 300, text: async () => text };
    } catch (e) {
      reasons.push(`native: ${e?.message || e}`);
    }
  }
  try {
    return await sendForm(url, { method, headers, body: formData, signal });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    reasons.push(`xhr: ${e?.message || e}`);
    const err = new TypeError(reasons.join(' | '));
    throw err;
  }
}

async function request(path, { method = 'GET', body, signal, formData } = {}) {
  const headers = { Accept: 'application/json' };
  const token = tokenProvider();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (formData) {
    payload = formData; // let the runtime set the multipart boundary
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    const url = `${API_BASE}${path}`;
    res =
      formData && Platform.OS !== 'web'
        ? await uploadNative(url, { method, headers, formData: payload, signal })
        : await fetch(url, { method, headers, body: payload, signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    if (err?.code === 'TOO_BIG') throw new ApiError(err.message, { code: 'TOO_BIG' });
    console.warn('[api] request failed', method, path, err?.message);
    throw new ApiError(
      formData
        ? `Upload failed. Check your internet, or try a smaller photo of the slip. (${String(err?.message || '').slice(0, 200)})`
        : 'Cannot reach the server. Check your internet connection and try again.',
      { code: 'NETWORK' }
    );
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/google') && !path.startsWith('/auth/orphan-login') && !path.startsWith('/auth/me')) {
    onUnauthorized();
  }

  if (!res.ok) {
    // Vercel answers bodies over ~4.5 MB with a plain-text 413 FUNCTION_PAYLOAD_TOO_LARGE.
    const tooBig = res.status === 413 || /PAYLOAD_TOO_LARGE/i.test(text || '');
    const msg = tooBig ? 'This file is too large. Please choose a smaller photo or PDF (under 4 MB).' : data?.error;
    throw new ApiError(msg || `Request failed (${res.status})`, {
      status: res.status,
      errors: data?.errors,
    });
  }
  return data;
}

export const api = {
  /* ---- auth ---- */
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  helpChat: (message) => request('/app/help-chat', { method: 'POST', body: { message } }),
  forgotPassword: (email, whatsapp) => request('/auth/forgot-password', { method: 'POST', body: { email, whatsapp } }),
  googleLogin: (idToken) => request('/auth/google', { method: 'POST', body: { idToken } }),
  me: () => request('/auth/me'),
  changePassword: (payload) =>
    request('/auth/change-password', { method: 'POST', body: payload }),
  forgotPassword: (email) =>
    request('/auth/forgot-password', { method: 'POST', body: { email } }),

  /* ---- home ---- */
  impact: () => request('/me/impact'),
  activeOrphans: () => request('/orphans/active'),
  availableOrphans: (limit = 2) => request(`/orphans/available?limit=${limit}`),
  allOrphans: ({ refresh } = {}) => {
    const qs = refresh ? '?refresh=1' : '';
    return request(`/orphans/all${qs}`);
  },

  /* ---- sponsor content ---- */
  carousel: () => request('/orphans/carousel'),
  hadith: () => request('/orphans/hadith'),

  /* ---- payments ---- */
  payments: ({ orphanId, from, to } = {}) => {
    const qs = new URLSearchParams();
    if (orphanId && orphanId !== 'all') qs.set('orphanId', orphanId);
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs}` : '';
    return request(`/payments${suffix}`);
  },
  paymentSummary: ({ orphanId, from, to } = {}) => {
    const qs = new URLSearchParams();
    if (orphanId && orphanId !== 'all') qs.set('orphanId', orphanId);
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs}` : '';
    return request(`/payments/summary${suffix}`);
  },
  submitPayment: (formData) => request('/payments', { method: 'POST', formData }),

  /* ---- donor app (public + signed in) ---- */
  appOrphans: ({ q, page = 1, pageSize = 20 } = {}) => {
    const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q) qs.set('q', q);
    return request(`/app/orphans?${qs}`);
  },
  appOrphan: (id) => request(`/app/orphans/${encodeURIComponent(id)}`),
  paymentAccount: () => request('/app/payment-account'),
  appMe: () => request('/app/me'),
  appLedger: () => request('/app/ledger'),
  myRequests: () => request('/app/requests'),
  sendRequest: (formData) => request('/app/requests', { method: 'POST', formData }),
  tickets: (status) => request(`/app/tickets${status ? `?status=${status}` : ''}`),
  ticket: (id) => request(`/app/tickets/${encodeURIComponent(id)}`),
  createTicket: (formData) => request('/app/tickets', { method: 'POST', formData }),
  replyTicket: (id, formData) => request(`/app/tickets/${encodeURIComponent(id)}/messages`, { method: 'POST', formData }),

  /* ---- orphan (code + PIN) ---- */
  orphanLogin: (code, pin) => request('/auth/orphan-login', { method: 'POST', body: { code, pin } }),
  orphanStatement: () => request('/orphan/statement'),
  orphanTasks: () => request('/orphan/tasks'),
  answerTask: (id, formData) => request(`/orphan/tasks/${encodeURIComponent(id)}/answer`, { method: 'POST', formData }),

  /* ---- Gaza team ---- */
  gazaChildren: ({ year, month, q, only } = {}) => {
    const qs = new URLSearchParams();
    if (year) qs.set('year', String(year));
    if (month) qs.set('month', String(month));
    if (q) qs.set('q', q);
    if (only) qs.set('only', only);
    return request(`/gaza/children?${qs}`);
  },
  gazaProofs: ({ year, month }) => request(`/gaza/disbursements?year=${year}&month=${month}`),
  gazaUploadProof: (formData) => request('/gaza/disbursements', { method: 'POST', formData }),
  gazaDeleteProof: (id) => request(`/gaza/disbursements/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  /* ---- profile ---- */
  profile: () => request('/profile'),
  updateProfile: (payload) => request('/profile', { method: 'PATCH', body: payload }),
};

export default api;
