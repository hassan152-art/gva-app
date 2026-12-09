import { Check, Copy, KeyRound, Loader2, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { setAdminUserPassword } from '@/lib/adminApi';

/**
 * Admin sets a new password for an app user (donor forgot it, or a new account).
 * Old passwords are stored locked, so nobody can read them — the new one is shown
 * only here, once, with Copy / WhatsApp to send it to the person.
 */
export function UserPasswordPanel({ userId, email, phone, name }: { userId: string; email: string; phone?: string; name: string }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const wa = (phone || '').replace(/\D/g, '').replace(/^0/, '92');
  const text = result
    ? `Assalam o Alaikum ${name.split(' ')[0]},\nYour GVA app login:\nEmail: ${email}\nPassword: ${result}\nPlease sign in to the GVA mobile app. JazakAllah.`
    : '';

  async function save() {
    if (!window.confirm(`Set a new password for ${email}? The old password will stop working.`)) return;
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const r = await setAdminUserPassword(userId, typed.trim() || undefined);
      setResult(r.password);
      setTyped('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not set the password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-gva-hairline bg-gva-surface p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-gva-ink">
        <KeyRound className="h-4 w-4 text-gva-green" aria-hidden /> Password
      </p>
      <p className="mt-1 text-xs text-gva-muted">
        Passwords are saved locked, so nobody — not even admin — can see the old one. If the person forgot it, set a new one
        here and send it to them. Leave the box empty to make one automatically.
      </p>

      {result ? (
        <div className="mt-3 rounded-lg bg-gva-tint p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gva-muted">New password (shown only now)</p>
          <p className="mt-0.5 font-mono text-lg font-bold tracking-wider text-gva-ink">{result}</p>
          <p className="text-xs text-gva-muted">{email}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
              className="inline-flex items-center gap-1 rounded-md border border-gva-hairline bg-gva-surface px-2.5 py-1.5"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy message'}
            </button>
            {wa ? (
              <a
                href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Send on WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="New password (optional) — 8+ characters with a number"
          autoComplete="new-password"
          className="h-10 min-w-0 flex-1 rounded-lg border border-gva-hairline bg-gva-canvas/80 px-3 text-sm"
        />
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-gva-green px-4 text-sm font-semibold text-white hover:bg-gva-green-deep disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          {typed.trim() ? 'Set this password' : 'Make new password'}
        </button>
      </div>
      {error ? <p className="mt-2 text-xs text-gva-heart">{error}</p> : null}
    </div>
  );
}
