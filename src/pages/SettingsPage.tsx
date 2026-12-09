import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Lock, Trash2, Upload, UserPlus } from 'lucide-react';
import type { OrgSettings, TeamMember, TeamRole } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import {
  Button,
  ConfirmDialog,
  FilePickerButton,
  Input,
  OrgLogo,
  ProgressBar,
  Select,
  Skeleton,
  Switch,
  cn,
  useToast,
} from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';

const TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (America/New_York)' },
  { value: 'America/Chicago', label: 'Central Time (America/Chicago)' },
  { value: 'America/Denver', label: 'Mountain Time (America/Denver)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (America/Los_Angeles)' },
  { value: 'Europe/London', label: 'London (Europe/London)' },
  { value: 'Europe/Berlin', label: 'Central Europe (Europe/Berlin)' },
];

const CURRENCIES = [
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'GBP', label: 'GBP — British Pound' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'CAD', label: 'CAD — Canadian Dollar' },
  { value: 'AUD', label: 'AUD — Australian Dollar' },
];

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'reviewer', label: 'Reviewer' },
];

const BRAND_PRESETS = [
  { hex: '#1E3A5F', label: 'Executive Navy' },
  { hex: '#D97706', label: 'Outstanding Amber' },
  { hex: '#0F4C5C', label: 'Deep Teal' },
  { hex: '#1B4332', label: 'Forest Green' },
  { hex: '#3B2F63', label: 'Slate Indigo' },
  { hex: '#18181B', label: 'Charcoal' },
];

export function SettingsPage() {
  const { pushToast } = useToast();
  const { setOrg: syncOrgContext, primaryPortalToken } = useOrg();

  const [org, setOrg] = useState<OrgSettings | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingOrg, setSavingOrg] = useState(false);
  const [orgErrors, setOrgErrors] = useState<Record<string, string>>({});

  // Invite state
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('reviewer');
  const [inviteErrors, setInviteErrors] = useState<Record<string, string>>({});
  const [inviting, setInviting] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);

  useEffect(() => {
    let active = true;
    outstandingApi
      .getSettings()
      .then((res) => {
        if (!active) return;
        setOrg(res.org);
        setTeam(res.team);
      })
      .catch(() => {
        if (active) {
          pushToast({
            tone: 'error',
            title: 'Could not load settings',
            description: 'Refresh the page to try again.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pushToast]);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org) return;
    const errs: Record<string, string> = {};
    if (!org.name.trim()) errs.name = 'Organization name cannot be blank.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(org.contact_email.trim())) {
      errs.contact_email = 'Enter a valid firm contact email for the client portal footer.';
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(org.brand_color.trim())) {
      errs.brand_color = 'Enter a 6-digit hex color such as #1E3A5F.';
    }
    setOrgErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingOrg(true);
    try {
      const updated = await outstandingApi.updateOrgSettings(org);
      setOrg(updated);
      syncOrgContext(updated);
      pushToast({
        tone: 'success',
        title: 'Organization profile saved',
        description: 'Sidebar and client portal branding are now updated.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not save settings',
        description: err instanceof Error ? err.message : 'Please check your entries and try again.',
      });
    } finally {
      setSavingOrg(false);
    }
  };

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setOrgErrors((prev) => ({
        ...prev,
        logo_url: 'Choose a PNG, JPG, or WebP image file.',
      }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setOrgErrors((prev) => ({
        ...prev,
        logo_url: 'Logo image must be under 2 MB.',
      }));
      return;
    }
    setOrgErrors((prev) => {
      const next = { ...prev };
      delete next.logo_url;
      return next;
    });
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setOrg((prev) => (prev ? { ...prev, logo_url: dataUrl } : prev));
    };
    reader.readAsDataURL(file);
  };

  const handleToggleReminderDefault = async (pausedByDefault: boolean) => {
    if (!org) return;
    const previous = org;
    setOrg({ ...org, reminder_pause_by_default: pausedByDefault });
    try {
      const saved = await outstandingApi.updateOrgSettings({
        reminder_pause_by_default: pausedByDefault,
      });
      setOrg(saved);
      syncOrgContext(saved);
      pushToast({
        tone: 'success',
        title: pausedByDefault
          ? 'New clients will start with reminders paused'
          : 'New clients will receive automated reminders by default',
      });
    } catch {
      setOrg(previous);
      pushToast({
        tone: 'error',
        title: 'Setting reverted',
        description: 'Could not save reminder default.',
      });
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!inviteName.trim()) errs.name = 'Enter the team member’s name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())) {
      errs.email = 'Enter a valid work email address.';
    }
    setInviteErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setInviting(true);
    try {
      const invited = await outstandingApi.inviteTeamMember({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setTeam((prev) => [...prev, invited]);
      setInviteName('');
      setInviteEmail('');
      setInviteRole('reviewer');
      pushToast({
        tone: 'success',
        title: `Invited ${invited.name}`,
        description: `An invitation was sent to ${invited.email}.`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not send invite',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: TeamMember, nextRole: TeamRole) => {
    const previous = team;
    setTeam((curr) => curr.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m)));
    try {
      await outstandingApi.updateTeamMemberRole(member.id, nextRole);
      pushToast({
        tone: 'success',
        title: `Updated ${member.name} to ${nextRole}`,
      });
    } catch (err) {
      setTeam(previous);
      pushToast({
        tone: 'error',
        title: 'Role update reverted',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;
    const target = memberToRemove;
    const previous = team;
    setMemberToRemove(null);
    setTeam((curr) => curr.filter((m) => m.id !== target.id));
    try {
      await outstandingApi.removeTeamMember(target.id);
      pushToast({
        tone: 'success',
        title: `Removed ${target.name} from team`,
      });
    } catch (err) {
      setTeam(previous);
      pushToast({
        tone: 'error',
        title: 'Could not remove member',
        description: err instanceof Error ? err.message : 'Keep at least one admin on the team.',
      });
    }
  };

  if (loading || !org) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  const validBrandHex = /^#[0-9A-Fa-f]{6}$/.test(org.brand_color) ? org.brand_color : '#1E3A5F';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-base sm:text-sm text-slate-600">
          Configure your firm branding, team access, and default client reminder rules.
        </p>
      </div>

      {/* Org Profile + Live Client Portal Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveOrg}
          className="lg:col-span-7 surface-card p-5 sm:p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Organization profile</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Logo, brand color, and contact email appear directly on your public client upload portals.
            </p>
          </div>

          {/* Logo Upload */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-3 border-b border-slate-100">
            <OrgLogo
              name={org.name}
              logoUrl={org.logo_url}
              brandColor={validBrandHex}
              size="lg"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <FilePickerButton
                  accept="image/png,image/jpeg,image/webp"
                  onFileSelect={handleLogoUpload}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload logo
                </FilePickerButton>
                {org.logo_url && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setOrg({ ...org, logo_url: null })}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-slate-500">Square PNG or JPG recommended, max 2 MB.</p>
              {orgErrors.logo_url && (
                <p role="alert" className="text-sm text-red-700">
                  {orgErrors.logo_url}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Organization name"
              value={org.name}
              onChange={(e) => setOrg({ ...org, name: e.target.value })}
              error={orgErrors.name}
            />
            <Input
              label="Client support email"
              type="email"
              value={org.contact_email}
              onChange={(e) => setOrg({ ...org, contact_email: e.target.value })}
              error={orgErrors.contact_email}
            />
            <Select
              label="Timezone"
              value={org.timezone}
              onChange={(e) => setOrg({ ...org, timezone: e.target.value })}
              options={TIMEZONES}
            />
            <Select
              label="Currency"
              value={org.currency}
              onChange={(e) => setOrg({ ...org, currency: e.target.value })}
              options={CURRENCIES}
            />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div className="flex items-end gap-3">
                <div className="shrink-0">
                  <label className="block text-sm font-medium text-slate-800 mb-1.5">Swatch</label>
                  <Input
                    type="color"
                    aria-label="Pick brand color"
                    value={validBrandHex}
                    onChange={(e) => setOrg({ ...org, brand_color: e.target.value.toUpperCase() })}
                    className="h-[44px] sm:h-[38px] w-14 p-1 cursor-pointer"
                  />
                </div>
                <div className="flex-1">
                  <Input
                    label="Brand color (hex)"
                    value={org.brand_color}
                    onChange={(e) => setOrg({ ...org, brand_color: e.target.value })}
                    error={orgErrors.brand_color}
                    className="font-mono"
                  />
                </div>
              </div>

              <Input
                label="Reminder cadence (days)"
                type="number"
                min={1}
                max={30}
                value={org.reminder_cadence_days}
                onChange={(e) =>
                  setOrg({
                    ...org,
                    reminder_cadence_days: Math.max(1, Math.min(30, Number(e.target.value) || 3)),
                  })
                }
                className="font-mono tabular-nums"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-xs text-slate-500 mr-1">Presets:</span>
              {BRAND_PRESETS.map((preset) => {
                const active = validBrandHex.toUpperCase() === preset.hex;
                return (
                  <Button
                    key={preset.hex}
                    variant="secondary"
                    size="sm"
                    aria-label={`Select ${preset.label} (${preset.hex})`}
                    aria-pressed={active}
                    onClick={() => setOrg({ ...org, brand_color: preset.hex })}
                    className={cn(
                      'min-h-[36px] sm:min-h-[28px] px-2.5 gap-1.5 text-xs',
                      active && 'border-slate-900 ring-1 ring-slate-900'
                    )}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: preset.hex }}
                      aria-hidden="true"
                    />
                    <span>{preset.label}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" variant="primary" loading={savingOrg}>
              Save changes
            </Button>
          </div>
        </form>

        {/* Live Client Portal Preview */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-3">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-medium text-slate-500">Live client portal preview</p>
            <Link
              to={`/p/${primaryPortalToken ?? 'alder-meridian-fy26-9x2k'}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              Open live portal
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          <div className="surface-card bg-[#F7F8FA] overflow-hidden">
            <div className="h-1.5 w-full" style={{ backgroundColor: validBrandHex }} />
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <OrgLogo
                    name={org.name || 'Your Firm'}
                    logoUrl={org.logo_url}
                    brandColor={validBrandHex}
                    size="sm"
                  />
                  <span className="font-display text-sm font-semibold text-slate-900 truncate">
                    {org.name || 'Your Firm'}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 shrink-0">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Private portal
                </span>
              </div>

              <div className="space-y-2.5">
                <p className="font-display text-base font-semibold text-slate-900 leading-snug">
                  Documents for Meridian Logistics LLC — FY26 Corporate Tax Pack
                </p>
                <ProgressBar completed={3} total={5} brandColor={validBrandHex} />
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-900">
                  December Operating Bank Statement
                </p>
                <p className="text-[11px] text-slate-500">
                  Drop your file here or tap to browse
                </p>
                <div
                  className="mt-2 rounded-md py-1.5 text-center text-xs font-medium text-white"
                  style={{ backgroundColor: validBrandHex }}
                >
                  Submit document
                </div>
              </div>

              <p className="text-center text-[11px] text-slate-500 pt-1">
                Questions?{' '}
                <span className="font-medium underline" style={{ color: validBrandHex }}>
                  {org.contact_email || 'requests@yourfirm.com'}
                </span>
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Reminder Defaults */}
      <section className="max-w-3xl surface-card p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Reminder defaults</h2>
        <div className="mt-4">
          <Switch
            checked={org.reminder_pause_by_default}
            onChange={(checked) => void handleToggleReminderDefault(checked)}
            label="Pause reminders per client by default"
            description="When enabled, newly created clients and engagements start with automated reminders paused until you turn them on."
            className="w-full"
          />
        </div>
      </section>

      {/* Team Members */}
      <section className="max-w-3xl surface-card p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Team</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Invite reviewers and managers who can assign items, approve uploads, and follow up with clients.
          </p>
        </div>

        <ul className="divide-y divide-slate-100 border-y border-slate-200">
          {team.map((member) => (
            <li
              key={member.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">
                  {member.name}
                  {member.status === 'invited' && (
                    <span className="ml-2 text-xs font-normal text-slate-500">· Invited</span>
                  )}
                </p>
                <p className="text-xs text-slate-500 truncate">{member.email}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="w-32">
                  <Select
                    aria-label={`Role for ${member.name}`}
                    value={member.role}
                    onChange={(e) => void handleRoleChange(member, e.target.value as TeamRole)}
                    options={ROLE_OPTIONS}
                    className="min-h-[36px] py-1 text-xs"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${member.name}`}
                  onClick={() => setMemberToRemove(member)}
                  className="text-red-700 hover:bg-red-50 hover:text-red-800 px-2"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={handleInviteMember} className="space-y-3.5">
          <h3 className="text-sm font-medium text-slate-900">Invite a team member</h3>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
            <div className="sm:col-span-4">
              <Input
                label="Full name"
                placeholder="Jordan Ellis"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                error={inviteErrors.name}
              />
            </div>
            <div className="sm:col-span-5">
              <Input
                label="Work email"
                type="email"
                placeholder="jordan@alderreid.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                error={inviteErrors.email}
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                label="Role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as TeamRole)}
                options={ROLE_OPTIONS}
              />
            </div>
          </div>
          <Button type="submit" variant="secondary" loading={inviting}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Send invite
          </Button>
        </form>
      </section>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={() => void handleRemoveMember()}
        danger
        confirmLabel="Remove member"
        title="Remove team member?"
        description={`${memberToRemove?.name ?? 'This member'} will lose access to Outstanding immediately.`}
      />
    </div>
  );
}
