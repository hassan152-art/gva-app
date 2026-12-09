import { apiRequest } from '@/lib/api';

/** Receiving proof uploaded by the Gaza team (the child got that month's money). */
export type Disbursement = {
  id: string;
  orphanId: string;
  childCode: string | null;
  childName: string | null;
  year: number;
  month: number;
  period: string;
  amount: number | null;
  currency: string;
  receivedOn: string | null;
  proofUrl: string;
  note: string | null;
  uploadedBy: string | null;
  createdAt: string | null;
};

/** Small preview for an <img>: Drive "/view" pages are not images, so use the Drive thumbnail. */
export function proofThumb(url: string, width = 200): string {
  const m = /drive\.google\.com|googleusercontent\.com/.test(url) ? url.match(/\/d\/([A-Za-z0-9_-]{10,})/) || url.match(/[?&]id=([A-Za-z0-9_-]{10,})/) : null;
  return m ? `https://lh3.googleusercontent.com/d/${m[1]}=w${width}` : url;
}

export function listDisbursements(orphanId: string): Promise<{ disbursements: Disbursement[] }> {
  return apiRequest(`/admin/orphans/${encodeURIComponent(orphanId)}/disbursements`);
}

/** Create or reset the child's app login; the PIN is shown only in this response. */
export function issueOrphanPin(orphanId: string): Promise<{ code: string; pin: string; message: string }> {
  return apiRequest(`/admin/orphans/${encodeURIComponent(orphanId)}/login-pin`, { method: 'POST' });
}

export function removeOrphanLogin(orphanId: string): Promise<{ ok: true; message: string }> {
  return apiRequest(`/admin/orphans/${encodeURIComponent(orphanId)}/login`, { method: 'DELETE' });
}

export type GazaChild = {
  id: string;
  code: string | null;
  name: string;
  nameAr: string | null;
  guardian: string | null;
  location: string | null;
  phone: string | null;
  photoUrl: string | null;
  listName: string | null;
  sponsorPaid: 'paid' | 'partial' | 'unpaid';
  handedOver: boolean;
  /** Days since the sponsor's money came in, while not handed over yet. */
  daysWaiting: number | null;
  /** Waiting longer than the hand-over limit (10 days). */
  late: boolean;
};

export type GazaMonth = {
  year: number;
  month: number;
  monthLabel: string;
  counts: { total: number; handedOver: number; sponsorPaid: number; late: number };
  handoverDays: number;
  children: GazaChild[];
};

export function getGazaMonth(p: { year: number; month: number; q?: string; only?: string }): Promise<GazaMonth> {
  const qs = new URLSearchParams({ year: String(p.year), month: String(p.month) });
  if (p.q) qs.set('q', p.q);
  if (p.only) qs.set('only', p.only);
  return apiRequest(`/gaza/children?${qs}`);
}

export function getGazaProofs(year: number, month: number): Promise<{ disbursements: Disbursement[] }> {
  return apiRequest(`/gaza/disbursements?year=${year}&month=${month}`);
}

export function uploadGazaProof(p: {
  orphanId: string;
  year: number;
  month: number;
  amount?: string;
  currency?: string;
  receivedOn?: string;
  note?: string;
  proof: File;
}): Promise<{ disbursement: Disbursement; message: string }> {
  const fd = new FormData();
  fd.set('orphanId', p.orphanId);
  fd.set('year', String(p.year));
  fd.set('month', String(p.month));
  if (p.amount) fd.set('amount', p.amount);
  if (p.currency) fd.set('currency', p.currency);
  if (p.receivedOn) fd.set('receivedOn', p.receivedOn);
  if (p.note) fd.set('note', p.note);
  fd.set('proof', p.proof);
  return apiRequest('/gaza/disbursements', { method: 'POST', formData: fd });
}

export function deleteGazaProof(id: string): Promise<{ ok: true }> {
  return apiRequest(`/gaza/disbursements/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
