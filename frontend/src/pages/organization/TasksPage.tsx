import { CheckCircle2, ClipboardList, Clock3, ExternalLink, Inbox, Plus, Search, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ChildAvatar, MiniStat } from '@/components/kafalat/KafalatBits';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { useMobilePageChrome } from '@/hooks/useMobilePageChrome';
import { listOrphanLists, type OrphanListCount } from '@/lib/adminApi';
import { proofThumb } from '@/lib/gazaApi';
import { fmtDate } from '@/lib/kafalatApi';
import { createTasks, deleteTask, listTasks, reviewTask, type OrphanTask, type TaskCounts } from '@/lib/tasksApi';
import { cn } from '@/lib/utils';

/**
 * Tasks for children (letters for the sponsor, school results, photos …).
 * Give a task to some children or a whole list → the child answers in the app →
 * approve it (it then shows in the sponsor's app if "share with sponsor") or send it back.
 */
const TABS: { value: string; label: string; key: keyof TaskCounts }[] = [
  { value: 'submitted', label: 'To check', key: 'submitted' },
  { value: 'open', label: 'Waiting for child', key: 'open' },
  { value: 'returned', label: 'Sent back', key: 'returned' },
  { value: 'approved', label: 'Approved', key: 'approved' },
  { value: '', label: 'All', key: 'total' },
];

const STATUS: Record<OrphanTask['status'], { label: string; cls: string }> = {
  open: { label: 'Waiting for child', cls: 'bg-slate-50 text-slate-600 ring-slate-200' },
  submitted: { label: 'To check', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  returned: { label: 'Sent back', cls: 'bg-orange-50 text-orange-700 ring-orange-200' },
  approved: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
};

export function TasksPage() {
  useMobilePageChrome({ title: 'Tasks', backTo: '/' });
  const [status, setStatus] = useState('submitted');
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ counts: TaskCounts; tasks: OrphanTask[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<OrphanTask | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    listTasks({ status, q: q.trim() || undefined })
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [status, q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const c = data?.counts;
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-gva-ink md:text-2xl">Tasks</h1>
          <p className="mt-1 text-sm text-gva-muted">
            Give children a task (a letter for the sponsor, a school result, a photo). They answer in the app; approved answers can be shared with the sponsor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-gva-green px-4 text-sm font-semibold text-white shadow-sm hover:bg-gva-green-deep"
        >
          <Plus className="h-4 w-4" aria-hidden /> New task
        </button>
      </div>

      {notice ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{notice}</p> : null}
      {error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {c ? (
          <>
            <MiniStat icon={Inbox} label="To check" value={c.submitted} tone={c.submitted ? 'amber' : 'default'} sub="answered by the child" />
            <MiniStat icon={Clock3} label="Waiting for child" value={c.open} />
            <MiniStat icon={Undo2} label="Sent back" value={c.returned} tone={c.returned ? 'rose' : 'default'} />
            <MiniStat icon={CheckCircle2} label="Approved" value={c.approved} tone="green" />
          </>
        ) : (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-gva-canvas p-1 ring-1 ring-gva-hairline">
          {TABS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setStatus(t.value)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-sm font-semibold transition',
                status === t.value ? 'bg-gva-surface text-gva-ink shadow-sm' : 'text-gva-muted hover:text-gva-ink',
              )}
            >
              {t.label}
              {c ? <span className="ml-1.5 text-xs text-gva-muted">{c[t.key]}</span> : null}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gva-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Child code, name or task…"
            className="h-10 w-64 rounded-lg border border-gva-hairline bg-gva-surface pl-8 pr-3 text-sm"
          />
        </div>
      </div>

      {!data ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : data.tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gva-hairline bg-gva-surface px-6 py-12 text-center">
          <ClipboardList className="mx-auto h-8 w-8 text-gva-muted" aria-hidden />
          <p className="mt-2 font-semibold text-gva-ink">{status === 'submitted' ? 'Nothing to check right now' : 'No tasks here'}</p>
          <p className="text-sm text-gva-muted">Use “New task” to give children something to do.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {data.tasks.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOpen(t)}
              className="flex w-full items-center gap-3 rounded-xl border border-gva-hairline bg-gva-surface p-3 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-gva-green/40 hover:shadow-md"
            >
              <ChildAvatar name={t.childName ?? t.childCode ?? '?'} photoUrl={t.photoUrl} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-gva-ink">{t.title}</p>
                <p className="truncate text-xs text-gva-muted">
                  {[t.childName, t.childCode, t.listName, t.dueDate ? `due ${fmtDate(t.dueDate)}` : null, t.shareWithSponsor ? 'shared with sponsor' : 'team only']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {t.answerText ? <p className="mt-0.5 truncate text-sm text-gva-ink-2">“{t.answerText}”</p> : null}
              </div>
              {t.answerUrl ? <img src={proofThumb(t.answerUrl, 120)} alt="" className="hidden h-12 w-12 rounded-lg object-cover ring-1 ring-gva-hairline sm:block" /> : null}
              <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1', STATUS[t.status].cls)}>{STATUS[t.status].label}</span>
            </button>
          ))}
        </div>
      )}

      {creating ? (
        <NewTaskDialog
          onClose={() => setCreating(false)}
          onDone={(msg) => {
            setCreating(false);
            setNotice(msg);
            setStatus('open');
            load();
          }}
        />
      ) : null}
      {open ? (
        <TaskDialog
          task={open}
          onClose={() => setOpen(null)}
          onDone={(msg) => {
            setOpen(null);
            setNotice(msg);
            load();
          }}
        />
      ) : null}
    </div>
  );
}

function NewTaskDialog({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const [lists, setLists] = useState<OrphanListCount[]>([]);
  const [who, setWho] = useState<'codes' | 'list'>('codes');
  const [codes, setCodes] = useState('');
  const [list, setList] = useState('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [share, setShare] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listOrphanLists('orphan')
      .then((r) => setLists(r.lists.filter((l) => l.name)))
      .catch(() => setLists([]));
  }, []);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const r = await createTasks({
        codes: who === 'codes' ? codes : undefined,
        list: who === 'list' ? list : undefined,
        title,
        details: details || undefined,
        dueDate: dueDate || undefined,
        shareWithSponsor: share,
      });
      onDone(r.message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const field = 'mt-1 w-full rounded-lg border border-gva-hairline bg-gva-surface px-3 py-2 text-sm';
  return (
    <Modal title="New task" subtitle="The children see it in the app and answer with a note or photo." onClose={onClose}>
      <div className="space-y-4">
        <div>
          <p className="text-sm font-semibold text-gva-ink">Who</p>
          <div className="mt-1 flex gap-2">
            {(['codes', 'list'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWho(w)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-semibold ring-1',
                  who === w ? 'bg-gva-tint text-gva-green-deep ring-gva-green/40' : 'text-gva-muted ring-gva-hairline',
                )}
              >
                {w === 'codes' ? 'Some children' : 'A whole list'}
              </button>
            ))}
          </div>
          {who === 'codes' ? (
            <input value={codes} onChange={(e) => setCodes(e.target.value)} placeholder="Child codes, e.g. OR575, OR140" className={field} />
          ) : (
            <select value={list} onChange={(e) => setList(e.target.value)} className={field}>
              <option value="">Choose a list…</option>
              {lists.map((l) => (
                <option key={l.name} value={l.name ?? ''}>
                  {l.name} · {l.total} children
                </option>
              ))}
            </select>
          )}
        </div>
        <label className="block text-sm font-semibold text-gva-ink">
          Task
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Thank-you letter for your sponsor" className={field} />
        </label>
        <label className="block text-sm font-semibold text-gva-ink">
          Details <span className="font-normal text-gva-muted">(optional)</span>
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} placeholder="What to write or photograph" className={field} />
        </label>
        <label className="block text-sm font-semibold text-gva-ink">
          Due date <span className="font-normal text-gva-muted">(optional)</span>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} />
        </label>
        <label className="flex items-start gap-2 text-sm text-gva-ink">
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-0.5 h-4 w-4 accent-gva-green" />
          <span>
            <span className="font-semibold">Share with the sponsor</span>
            <span className="block text-xs text-gva-muted">After you approve it, the sponsor sees the answer under this child in the app.</span>
          </span>
        </label>
        {error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-lg border border-gva-hairline px-4 text-sm font-semibold">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="h-10 rounded-lg bg-gva-green px-4 text-sm font-semibold text-white hover:bg-gva-green-deep disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Give task'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function TaskDialog({ task, onClose, onDone }: { task: OrphanTask; onClose: () => void; onDone: (msg: string) => void }) {
  const [note, setNote] = useState(task.adminNote ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answered = Boolean(task.answerText || task.answerUrl);

  async function act(kind: 'approved' | 'returned' | 'delete') {
    if (kind === 'delete' && !window.confirm('Delete this task? The child will no longer see it.')) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === 'delete') {
        await deleteTask(task.id);
        onDone('Task deleted');
      } else {
        await reviewTask(task.id, { status: kind, adminNote: note || undefined });
        onDone(kind === 'approved' ? `Approved${task.shareWithSponsor ? ' — the sponsor can see it now' : ''}` : 'Sent back to the child');
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={task.title} subtitle={[task.childName, task.childCode, task.listName].filter(Boolean).join(' · ')} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={cn('rounded-full px-2 py-0.5 font-semibold ring-1', STATUS[task.status].cls)}>{STATUS[task.status].label}</span>
          {task.dueDate ? <span className="text-gva-muted">Due {fmtDate(task.dueDate)}</span> : null}
          <span className="text-gva-muted">{task.shareWithSponsor ? 'Shared with sponsor after approval' : 'Team only'}</span>
        </div>
        {task.details ? <p className="whitespace-pre-wrap rounded-lg bg-gva-canvas px-3 py-2 text-sm text-gva-ink-2">{task.details}</p> : null}

        <div>
          <p className="text-sm font-semibold text-gva-ink">Child’s answer</p>
          {answered ? (
            <div className="mt-1 space-y-2 rounded-lg border border-gva-hairline p-3">
              {task.answerText ? <p className="whitespace-pre-wrap text-sm text-gva-ink">{task.answerText}</p> : null}
              {task.answerUrl ? (
                <a href={task.answerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-gva-green-deep hover:underline">
                  <img src={proofThumb(task.answerUrl, 240)} alt="" className="h-24 w-24 rounded-lg object-cover ring-1 ring-gva-hairline" />
                  Open file <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              ) : null}
              {task.submittedAt ? <p className="text-xs text-gva-muted">Sent {fmtDate(task.submittedAt)}</p> : null}
            </div>
          ) : (
            <p className="mt-1 text-sm text-gva-muted">The child has not answered yet.</p>
          )}
        </div>

        {task.status !== 'approved' ? (
          <label className="block text-sm font-semibold text-gva-ink">
            Note for the child <span className="font-normal text-gva-muted">(needed to send back)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="e.g. Please send a clearer photo"
              className="mt-1 w-full rounded-lg border border-gva-hairline bg-gva-surface px-3 py-2 text-sm"
            />
          </label>
        ) : task.reviewedBy ? (
          <p className="text-xs text-gva-muted">
            Approved by {task.reviewedBy}
            {task.reviewedAt ? ` on ${fmtDate(task.reviewedAt)}` : ''}
          </p>
        ) : null}

        {error ? <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => act('delete')} disabled={busy} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50">
            <Trash2 className="h-4 w-4" aria-hidden /> Delete
          </button>
          {task.status !== 'approved' && answered ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => act('returned')} disabled={busy} className="h-10 rounded-lg border border-gva-hairline px-4 text-sm font-semibold hover:bg-gva-canvas">
                Send back
              </button>
              <button type="button" onClick={() => act('approved')} disabled={busy} className="h-10 rounded-lg bg-gva-green px-4 text-sm font-semibold text-white hover:bg-gva-green-deep">
                Approve
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
