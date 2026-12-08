import { Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { importOrphansIntoList, type OrphanListCount } from '@/lib/adminApi';
import { downloadCsv } from '@/lib/kafalatApi';

/** Columns the upload understands (same names as the old portal's export). */
const ORPHAN_TEMPLATE_COLUMNS = [
  'Code',
  'Name EN',
  'Name AR',
  'Father Name',
  'Guardian EN',
  'Orphan ID Number',
  'Guardian ID Number',
  'Date of Birth',
  'Location',
  'Child Phone',
  'Monthly Amount',
  'Organization',
  'Sponsor Code',
  'Sponsor Name',
  'Sponsor Phone',
  'Orphan ID',
];

type Cell = string | number | boolean | Date | null | undefined;

function cellText(v: Cell): string {
  if (v == null) return '';
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
  return String(v).trim();
}

/** Rows → CSV text the server's importer reads (header row first). */
function toCsv(rows: Cell[][]): string {
  const q = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return rows.map((r) => r.map((c) => q(cellText(c))).join(',')).join('\n');
}

async function readFileRows(file: File): Promise<Cell[][]> {
  if (/\.(xlsx|xlsm)$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser');
    return (await readSheet(file)) as Cell[][];
  }
  if (/\.(csv|txt)$/i.test(file.name)) {
    // Let the server parse CSV as before; one row per line is enough for the preview.
    const text = await file.text();
    return text
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .map((l) => l.split(/[,;\t]/));
  }
  throw new Error('Choose an Excel file (.xlsx) or a CSV file');
}

type Props = {
  kind: 'orphan' | 'student';
  lists: OrphanListCount[];
  /** The list that is open on the page — preselected. */
  defaultList: string;
  onClose: () => void;
  onDone: (message: string, list: string) => void;
};

/**
 * Upload orphans from Excel into one list. Rows with a code that already
 * exists update that child (and move it to this list); new codes are added.
 */
export function UploadOrphansDialog({ kind, lists, defaultList, onClose, onDone }: Props) {
  const named = lists.filter((l) => l.name).map((l) => l.name as string);
  // Without a list open on the page, start on the newest numbered list (List 74, not "SOR CASE").
  const newest = named
    .map((n) => ({ n, num: Number(/^list\s*(\d+)$/i.exec(n.trim())?.[1] ?? NaN) }))
    .filter((x) => Number.isFinite(x.num))
    .sort((a, b) => b.num - a.num)[0]?.n;
  const [list, setList] = useState(defaultList && named.includes(defaultList) ? defaultList : (newest ?? named[named.length - 1] ?? ''));
  const [newList, setNewList] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Cell[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const target = list === '__new__' ? newList.trim() : list;
  const header = rows?.[0]?.map(cellText) ?? [];
  const body = useMemo(() => (rows ?? []).slice(1).filter((r) => r.some((c) => cellText(c))), [rows]);
  const codeCol = header.findIndex((h) => /^(orphan\s*)?code$/i.test(h));
  const known = header.filter((h) => ORPHAN_TEMPLATE_COLUMNS.some((c) => c.toLowerCase().replace(/\s/g, '') === h.toLowerCase().replace(/\s/g, '')) || /list/i.test(h));

  async function pick(f: File | null) {
    setError(null);
    setRows(null);
    setFile(f);
    if (!f) return;
    try {
      setRows(await readFileRows(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the file');
    }
  }

  async function upload() {
    if (!rows || !file) return;
    if (!target) return setError('Choose the list to upload into');
    if (codeCol < 0) return setError('The sheet needs a "Code" column (e.g. OR740)');
    setBusy(true);
    setError(null);
    try {
      const csv = /\.(csv|txt)$/i.test(file.name) ? await file.text() : toCsv(rows);
      const r = await importOrphansIntoList(csv, target, kind);
      onDone(
        `${target}: ${r.created} added, ${r.updated} updated${r.skipped ? `, ${r.skipped} rows skipped (no code)` : ''}`,
        target,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
      setBusy(false);
    }
  }

  return (
    <Modal title="Upload orphans from Excel" subtitle="Every row goes into the list you choose" onClose={onClose} wide>
      <div className="space-y-4 text-sm">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gva-muted">Upload into list</label>
          <select
            value={list}
            onChange={(e) => setList(e.target.value)}
            className="h-10 w-full rounded-lg border border-gva-hairline bg-gva-surface px-3 text-gva-ink"
          >
            {named.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value="__new__">+ New list…</option>
          </select>
          {list === '__new__' ? (
            <input
              autoFocus
              value={newList}
              onChange={(e) => setNewList(e.target.value)}
              placeholder={`e.g. List ${named.length + 1}`}
              className="mt-2 h-10 w-full rounded-lg border border-gva-hairline bg-gva-surface px-3 text-gva-ink"
            />
          ) : null}
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gva-hairline bg-gva-canvas px-4 py-6 text-center hover:border-gva-green">
          <FileSpreadsheet className="h-7 w-7 text-gva-green" />
          <span className="font-semibold text-gva-ink">{file ? file.name : 'Choose Excel file (.xlsx) or CSV'}</span>
          <span className="text-xs text-gva-muted">First row = column names. Only the "Code" column is required.</span>
          <input type="file" accept=".xlsx,.xlsm,.csv,.txt" className="hidden" onChange={(e) => void pick(e.target.files?.[0] ?? null)} />
        </label>

        {rows ? (
          <div className="rounded-xl border border-gva-hairline">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gva-hairline px-3 py-2 text-xs">
              <span className="font-semibold text-gva-ink">{body.length} children found</span>
              <span className="text-gva-muted">
                Columns used: {known.length ? known.join(', ') : 'none recognised'}
              </span>
            </div>
            <div className="max-h-48 overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-gva-canvas text-left text-gva-muted">
                  <tr>
                    {header.slice(0, 6).map((h, i) => (
                      <th key={i} className="px-3 py-1.5 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {body.slice(0, 8).map((r, i) => (
                    <tr key={i} className="border-t border-gva-hairline">
                      {header.slice(0, 6).map((_, j) => (
                        <td key={j} className="px-3 py-1.5 text-gva-ink">
                          {cellText(r[j])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-gva-heart" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => downloadCsv('orphans-upload-template.csv', [ORPHAN_TEMPLATE_COLUMNS, ['OR800', 'Child name', '', 'Father name', '', '', '', '2018-05-01', 'Gaza', '', '30000', '', '', '', '', '']])}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gva-green-deep hover:underline"
          >
            <Download className="h-3.5 w-3.5" /> Download template
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-lg border border-gva-hairline px-4 font-semibold text-gva-ink hover:bg-gva-canvas">
              Cancel
            </button>
            <button
              type="button"
              disabled={!rows || busy || !body.length}
              onClick={() => void upload()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-gva-green px-4 font-semibold text-white hover:bg-gva-green-deep disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload {body.length ? `${body.length} ` : ''}to {target || 'list'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
