import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, ExternalLink, Plus, Search, Send, Upload } from 'lucide-react';
import type { Client } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import {
  Button,
  Checkbox,
  EmptyState,
  Input,
  Modal,
  SegmentedControl,
  Select,
  StatusPill,
  TableRowSkeleton,
  useToast,
} from '@/packages/ui';
import { ImportCsvModal } from '@/src/components/ImportCsvModal';
import { ShareLinkDialog } from '@/src/components/ShareLinkDialog';

type ClientSortKey = 'outstanding_desc' | 'name_asc' | 'engagements_desc';

function getClientInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter((p) => /[A-Za-z0-9]/.test(p))
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'CL'
  );
}

export function ClientsPage() {
  const { pushToast } = useToast();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [onlyOutstanding, setOnlyOutstanding] = useState(false);
  const [sortBy, setSortBy] = useState<ClientSortKey>('outstanding_desc');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [shareClient, setShareClient] = useState<Client | null>(null);

  // New client form state
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const loadClients = useCallback(async () => {
    try {
      const list = await outstandingApi.getClients({
        search: search.trim() || undefined,
        status: statusFilter,
        has_outstanding: onlyOutstanding,
      });
      setClients(list);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not load clients',
        description: err instanceof Error ? err.message : 'Try refreshing the page.',
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, onlyOutstanding, pushToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadClients();
    }, 140);
    return () => window.clearTimeout(timer);
  }, [loadClients]);

  const sortedClients = useMemo(() => {
    const copy = [...clients];
    if (sortBy === 'name_asc') {
      copy.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'engagements_desc') {
      copy.sort((a, b) => b.engagements_count - a.engagements_count || a.name.localeCompare(b.name));
    } else {
      copy.sort((a, b) => b.outstanding_count - a.outstanding_count || a.name.localeCompare(b.name));
    }
    return copy;
  }, [clients, sortBy]);

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Enter the client company or individual name.';
    if (!contactName.trim()) errs.contactName = 'Enter the main contact’s name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address so you can send upload links.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setCreating(true);
    try {
      const created = await outstandingApi.createClient({
        name: name.trim(),
        contact_name: contactName.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      setClients((prev) => [created, ...prev]);
      setName('');
      setContactName('');
      setEmail('');
      setPhone('');
      setAddModalOpen(false);
      pushToast({
        tone: 'success',
        title: `Added ${created.name}`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not add client',
        description: err instanceof Error ? err.message : 'Check the form fields and try again.',
      });
    } finally {
      setCreating(false);
    }
  };

  const hasActiveFilters = Boolean(search.trim() || statusFilter !== 'all' || onlyOutstanding);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
            Clients
          </h1>
          <p className="mt-1 text-base sm:text-sm text-slate-600">
            Manage client records, outstanding item counts, and private upload links.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
          <Button variant="secondary" onClick={() => setCsvModalOpen(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import CSV
          </Button>
          <Button variant="primary" onClick={() => setAddModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add client
          </Button>
        </div>
      </div>

      {/* Filters & Sort Toolbar */}
      <div className="surface-card rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex-1">
            <Input
              aria-label="Search clients"
              placeholder="Search by client name, contact, or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
            <SegmentedControl
              ariaLabel="Filter by client status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
            <Checkbox
              checked={onlyOutstanding}
              onChange={setOnlyOutstanding}
              label="Has outstanding"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="surface-card rounded-xl overflow-hidden">
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
        </div>
      ) : sortedClients.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            title="No clients match these filters"
            description="Try clearing your search or status filter to view all clients."
            ctaLabel="Reset filters"
            onCtaClick={() => {
              setSearch('');
              setStatusFilter('all');
              setOnlyOutstanding(false);
            }}
          />
        ) : (
          <EmptyState
            title="No clients yet — import a CSV or add your first client"
            description="Bring in your client list from a spreadsheet or create your first client profile manually."
            ctaLabel="Import CSV"
            onCtaClick={() => setCsvModalOpen(true)}
            secondaryAction={
              <Button variant="secondary" onClick={() => setAddModalOpen(true)}>
                Add first client
              </Button>
            }
          />
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 px-0.5">
            <span className="font-mono tabular-nums">
              Showing {sortedClients.length} {sortedClients.length === 1 ? 'client' : 'clients'}
            </span>
            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <div className="w-44">
                <Select
                  aria-label="Sort clients"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as ClientSortKey)}
                  options={[
                    { value: 'outstanding_desc', label: 'Most outstanding' },
                    { value: 'name_asc', label: 'Client name (A–Z)' },
                    { value: 'engagements_desc', label: 'Most engagements' },
                  ]}
                  className="min-h-[34px] py-1 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block surface-card rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/85 bg-[#F7F8FA] text-xs font-medium text-slate-600">
                  <th
                    className="px-5 py-3"
                    aria-sort={sortBy === 'name_asc' ? 'ascending' : 'none'}
                  >
                    Client
                  </th>
                  <th className="px-5 py-3">Primary contact</th>
                  <th
                    className="px-5 py-3 text-right"
                    aria-sort={sortBy === 'engagements_desc' ? 'descending' : 'none'}
                  >
                    Engagements
                  </th>
                  <th
                    className="px-5 py-3 text-right"
                    aria-sort={sortBy === 'outstanding_desc' ? 'descending' : 'none'}
                  >
                    Outstanding
                  </th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sortedClients.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/app/clients/${client.id}`}
                        className="group inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#F7F8FA] font-display text-xs font-semibold text-slate-700 group-hover:border-slate-300 group-hover:bg-white transition-colors"
                        >
                          {getClientInitials(client.name)}
                        </span>
                        <span className="font-medium text-slate-900 group-hover:text-[#1E3A5F] group-hover:underline">
                          {client.name}
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-800">{client.contact_name}</p>
                      <p className="text-xs text-slate-500">{client.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {client.engagements_count}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                      <span
                        className={
                          client.outstanding_count > 0
                            ? 'font-semibold text-slate-900'
                            : 'text-slate-400'
                        }
                      >
                        {client.outstanding_count}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill status={client.status} kind="client" />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {client.primary_upload_token && (
                          <Link
                            to={`/p/${client.primary_upload_token}`}
                            aria-label={`Open client portal for ${client.name}`}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-lg px-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setShareClient(client)}
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          Send upload link
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (375px optimized) */}
          <div className="md:hidden space-y-3">
            {sortedClients.map((client) => (
              <div
                key={client.id}
                className="surface-card rounded-xl p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#F7F8FA] font-display text-xs font-semibold text-slate-700"
                    >
                      {getClientInitials(client.name)}
                    </span>
                    <div className="min-w-0">
                      <Link
                        to={`/app/clients/${client.id}`}
                        className="text-base font-semibold text-slate-900 hover:text-[#1E3A5F] hover:underline block truncate"
                      >
                        {client.name}
                      </Link>
                      <p className="mt-0.5 text-sm text-slate-600">{client.contact_name}</p>
                      <p className="text-sm text-slate-500 truncate">{client.email}</p>
                    </div>
                  </div>
                  <StatusPill status={client.status} kind="client" />
                </div>

                <div className="flex items-center gap-4 text-sm text-slate-600 font-mono tabular-nums pt-2.5 border-t border-slate-100">
                  <span>{client.outstanding_count} outstanding</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>{client.engagements_count} engagements</span>
                </div>

                <div className={client.primary_upload_token ? 'grid grid-cols-2 gap-2' : ''}>
                  {client.primary_upload_token && (
                    <Link
                      to={`/p/${client.primary_upload_token}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                    >
                      <ExternalLink className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      Open portal
                    </Link>
                  )}
                  <Button
                    variant="secondary"
                    fullWidth={!client.primary_upload_token}
                    onClick={() => setShareClient(client)}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Send link
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add Client Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add client"
        description="Create a client profile for engagements and upload links."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddModalOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" form="add-client-form" variant="primary" loading={creating}>
              Save client
            </Button>
          </>
        }
      >
        <form id="add-client-form" onSubmit={handleCreateClient} className="space-y-2.5">
          <Input
            label="Client name"
            placeholder="e.g. Meridian Logistics LLC"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={formErrors.name}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              label="Primary contact"
              placeholder="e.g. Claire Vance"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              error={formErrors.contactName}
            />
            <Input
              label="Phone (optional)"
              type="tel"
              placeholder="+1 415 555 0142"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <Input
            label="Email address"
            type="email"
            placeholder="claire@meridianlogistics.co"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={formErrors.email}
          />
        </form>
      </Modal>

      {/* Import CSV Modal */}
      <ImportCsvModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        existingClients={clients}
        onImported={() => void loadClients()}
      />

      {/* Share Link Dialog */}
      <ShareLinkDialog
        open={Boolean(shareClient)}
        onClose={() => setShareClient(null)}
        clientName={shareClient?.name ?? ''}
        contactEmail={shareClient?.email}
        contactPhone={shareClient?.phone}
        token={shareClient?.primary_upload_token ?? null}
      />
    </div>
  );
}
