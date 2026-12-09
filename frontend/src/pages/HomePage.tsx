import { BellRing, CalendarCheck, ChevronRight, FileSpreadsheet, Heart, Paperclip, TableProperties, Users, Wallet, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { getActiveUser } from '@/lib/api';
import { fopApi, type FopDashboard } from '@/lib/fopApi';
import { fmtDate, pkr } from '@/lib/kafalatApi';
import { cn } from '@/lib/utils';

/**
 * Admin dashboard — kept deliberately light (like the old portal):
 * a welcome strip with quick buttons, four counters, then simple tables. No heavy charts.
 */
/** 14,115,000 → "PKR 14.1M" for narrow counters. */
function pkrShort(n: number): string {
  if (n >= 1_000_000) return `PKR ${(n / 1_000_000).toFixed(1).replace(/.0$/, '')}M`;
  if (n >= 100_000) return `PKR ${Math.round(n / 1_000)}K`;
  return pkr(n);
}

export function HomePage() {
  const user = getActiveUser();
  const location = useLocation();
  const justSignedIn = Boolean((location.state as { justSignedIn?: boolean } | null)?.justSignedIn);
  const name = user?.fullName ?? 'there';
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState<FopDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    fopApi
      .dashboard(year)
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [year]);

  const t = data?.totals;
  const yearTotal = data ? data.monthly.reduce((s, m) => s + m.totalPkr, 0) : 0;
  const yearCount = data ? data.monthly.reduce((s, m) => s + m.donations, 0) : 0;
  const monthMax = data ? Math.max(1, ...data.monthly.map((m) => m.totalPkr)) : 1;
  // Current year: hide months that have not started yet.
  const months = data
    ? data.monthly.filter((m) => data.year < now.getFullYear() || m.month <= now.getMonth() + 1)
    : [];

  return (
    <div className="mx-auto max-w-[1280px] space-y-4">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gva-green-deep via-[#0d7442] to-gva-green px-5 py-5 text-white shadow-[0_8px_24px_rgba(10,93,52,0.18)] md:px-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/[0.07]" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-white/[0.05]" aria-hidden />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/70">
              {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
            <h1 className="mt-1 font-display text-xl font-bold md:text-2xl">
              {justSignedIn ? `Welcome, ${name}` : `Welcome back, ${name}`}
            </h1>
            <p className="mt-1 text-sm text-white/85">
              {t ? (
                <>
                  <span className="font-semibold text-white">{pkr(t.thisMonthPkr)}</span> received in {data!.monthLabel} from{' '}
                  {t.thisMonthCount.toLocaleString('en-US')} donations
                  {t.orphans - t.sponsoredOrphans > 0 ? (
                    <> · <span className="font-semibold text-white">{t.orphans - t.sponsoredOrphans}</span> children waiting for a sponsor</>
                  ) : null}
                </>
              ) : (
                'Loading this month…'
              )}
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <QuickAction to="/organization/orphan-table" icon={TableProperties} label="Orphan Table" />
            <QuickAction to="/fop/donation-collection" icon={Wallet} label="Receive payment" />
            <QuickAction to="/fop/send-reminder" icon={BellRing} label="Send reminder" />
            <QuickAction to="/organization/orphans" icon={FileSpreadsheet} label="Upload Excel" />
          </div>
        </div>
      </section>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">
          {error}
        </p>
      ) : null}

      {/* Counters */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {t ? (
          <>
            <Counter
              icon={Users}
              chip="bg-gva-tint text-gva-green-deep"
              label="Total Sponsors"
              value={t.sponsors.toLocaleString('en-US')}
              sub={`${t.activeSponsors.toLocaleString('en-US')} with children`}
              to="/fop/sponsors"
            />
            <Counter
              icon={Heart}
              chip="bg-sky-50 text-sky-600 dark:bg-sky-500/15"
              label="Total Orphans"
              value={t.orphans.toLocaleString('en-US')}
              sub={`${t.sponsoredOrphans} sponsored · ${Math.max(0, t.orphans - t.sponsoredOrphans)} waiting`}
              to="/organization/orphans"
            />
            <Counter
              icon={Wallet}
              chip="bg-amber-50 text-amber-600 dark:bg-amber-500/15"
              label="Total Donations"
              value={pkr(t.donationsPkr)}
              valueShort={pkrShort(t.donationsPkr)}
              sub={`${t.donations.toLocaleString('en-US')} donations`}
              to="/fop/donation-collection"
            />
            <Counter
              icon={CalendarCheck}
              chip="bg-violet-50 text-violet-600 dark:bg-violet-500/15"
              label={`This Month (${data!.monthLabel})`}
              value={pkr(t.thisMonthPkr)}
              valueShort={pkrShort(t.thisMonthPkr)}
              sub={`${t.thisMonthCount.toLocaleString('en-US')} donations`}
              to="/fop/online-donations"
            />
          </>
        ) : (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[96px] rounded-xl" />)
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-5">
        {/* Monthly donations */}
        <Panel
          title="Monthly Donations"
          className="lg:col-span-3"
          action={
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-8 rounded-md border border-gva-hairline bg-gva-surface px-2 text-xs font-semibold text-gva-ink"
              aria-label="Year"
            >
              {[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          }
        >
          {!data ? (
            <RowsSkeleton />
          ) : (
            <Table head={['Month', 'Donations', 'Amount']} alignRight={[1, 2]}>
              {months.map((m) => (
                <tr key={m.month} className="border-b border-gva-hairline/70 last:border-0">
                  <td className="px-3 py-2 text-gva-ink">
                    <div className="flex items-center gap-3">
                      <span className="w-10 shrink-0">{m.label}</span>
                      <span className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-gva-canvas sm:block">
                        <span
                          className="block h-full rounded-full bg-gva-green/70"
                          style={{ width: `${m.totalPkr ? Math.max(2, (m.totalPkr / monthMax) * 100) : 0}%` }}
                        />
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-gva-ink-2">{m.donations.toLocaleString('en-US')}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-gva-ink">{pkr(m.totalPkr)}</td>
                </tr>
              ))}
              <tr className="bg-gva-canvas/70 font-bold">
                <td className="px-3 py-2 text-gva-ink">Total {data.year}</td>
                <td className="px-3 py-2 text-right tabular-nums text-gva-ink">{yearCount.toLocaleString('en-US')}</td>
                <td className="px-3 py-2 text-right tabular-nums text-gva-ink">{pkr(yearTotal)}</td>
              </tr>
            </Table>
          )}
        </Panel>

        {/* Top donors */}
        <Panel title="Top Donors" to="/fop/sponsors" linkLabel="All sponsors" className="lg:col-span-2">
          {!data ? (
            <RowsSkeleton />
          ) : data.topDonors.length === 0 ? (
            <Empty text="No donations yet." />
          ) : (
            <Table head={['#', 'Sponsor', 'Total']} alignRight={[2]}>
              {data.topDonors.map((d, i) => (
                <tr key={`${d.code}-${d.name}`} className="border-b border-gva-hairline/70 last:border-0">
                  <td className="w-8 px-3 py-2 tabular-nums text-gva-muted">{i + 1}</td>
                  <td className="max-w-0 px-3 py-2">
                    {d.code ? (
                      <Link to={`/fop/sponsors/${encodeURIComponent(d.code)}`} className="block truncate font-semibold text-gva-ink hover:text-gva-green-deep hover:underline">
                        {d.name}
                      </Link>
                    ) : (
                      <span className="block truncate font-semibold text-gva-ink">{d.name}</span>
                    )}
                    <span className="block truncate text-[11px] text-gva-muted">
                      {d.code ? `${d.code} · ` : ''}
                      {d.donations} donations
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-gva-ink">{pkr(d.totalPkr)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>

        {/* Recent donations */}
        <Panel title="Recent Donations" to="/fop/online-donations" linkLabel="View all" className="lg:col-span-3">
          {!data ? (
            <RowsSkeleton />
          ) : data.recentDonations.length === 0 ? (
            <Empty text="No donations yet." />
          ) : (
            <Table head={['Date', 'Sponsor', 'Child', 'Amount']} alignRight={[3]} hideOnPhone={[0]}>
              {data.recentDonations.map((d) => (
                <tr key={d.id} className="border-b border-gva-hairline/70 last:border-0">
                  <td className="hidden whitespace-nowrap px-3 py-2 text-gva-ink-2 sm:table-cell">{fmtDate(d.submittedAt)}</td>
                  <td className="max-w-0 px-3 py-2">
                    <span className="block truncate text-gva-ink">{d.sponsorName}</span>
                    <span className="block truncate text-[11px] text-gva-muted">
                      <span className="sm:hidden">{fmtDate(d.submittedAt)} · </span>
                      {d.period}
                      {d.slips ? (
                        <span className="ml-1 inline-flex items-center gap-0.5">
                          <Paperclip className="inline h-3 w-3" aria-label="slips" /> {d.slips}
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-gva-ink-2">{d.childCode ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-gva-ink">{pkr(d.amountPkr)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>

        {/* Account balances */}
        <Panel title="Account Balances" to="/fop/banks" linkLabel="Bank details" className="lg:col-span-2">
          {!data ? (
            <RowsSkeleton />
          ) : data.accounts.length === 0 ? (
            <Empty text="No money received yet." />
          ) : (
            <Table head={['Account', 'Donations', 'Received']} alignRight={[1, 2]}>
              {data.accounts.map((a) => (
                <tr key={`${a.bank}-${a.accountNo}`} className="border-b border-gva-hairline/70 last:border-0">
                  <td className="max-w-0 px-3 py-2">
                    <span className="block truncate font-semibold text-gva-ink">{a.bank}</span>
                    {a.accountNo ? <span className="block truncate font-mono text-[11px] text-gva-muted">{a.accountNo}</span> : null}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-gva-ink-2">{a.donations.toLocaleString('en-US')}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-gva-ink">{pkr(a.totalPkr)}</td>
                </tr>
              ))}
              <tr className="bg-gva-canvas/70 font-bold">
                <td className="px-3 py-2 text-gva-ink">Total</td>
                <td className="px-3 py-2 text-right tabular-nums text-gva-ink">{data.totals.donations.toLocaleString('en-US')}</td>
                <td className="px-3 py-2 text-right tabular-nums text-gva-ink">{pkr(data.totals.donationsPkr)}</td>
              </tr>
            </Table>
          )}
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function QuickAction({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-white/12 px-2.5 py-2 text-[13px] font-semibold sm:gap-2 sm:px-3.5 sm:text-sm text-white ring-1 ring-inset ring-white/20 backdrop-blur-sm transition hover:bg-white hover:text-gva-green-deep"
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function Counter({
  icon: Icon,
  chip,
  label,
  value,
  valueShort,
  sub,
  to,
}: {
  icon: LucideIcon;
  /** Colour classes for the icon chip. */
  chip: string;
  label: string;
  value: string;
  /** Shown on phones instead of value when the full number would not fit. */
  valueShort?: string;
  sub?: string;
  to?: string;
}) {
  const body = (
    <div className="group h-full rounded-xl border border-gva-hairline bg-gva-surface px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(15,23,42,0.08)] md:px-4 md:py-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-gva-muted">{label}</p>
        <span className={cn('-mr-1 -mt-0.5 hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:flex', chip)}>
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
        </span>
      </div>
      <p className="truncate font-display text-xl font-bold tabular-nums text-gva-ink md:text-2xl" title={value}>
        {valueShort ? (
          <>
            <span className="sm:hidden">{valueShort}</span>
            <span className="hidden sm:inline">{value}</span>
          </>
        ) : (
          value
        )}
      </p>
      {sub ? <p className="text-xs leading-snug text-gva-muted">{sub}</p> : null}
    </div>
  );
  return to ? (
    <Link to={to} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

function Panel({
  title,
  children,
  action,
  to,
  linkLabel,
  className,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  to?: string;
  linkLabel?: string;
  className?: string;
}) {
  return (
    <section className={cn('flex min-w-0 flex-col overflow-hidden rounded-xl border border-gva-hairline bg-gva-surface shadow-[0_1px_2px_rgba(15,23,42,0.04)]', className)}>
      <div className="flex items-center justify-between gap-2 border-b border-gva-hairline px-4 py-3">
        <h2 className="text-sm font-bold text-gva-ink">{title}</h2>
        <div className="flex items-center gap-3">
          {action}
          {to ? (
            <Link to={to} className="inline-flex items-center gap-0.5 text-xs font-semibold text-gva-green-deep hover:underline">
              {linkLabel} <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

function Table({
  head,
  alignRight = [],
  hideOnPhone = [],
  children,
}: {
  head: string[];
  alignRight?: number[];
  /** Column indexes hidden below the sm breakpoint (body cells must match). */
  hideOnPhone?: number[];
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-fixed text-left text-[13px] [&_td]:whitespace-nowrap">
        <thead className="bg-gva-canvas text-[11px] font-bold uppercase tracking-wide text-gva-muted">
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                className={cn(
                  'px-3 py-2',
                  alignRight.includes(i) && 'text-right',
                  hideOnPhone.includes(i) && 'hidden sm:table-cell',
                  h === '#' && 'w-8',
                  h === 'Date' && 'w-[104px]',
                  h === 'Child' && 'w-[72px] sm:w-[96px]',
                  (h === 'Amount' || h === 'Total' || h === 'Received') && 'w-[124px] sm:w-[136px]',
                  h === 'Donations' && 'w-[88px] sm:w-[100px]',
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-3 py-8 text-center text-sm text-gva-muted">{text}</p>;
}

function RowsSkeleton() {
  return (
    <div className="space-y-2 p-3">
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  );
}
