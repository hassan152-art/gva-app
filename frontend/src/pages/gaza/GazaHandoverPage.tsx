import { Camera, CheckCircle2, Loader2, Search, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ChildAvatar } from '@/components/kafalat/KafalatBits';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import {
  deleteGazaProof,
  getGazaMonth,
  getGazaProofs,
  proofThumb,
  uploadGazaProof,
  type Disbursement,
  type GazaChild,
  type GazaMonth,
} from '@/lib/gazaApi';
import { cn } from '@/lib/utils';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * Gaza Handover — for one month: which sponsored children have received their
 * money in Gaza (with the team's photo proof) and which are still to do.
 * The Gaza team does the same from the mobile app.
 */
export function GazaHandoverPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [only, setOnly] = useState<'todo' | 'done' | ''>('todo');
  const [q, setQ] = useState('');
  const [data, setData] = useState<GazaMonth | null>(null);
  const [proofs, setProofs] = useState<Disbursement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [uploadFor, setUploadFor] = useState<GazaChild | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, p] = await Promise.all([getGazaMonth({ year, month, q, only }), getGazaProofs(year, month)]);
      setData(m);
      setProofs(p.disbursements);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load');
    } finally {
      setLoading(false);
    }
  }, [year, month, q, only]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(t);
  }, [load]);

  const proofsFor = (id: string) => proofs.filter((p) => p.orphanId === id);
  const c = data?.counts;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gva-ink">Gaza Handover</h1>
          <p className="text-sm text-gva-muted">Proof that each child received this month's money in Gaza</p>
        </div>
        <div className="flex gap-2">
          <select aria-label="Month" value={month} onChange={(e) => setMonth(Number(e.target.value))} className="h-10 rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm">
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))} className="h-10 rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm">
            {[now.getFullYear() + 1, now.getFullYear(), now.getFullYear() - 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Sponsored children', value: c?.total, tone: 'text-gva-ink' },
          { label: "Sponsor's money in", value: c?.sponsorPaid, tone: 'text-sky-700' },
          { label: 'Handed over (proof)', value: c?.handedOver, tone: 'text-emerald-700' },
          { label: `Late (over ${data?.handoverDays ?? 10} days)`, value: c?.late, tone: c?.late ? 'text-rose-700' : 'text-gva-ink' },
        ].map((t) => (
          <div key={t.label} className="rounded-xl border border-gva-hairline bg-gva-surface p-3">
            <p className="text-xs text-gva-muted">{t.label}</p>
            {t.value == null ? <Skeleton className="mt-1 h-6 w-12" /> : <p className={cn('text-2xl font-bold tabular-nums', t.tone)}>{t.value}</p>}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1 rounded-lg bg-gva-canvas p-1 text-sm font-semibold">
          {(
            [
              ['todo', 'Still to hand over'],
              ['done', 'Handed over'],
              ['', 'All'],
            ] as const
          ).map(([v, l]) => (
            <button key={v || 'all'} type="button" onClick={() => setOnly(v)} className={cn('rounded-md px-3 py-1.5', only === v ? 'bg-gva-surface text-gva-ink shadow-sm' : 'text-gva-muted')}>
              {l}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gva-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code, name, guardian…" className="h-10 w-full rounded-lg border border-gva-hairline bg-gva-surface pl-9 pr-3 text-sm" />
        </div>
      </div>

      {error ? <p className="text-sm text-gva-heart">{error}</p> : null}
      {message ? <p className="text-sm text-gva-green-deep">{message}</p> : null}

      <div className="divide-y divide-gva-hairline overflow-hidden rounded-xl border border-gva-hairline bg-gva-surface">
        {loading && !data ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))
        ) : !data || data.children.length === 0 ? (
          <p className="p-8 text-center text-sm text-gva-muted">{only === 'todo' ? 'Every sponsored child has received this month. 🎉' : 'No children found'}</p>
        ) : (
          data.children.map((ch) => (
            <div key={ch.id} className={cn('flex flex-wrap items-center gap-3 p-3', loading && 'opacity-60')}>
              <ChildAvatar name={ch.name} photoUrl={ch.photoUrl} size="md" />
              <div className="min-w-[180px] flex-1">
                <p className="font-semibold text-gva-ink">
                  {ch.name} <span className="font-mono text-xs text-gva-muted">{ch.code}</span>
                </p>
                <p className="text-xs text-gva-muted">{[ch.guardian && `Guardian: ${ch.guardian}`, ch.location, ch.phone, ch.listName].filter(Boolean).join(' · ')}</p>
              </div>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1',
                  ch.sponsorPaid === 'paid' ? 'bg-sky-50 text-sky-700 ring-sky-200' : 'bg-slate-50 text-slate-500 ring-slate-200',
                )}
              >
                {ch.sponsorPaid === 'paid' ? 'Sponsor paid' : ch.sponsorPaid === 'partial' ? 'Sponsor paid part · wait' : 'Sponsor not paid yet'}
              </span>
              {ch.late ? (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                  Late · paid {ch.daysWaiting} days ago
                </span>
              ) : ch.daysWaiting != null ? (
                <span className="text-[11px] text-gva-muted">paid {ch.daysWaiting === 0 ? 'today' : `${ch.daysWaiting} days ago`}</span>
              ) : null}
              {ch.handedOver ? (
                <div className="flex items-center gap-2">
                  {proofsFor(ch.id).map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5">
                      <a href={p.proofUrl} target="_blank" rel="noreferrer" title={`${p.period} · ${p.uploadedBy ?? ''}`}>
                        <img src={proofThumb(p.proofUrl)} alt="" className="h-9 w-9 rounded object-cover ring-1 ring-gva-hairline" />
                      </a>
                      <button
                        type="button"
                        aria-label="Remove proof"
                        className="rounded p-1 text-gva-muted hover:text-gva-heart"
                        onClick={async () => {
                          if (!window.confirm('Remove this receiving proof?')) return;
                          try {
                            await deleteGazaProof(p.id);
                            await load();
                          } catch (e) {
                            setError(e instanceof Error ? e.message : 'Could not remove');
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Received
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setUploadFor(ch)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gva-green px-3 text-sm font-semibold text-white hover:bg-gva-green-deep"
                >
                  <Camera className="h-4 w-4" /> Upload proof
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {uploadFor ? (
        <ProofDialog
          child={uploadFor}
          year={year}
          month={month}
          onClose={() => setUploadFor(null)}
          onSaved={(msg) => {
            setUploadFor(null);
            setMessage(msg);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

function ProofDialog({ child, year, month, onClose, onSaved }: { child: GazaChild; year: number; month: number; onClose: () => void; onSaved: (m: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [receivedOn, setReceivedOn] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!file) return setError('Add a photo of the child / guardian receiving the money, or the signed receipt');
    setBusy(true);
    setError(null);
    try {
      const r = await uploadGazaProof({ orphanId: child.id, year, month, amount, currency, receivedOn, note, proof: file });
      onSaved(r.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
      setBusy(false);
    }
  }

  return (
    <Modal title={`Receiving proof · ${child.code}`} subtitle={`${child.name} · ${MONTHS[month - 1]} ${year}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gva-hairline bg-gva-canvas p-4 text-center hover:border-gva-green">
          {file ? <img src={URL.createObjectURL(file)} alt="" className="h-28 rounded object-cover" /> : <Upload className="h-6 w-6 text-gva-green" />}
          <span className="font-semibold">{file ? file.name : 'Choose photo or PDF'}</span>
          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <div className="grid grid-cols-[1fr_90px] gap-2">
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="Amount handed over" className="h-10 rounded-lg border border-gva-hairline px-3" />
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="h-10 rounded-lg border border-gva-hairline px-2">
            {['USD', 'ILS', 'PKR', 'EUR'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-gva-muted">Date received</span>
          <input type="date" value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} className="h-10 w-full rounded-lg border border-gva-hairline px-3" />
        </label>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note (e.g. given to mother at home)" className="w-full rounded-lg border border-gva-hairline px-3 py-2" />
        {error ? <p className="text-gva-heart">{error}</p> : null}
        <button type="button" disabled={busy} onClick={() => void save()} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-gva-green font-semibold text-white hover:bg-gva-green-deep disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save proof
        </button>
      </div>
    </Modal>
  );
}
