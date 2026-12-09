import {
  type AcceptedFileType,
  type AuditLogEntry,
  type BillingCadence,
  type Client,
  type ClientDetail,
  type ClientStatus,
  type CreateClientInput,
  type CreateEngagementInput,
  type CreateRetainerInput,
  type CsvImportRowPayload,
  type DashboardSummary,
  type Engagement,
  type EngagementStatus,
  type HandshakePayload,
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

const API_CLIENT_VERSION = '2026-12-01';
const HANDSHAKE_REFRESH_BUFFER_MS = 60_000;

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    details?: Record<string, string>,
    code?: string
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

// Handshake tokens live strictly in JS module memory (never localStorage/sessionStorage).
let handshakeToken: string | null = null;
let handshakeExpiresAtMs = 0;
let cachedHandshake: HandshakePayload | null = null;
let inFlightHandshake: Promise<HandshakePayload> | null = null;
const portalSessionTokens = new Map<string, string>();

function makeRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function performHandshake(force = false): Promise<HandshakePayload> {
  if (
    !force &&
    handshakeToken &&
    cachedHandshake &&
    Date.now() < handshakeExpiresAtMs - HANDSHAKE_REFRESH_BUFFER_MS
  ) {
    return cachedHandshake;
  }

  if (inFlightHandshake && !force) {
    return inFlightHandshake;
  }

  const run = (async () => {
    const response = await fetch('/api/handshake', {
      method: 'GET',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'OutstandingClient',
        'X-Client-Version': API_CLIENT_VERSION,
        'X-Request-Id': makeRequestId(),
      },
    });

    if (!response.ok) {
      throw new ApiError('Unable to establish workspace handshake with server.', response.status);
    }

    const payload = (await response.json()) as HandshakePayload;
    handshakeToken = payload.handshake_token;
    const parsedExpiry = new Date(payload.expires_at).getTime();
    handshakeExpiresAtMs = Number.isNaN(parsedExpiry)
      ? Date.now() + 15 * 60 * 1000
      : parsedExpiry;
    cachedHandshake = payload;
    return payload;
  })();

  inFlightHandshake = run;
  try {
    return await run;
  } finally {
    if (inFlightHandshake === run) {
      inFlightHandshake = null;
    }
  }
}

async function ensureHandshakeToken(): Promise<string> {
  if (
    handshakeToken &&
    Date.now() < handshakeExpiresAtMs - HANDSHAKE_REFRESH_BUFFER_MS
  ) {
    return handshakeToken;
  }
  const payload = await performHandshake(true);
  return payload.handshake_token;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let message = 'Something went wrong. Please try again.';
  let details: Record<string, string> | undefined;
  let code: string | undefined;
  try {
    const payload = await response.json();
    if (typeof payload?.error === 'string') {
      message = payload.error;
    }
    if (typeof payload?.code === 'string') {
      code = payload.code;
    }
    if (payload?.details && typeof payload.details === 'object') {
      details = payload.details;
    }
  } catch {
    // Ignore JSON parse errors for non-JSON responses
  }
  return new ApiError(message, response.status, details, code);
}

async function request<T>(
  path: string,
  init?: RequestInit,
  canRetryHandshake = true
): Promise<T> {
  const isApiRoute = path.startsWith('/api/');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'OutstandingClient',
    'X-Client-Version': API_CLIENT_VERSION,
    'X-Request-Id': makeRequestId(),
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (isApiRoute) {
    headers['X-Handshake-Token'] = await ensureHandshakeToken();
  }

  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers,
  });

  if (!response.ok) {
    const apiErr = await parseErrorResponse(response);
    if (
      isApiRoute &&
      canRetryHandshake &&
      response.status === 401 &&
      (apiErr.code === 'HANDSHAKE_REQUIRED' || apiErr.code === 'HANDSHAKE_EXPIRED')
    ) {
      handshakeToken = null;
      await performHandshake(true);
      return request<T>(path, init, false);
    }
    throw apiErr;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

async function downloadAuthenticatedFile(
  path: string,
  fallbackFilename: string,
  canRetryHandshake = true
): Promise<void> {
  const token = await ensureHandshakeToken();
  const response = await fetch(path, {
    method: 'GET',
    credentials: 'same-origin',
    headers: {
      'X-Requested-With': 'OutstandingClient',
      'X-Client-Version': API_CLIENT_VERSION,
      'X-Request-Id': makeRequestId(),
      'X-Handshake-Token': token,
    },
  });

  if (!response.ok) {
    const apiErr = await parseErrorResponse(response);
    if (
      canRetryHandshake &&
      response.status === 401 &&
      (apiErr.code === 'HANDSHAKE_REQUIRED' || apiErr.code === 'HANDSHAKE_EXPIRED')
    ) {
      handshakeToken = null;
      await performHandshake(true);
      return downloadAuthenticatedFile(path, fallbackFilename, false);
    }
    throw apiErr;
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

async function ensurePortalHandshakeToken(portalToken: string): Promise<string | undefined> {
  const existing = portalSessionTokens.get(portalToken);
  if (existing) return existing;
  const payload = await request<PublicPortalPayload>(
    `/public/portal/${encodeURIComponent(portalToken)}`
  );
  if (payload.portal_session_token) {
    portalSessionTokens.set(portalToken, payload.portal_session_token);
    return payload.portal_session_token;
  }
  return undefined;
}

export const outstandingApi = {
  // Handshake / Bootstrap
  handshake(force = false): Promise<HandshakePayload> {
    return performHandshake(force);
  },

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

  updateClient(
    id: string,
    input: Partial<{
      name: string;
      contact_name: string;
      email: string;
      phone: string;
      status: ClientStatus;
      reminders_paused: boolean;
    }>
  ): Promise<Client> {
    return request<Client>(`/api/clients/${encodeURIComponent(id)}`, {
      method: 'PATCH',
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

  updateEngagement(
    id: string,
    input: Partial<{
      name: string;
      type: string;
      period: string;
      status: EngagementStatus;
    }>
  ): Promise<Engagement> {
    return request<Engagement>(`/api/engagements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  rotateEngagementLink(id: string): Promise<Engagement> {
    return request<Engagement>(`/api/engagements/${encodeURIComponent(id)}/rotate-link`, {
      method: 'POST',
    });
  },

  addEngagementItem(
    engagementId: string,
    input: {
      label: string;
      description?: string;
      required?: boolean;
      accepted_types?: AcceptedFileType[];
      due_offset_days?: number;
    }
  ): Promise<Engagement> {
    return request<Engagement>(`/api/engagements/${encodeURIComponent(engagementId)}/items`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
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

  downloadEngagementExport(engagementId: string, format: 'csv' | 'json'): Promise<void> {
    return downloadAuthenticatedFile(
      `/api/engagements/${encodeURIComponent(engagementId)}/export?format=${encodeURIComponent(format)}`,
      `engagement-${engagementId}.${format}`
    );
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

  downloadOrgExport(format: 'csv' | 'json'): Promise<void> {
    return downloadAuthenticatedFile(
      `/api/reports/org/export?format=${encodeURIComponent(format)}`,
      `outstanding-org-report.${format}`
    );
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
  async getPublicPortal(token: string): Promise<PublicPortalPayload> {
    const payload = await request<PublicPortalPayload>(
      `/public/portal/${encodeURIComponent(token)}`
    );
    if (payload.portal_session_token) {
      portalSessionTokens.set(token, payload.portal_session_token);
    }
    return payload;
  },

  async publicUpload(
    input: PublicUploadInput,
    canRetryPortalHandshake = true
  ): Promise<{ item: RequestItem }> {
    const portalSessionToken = await ensurePortalHandshakeToken(input.token);
    try {
      return await request<{ item: RequestItem }>('/public/upload', {
        method: 'POST',
        headers: portalSessionToken
          ? { 'X-Portal-Handshake': portalSessionToken }
          : undefined,
        body: JSON.stringify(input),
      });
    } catch (err) {
      if (
        canRetryPortalHandshake &&
        err instanceof ApiError &&
        err.status === 401 &&
        err.code === 'PORTAL_HANDSHAKE_REQUIRED'
      ) {
        portalSessionTokens.delete(input.token);
        await this.getPublicPortal(input.token);
        return this.publicUpload(input, false);
      }
      throw err;
    }
  },

  async requestNewPublicLink(
    token: string,
    email?: string,
    canRetryPortalHandshake = true
  ): Promise<{ ok: boolean; message: string }> {
    const portalSessionToken = portalSessionTokens.get(token);
    try {
      return await request('/public/request-link', {
        method: 'POST',
        headers: portalSessionToken
          ? { 'X-Portal-Handshake': portalSessionToken }
          : undefined,
        body: JSON.stringify({ token, email }),
      });
    } catch (err) {
      if (
        canRetryPortalHandshake &&
        err instanceof ApiError &&
        err.status === 401 &&
        err.code === 'PORTAL_HANDSHAKE_REQUIRED'
      ) {
        portalSessionTokens.delete(token);
        await this.getPublicPortal(token);
        return this.requestNewPublicLink(token, email, false);
      }
      throw err;
    }
  },
};
