import { Download, Eye, FileSpreadsheet, FolderPlus, ImageUp, Loader2, Pencil, Trash2 } from 'lucide-react';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AdminMobileRecordCard,
  StatusPill,
} from '@/components/organization/AdminMobileRecordCard';
import { AdminListPageLayout } from '@/components/organization/AdminListPageLayout';
import { AdminListPageSkeleton } from '@/components/skeletons/AdminListPageSkeleton';
import { AdminTableSkeletonRows } from '@/components/skeletons/AdminTableSkeletonRows';
import { Input } from '@/components/ui/input';
import { UploadOrphansDialog } from '@/components/organization/UploadOrphansDialog';
import {
  createOrphanList,
  deleteAdminOrphan,
  deleteOrphanList,
  renameOrphanList,
  listAdminOrphans,
  listOrphanCodes,
  listOrphanLists,
  uploadAdminOrphanPhoto,
  type OrphanListCount,
} from '@/lib/adminApi';
import { ChildAvatar } from '@/components/kafalat/KafalatBits';
import { Pager } from '@/components/ui/pager';
import type { OrphanProfile } from '@/lib/api';
import { downloadCsv } from '@/lib/kafalatApi';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

type RecordsPageProps = {
  kind: 'orphan' | 'student';
  title: string;
};

/** Value used in the URL / API for children that have no list. */
const NO_LIST = '__none__';
const PAGE_SIZE = 50;
const COLUMNS = 10;

function ageFrom(dob: string | null): string {
  if (!dob) return '—';
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return '—';
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 ? String(age) : '—';
}

function rowStatus(row: OrphanProfile): 'waiting' | 'sponsored' {
  return row.status === 'sponsored' || row.sponsor || row.rosterSponsor ? 'sponsored' : 'waiting';
}

function sponsorLabel(row: OrphanProfile): { name: string; code?: string } | null {
  if (row.rosterSponsor) return { name: row.rosterSponsor.name, code: row.rosterSponsor.code };
  if (row.sponsor) return { name: row.sponsor.fullName };
  return null;
}

export function RecordsPage({ kind, title }: RecordsPageProps) {
  const basePath = kind === 'student' ? '/organization/students' : '/organization/orphans';
  const noun = kind === 'student' ? 'students' : 'orphans';
  // List + status live in the URL, so "back" from a profile returns to the same list.
  const [params, setParams] = useSearchParams();
  const list = params.get('list') ?? '';
  const statusParam = params.get('status');
  const statusFilter: 'waiting' | 'sponsored' | '' =
    statusParam === 'waiting' || statusParam === 'sponsored' ? statusParam : '';

  const [filter, setFilter] = useState('');
  const [rows, setRows] = useState<OrphanProfile[]>([]);
  const [lists, setLists] = useState<OrphanListCount[] | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function setParam(key: 'list' | 'status', value: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  }

  const loadLists = useCallback(async () => {
    try {
      const res = await listOrphanLists(kind);
      setLists(res.lists);
    } catch {
      // The list bar is optional — the table still works without it (and the open list is kept).
      setLists(null);
    }
  }, [kind]);

  // The open list was emptied (e.g. last child deleted or moved) → back to "All lists".
  useEffect(() => {
    if (!lists || !list) return;
    const exists = lists.some((l) => (l.name ?? NO_LIST) === list);
    if (!exists) setParam('list', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lists, list]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAdminOrphans({ kind, status: statusFilter, q: filter, list, page, pageSize: PAGE_SIZE });
      setRows(res.orphans);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load records');
    } finally {
      setLoading(false);
      setLoadedOnce(true);
    }
  }, [filter, statusFilter, kind, list, page]);

  // New search / filter / list → back to page 1.
  useEffect(() => {
    setPage(1);
  }, [filter, statusFilter, kind, list]);

  useEffect(() => {
    void loadLists();
  }, [loadLists]);

  useEffect(() => {
    const t = window.setTimeout(load, 250);
    return () => window.clearTimeout(t);
  }, [load]);

  /** Bulk photos: each file is named after the child's code (OR015.jpg, OR 015.png …). */
  async function uploadPhotos(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setMessage(null);
    try {
      const { codes } = await listOrphanCodes();
      const byCode = new Map(codes.map((c) => [c.code.toUpperCase().replace(/\s+/g, ''), c.id]));
      const done: string[] = [];
      const missing: string[] = [];
      const failed: string[] = [];
      const fileList = Array.from(files);
      for (const [i, file] of fileList.entries()) {
        const base = file.name.replace(/\.[^.]+$/, '').toUpperCase().replace(/\s+/g, '');
        const m = base.match(/[A-Z]+\d+/);
        const code = m ? m[0] : base;
        const id = byCode.get(code) ?? byCode.get(base);
        if (!id) {
          missing.push(file.name);
          continue;
        }
        setUploading(`Uploading ${i + 1} / ${fileList.length} — ${code}`);
        try {
          await uploadAdminOrphanPhoto(id, file);
          done.push(code);
        } catch {
          failed.push(file.name);
        }
      }
      setMessage(
        [
          `${done.length} photo${done.length === 1 ? '' : 's'} uploaded`,
          missing.length ? `no child found for: ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? '…' : ''}` : '',
          failed.length ? `failed: ${failed.slice(0, 10).join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const all: OrphanProfile[] = [];
      for (let p = 1; p <= 100; p += 1) {
        const res = await listAdminOrphans({ kind, status: statusFilter, q: filter, list, page: p, pageSize: 200 });
        all.push(...res.orphans);
        if (p >= res.pages) break;
      }
      const listPart = list === NO_LIST ? 'no-list' : list ? list.replace(/\s+/g, '-').toLowerCase() : 'all-lists';
      downloadCsv(`${noun}-${listPart}.csv`, [
        ['S.No', 'Orphan ID', 'Code', 'Name', 'Name (Arabic)', 'Father / guardian', 'Date of birth', 'Age', 'Location', 'List', 'Organization', 'Sponsor code', 'Sponsor', 'Status'],
        ...all.map((o, i) => [
          i + 1,
          o.externalId ?? '',
          o.code ?? '',
          o.nameEn ?? '',
          o.nameAr ?? '',
          o.guardianNameEn || o.guardianNameAr || '',
          o.dateOfBirth ?? '',
          ageFrom(o.dateOfBirth).replace('—', ''),
          o.location ?? '',
          o.listName ?? '',
          o.partnerOrg ?? '',
          o.rosterSponsor?.code ?? '',
          sponsorLabel(o)?.name ?? '',
          rowStatus(o) === 'sponsored' ? 'Sponsored' : 'Waiting',
        ]),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  async function newList() {
    const suggested = `List ${(lists ?? []).filter((l) => l.name).length + 1}`;
    const name = window.prompt('Name of the new list', suggested)?.trim();
    if (!name) return;
    setError(null);
    try {
      await createOrphanList(name, kind);
      await loadLists();
      setParam('list', name);
      setMessage(`${name} created. Upload an Excel file or add ${noun} to it.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the list');
    }
  }

  async function renameList(l: OrphanListCount) {
    if (!l.id || !l.name) return;
    const name = window.prompt('New name for this list', l.name)?.trim();
    if (!name || name === l.name) return;
    try {
      const r = await renameOrphanList(l.id, name);
      setMessage(r.message);
      await loadLists();
      setParam('list', name);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed');
    }
  }

  async function removeList(l: OrphanListCount) {
    if (!l.id || !l.name) return;
    if (!window.confirm(`Delete the empty list "${l.name}"?`)) return;
    try {
      await deleteOrphanList(l.id);
      setMessage(`${l.name} deleted`);
      setParam('list', '');
      await loadLists();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function remove(row: OrphanProfile) {
    const label = row.code || row.nameEn || row.id;
    if (!window.confirm(`Delete ${label}?`)) return;
    try {
      const res = await deleteAdminOrphan(row.id);
      setMessage(res.message);
      await Promise.all([load(), loadLists()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  const addLabel = kind === 'student' ? 'Add student' : 'Add orphan';
  const listRows = lists ?? [];
  const allCount = listRows.reduce((s, l) => s + l.total, 0);
  const allSponsored = listRows.reduce((s, l) => s + l.sponsored, 0);
  // Only show the list bar when the data actually has lists.
  const hasLists = listRows.some((l) => l.name);
  const openList = list && list !== NO_LIST ? listRows.find((l) => l.name === list) : undefined;
  const countsFor = (name: string | null) => listRows.find((l) => l.name === name);

  if (!loadedOnce && loading) {
    return <AdminListPageSkeleton label={`Loading ${title.toLowerCase()}`} columns={6} filterCount={2} />;
  }

  const alerts = (
    <>
      {error ? (
        <p className="mb-3 text-sm text-gva-heart" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="mb-3 text-sm text-gva-green-deep" role="status">
          {message}
        </p>
      ) : null}
    </>
  );

  const listBar = hasLists ? (
    <div className="-mx-1 w-full overflow-x-auto px-1 pb-1">
      <div className="flex min-w-max gap-1.5" role="tablist" aria-label="Orphan lists">
        <ListChip active={list === ''} label="All lists" total={allCount} sponsored={allSponsored} onClick={() => setParam('list', '')} />
        {listRows.map((l) => (
          <ListChip
            key={l.name ?? NO_LIST}
            active={list === (l.name ?? NO_LIST)}
            label={l.name ?? 'No list'}
            total={l.total}
            sponsored={l.sponsored}
            onClick={() => setParam('list', l.name ?? NO_LIST)}
          />
        ))}
        <button
          type="button"
          onClick={() => void newList()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gva-hairline px-3 py-1.5 text-xs font-semibold text-gva-green-deep hover:border-gva-green hover:bg-gva-tint"
        >
          <FolderPlus className="h-3.5 w-3.5" /> New list
        </button>
      </div>
      {openList?.id ? (
        <p className="mt-1.5 flex flex-wrap items-center gap-3 px-1 text-xs text-gva-muted">
          <span>
            {openList.name}: {openList.total} {noun} · {openList.sponsored} sponsored
          </span>
          <button type="button" className="font-semibold text-gva-green-deep hover:underline" onClick={() => void renameList(openList)}>
            Rename list
          </button>
          {openList.total === 0 ? (
            <button type="button" className="font-semibold text-gva-heart hover:underline" onClick={() => void removeList(openList)}>
              Delete list
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  ) : (
    <button
      type="button"
      onClick={() => void newList()}
      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gva-hairline px-3 py-1.5 text-xs font-semibold text-gva-green-deep hover:border-gva-green hover:bg-gva-tint"
    >
      <FolderPlus className="h-3.5 w-3.5" /> New list
    </button>
  );

  const filterArea = (
    <>
      {listBar}
      <Input
        placeholder="Search code, name, ID, sponsor…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="h-10 w-full bg-gva-surface md:max-w-xs"
      />
      <select
        value={statusFilter}
        onChange={(e) => setParam('status', e.target.value)}
        className="h-10 w-full rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm text-gva-ink md:w-auto"
        aria-label="Status"
      >
        <option value="">All statuses</option>
        <option value="waiting">Waiting</option>
        <option value="sponsored">Sponsored</option>
      </select>
      <div className="flex flex-wrap gap-2 sm:ml-auto">
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          title="Upload children from an Excel sheet into a list"
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-gva-green px-3 text-sm font-semibold text-white hover:bg-gva-green-deep sm:flex-none"
        >
          <FileSpreadsheet className="h-4 w-4" /> Upload Excel
        </button>
        <button
          type="button"
          disabled={exporting}
          onClick={() => void exportCsv()}
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm font-semibold text-gva-ink hover:bg-gva-canvas disabled:opacity-60 sm:flex-none"
        >
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} CSV
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void uploadPhotos(e.target.files)}
        />
        <button
          type="button"
          disabled={Boolean(uploading)}
          onClick={() => fileInput.current?.click()}
          title="Select photos named by code, e.g. OR015.jpg — each goes to that child"
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-gva-hairline bg-gva-surface px-3 text-sm font-semibold text-gva-ink hover:bg-gva-canvas disabled:opacity-60 sm:flex-none"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}
          {uploading ?? 'Upload photos'}
        </button>
      </div>
    </>
  );

  const actionButtons = (row: OrphanProfile) => (
    <>
      <Link
        to={`${basePath}/${row.id}`}
        className="rounded-md p-1.5 text-gva-green-deep hover:bg-gva-tint"
        aria-label="View profile"
        title="View profile & donations"
      >
        <Eye className="h-4 w-4" />
      </Link>
      <Link
        to={`${basePath}/${row.id}/edit`}
        className="rounded-md p-1.5 hover:bg-gva-canvas"
        aria-label="Edit"
        title="Edit"
      >
        <Pencil className="h-4 w-4" />
      </Link>
      <button
        type="button"
        className="rounded-md p-1.5 text-gva-heart hover:bg-red-50"
        aria-label="Delete"
        title="Delete"
        onClick={() => void remove(row)}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </>
  );

  /** Group heading shown when the list changes (only in "All lists"). */
  const groupHeading = (name: string | null) => {
    const c = countsFor(name);
    return (
      <>
        <span className="font-bold text-gva-ink">{name ?? 'No list'}</span>
        {c ? (
          <span className="ml-2 text-xs font-medium text-gva-muted">
            {c.total} {noun} · {c.sponsored} sponsored · {c.total - c.sponsored} waiting
          </span>
        ) : null}
      </>
    );
  };
  const showGroups = list === '' && hasLists;
  const startNo = (page - 1) * PAGE_SIZE;

  const desktopTable = (
    <div className="overflow-hidden rounded-xl border border-gva-hairline bg-gva-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-left text-[13px]">
          <thead className="border-b border-gva-hairline bg-gva-canvas text-[11px] font-bold uppercase tracking-wide text-gva-muted">
            <tr>
              <th className="w-12 px-3 py-2.5">S.No</th>
              <th className="px-3 py-2.5">Orphan ID</th>
              <th className="px-3 py-2.5">Code</th>
              <th className="px-3 py-2.5">Name</th>
              <th className="px-3 py-2.5 text-center">Age</th>
              <th className="px-3 py-2.5">Location</th>
              <th className="px-3 py-2.5">Organization</th>
              <th className="px-3 py-2.5">Sponsor</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <AdminTableSkeletonRows columns={COLUMNS} />
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS} className="px-4 py-10 text-center text-gva-muted">
                  No {noun} found
                </td>
              </tr>
            ) : (
              rows.map((row, i) => {
                const prev = rows[i - 1];
                const newGroup = showGroups && (i === 0 || (prev.listName ?? null) !== (row.listName ?? null));
                const sp = sponsorLabel(row);
                return (
                  <Fragment key={row.id}>
                    {newGroup ? (
                      <tr className="border-b border-gva-hairline bg-gva-tint/60">
                        <td colSpan={COLUMNS} className="px-3 py-2 text-[13px]">
                          {groupHeading(row.listName ?? null)}
                        </td>
                      </tr>
                    ) : null}
                    <tr className={cn('border-b border-gva-hairline/70 last:border-0 hover:bg-gva-canvas/60', loading && 'opacity-60')}>
                      <td className="px-3 py-2 tabular-nums text-gva-muted">{startNo + i + 1}</td>
                      <td className="px-3 py-2 tabular-nums text-gva-ink-2">{row.externalId ?? '—'}</td>
                      <td className="px-3 py-2 font-mono text-xs font-semibold text-gva-ink">{row.code ?? '—'}</td>
                      <td className="max-w-[220px] px-3 py-2">
                        <Link to={`${basePath}/${row.id}`} className="group flex items-center gap-2.5">
                          <ChildAvatar
                            name={row.nameEn || row.nameAr || row.code || '?'}
                            photoUrl={row.photoThumbnailUrl ?? row.photoUrl}
                            size="sm"
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-gva-ink group-hover:text-gva-green-deep group-hover:underline">
                              {row.nameEn || row.nameAr || '—'}
                            </span>
                            {row.guardianNameEn || row.guardianNameAr ? (
                              <span className="block truncate text-[11px] text-gva-muted">
                                Father: {row.guardianNameEn || row.guardianNameAr}
                              </span>
                            ) : null}
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums text-gva-ink-2">{ageFrom(row.dateOfBirth)}</td>
                      <td className="max-w-[140px] truncate px-3 py-2 text-gva-ink-2" title={row.location ?? undefined}>
                        {row.location ?? '—'}
                      </td>
                      <td className="max-w-[160px] truncate px-3 py-2 text-gva-ink-2" title={row.partnerOrg ?? undefined}>
                        {row.partnerOrg ?? '—'}
                      </td>
                      <td className="max-w-[180px] px-3 py-2">
                        {sp ? (
                          sp.code ? (
                            <Link
                              to={`/fop/sponsors/${encodeURIComponent(sp.code)}`}
                              className="block truncate text-gva-ink hover:text-gva-green-deep hover:underline"
                              title={`${sp.name} (${sp.code})`}
                            >
                              {sp.name}
                              <span className="ml-1 font-mono text-[11px] text-gva-muted">{sp.code}</span>
                            </Link>
                          ) : (
                            <span className="block truncate text-gva-ink">{sp.name}</span>
                          )
                        ) : (
                          <span className="text-gva-muted">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={rowStatus(row)} />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-0.5">{actionButtons(row)}</div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} className="border-t border-gva-hairline px-4" />
    </div>
  );

  const mobileCards =
    loading && rows.length === 0 ? (
      <div role="status" aria-busy="true" aria-label="Loading" className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3 rounded-xl border border-gva-hairline bg-gva-surface p-3">
            <Skeleton className="h-14 w-14 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    ) : rows.length === 0 ? (
      <p className="rounded-xl border border-gva-hairline bg-gva-surface py-10 text-center text-sm text-gva-muted">
        No {noun} found
      </p>
    ) : (
      [
        ...rows.map((row, i) => {
          const prev = rows[i - 1];
          const newGroup = showGroups && (i === 0 || (prev.listName ?? null) !== (row.listName ?? null));
          const sp = sponsorLabel(row);
          return (
            <Fragment key={row.id}>
              {newGroup ? <p className="px-1 pt-2 text-sm">{groupHeading(row.listName ?? null)}</p> : null}
              <AdminMobileRecordCard
                badge={[row.code, row.externalId ? `ID ${row.externalId}` : null].filter(Boolean).join(' · ') || undefined}
                title={row.nameEn || row.nameAr || 'Unnamed'}
                subtitle={[
                  sp ? `Sponsor: ${sp.name}${sp.code ? ` (${sp.code})` : ''}` : 'No sponsor',
                  row.partnerOrg,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                meta={<StatusPill status={rowStatus(row)} />}
                actions={actionButtons(row)}
              />
            </Fragment>
          );
        }),
        <Pager key="pager" page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />,
      ]
    );

  const currentListLabel = list === NO_LIST ? 'No list' : list || 'All lists';
  return (
    <>
    {uploadOpen ? (
      <UploadOrphansDialog
        kind={kind}
        lists={listRows}
        defaultList={list && list !== NO_LIST ? list : ''}
        onClose={() => setUploadOpen(false)}
        onDone={(msg, target) => {
          setUploadOpen(false);
          setMessage(msg);
          void loadLists();
          if (list === target) void load();
          else setParam('list', target);
        }}
      />
    ) : null}
    <AdminListPageLayout
      title={title}
      subtitle={hasLists ? `Organized by list · ${currentListLabel} · ${total} ${noun}` : `Organization · ${total} ${noun}`}
      addLabel={addLabel}
      addTo={list && list !== NO_LIST ? `${basePath}/new?list=${encodeURIComponent(list)}` : `${basePath}/new`}
      filterArea={filterArea}
      alerts={alerts}
      desktopTable={desktopTable}
      mobileCards={mobileCards}
    />
    </>
  );
}

function ListChip({
  active,
  label,
  total,
  sponsored,
  onClick,
}: {
  active: boolean;
  label: string;
  total: number;
  sponsored: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      title={`${total} total · ${sponsored} sponsored · ${total - sponsored} waiting`}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition',
        active
          ? 'border-gva-green bg-gva-green text-white'
          : 'border-gva-hairline bg-gva-surface text-gva-ink hover:bg-gva-canvas',
      )}
    >
      {label}
      <span
        className={cn(
          'rounded-md px-1.5 py-0.5 text-[11px] tabular-nums',
          active ? 'bg-white/20 text-white' : 'bg-gva-canvas text-gva-muted',
        )}
      >
        {total}
      </span>
    </button>
  );
}

function StatusBadge({ status }: { status: 'waiting' | 'sponsored' }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold',
        status === 'sponsored' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700',
      )}
    >
      {status === 'sponsored' ? 'Sponsored' : 'Waiting'}
    </span>
  );
}
