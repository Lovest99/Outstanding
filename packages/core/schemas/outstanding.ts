import { z } from 'zod';

export const RequestStatusSchema = z.enum([
  'requested',
  'uploaded',
  'in_review',
  'rejected',
  'complete',
]);
export type RequestStatus = z.infer<typeof RequestStatusSchema>;

export const REQUEST_STATUSES: RequestStatus[] = [
  'requested',
  'uploaded',
  'in_review',
  'rejected',
  'complete',
];

export const ClientStatusSchema = z.enum(['active', 'archived']);
export type ClientStatus = z.infer<typeof ClientStatusSchema>;

export const EngagementStatusSchema = z.enum(['active', 'in_review', 'completed', 'paused']);
export type EngagementStatus = z.infer<typeof EngagementStatusSchema>;

export const AcceptedFileTypeSchema = z.enum(['pdf', 'csv', 'xlsx', 'image', 'docx']);
export type AcceptedFileType = z.infer<typeof AcceptedFileTypeSchema>;

export const ACCEPTED_FILE_TYPE_OPTIONS: Array<{ value: AcceptedFileType; label: string; accept: string }> = [
  { value: 'pdf', label: 'PDF', accept: '.pdf,application/pdf' },
  { value: 'csv', label: 'CSV', accept: '.csv,text/csv' },
  { value: 'xlsx', label: 'Excel', accept: '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  { value: 'image', label: 'JPG / PNG', accept: 'image/jpeg,image/png,image/webp' },
  { value: 'docx', label: 'Word', accept: '.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
];

export const TeamRoleSchema = z.enum(['admin', 'manager', 'reviewer']);
export type TeamRole = z.infer<typeof TeamRoleSchema>;

export const TeamMemberSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  email: z.string().email(),
  role: TeamRoleSchema,
  invited_at: z.string(),
  status: z.enum(['active', 'invited']),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

export const OrgSettingsSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Organization name is required'),
  contact_email: z.string().email('Enter a valid contact email'),
  timezone: z.string().min(1),
  currency: z.string().min(3).max(3),
  brand_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Enter a valid 6-digit hex color (e.g. #1E3A5F)'),
  logo_url: z.string().nullable(),
  reminder_pause_by_default: z.boolean(),
  reminder_cadence_days: z.number().int().min(1).max(30),
});
export type OrgSettings = z.infer<typeof OrgSettingsSchema>;

export const HandshakePayloadSchema = z.object({
  ok: z.boolean(),
  api_version: z.string(),
  handshake_token: z.string(),
  expires_at: z.string(),
  server_time: z.string(),
  primary_portal_token: z.string().nullable(),
  persistence: z.object({
    driver: z.literal('file-json'),
    durable: z.boolean(),
  }),
  actor: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: TeamRoleSchema,
  }),
  org: OrgSettingsSchema,
});
export type HandshakePayload = z.infer<typeof HandshakePayloadSchema>;

export const AttachmentSchema = z.object({
  id: z.string(),
  request_item_id: z.string(),
  filename: z.string(),
  mime_type: z.string(),
  size_bytes: z.number().int().nonnegative(),
  uploaded_by: z.string(),
  uploaded_at: z.string(),
  data_url: z.string().optional(),
  note: z.string().max(500).optional(),
});
export type Attachment = z.infer<typeof AttachmentSchema>;

export const ItemNoteSchema = z.object({
  id: z.string(),
  request_item_id: z.string(),
  author: z.string(),
  body: z.string().min(1).max(1000),
  created_at: z.string(),
});
export type ItemNote = z.infer<typeof ItemNoteSchema>;

export const ItemHistoryEventSchema = z.object({
  id: z.string(),
  request_item_id: z.string(),
  summary: z.string(),
  actor: z.string(),
  created_at: z.string(),
});
export type ItemHistoryEvent = z.infer<typeof ItemHistoryEventSchema>;

export const RequestItemSchema = z.object({
  id: z.string(),
  engagement_id: z.string(),
  client_id: z.string(),
  client_name: z.string(),
  engagement_name: z.string(),
  label: z.string().min(1),
  description: z.string(),
  required: z.boolean(),
  accepted_types: z.array(AcceptedFileTypeSchema),
  status: RequestStatusSchema,
  due_at: z.string(),
  upload_count: z.number().int().nonnegative(),
  rejection_reason: z.string().nullable(),
  assignee_id: z.string().nullable(),
  assignee_name: z.string().nullable(),
  completed_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  attachments: z.array(AttachmentSchema).optional(),
  notes: z.array(ItemNoteSchema).optional(),
  history: z.array(ItemHistoryEventSchema).optional(),
});
export type RequestItem = z.infer<typeof RequestItemSchema>;

export const EngagementSchema = z.object({
  id: z.string(),
  client_id: z.string(),
  client_name: z.string(),
  name: z.string().min(1),
  type: z.string().min(1),
  period: z.string().min(1),
  status: EngagementStatusSchema,
  reminders_paused: z.boolean(),
  public_token: z.string(),
  token_expires_at: z.string(),
  last_used_at: z.string().nullable(),
  total_items: z.number().int().nonnegative(),
  completed_items: z.number().int().nonnegative(),
  outstanding_items: z.number().int().nonnegative(),
  created_at: z.string(),
  items: z.array(RequestItemSchema).optional(),
});
export type Engagement = z.infer<typeof EngagementSchema>;

export const ClientSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Client name is required'),
  contact_name: z.string().min(1, 'Contact name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().optional().default(''),
  status: ClientStatusSchema,
  reminders_paused: z.boolean(),
  outstanding_count: z.number().int().nonnegative(),
  engagements_count: z.number().int().nonnegative(),
  primary_upload_token: z.string().nullable(),
  created_at: z.string(),
});
export type Client = z.infer<typeof ClientSchema>;

export const TemplateItemSchema = z.object({
  id: z.string(),
  label: z.string().min(1, 'Item label is required'),
  description: z.string().default(''),
  required: z.boolean().default(true),
  accepted_types: z.array(AcceptedFileTypeSchema).min(1),
  due_offset_days: z.number().int().min(0).max(365),
  position: z.number().int().nonnegative(),
});
export type TemplateItem = z.infer<typeof TemplateItemSchema>;

export const TemplateSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Template name is required'),
  type: z.string().min(1, 'Engagement type is required'),
  description: z.string().default(''),
  item_count: z.number().int().nonnegative(),
  updated_at: z.string(),
  items: z.array(TemplateItemSchema),
});
export type Template = z.infer<typeof TemplateSchema>;

export const BillingCadenceSchema = z.enum(['monthly', 'quarterly', 'annual']);
export type BillingCadence = z.infer<typeof BillingCadenceSchema>;

export const RetainerStatusSchema = z.enum([
  'upcoming',
  'due',
  'overdue',
  'reminded',
  'paid',
  'paused',
]);
export type RetainerStatus = z.infer<typeof RetainerStatusSchema>;

export const RetainerSchema = z.object({
  id: z.string(),
  client_id: z.string(),
  client_name: z.string(),
  client_contact_name: z.string(),
  client_email: z.string(),
  client_phone: z.string().optional().default(''),
  title: z.string().min(1),
  cadence: BillingCadenceSchema,
  amount_cents: z.number().int().nonnegative(),
  currency: z.string().min(3).max(3),
  next_due_at: z.string(),
  status: RetainerStatusSchema,
  reminders_paused: z.boolean(),
  auto_remind_days_before: z.number().int().min(0).max(30),
  last_reminded_at: z.string().nullable(),
  last_paid_at: z.string().nullable(),
  reminder_count: z.number().int().nonnegative(),
  invoice_note: z.string().optional().default(''),
  created_at: z.string(),
});
export type Retainer = z.infer<typeof RetainerSchema>;

export const RetainerSummarySchema = z.object({
  monthly_recurring_cents: z.number().int().nonnegative(),
  due_or_overdue_cents: z.number().int().nonnegative(),
  overdue_count: z.number().int().nonnegative(),
  due_soon_count: z.number().int().nonnegative(),
  active_count: z.number().int().nonnegative(),
});
export type RetainerSummary = z.infer<typeof RetainerSummarySchema>;

export const CreateRetainerInputSchema = z.object({
  client_id: z.string().min(1, 'Select a client'),
  title: z.string().min(1, 'Enter a retainer or fee description'),
  cadence: BillingCadenceSchema,
  amount_cents: z.number().int().positive('Enter an amount greater than zero'),
  next_due_at: z.string().min(1, 'Select the next billing due date'),
  auto_remind_days_before: z.number().int().min(0).max(30).optional().default(3),
  invoice_note: z.string().max(300).optional().default(''),
  reminders_paused: z.boolean().optional().default(false),
});
export type CreateRetainerInput = z.infer<typeof CreateRetainerInputSchema>;

export const AuditLogEntrySchema = z.object({
  id: z.string(),
  client_id: z.string().nullable(),
  engagement_id: z.string().nullable(),
  actor: z.string(),
  action: z.string(),
  target: z.string(),
  humanized: z.string(),
  created_at: z.string(),
});
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

export const DashboardSummarySchema = z.object({
  stats: z.object({
    outstanding_items: z.number().int().nonnegative(),
    outstanding_trend_7d: z.number().int(),
    clients_needing_attention: z.number().int().nonnegative(),
    uploads_this_week: z.number().int().nonnegative(),
    uploads_trend_7d: z.number().int(),
    monthly_recurring_cents: z.number().int().nonnegative().optional().default(0),
    retainers_needing_reminder: z.number().int().nonnegative().optional().default(0),
    due_retainer_cents: z.number().int().nonnegative().optional().default(0),
  }),
  has_engagements: z.boolean(),
  needs_attention: z.array(RequestItemSchema),
  retainer_alerts: z.array(RetainerSchema).optional().default([]),
  recent_activity: z.array(AuditLogEntrySchema),
});
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;

export const ClientDetailSchema = z.object({
  client: ClientSchema,
  engagements: z.array(EngagementSchema),
  retainers: z.array(RetainerSchema).optional().default([]),
  activity: z.array(AuditLogEntrySchema),
});
export type ClientDetail = z.infer<typeof ClientDetailSchema>;

export const ReportsDataSchema = z.object({
  avg_days_by_client: z.array(
    z.object({
      client_id: z.string(),
      client_name: z.string(),
      avg_days_to_complete: z.number(),
      completed_count: z.number().int().nonnegative(),
    })
  ),
  clients_by_outstanding: z.array(
    z.object({
      client_id: z.string(),
      client_name: z.string(),
      active_engagements: z.number().int().nonnegative(),
      outstanding_count: z.number().int().nonnegative(),
      overdue_count: z.number().int().nonnegative(),
      avg_days_to_complete: z.number(),
      completion_rate: z.number(),
      monthly_recurring_cents: z.number().int().nonnegative().optional().default(0),
    })
  ),
  recurring_revenue: RetainerSummarySchema.optional(),
});
export type ReportsData = z.infer<typeof ReportsDataSchema>;

export const PublicPortalPayloadSchema = z.object({
  org: z.object({
    name: z.string(),
    contact_email: z.string().email(),
    brand_color: z.string(),
    logo_url: z.string().nullable(),
  }),
  expired: z.boolean(),
  invalid: z.boolean().optional(),
  token: z.string(),
  client: z
    .object({
      id: z.string(),
      name: z.string(),
      contact_name: z.string(),
      email: z.string(),
    })
    .nullable(),
  engagement: z
    .object({
      id: z.string(),
      name: z.string(),
      type: z.string(),
      period: z.string(),
      last_used_at: z.string().nullable(),
    })
    .nullable(),
  items: z.array(RequestItemSchema),
  portal_session_token: z.string().optional(),
});
export type PublicPortalPayload = z.infer<typeof PublicPortalPayloadSchema>;

export const CsvConflictStrategySchema = z.enum(['skip', 'overwrite', 'create_new']);
export type CsvConflictStrategy = z.infer<typeof CsvConflictStrategySchema>;

export const CsvImportRowPayloadSchema = z.object({
  name: z.string().min(1),
  contact_name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional().default(''),
  strategy: CsvConflictStrategySchema.default('create_new'),
});
export type CsvImportRowPayload = z.infer<typeof CsvImportRowPayloadSchema>;

export const CreateClientInputSchema = z.object({
  name: z.string().min(1, 'Enter a client or company name'),
  contact_name: z.string().min(1, 'Enter the primary contact name'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().optional().default(''),
});
export type CreateClientInput = z.infer<typeof CreateClientInputSchema>;

export const CreateEngagementInputSchema = z.object({
  client_id: z.string().min(1, 'Select a client'),
  name: z.string().min(1, 'Enter an engagement name'),
  type: z.string().min(1, 'Enter an engagement type'),
  period: z.string().min(1, 'Enter a reporting period'),
  template_id: z.string().optional(),
});
export type CreateEngagementInput = z.infer<typeof CreateEngagementInputSchema>;

export const PublicUploadInputSchema = z.object({
  token: z.string().min(1),
  request_item_id: z.string().min(1),
  filename: z.string().min(1).max(200),
  mime_type: z.string().min(1).max(120),
  size_bytes: z.number().int().positive().max(15 * 1024 * 1024),
  data_url: z.string().min(1),
  note: z.string().max(500).optional(),
});
export type PublicUploadInput = z.infer<typeof PublicUploadInputSchema>;
