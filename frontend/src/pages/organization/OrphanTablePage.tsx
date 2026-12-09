import { ChevronDown, ChevronRight, Copy, ExternalLink, KeyRound, Loader2, MessageCircle, Pencil, Search } from 'lucide-react';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChildAvatar } from '@/components/kafalat/KafalatBits';
import { Pager } from '@/components/ui/pager';
import { Skeleton } from '@/components/ui/skeleton';
import { listOrphanLists, type OrphanListCount } from '@/lib/adminApi';
import {
  getKafalatProfile,
  getOrphanTable,
  pkr,
  type KafalatProfile,
  type OrphanTableResponse,
  type OrphanTableRow,
} from '@/lib/kafalatApi';
import { issueOrphanPin, listDisbursements, proofThumb, removeOrphanLogin, type Disbursement } from '@/lib/gazaApi';
import { cn } from '@/lib/utils';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NO_LIST = '__none__';
const COLS = 9;

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All children' },
  { value: 'unpaid', label: 'Not paid this month' },
  { value: 'paid', label: 'Paid this month' },
  { value: 'arrears', label: 'Behind (old months unpaid)' },
  { value: 'waiting', label: 'Waiting for a sponsor' },
];

/** "2026-11-09" is a calendar day: read it as local so it never shows the day before. */
const dmy = (iso: string | null) =>
  iso
    ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

/**
 * What to do about a sponsor who is behind (decision 3 in docs/donation-cycle-use-cases.md):
 * 1 old month → send a reminder, 2 → call the sponsor, 3 or more → think about a new sponsor.
 */
function NextStep({ behind, className }: { behind: number; className?: string }) {
  if (!behind) return null;
  const step =
    behind >= 3
      ? { text: 'Next: find a new sponsor?', cls: 'bg-rose-50 text-rose-700 ring-rose-200' }
      : behind === 2
        ? { text: 'Next: call the sponsor', cls: 'bg-orange-50 text-orange-700 ring-orange-200' }
        : { text: 'Next: send a reminder', cls: 'bg-amber-50 text-amber-800 ring-amber-200' };
  return (
    <span className={cn('flex', className)}>
      <span className={cn('inline-block rounded-full px-1.5 py-px text-[10px] font-semibold ring-1', step.cls)}>{step.text}</span>
    </span>
  );
}

function MonthPill({ state }: { state: OrphanTableRow['money']['month']['state'] }) {
  const s = {
    paid: ['Paid', 'bg-emerald-50 text-emerald-700 ring-emerald-200'],
    partial: ['Partial', 'bg-amber-50 text-amber-800 ring-amber-200'],
    unpaid: ['Unpaid', 'bg-rose-50 text-rose-700 ring-rose-200'],
    none: ['No invoice', 'bg-slate-50 text-slate-500 ring-slate-200'],
  }[state];
  return <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1', s[1])}>{s[0]}</span>;
}

/**
 * Orphan Table — every child with all its details (child, list, organization,
 * sponsor) and money. Click a row to see that child's payments right here.
 */
export function OrphanTablePage() {
  const now = new Date();
  const [params, setParams] = useSearchParams();
  const year = Number(params.get('year')) || now.getFullYear();
  const month = Number(params.get('month')) || now.getMonth() + 1;
  const list = params.get('list') ?? '';
  const status = params.get('status') ?? '';
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrphanTableResponse | null>(null);
  const [lists, setLists] = useState<OrphanListCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const setParam = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getOrphanTable({ year, month, list, q, status, page }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the table');
    } finally {
      setLoading(false);
    }
  }, [year, month, list, q, status, page]);

  useEffect(() => {
    void listOrphanLists('orphan').then((r) => setLists(r.lists)).catch(() => setLists([]));
  }, []);
  useEffect(() => setPage(1), [year, month, list, q, status]);
  useEffect(() => {
    const t = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(t);
  }, [load]);

  const years = [now.getFullYear() + 1, now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2];
  const startNo = ((data?.page ?? 1) - 1) * (data?.pageSize ?? 50);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gva-ink">Orphan Table</h1>
          <p className="text-sm text-gva-muted">
            Every child with sponsor, organization and payments · {data ? `${data.total} children · ${data.monthLabel}` : '…'}
          </p>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Month"
            value={month}
            onChange={(e) => setParam('month', e.target.value)}
            className="h-10 rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm"
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Year"
            value={year}
            onChange={(e) => setParam('year', e.target.value)}
            className="h-10 rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lists */}
      <div className="-mx-1 overflow-x-auto px-1">
        <div className="flex min-w-max gap-1.5">
          {[{ name: '', label: 'All lists' }, ...lists.map((l) => ({ name: l.name ?? NO_LIST, label: `${l.name ?? 'No list'} · ${l.total}` }))].map((l) => (
            <button
              key={l.name || 'all'}
              type="button"
              onClick={() => setParam('list', l.name)}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-xs font-semibold',
                list === l.name ? 'border-gva-green bg-gva-green text-white' : 'border-gva-hairline bg-gva-surface text-gva-ink hover:bg-gva-canvas',
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gva-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Code, name, father, ID number, sponsor, organization…"
            className="h-10 w-full rounded-lg border border-gva-hairline bg-gva-surface pl-9 pr-3 text-sm"
          />
        </div>
        <select
          aria-label="Show"
          value={status}
          onChange={(e) => setParam('status', e.target.value)}
          className="h-10 rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm"
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <p className="text-sm text-gva-heart" role="alert">
          {error}
        </p>
      ) : null}

      {/* Phone / narrow screen: one card per child */}
      <div className="space-y-2.5 md:hidden">
        {loading && !data ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)
        ) : !data || data.rows.length === 0 ? (
          <p className="rounded-xl border border-gva-hairline bg-gva-surface px-4 py-10 text-center text-sm text-gva-muted">No children found</p>
        ) : (
          data.rows.map((r) => (
            <ChildCard
              key={r.id}
              row={r}
              year={year}
              open={open === r.id}
              dim={loading}
              onToggle={() => setOpen(open === r.id ? null : r.id)}
              onChanged={() => void load()}
            />
          ))
        )}
        {data ? <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} className="rounded-xl border border-gva-hairline bg-gva-surface px-3" /> : null}
      </div>

      <div className="hidden overflow-hidden rounded-xl border border-gva-hairline bg-gva-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-[13px]">
            <thead className="border-b border-gva-hairline bg-gva-canvas text-[11px] font-bold uppercase tracking-wide text-gva-muted">
              <tr>
                <th className="w-8 px-2 py-2.5" />
                <th className="w-10 px-2 py-2.5">#</th>
                <th className="px-3 py-2.5">Child</th>
                <th className="px-3 py-2.5">Location · List</th>
                <th className="px-3 py-2.5">Organization</th>
                <th className="px-3 py-2.5">Sponsor</th>
                <th className="px-3 py-2.5">{MONTHS[month - 1]} {year}</th>
                <th className="px-3 py-2.5 text-right">Due · Paid {year}</th>
                <th className="px-3 py-2.5">Received in Gaza</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-gva-hairline/70">
                    {Array.from({ length: COLS }).map((__, j) => (
                      <td key={j} className="px-3 py-3">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : !data || data.rows.length === 0 ? (
                <tr>
                  <td colSpan={COLS} className="px-4 py-10 text-center text-gva-muted">
                    No children found
                  </td>
                </tr>
              ) : (
                data.rows.map((r, i) => {
                  const isOpen = open === r.id;
                  return (
                    <Fragment key={r.id}>
                      <tr
                        onClick={() => setOpen(isOpen ? null : r.id)}
                        className={cn(
                          'cursor-pointer border-b border-gva-hairline/70 align-top hover:bg-gva-canvas/60',
                          isOpen && 'bg-gva-tint/50',
                          loading && 'opacity-60',
                        )}
                      >
                        <td className="px-2 py-2.5 text-gva-muted">
                          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </td>
                        <td className="px-2 py-2.5 tabular-nums text-gva-muted">{startNo + i + 1}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2.5">
                            <ChildAvatar name={r.nameEn || r.nameAr || r.code || '?'} photoUrl={r.photoUrl} size="md" />
                            <div className="min-w-0">
                              <p className="max-w-[200px] truncate font-semibold text-gva-ink">{r.nameEn || r.nameAr || '—'}</p>
                              <p className="text-[11px] text-gva-muted">
                                <span className="font-mono font-semibold text-gva-ink-2">{r.code}</span>
                                {r.externalId ? ` · ID ${r.externalId}` : ''}
                                {r.age != null ? <span title={r.dateOfBirth ?? undefined}>{` · ${r.age} yrs`}</span> : null}
                              </p>
                              {r.guardianNameEn || r.guardianNameAr ? (
                                <p className="max-w-[200px] truncate text-[11px] text-gva-muted">Father: {r.guardianNameEn || r.guardianNameAr}</p>
                              ) : null}
                              {r.orphanIdNumber || r.guardianIdNumber ? (
                                <p className="max-w-[220px] truncate text-[11px] text-gva-muted">
                                  {[r.orphanIdNumber && `Child ID ${r.orphanIdNumber}`, r.guardianIdNumber && `Guardian ID ${r.guardianIdNumber}`].filter(Boolean).join(' · ')}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-gva-ink-2">
                          {r.location ?? '—'}
                          {r.whatsapp ? <span className="block text-[11px] text-gva-muted">{r.whatsapp}</span> : null}
                          {r.listName ? <span className="block text-[11px] text-gva-muted">{r.listName}</span> : null}
                        </td>
                        <td className="max-w-[170px] px-3 py-2.5">
                          {r.organization ? (
                            <>
                              <span className="block truncate font-medium text-gva-ink">{r.organization.name}</span>
                              <span className="block truncate text-[11px] text-gva-muted">
                                {[r.organization.phone, r.organization.email].filter(Boolean).join(' · ')}
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="max-w-[200px] px-3 py-2.5">
                          {r.sponsor ? (
                            <>
                              <Link
                                to={`/fop/sponsors/${encodeURIComponent(r.sponsor.code)}`}
                                onClick={(e) => e.stopPropagation()}
                                className="block truncate font-medium text-gva-ink hover:text-gva-green-deep hover:underline"
                              >
                                {r.sponsor.name || r.sponsor.code} <span className="font-mono text-[11px] text-gva-muted">{r.sponsor.code}</span>
                              </Link>
                              <span className="block truncate text-[11px] text-gva-muted">
                                {[r.sponsor.phone, r.sponsor.email, r.sponsor.area].filter(Boolean).join(' · ')}
                              </span>
                              {r.sponsor.since ? <span className="block text-[11px] text-gva-muted">Since {dmy(r.sponsor.since)}</span> : null}
                            </>
                          ) : (
                            <span className="text-[12px] font-semibold text-amber-700">Waiting for sponsor</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <MonthPill state={r.money.month.state} />
                          {r.money.month.netPkr ? (
                            <span className="mt-0.5 block whitespace-nowrap text-[11px] tabular-nums text-gva-muted">
                              {r.money.month.paidPkr.toLocaleString()} / {r.money.month.netPkr.toLocaleString()}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          <span className={cn('block font-semibold', r.money.balancePkr ? 'text-gva-heart' : 'text-gva-ink-2')}>
                            {r.money.balancePkr ? pkr(r.money.balancePkr) : '—'}
                          </span>
                          {r.money.monthsBehind ? (
                            <span className="block text-[11px] font-semibold text-rose-600">{r.money.monthsBehind} old month{r.money.monthsBehind === 1 ? '' : 's'} unpaid</span>
                          ) : null}
                          <NextStep behind={r.money.monthsBehind} className="mt-0.5 justify-end" />
                          <span className="block text-[11px] text-gva-muted">Paid {year}: {pkr(r.money.paidThisYearPkr)}</span>
                        </td>
                        <td className="px-3 py-2.5 text-[12px]">
                          {r.lastReceived ? (
                            <>
                              <span className="block font-medium text-emerald-700">{r.lastReceived.period}</span>
                              <span className="block text-[11px] text-gva-muted">{dmy(r.lastReceived.receivedOn)}</span>
                            </>
                          ) : (
                            <span className="text-gva-muted">No proof yet</span>
                          )}
                        </td>
                      </tr>
                      {isOpen ? (
                        <tr className="border-b border-gva-hairline bg-gva-tint/30">
                          <td colSpan={COLS} className="px-4 py-4">
                            <ChildPayments row={r} year={year} onChanged={() => void load()} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {data ? <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} className="border-t border-gva-hairline px-4" /> : null}
      </div>
    </div>
  );
}

/** One child on a phone: photo, who they are, sponsor, this month and money due. Tap to see payments. */
function ChildCard({
  row: r,
  year,
  open,
  dim,
  onToggle,
  onChanged,
}: {
  row: OrphanTableRow;
  year: number;
  open: boolean;
  dim: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  return (
    <div className={cn('overflow-hidden rounded-xl border bg-gva-surface', open ? 'border-gva-green/50' : 'border-gva-hairline', dim && 'opacity-60')}>
      <button type="button" onClick={onToggle} className="block w-full p-3 text-left">
        <div className="flex gap-3">
          <ChildAvatar name={r.nameEn || r.nameAr || r.code || '?'} photoUrl={r.photoUrl} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="truncate font-semibold text-gva-ink">{r.nameEn || r.nameAr || '—'}</p>
              <MonthPill state={r.money.month.state} />
            </div>
            <p className="text-[12px] text-gva-muted">
              <span className="font-mono font-semibold text-gva-ink-2">{r.code}</span>
              {r.age != null ? ` · ${r.age} yrs` : ''}
              {r.listName ? ` · ${r.listName}` : ''}
            </p>
            {r.guardianNameEn || r.guardianNameAr ? (
              <p className="truncate text-[12px] text-gva-muted">Father: {r.guardianNameEn || r.guardianNameAr}</p>
            ) : null}
          </div>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-gva-hairline/70 pt-2.5 text-[12px]">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wide text-gva-muted">Sponsor</p>
            {r.sponsor ? (
              <p className="truncate font-medium text-gva-ink">
                {r.sponsor.name || r.sponsor.code} <span className="font-mono text-[10px] text-gva-muted">{r.sponsor.code}</span>
              </p>
            ) : (
              <p className="font-semibold text-amber-700">Waiting for sponsor</p>
            )}
            <p className="truncate text-gva-muted">{r.organization?.name ?? 'No organization'}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wide text-gva-muted">Balance due</p>
            <p className={cn('font-semibold tabular-nums', r.money.balancePkr ? 'text-gva-heart' : 'text-gva-ink-2')}>
              {r.money.balancePkr ? pkr(r.money.balancePkr) : 'Nothing due'}
            </p>
            {r.money.monthsBehind ? (
              <>
                <p className="text-[11px] font-semibold text-rose-600">
                  {r.money.monthsBehind} old month{r.money.monthsBehind === 1 ? '' : 's'} unpaid
                </p>
                <NextStep behind={r.money.monthsBehind} className="mt-0.5 justify-end" />
              </>
            ) : (
              <p className="text-[11px] text-gva-muted">Paid {year}: {pkr(r.money.paidThisYearPkr)}</p>
            )}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className={r.lastReceived ? 'font-medium text-emerald-700' : 'text-gva-muted'}>
            {r.lastReceived ? `Received in Gaza: ${r.lastReceived.period}` : 'No Gaza proof yet'}
          </span>
          <span className="inline-flex items-center gap-0.5 font-semibold text-gva-green-deep">
            {open ? 'Hide' : 'Payments'} {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </span>
        </div>
      </button>
      {open ? (
        <div className="border-t border-gva-hairline bg-gva-tint/30 p-3">
          <ChildPayments row={r} year={year} onChanged={onChanged} />
        </div>
      ) : null}
    </div>
  );
}

/** Inline: 12-month tracker, every donation, and what reached the child in Gaza. */
function ChildPayments({ row, year, onChanged }: { row: OrphanTableRow; year: number; onChanged: () => void }) {
  const [p, setP] = useState<KafalatProfile | null>(null);
  const [handed, setHanded] = useState<Disbursement[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getKafalatProfile(row.id, year)
      .then((r) => live && setP(r))
      .catch((e) => live && setError(e instanceof Error ? e.message : 'Could not load payments'));
    listDisbursements(row.id)
      .then((r) => live && setHanded(r.disbursements))
      .catch(() => live && setHanded([]));
    return () => {
      live = false;
    };
  }, [row.id, year]);

  if (error) return <p className="text-sm text-gva-heart">{error}</p>;
  if (!p)
    return (
      <div className="flex items-center gap-2 text-sm text-gva-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading payments…
      </div>
    );

  const tone: Record<string, string> = {
    paid: 'bg-emerald-500 text-white',
    partial: 'bg-amber-400 text-white',
    pending: 'bg-rose-100 text-rose-700',
    upcoming: 'bg-slate-100 text-slate-500',
    not_due: 'bg-slate-50 text-slate-400',
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-gva-ink">
            Payments for {row.code} · {year}
            <span className="block text-xs font-medium text-gva-muted sm:ml-2 sm:inline">
              {row.sponsor
                ? `Total ${pkr(p.stats.totalPkr)} · ${p.stats.monthsPaid} paid · ${p.stats.monthsPending} pending`
                : `Total ${pkr(p.stats.totalPkr)} · no sponsor yet, nothing due`}
            </span>
          </p>
          <div className="flex gap-2 text-xs font-semibold">
            <Link to={`/organization/orphans/${row.id}/edit`} className="inline-flex items-center gap-1 rounded-md border border-gva-hairline bg-gva-surface px-2 py-1 hover:bg-gva-canvas">
              <Pencil className="h-3.5 w-3.5" /> Edit child
            </Link>
            <Link to={`/organization/orphans/${row.id}`} className="inline-flex items-center gap-1 rounded-md border border-gva-hairline bg-gva-surface px-2 py-1 hover:bg-gva-canvas">
              <ExternalLink className="h-3.5 w-3.5" /> Full profile
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
          {p.months.map((m) => (
            <div key={m.month} className={cn('rounded-md px-1 py-1.5 text-center', (!row.sponsor && m.state === 'pending' ? tone.upcoming : tone[m.state]) ?? tone.upcoming)} title={`${m.label}: ${pkr(m.paidPkr)}`}>
              <p className="text-[11px] font-bold">{m.label.slice(0, 3)}</p>
              <p className="text-[10px] tabular-nums opacity-90">{m.paidPkr ? Math.round(m.paidPkr / 1000) + 'k' : '—'}</p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto rounded-lg border border-gva-hairline bg-gva-surface">
          <table className="w-full text-[12px]">
            <thead className="bg-gva-canvas text-left text-[10px] font-bold uppercase tracking-wide text-gva-muted">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Months</th>
                <th className="px-3 py-2">Paid by</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2">Bank / source</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Slip</th>
              </tr>
            </thead>
            <tbody>
              {p.donations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-gva-muted">
                    No payments recorded for {year}
                  </td>
                </tr>
              ) : (
                p.donations.map((d) => (
                  <tr key={d.id} className="border-t border-gva-hairline">
                    <td className="px-3 py-1.5 tabular-nums">{dmy(d.submittedAt)}</td>
                    <td className="px-3 py-1.5">{d.monthLabels.join(', ')}</td>
                    <td className="px-3 py-1.5">
                      {d.sponsorName}
                      {d.sponsorCode ? <span className="ml-1 font-mono text-[10px] text-gva-muted">{d.sponsorCode}</span> : null}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{pkr(d.amountPkr)}</td>
                    <td className="px-3 py-1.5 text-gva-muted">{d.bank || d.source}</td>
                    <td className="px-3 py-1.5 capitalize">{d.status}</td>
                    <td className="px-3 py-1.5">
                      {d.attachments[0] ? (
                        <a href={d.attachments[0]} target="_blank" rel="noreferrer" className="font-semibold text-gva-green-deep hover:underline">
                          View
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="min-w-0 space-y-3">
      <OrphanAppAccess row={row} onChanged={onChanged} />
      <div className="rounded-lg border border-gva-hairline bg-gva-surface p-3">
        <p className="mb-2 text-sm font-bold text-gva-ink">Received by the child (Gaza team)</p>
        {handed === null ? (
          <Skeleton className="h-12 w-full" />
        ) : handed.length === 0 ? (
          <p className="text-xs text-gva-muted">The Gaza team has not uploaded a receiving proof for this child yet.</p>
        ) : (
          <ul className="space-y-2">
            {handed.map((h) => (
              <li key={h.id} className="flex items-center gap-2.5 rounded-md border border-gva-hairline p-2">
                <a href={h.proofUrl} target="_blank" rel="noreferrer" className="shrink-0">
                  <img src={proofThumb(h.proofUrl)} alt="" className="h-11 w-11 rounded object-cover" />
                </a>
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-gva-ink">
                    {h.period}
                    {h.amount != null ? ` · ${h.amount} ${h.currency}` : ''}
                  </p>
                  <p className="text-gva-muted">
                    {dmy(h.receivedOn)}
                    {h.uploadedBy ? ` · ${h.uploadedBy}` : ''}
                  </p>
                  {h.note ? <p className="truncate text-gva-muted">{h.note}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      </div>
    </div>
  );
}

/** The child's own app login: orphan code + a 6-digit PIN (shown once). */
function OrphanAppAccess({ row, onChanged }: { row: OrphanTableRow; onChanged: () => void }) {
  const [pin, setPin] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const has = Boolean(row.orphanLogin) || Boolean(pin);
  const text = pin
    ? `Assalam-o-Alaikum. Your Gaza Virtual Adoption app login:
Orphan code: ${row.code}
PIN: ${pin}
Open the app, tap "I am an orphan / guardian" and enter these.`
    : '';
  const wa = row.whatsapp ? row.whatsapp.replace(/\D/g, '') : '';

  async function issue() {
    if (has && !window.confirm(`Make a new PIN for ${row.code}? The old PIN will stop working.`)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await issueOrphanPin(row.id);
      setPin(r.pin);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the PIN');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Remove app access for ${row.code}?`)) return;
    setBusy(true);
    try {
      await removeOrphanLogin(row.id);
      setPin(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove access');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-gva-hairline bg-gva-surface p-3">
      <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-gva-ink">
        <KeyRound className="h-4 w-4 text-gva-green" /> Child's app access
      </p>
      <p className="mb-2 text-xs text-gva-muted">
        {has
          ? `The child or guardian signs in with code ${row.code} and their PIN to see the money that reached them.`
          : 'Give the child or guardian a login so they can see every month their money was handed over.'}
      </p>
      {pin ? (
        <div className="mb-2 rounded-md bg-gva-tint p-2.5 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gva-muted">Code · PIN (shown only now)</p>
          <p className="font-mono text-lg font-bold tracking-widest text-gva-ink">
            {row.code} · {pin}
          </p>
          <div className="mt-2 flex justify-center gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
              className="inline-flex items-center gap-1 rounded-md border border-gva-hairline bg-gva-surface px-2 py-1"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy message'}
            </button>
            {wa ? (
              <a
                href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
      {error ? <p className="mb-2 text-xs text-gva-heart">{error}</p> : null}
      <div className="flex gap-2 text-xs font-semibold">
        <button
          type="button"
          disabled={busy}
          onClick={() => void issue()}
          className="inline-flex items-center gap-1 rounded-md bg-gva-green px-2.5 py-1.5 text-white hover:bg-gva-green-deep disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
          {has ? 'Make new PIN' : 'Give app access'}
        </button>
        {has ? (
          <button type="button" disabled={busy} onClick={() => void remove()} className="rounded-md px-2 py-1.5 text-gva-heart hover:bg-red-50">
            Remove access
          </button>
        ) : null}
      </div>
    </div>
  );
}
