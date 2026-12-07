import {
  type AuditLogEntry,
  type BillingCadence,
  type Client,
  type ClientDetail,
  type CreateClientInput,
  type CreateEngagementInput,
  type CreateRetainerInput,
  type CsvImportRowPayload,
  type DashboardSummary,
  type Engagement,
  type ItemNote,
  type OrgSettings,
  type PublicPortalPayload,
  type PublicUploadInput,
  type ReportsData,
  type RequestItem,
  type RequestStatus,
  type Retainer,
  type RetainerSummary,
  type TeamMember,
  type TeamRole,
  type Template,
  type TemplateItem,
} from '../schemas/outstanding';

export class ApiError extends Error {
  status: number;
  details?: Record<string, string>;

  constructor(message: string, status: number, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = 'Something went wrong. Please try again.';
    let details: Record<string, string> | undefined;
    try {
      const payload = await response.json();
      if (typeof payload?.error === 'string') {
        message = payload.error;
      }
      if (payload?.details && typeof payload.details === 'object') {
        details = payload.details;
      }
    } catch {
      // Ignore JSON parse errors for non-JSON responses
    }
    throw new ApiError(message, response.status, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const outstandingApi = {
  // Dashboard
  getDashboard(): Promise<DashboardSummary> {
    return request<DashboardSummary>('/api/dashboard');
  },

  // Clients
  getClients(params?: { search?: string; status?: string; has_outstanding?: boolean }): Promise<Client[]> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.has_outstanding) query.set('has_outstanding', 'true');
    const qs = query.toString();
    return request<Client[]>(`/api/clients${qs ? `?${qs}` : ''}`);
  },

  getClient(id: string): Promise<ClientDetail> {
    return request<ClientDetail>(`/api/clients/${encodeURIComponent(id)}`);
  },

  createClient(input: CreateClientInput): Promise<Client> {
    return request<Client>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  importClientsCsv(rows: CsvImportRowPayload[]): Promise<{
    created: number;
    updated: number;
    skipped: number;
    clients: Client[];
  }> {
    return request('/api/clients/import', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
  },

  // Engagements
  getEngagements(params?: { search?: string; status?: string; client_id?: string }): Promise<Engagement[]> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.client_id && params.client_id !== 'all') query.set('client_id', params.client_id);
    const qs = query.toString();
    return request<Engagement[]>(`/api/engagements${qs ? `?${qs}` : ''}`);
  },

  createEngagement(input: CreateEngagementInput): Promise<Engagement> {
    return request<Engagement>('/api/engagements', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getEngagement(id: string): Promise<Engagement> {
    return request<Engagement>(`/api/engagements/${encodeURIComponent(id)}`);
  },

  applyTemplateToEngagement(engagementId: string, templateId: string): Promise<Engagement> {
    return request<Engagement>(`/api/engagements/${encodeURIComponent(engagementId)}/apply-template`, {
      method: 'POST',
      body: JSON.stringify({ template_id: templateId }),
    });
  },

  sendEngagementReminder(engagementId: string): Promise<{ sent_at: string; audit: AuditLogEntry }> {
    return request(`/api/engagements/${encodeURIComponent(engagementId)}/remind`, {
      method: 'POST',
    });
  },

  toggleEngagementReminders(engagementId: string, paused: boolean): Promise<Engagement> {
    return request<Engagement>(`/api/engagements/${encodeURIComponent(engagementId)}/reminders`, {
      method: 'PATCH',
      body: JSON.stringify({ paused }),
    });
  },

  // Requests / Checklist items
  getRequests(params?: { client_id?: string; status?: string; due_range?: string }): Promise<RequestItem[]> {
    const query = new URLSearchParams();
    if (params?.client_id && params.client_id !== 'all') query.set('client_id', params.client_id);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.due_range && params.due_range !== 'all') query.set('due_range', params.due_range);
    const qs = query.toString();
    return request<RequestItem[]>(`/api/requests${qs ? `?${qs}` : ''}`);
  },

  getRequestItem(id: string): Promise<RequestItem> {
    return request<RequestItem>(`/api/requests/${encodeURIComponent(id)}`);
  },

  updateRequestStatus(
    id: string,
    status: RequestStatus,
    rejectionReason?: string | null
  ): Promise<RequestItem> {
    return request<RequestItem>(`/api/requests/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, rejection_reason: rejectionReason ?? null }),
    });
  },

  remindRequestItem(id: string): Promise<{ sent_at: string; item: RequestItem }> {
    return request(`/api/requests/${encodeURIComponent(id)}/remind`, {
      method: 'POST',
    });
  },

  reassignRequestItem(id: string, assigneeId: string | null): Promise<RequestItem> {
    return request<RequestItem>(`/api/requests/${encodeURIComponent(id)}/reassign`, {
      method: 'PATCH',
      body: JSON.stringify({ assignee_id: assigneeId }),
    });
  },

  addItemNote(id: string, body: string): Promise<ItemNote> {
    return request<ItemNote>(`/api/requests/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },

  bulkUpdateRequests(payload: {
    item_ids: string[];
    action: 'remind' | 'complete' | 'reassign';
    assignee_id?: string | null;
  }): Promise<{ updated: RequestItem[] }> {
    return request('/api/requests/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Templates
  getTemplates(): Promise<Template[]> {
    return request<Template[]>('/api/templates');
  },

  getTemplate(id: string): Promise<Template> {
    return request<Template>(`/api/templates/${encodeURIComponent(id)}`);
  },

  createTemplate(input: { name: string; type: string; description?: string }): Promise<Template> {
    return request<Template>('/api/templates', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateTemplate(
    id: string,
    input: { name: string; type: string; description?: string; items: TemplateItem[] }
  ): Promise<Template> {
    return request<Template>(`/api/templates/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  deleteTemplate(id: string): Promise<void> {
    return request<void>(`/api/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Recurring Revenue Retainers
  getRetainers(params?: {
    search?: string;
    status?: string;
    client_id?: string;
  }): Promise<{ retainers: Retainer[]; summary: RetainerSummary }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.client_id && params.client_id !== 'all') query.set('client_id', params.client_id);
    const qs = query.toString();
    return request<{ retainers: Retainer[]; summary: RetainerSummary }>(
      `/api/retainers${qs ? `?${qs}` : ''}`
    );
  },

  createRetainer(input: CreateRetainerInput): Promise<Retainer> {
    return request<Retainer>('/api/retainers', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateRetainer(
    id: string,
    input: Partial<{
      title: string;
      cadence: BillingCadence;
      amount_cents: number;
      next_due_at: string;
      reminders_paused: boolean;
      auto_remind_days_before: number;
      invoice_note: string;
    }>
  ): Promise<Retainer> {
    return request<Retainer>(`/api/retainers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  remindRetainer(id: string): Promise<{ sent_at: string; retainer: Retainer; audit: AuditLogEntry }> {
    return request(`/api/retainers/${encodeURIComponent(id)}/remind`, {
      method: 'POST',
    });
  },

  markRetainerPaid(id: string): Promise<{ retainer: Retainer; audit: AuditLogEntry }> {
    return request(`/api/retainers/${encodeURIComponent(id)}/mark-paid`, {
      method: 'POST',
    });
  },

  bulkUpdateRetainers(payload: {
    retainer_ids: string[];
    action: 'remind' | 'pause' | 'resume';
  }): Promise<{ updated: Retainer[] }> {
    return request('/api/retainers/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteRetainer(id: string): Promise<void> {
    return request<void>(`/api/retainers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // Reports
  getReports(): Promise<ReportsData> {
    return request<ReportsData>('/api/reports');
  },

  getExportUrl(format: 'csv' | 'json'): string {
    return `/api/reports/org/export?format=${encodeURIComponent(format)}`;
  },

  // Settings & Team
  getSettings(): Promise<{ org: OrgSettings; team: TeamMember[] }> {
    return request('/api/settings');
  },

  updateOrgSettings(input: Partial<OrgSettings>): Promise<OrgSettings> {
    return request<OrgSettings>('/api/settings/org', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  inviteTeamMember(input: { name: string; email: string; role: TeamRole }): Promise<TeamMember> {
    return request<TeamMember>('/api/settings/team', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateTeamMemberRole(memberId: string, role: TeamRole): Promise<TeamMember> {
    return request<TeamMember>(`/api/settings/team/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  removeTeamMember(memberId: string): Promise<void> {
    return request<void>(`/api/settings/team/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    });
  },

  // Public Client Portal
  getPublicPortal(token: string): Promise<PublicPortalPayload> {
    return request<PublicPortalPayload>(`/public/portal/${encodeURIComponent(token)}`);
  },

  publicUpload(input: PublicUploadInput): Promise<{ item: RequestItem }> {
    return request<{ item: RequestItem }>('/public/upload', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  requestNewPublicLink(token: string, email?: string): Promise<{ ok: boolean; message: string }> {
    return request('/public/request-link', {
      method: 'POST',
      body: JSON.stringify({ token, email }),
    });
  },
};
