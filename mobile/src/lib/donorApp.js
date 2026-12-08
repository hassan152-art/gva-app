/**
 * Small helpers shared by the donor screens.
 */
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/*
 * Last data each screen showed, kept in memory for this app session, so a tab
 * opens instantly with what it had and refreshes quietly in the background.
 * Keys include the user id, so another account never sees someone else's data.
 */
const screenCache = new Map();

export function useCachedState(key, initial = null) {
  const [value, setValue] = useState(() => (screenCache.has(key) ? screenCache.get(key) : initial));
  const set = useCallback(
    (next) => {
      setValue((prev) => {
        const v = typeof next === 'function' ? next(prev) : next;
        screenCache.set(key, v);
        return v;
      });
    },
    [key],
  );
  return [value, set];
}

export function clearScreenCache() {
  screenCache.clear();
}

/** Where to go right after sign-in / sign-up (e.g. the child the guest tapped "Sponsor now" on). */
let afterLogin = null;
export function setAfterLogin(path) {
  afterLogin = path;
}
export function hasAfterLogin() {
  return Boolean(afterLogin);
}
export function takeAfterLogin() {
  const p = afterLogin;
  afterLogin = null;
  return p;
}

/** Pick one photo or PDF (payment slip / screenshot). Returns the asset or null. */
export async function pickFile() {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled) return null;
  return res.assets?.[0] || null;
}

/** The live API (Vercel) rejects request bodies over ~4.5 MB. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_SIDE = 1600;
const TOO_BIG = 'This file is too large (over 4 MB). Please choose a smaller photo or PDF.';

/**
 * Phone camera photos are often 5–12 MB. Re-encode images as JPEG, at most
 * 1600px on the long side (a few hundred KB), so slips upload fast and fit the
 * limit. Falls back to the original file if the image can't be processed.
 */
async function shrinkImage(file) {
  const isImage = /^image\//.test(file.mimeType || '') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || '');
  if (!isImage) return file;
  try {
    let img = await ImageManipulator.manipulate(file.uri, { maxWidth: MAX_SIDE * 2, maxHeight: MAX_SIDE * 2 }).renderAsync();
    if (img.width > MAX_SIDE || img.height > MAX_SIDE) {
      img = await ImageManipulator.manipulate(img)
        .resize(img.width >= img.height ? { width: MAX_SIDE } : { height: MAX_SIDE })
        .renderAsync();
    }
    const out = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
    const base = (file.name || 'slip').replace(/\.[^.]+$/, '');
    return { uri: out.uri, name: `${base}.jpg`, mimeType: 'image/jpeg' };
  } catch {
    return file;
  }
}

/** Append a picked file to FormData (web needs a Blob, native a {uri,name,type}). Images are shrunk first. */
export async function appendFile(form, field, picked) {
  if (!picked) return;
  const file = await shrinkImage(picked);
  if (file === picked && picked.size > MAX_UPLOAD_BYTES) throw new Error(TOO_BIG);
  if (Platform.OS === 'web') {
    const blob = file.file || (await fetch(file.uri).then((r) => r.blob()));
    if (blob.size > MAX_UPLOAD_BYTES) throw new Error(TOO_BIG);
    form.append(field, blob, file.name || 'upload.png');
  } else {
    form.append(field, { uri: file.uri, name: file.name || 'upload.png', type: file.mimeType || 'image/png' });
  }
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function pkr(n) {
  return `PKR ${Math.round(Number(n) || 0).toLocaleString('en-US')}`;
}

/** Short money for small tiles: 30,000 → "PKR 30K", 1,250,000 → "PKR 1.3M". */
export function pkrShort(n) {
  const v = Math.round(Number(n) || 0);
  if (v >= 1_000_000) return `PKR ${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 10_000) return `PKR ${(v / 1_000).toFixed(v >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return pkr(v);
}

export function fmtDate(iso) {
  if (!iso) return '—';
  // "2026-11-09" is a calendar day: read it as local, not UTC midnight (which shows the day before in the Americas).
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  const d = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Drive "uc?export" links download; the /view page previews. */
export function viewUrl(url) {
  const u = String(url || '');
  const m = u.match(/\/d\/([A-Za-z0-9_-]{10,})/) || u.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return /google\.com/.test(u) && m ? `https://drive.google.com/file/d/${m[1]}/view` : u;
}

export const STATUS_TONE = {
  paid: { bg: '#EAF7EF', fg: '#0C7A44', label: 'Paid' },
  partial: { bg: '#FFF7ED', fg: '#C2410C', label: 'Partial' },
  unpaid: { bg: '#FDECEE', fg: '#B42318', label: 'Unpaid' },
  pending: { bg: '#FFF7ED', fg: '#C2410C', label: 'Pending' },
  approved: { bg: '#EAF7EF', fg: '#0C7A44', label: 'Approved' },
  rejected: { bg: '#FDECEE', fg: '#B42318', label: 'Rejected' },
  open: { bg: '#FFF7ED', fg: '#C2410C', label: 'Open' },
  in_progress: { bg: '#EEF4FF', fg: '#1D4ED8', label: 'In progress' },
  resolved: { bg: '#EAF7EF', fg: '#0C7A44', label: 'Resolved' },
  closed: { bg: '#F1F4F6', fg: '#4B5563', label: 'Closed' },
};
