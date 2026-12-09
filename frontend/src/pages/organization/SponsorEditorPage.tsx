import { Phone, User } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EntityEditorPageSkeleton } from '@/components/skeletons/EntityEditorPageSkeleton';
import {
  EntityEditorShell,
  FormGrid,
  FormSection,
  FieldLabel,
} from '@/components/organization/EntityEditorShell';
import { Input } from '@/components/ui/input';
import { createAdminSponsor, getAdminSponsor, updateAdminSponsor } from '@/lib/adminApi';
import { UserPasswordPanel } from '@/components/organization/UserPasswordPanel';

const TABS = [
  { id: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
  { id: 'contact', label: 'Contact', icon: <Phone className="h-4 w-4" /> },
];

export function SponsorEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';
  const listPath = '/organization/sponsors';

  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', role: 'sponsor', password: '' });
  /** After "Add": the login to send, shown until the admin leaves the page. */
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const load = useCallback(async () => {
    if (isNew) return;
    setLoading(true);
    try {
      const res = await getAdminSponsor(id!);
      setForm({
        fullName: res.sponsor.fullName,
        email: res.sponsor.email,
        phone: res.sponsor.phone ?? '',
        role: res.sponsor.role || 'sponsor',
        password: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sponsor');
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    load();
  }, [load]);

  const title = isNew ? 'Add App User' : 'Edit App User';
  const breadcrumbs = useMemo(
    () => [
      { label: 'Home', to: '/' },
      { label: 'App Users', to: listPath },
      { label: isNew ? 'Add App User' : form.fullName || 'Edit' },
    ],
    [form.fullName, isNew],
  );

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      if (isNew) {
        const res = await createAdminSponsor({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          role: form.role,
          password: form.password.trim() || undefined,
        });
        setCreated({ email: res.sponsor.email, password: res.tempPassword });
        setMessage('Account created. Send the login below to the person — the password is shown only now.');
      } else {
        await updateAdminSponsor(id!, {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          role: form.role,
        });
        navigate(listPath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <EntityEditorPageSkeleton label="Loading sponsor editor" tabCount={2} fieldCount={6} />
    );
  }

  return (
    <EntityEditorShell
      breadcrumbs={breadcrumbs}
      title={title}
      backTo={listPath}
      tabs={TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onSave={save}
      saving={saving}
      saveDisabled={!form.fullName.trim() || !form.email.trim()}
    >
      {error ? (
        <p className="mb-4 text-sm text-gva-heart" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="mb-4 text-sm text-gva-green-deep" role="status">
          {message}
        </p>
      ) : null}

      {created ? (
        <div className="mb-4 rounded-xl border border-gva-green/40 bg-gva-tint p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gva-muted">Login (shown only now)</p>
          <p className="mt-1 font-mono text-sm text-gva-ink">Email: {created.email}</p>
          <p className="font-mono text-lg font-bold tracking-wider text-gva-ink">Password: {created.password}</p>
          <div className="mt-2 flex gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(`GVA app login
Email: ${created.email}
Password: ${created.password}`)}
              className="rounded-md border border-gva-hairline bg-gva-surface px-2.5 py-1.5"
            >
              Copy
            </button>
            <button type="button" onClick={() => navigate(listPath)} className="rounded-md bg-gva-green px-2.5 py-1.5 text-white">
              Done
            </button>
          </div>
        </div>
      ) : null}

      {activeTab === 'profile' ? (
        <>
          <FormGrid cols={3}>
            <div>
              <FieldLabel htmlFor="fullName" required>
                Full name
              </FieldLabel>
              <Input
                id="fullName"
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                placeholder="Full name"
                className="bg-gva-canvas/80"
              />
            </div>
            <div>
              <FieldLabel htmlFor="role">Role</FieldLabel>
              <select
                id="role"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                className="h-12 w-full rounded-lg border border-gva-hairline bg-gva-canvas/80 px-3 text-sm"
              >
                <option value="sponsor">Donor (mobile app)</option>
                <option value="gaza_team">Gaza Team (uploads receiving proof)</option>
                <option value="admin">Admin (this portal)</option>
              </select>
              <p className="mt-1 text-xs text-gva-muted">
                {form.role === 'gaza_team'
                  ? 'Signs in to the mobile app with this email and sees only the Gaza handover screens.'
                  : form.role === 'admin'
                    ? 'Full access to this admin portal.'
                    : 'Donor account for the mobile app.'}
              </p>
            </div>
          </FormGrid>

          <FormSection title="Account">
            <FormGrid cols={2}>
              <div>
                <FieldLabel htmlFor="email" required>
                  Email
                </FieldLabel>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="sponsor@example.com"
                  className="bg-gva-canvas/80"
                />
              </div>
              <div>
                <FieldLabel htmlFor="phone">Phone</FieldLabel>
                <Input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="bg-gva-canvas/80"
                />
              </div>
              {isNew ? (
                <div>
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <Input
                    id="password"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="Leave empty to make one automatically"
                    autoComplete="new-password"
                    className="bg-gva-canvas/80"
                  />
                  <p className="mt-1 text-xs text-gva-muted">At least 8 characters, with a number.</p>
                </div>
              ) : null}
            </FormGrid>
          </FormSection>
          {!isNew && id ? (
            <FormSection title="Password">
              <UserPasswordPanel userId={id} email={form.email} phone={form.phone} name={form.fullName} />
            </FormSection>
          ) : null}
        </>
      ) : null}

      {activeTab === 'contact' ? (
        <FormGrid cols={2}>
          <div>
            <FieldLabel htmlFor="phone2">Phone</FieldLabel>
            <Input
              id="phone2"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="bg-gva-canvas/80"
            />
          </div>
          <div>
            <FieldLabel htmlFor="email2">Email</FieldLabel>
            <Input
              id="email2"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="bg-gva-canvas/80"
            />
          </div>
        </FormGrid>
      ) : null}
    </EntityEditorShell>
  );
}
