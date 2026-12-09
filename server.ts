import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  AcceptedFileTypeSchema,
  BillingCadenceSchema,
  ClientStatusSchema,
  CreateClientInputSchema,
  CreateEngagementInputSchema,
  CreateRetainerInputSchema,
  CsvImportRowPayloadSchema,
  EngagementStatusSchema,
  OrgSettingsSchema,
  PublicUploadInputSchema,
  RequestStatusSchema,
  TeamRoleSchema,
  TemplateItemSchema,
  type Attachment,
  type AuditLogEntry,
  type BillingCadence,
  type Client,
  type Engagement,
  type ItemHistoryEvent,
  type ItemNote,
  type OrgSettings,
  type RequestItem,
  type RequestStatus,
  type Retainer,
  type RetainerStatus,
  type RetainerSummary,
  type TeamMember,
  type Template,
} from './packages/core/schemas/outstanding';
import {
  API_VERSION,
  signPortalHandshake,
  signWorkspaceHandshake,
  verifyPortalHandshake,
  verifyRequestOriginAndHeader,
  verifyWorkspaceHandshake,
  type WorkspaceActor,
} from './packages/core/server/handshake';
import {
  loadPersistedStore,
  persistStoreSnapshot,
  type PersistedClientRecord,
  type PersistedEngagementRecord,
  type PersistedRetainerRecord,
  type PersistedStoreSnapshot,
} from './packages/core/server/persistence';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NOW = new Date('2026-12-02T14:30:00.000Z').getTime();
const daysOffset = (days: number) => new Date(NOW + days * 24 * 60 * 60 * 1000).toISOString();
const daysFromLiveNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
const hoursAgo = (hours: number) => new Date(NOW - hours * 60 * 60 * 1000).toISOString();
const liveHoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

function sanitizeFilename(raw: string): string {
  const base = raw.split(/[/\\]/).pop() ?? 'document';
  return base.replace(/[^\w.\-() ]+/g, '_').slice(0, 180) || 'document';
}

function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// --- Seeded Domain Store (Alder & Reid Advisory) ---
let orgSettings: OrgSettings = {
  id: 'org_alder_reid',
  name: 'Alder & Reid Advisory',
  contact_email: 'requests@alderreid.com',
  timezone: 'America/New_York',
  currency: 'USD',
  brand_color: '#1E3A5F',
  logo_url: '/src/assets/images/org_logo_alder_reid_1796222318233.jpg',
  reminder_pause_by_default: false,
  reminder_cadence_days: 3,
};

let teamMembers: TeamMember[] = [
  {
    id: 'tm_1',
    name: 'Hannah Lindholm',
    email: 'hannah@alderreid.com',
    role: 'admin',
    invited_at: daysOffset(-180),
    status: 'active',
  },
  {
    id: 'tm_2',
    name: 'Devon Brooks',
    email: 'devon@alderreid.com',
    role: 'manager',
    invited_at: daysOffset(-120),
    status: 'active',
  },
  {
    id: 'tm_3',
    name: 'Priya Raman',
    email: 'priya@alderreid.com',
    role: 'reviewer',
    invited_at: daysOffset(-45),
    status: 'active',
  },
];

let templates: Template[] = [
  {
    id: 'tpl_year_end_tax',
    name: 'Year-End Corporate Tax Pack',
    type: 'Tax Preparation',
    description: 'Core financial statements, payroll summaries, and tax filings required for annual corporate return preparation.',
    item_count: 5,
    updated_at: daysOffset(-4),
    items: [
      {
        id: 'tpli_1',
        label: 'Trial Balance & General Ledger',
        description: 'Exported from QuickBooks or Xero covering Jan 1 through Dec 31.',
        required: true,
        accepted_types: ['xlsx', 'csv', 'pdf'],
        due_offset_days: 7,
        position: 0,
      },
      {
        id: 'tpli_2',
        label: 'W-2 & W-3 Annual Payroll Summary',
        description: 'Official year-end payroll filings from Gusto, ADP, or Rippling.',
        required: true,
        accepted_types: ['pdf'],
        due_offset_days: 10,
        position: 1,
      },
      {
        id: 'tpli_3',
        label: 'December Bank & Credit Card Statements',
        description: 'PDF statements for all active operating, savings, and corporate card accounts.',
        required: true,
        accepted_types: ['pdf'],
        due_offset_days: 10,
        position: 2,
      },
      {
        id: 'tpli_4',
        label: '1099 Contractor Payment Schedule',
        description: 'Total payments made to contractors exceeding $600 during the tax year.',
        required: true,
        accepted_types: ['csv', 'xlsx', 'pdf'],
        due_offset_days: 14,
        position: 3,
      },
      {
        id: 'tpli_5',
        label: 'Fixed Asset Purchase Receipts',
        description: 'Invoices for equipment or hardware purchases over $2,500 (if applicable).',
        required: false,
        accepted_types: ['pdf', 'image'],
        due_offset_days: 18,
        position: 4,
      },
    ],
  },
  {
    id: 'tpl_quarterly_close',
    name: 'Quarterly Bookkeeping Close',
    type: 'Advisory Close',
    description: 'Standard monthly/quarterly reconciliation checklist for retainer clients.',
    item_count: 3,
    updated_at: daysOffset(-11),
    items: [
      {
        id: 'tpli_6',
        label: 'Merchant Settlement Reports',
        description: 'Stripe or Square monthly payout reconciliation exports.',
        required: true,
        accepted_types: ['csv', 'pdf'],
        due_offset_days: 5,
        position: 0,
      },
      {
        id: 'tpli_7',
        label: 'Unbilled Accounts Receivable Aging',
        description: 'Open invoices not yet synced to the ledger.',
        required: true,
        accepted_types: ['xlsx', 'csv'],
        due_offset_days: 7,
        position: 1,
      },
      {
        id: 'tpli_8',
        label: 'Owner Expense Receipts',
        description: 'Any out-of-pocket travel or client meal receipts paid personally.',
        required: false,
        accepted_types: ['pdf', 'image'],
        due_offset_days: 10,
        position: 2,
      },
    ],
  },
  {
    id: 'tpl_audit_readiness',
    name: 'Financial Audit Readiness',
    type: 'Audit Support',
    description: 'Governance, equity, and material contract documentation for external audit.',
    item_count: 4,
    updated_at: daysOffset(-21),
    items: [
      {
        id: 'tpli_9',
        label: 'Signed Board Minutes',
        description: 'Approved board resolutions and quarterly meeting minutes.',
        required: true,
        accepted_types: ['pdf', 'docx'],
        due_offset_days: 7,
        position: 0,
      },
      {
        id: 'tpli_10',
        label: 'Updated Cap Table Export',
        description: 'Current equity ledger from Carta or Pulley.',
        required: true,
        accepted_types: ['xlsx', 'pdf'],
        due_offset_days: 10,
        position: 1,
      },
      {
        id: 'tpli_11',
        label: 'Active Office Lease Agreements',
        description: 'Executed lease agreements and amendments for ASC 842 schedules.',
        required: true,
        accepted_types: ['pdf'],
        due_offset_days: 14,
        position: 2,
      },
      {
        id: 'tpli_12',
        label: 'Insurance Certificates (COI)',
        description: 'General liability and D&O policy declarations.',
        required: false,
        accepted_types: ['pdf', 'image'],
        due_offset_days: 14,
        position: 3,
      },
    ],
  },
];

interface ClientRecord {
  id: string;
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  status: 'active' | 'archived';
  reminders_paused: boolean;
  created_at: string;
}

interface EngagementRecord {
  id: string;
  client_id: string;
  name: string;
  type: string;
  period: string;
  status: 'active' | 'in_review' | 'completed' | 'paused';
  reminders_paused: boolean;
  public_token: string;
  token_expires_at: string;
  last_used_at: string | null;
  created_at: string;
}

let clientRecords: ClientRecord[] = [
  {
    id: 'cli_meridian',
    name: 'Meridian Logistics LLC',
    contact_name: 'Claire Vance',
    email: 'claire@meridianlogistics.co',
    phone: '+1 415 555 0142',
    status: 'active',
    reminders_paused: false,
    created_at: daysOffset(-120),
  },
  {
    id: 'cli_northstar',
    name: 'Northstar Dental Group',
    contact_name: 'Dr. Samuel Okafor',
    email: 's.okafor@northstardental.org',
    phone: '+1 312 555 0198',
    status: 'active',
    reminders_paused: false,
    created_at: daysOffset(-95),
  },
  {
    id: 'cli_kestrel',
    name: 'Kestrel Architecture Studio',
    contact_name: 'Maren Lindqvist',
    email: 'maren@kestrelstudio.design',
    phone: '+1 206 555 0164',
    status: 'active',
    reminders_paused: false,
    created_at: daysOffset(-82),
  },
  {
    id: 'cli_harbor',
    name: 'Harborview Roasters Inc.',
    contact_name: 'Tomas Herrera',
    email: 'tomas@harborviewroasters.com',
    phone: '+1 503 555 0119',
    status: 'active',
    reminders_paused: true,
    created_at: daysOffset(-64),
  },
  {
    id: 'cli_redwood',
    name: 'Redwood Biometrics Corp.',
    contact_name: 'Elena Park',
    email: 'epark@redwoodbio.io',
    phone: '+1 617 555 0183',
    status: 'archived',
    reminders_paused: true,
    created_at: daysOffset(-240),
  },
];

let engagementRecords: EngagementRecord[] = [
  {
    id: 'eng_meridian_fy26',
    client_id: 'cli_meridian',
    name: 'FY26 Corporate Tax Pack',
    type: 'Tax Preparation',
    period: 'FY 2026',
    status: 'active',
    reminders_paused: false,
    public_token: 'alder-meridian-fy26-9x2k',
    token_expires_at: daysOffset(30),
    last_used_at: hoursAgo(2),
    created_at: daysOffset(-24),
  },
  {
    id: 'eng_northstar_q4',
    client_id: 'cli_northstar',
    name: 'Q4 Advisory Close',
    type: 'Advisory Close',
    period: 'Q4 2026',
    status: 'active',
    reminders_paused: false,
    public_token: 'alder-northstar-q4-7m4p',
    token_expires_at: daysOffset(25),
    last_used_at: hoursAgo(18),
    created_at: daysOffset(-18),
  },
  {
    id: 'eng_kestrel_audit',
    client_id: 'cli_kestrel',
    name: 'Annual Audit Readiness',
    type: 'Audit Support',
    period: 'FY 2026',
    status: 'in_review',
    reminders_paused: false,
    public_token: 'alder-kestrel-audit-3v8n',
    token_expires_at: daysOffset(20),
    last_used_at: hoursAgo(5),
    created_at: daysOffset(-28),
  },
  {
    id: 'eng_harbor_fy26',
    client_id: 'cli_harbor',
    name: 'Year-End Inventory & Tax',
    type: 'Tax Preparation',
    period: 'FY 2026',
    status: 'paused',
    reminders_paused: true,
    public_token: 'expired-demo-link',
    token_expires_at: daysOffset(-3),
    last_used_at: daysOffset(-12),
    created_at: daysOffset(-32),
  },
];

interface RetainerRecord {
  id: string;
  client_id: string;
  title: string;
  cadence: BillingCadence;
  amount_cents: number;
  next_due_at: string;
  reminders_paused: boolean;
  auto_remind_days_before: number;
  last_reminded_at: string | null;
  last_paid_at: string | null;
  reminder_count: number;
  invoice_note: string;
  created_at: string;
}

let retainerRecords: RetainerRecord[] = [
  {
    id: 'ret_meridian_cfo',
    client_id: 'cli_meridian',
    title: 'Fractional CFO & Tax Advisory Retainer',
    cadence: 'monthly',
    amount_cents: 480_000,
    next_due_at: daysFromLiveNow(-6),
    reminders_paused: false,
    auto_remind_days_before: 3,
    last_reminded_at: liveHoursAgo(42),
    last_paid_at: daysFromLiveNow(-36),
    reminder_count: 1,
    invoice_note: 'ACH / Wire · INV-2026-1201 · Net 15',
    created_at: daysOffset(-120),
  },
  {
    id: 'ret_northstar_qtr',
    client_id: 'cli_northstar',
    title: 'Quarterly Practice Advisory & Close',
    cadence: 'quarterly',
    amount_cents: 360_000,
    next_due_at: daysFromLiveNow(-2),
    reminders_paused: false,
    auto_remind_days_before: 5,
    last_reminded_at: null,
    last_paid_at: daysFromLiveNow(-92),
    reminder_count: 0,
    invoice_note: 'Invoice #NS-Q4-08 · ACH preferred',
    created_at: daysOffset(-95),
  },
  {
    id: 'ret_kestrel_oversight',
    client_id: 'cli_kestrel',
    title: 'Monthly Financial Oversight & Board Pack',
    cadence: 'monthly',
    amount_cents: 290_000,
    next_due_at: daysFromLiveNow(2),
    reminders_paused: false,
    auto_remind_days_before: 3,
    last_reminded_at: null,
    last_paid_at: daysFromLiveNow(-28),
    reminder_count: 0,
    invoice_note: 'INV-2026-1204 · Auto-schedule due 10th',
    created_at: daysOffset(-82),
  },
  {
    id: 'ret_harbor_bookkeeping',
    client_id: 'cli_harbor',
    title: 'Monthly Bookkeeping & Inventory Advisory',
    cadence: 'monthly',
    amount_cents: 185_000,
    next_due_at: daysFromLiveNow(4),
    reminders_paused: true,
    auto_remind_days_before: 3,
    last_reminded_at: daysFromLiveNow(-15),
    last_paid_at: daysFromLiveNow(-26),
    reminder_count: 1,
    invoice_note: 'Paused while inventory audit wraps up',
    created_at: daysOffset(-64),
  },
  {
    id: 'ret_meridian_governance',
    client_id: 'cli_meridian',
    title: 'Annual Entity Governance & Multi-State Filings',
    cadence: 'annual',
    amount_cents: 120_000,
    next_due_at: daysFromLiveNow(42),
    reminders_paused: false,
    auto_remind_days_before: 14,
    last_reminded_at: null,
    last_paid_at: daysFromLiveNow(-323),
    reminder_count: 0,
    invoice_note: 'Annual corporate renewal retainer',
    created_at: daysOffset(-120),
  },
];

const attachmentsByItem = new Map<string, Attachment[]>();
const notesByItem = new Map<string, ItemNote[]>();
const historyByItem = new Map<string, ItemHistoryEvent[]>();

let requestItems: RequestItem[] = [
  {
    id: 'req_1',
    engagement_id: 'eng_meridian_fy26',
    client_id: 'cli_meridian',
    client_name: 'Meridian Logistics LLC',
    engagement_name: 'FY26 Corporate Tax Pack',
    label: 'December Operating Bank Statement',
    description: 'Full multi-page PDF statement for Chase operating account ending in 4419.',
    required: true,
    accepted_types: ['pdf'],
    status: 'requested',
    due_at: daysOffset(-7),
    upload_count: 0,
    rejection_reason: null,
    assignee_id: 'tm_2',
    assignee_name: 'Devon Brooks',
    completed_at: null,
    created_at: daysOffset(-22),
    updated_at: daysOffset(-7),
  },
  {
    id: 'req_2',
    engagement_id: 'eng_meridian_fy26',
    client_id: 'cli_meridian',
    client_name: 'Meridian Logistics LLC',
    engagement_name: 'FY26 Corporate Tax Pack',
    label: '1099 Contractor Payment Schedule',
    description: 'CSV or Excel schedule showing legal name, TIN status, and total paid in 2026.',
    required: true,
    accepted_types: ['csv', 'xlsx', 'pdf'],
    status: 'rejected',
    due_at: daysOffset(-5),
    upload_count: 1,
    rejection_reason: 'The uploaded CSV is missing contractor addresses and Q4 disbursements. Please export the full Jan–Dec summary.',
    assignee_id: 'tm_3',
    assignee_name: 'Priya Raman',
    completed_at: null,
    created_at: daysOffset(-22),
    updated_at: hoursAgo(6),
  },
  {
    id: 'req_3',
    engagement_id: 'eng_meridian_fy26',
    client_id: 'cli_meridian',
    client_name: 'Meridian Logistics LLC',
    engagement_name: 'FY26 Corporate Tax Pack',
    label: 'W-2 & W-3 Annual Payroll Summary',
    description: 'Official year-end payroll filings from Gusto.',
    required: true,
    accepted_types: ['pdf'],
    status: 'uploaded',
    due_at: daysOffset(2),
    upload_count: 1,
    rejection_reason: null,
    assignee_id: 'tm_3',
    assignee_name: 'Priya Raman',
    completed_at: null,
    created_at: daysOffset(-22),
    updated_at: hoursAgo(2),
  },
  {
    id: 'req_4',
    engagement_id: 'eng_meridian_fy26',
    client_id: 'cli_meridian',
    client_name: 'Meridian Logistics LLC',
    engagement_name: 'FY26 Corporate Tax Pack',
    label: 'Trial Balance & General Ledger',
    description: 'QuickBooks Online accrual export covering full fiscal year.',
    required: true,
    accepted_types: ['xlsx', 'csv'],
    status: 'in_review',
    due_at: daysOffset(3),
    upload_count: 1,
    rejection_reason: null,
    assignee_id: 'tm_1',
    assignee_name: 'Hannah Lindholm',
    completed_at: null,
    created_at: daysOffset(-22),
    updated_at: hoursAgo(9),
  },
  {
    id: 'req_5',
    engagement_id: 'eng_meridian_fy26',
    client_id: 'cli_meridian',
    client_name: 'Meridian Logistics LLC',
    engagement_name: 'FY26 Corporate Tax Pack',
    label: 'Prior Year Federal Return (1120-S)',
    description: 'Signed copy of last year’s federal return for carryover schedules.',
    required: true,
    accepted_types: ['pdf'],
    status: 'complete',
    due_at: daysOffset(-10),
    upload_count: 1,
    rejection_reason: null,
    assignee_id: 'tm_1',
    assignee_name: 'Hannah Lindholm',
    completed_at: daysOffset(-14),
    created_at: daysOffset(-22),
    updated_at: daysOffset(-14),
  },
  {
    id: 'req_6',
    engagement_id: 'eng_northstar_q4',
    client_id: 'cli_northstar',
    client_name: 'Northstar Dental Group',
    engagement_name: 'Q4 Advisory Close',
    label: 'Insurance Reimbursement Ledger',
    description: 'Monthly Delta Dental and Cigna ERA remittance totals for Oct–Nov.',
    required: true,
    accepted_types: ['csv', 'xlsx', 'pdf'],
    status: 'requested',
    due_at: daysOffset(-6),
    upload_count: 0,
    rejection_reason: null,
    assignee_id: 'tm_2',
    assignee_name: 'Devon Brooks',
    completed_at: null,
    created_at: daysOffset(-18),
    updated_at: daysOffset(-6),
  },
  {
    id: 'req_7',
    engagement_id: 'eng_northstar_q4',
    client_id: 'cli_northstar',
    client_name: 'Northstar Dental Group',
    engagement_name: 'Q4 Advisory Close',
    label: 'Merchant Settlement Reports',
    description: 'Patient card terminal monthly batch exports.',
    required: true,
    accepted_types: ['csv', 'pdf'],
    status: 'uploaded',
    due_at: daysOffset(4),
    upload_count: 1,
    rejection_reason: null,
    assignee_id: 'tm_3',
    assignee_name: 'Priya Raman',
    completed_at: null,
    created_at: daysOffset(-18),
    updated_at: hoursAgo(14),
  },
  {
    id: 'req_8',
    engagement_id: 'eng_northstar_q4',
    client_id: 'cli_northstar',
    client_name: 'Northstar Dental Group',
    engagement_name: 'Q4 Advisory Close',
    label: 'Equipment Financing Amortization',
    description: 'Current loan statement for CBCT imaging unit.',
    required: true,
    accepted_types: ['pdf'],
    status: 'complete',
    due_at: daysOffset(-4),
    upload_count: 1,
    rejection_reason: null,
    assignee_id: 'tm_2',
    assignee_name: 'Devon Brooks',
    completed_at: daysOffset(-9),
    created_at: daysOffset(-18),
    updated_at: daysOffset(-9),
  },
  {
    id: 'req_9',
    engagement_id: 'eng_kestrel_audit',
    client_id: 'cli_kestrel',
    client_name: 'Kestrel Architecture Studio',
    engagement_name: 'Annual Audit Readiness',
    label: 'Signed Board Minutes (Q1–Q4)',
    description: 'Compiled PDF of signed quarterly governance minutes.',
    required: true,
    accepted_types: ['pdf', 'docx'],
    status: 'in_review',
    due_at: daysOffset(1),
    upload_count: 2,
    rejection_reason: null,
    assignee_id: 'tm_1',
    assignee_name: 'Hannah Lindholm',
    completed_at: null,
    created_at: daysOffset(-28),
    updated_at: hoursAgo(5),
  },
  {
    id: 'req_10',
    engagement_id: 'eng_kestrel_audit',
    client_id: 'cli_kestrel',
    client_name: 'Kestrel Architecture Studio',
    engagement_name: 'Annual Audit Readiness',
    label: 'Active Office Lease Agreement',
    description: 'Executed Seattle studio lease and 2026 escalation addendum.',
    required: true,
    accepted_types: ['pdf'],
    status: 'complete',
    due_at: daysOffset(-8),
    upload_count: 1,
    rejection_reason: null,
    assignee_id: 'tm_2',
    assignee_name: 'Devon Brooks',
    completed_at: daysOffset(-20),
    created_at: daysOffset(-28),
    updated_at: daysOffset(-20),
  },
  {
    id: 'req_11',
    engagement_id: 'eng_harbor_fy26',
    client_id: 'cli_harbor',
    client_name: 'Harborview Roasters Inc.',
    engagement_name: 'Year-End Inventory & Tax',
    label: 'Green Bean Warehouse Count Sheet',
    description: 'Physical inventory valuation at cost as of quarter close.',
    required: true,
    accepted_types: ['xlsx', 'csv', 'pdf'],
    status: 'requested',
    due_at: daysOffset(-4),
    upload_count: 0,
    rejection_reason: null,
    assignee_id: 'tm_2',
    assignee_name: 'Devon Brooks',
    completed_at: null,
    created_at: daysOffset(-30),
    updated_at: daysOffset(-10),
  },
];

// Seed attachments, notes, and item histories
attachmentsByItem.set('req_2', [
  {
    id: 'att_1',
    request_item_id: 'req_2',
    filename: 'meridian_contractors_partial_q3.csv',
    mime_type: 'text/csv',
    size_bytes: 42_180,
    uploaded_by: 'Claire Vance (Client)',
    uploaded_at: daysOffset(-6),
    data_url: 'data:text/csv;base64,TmFtZSxBbW91bnQKQWNtZSBGcmVpZ2h0LDE0MjAwCkhhcmJvciBEcmF5YWdlLDg5MDAK',
    note: 'Here is our export through September — let me know if you need Q4 separately.',
  },
]);
attachmentsByItem.set('req_3', [
  {
    id: 'att_2',
    request_item_id: 'req_3',
    filename: 'Meridian_FY26_W2_W3_Gusto.pdf',
    mime_type: 'application/pdf',
    size_bytes: 384_920,
    uploaded_by: 'Claire Vance (Client)',
    uploaded_at: hoursAgo(2),
    data_url: 'data:text/plain;base64,TWVyaWRpYW4gTG9naXN0aWNzIEZZMjYgVy0yICYgVy0zIFN1bW1hcnkgUGFjaw==',
    note: 'Final filing downloaded directly from Gusto.',
  },
]);
attachmentsByItem.set('req_4', [
  {
    id: 'att_3',
    request_item_id: 'req_4',
    filename: 'Meridian_TrialBalance_FY26.xlsx',
    mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    size_bytes: 215_400,
    uploaded_by: 'Claire Vance (Client)',
    uploaded_at: hoursAgo(11),
    data_url: 'data:text/plain;base64,VHJpYWwgQmFsYW5jZSBTdW1tYXJ5',
  },
]);
attachmentsByItem.set('req_5', [
  {
    id: 'att_4',
    request_item_id: 'req_5',
    filename: 'Meridian_1120S_Signed.pdf',
    mime_type: 'application/pdf',
    size_bytes: 612_040,
    uploaded_by: 'Claire Vance (Client)',
    uploaded_at: daysOffset(-15),
    data_url: 'data:text/plain;base64,U2lnbmVkIDExMjAtUyBSZXR1cm4=',
  },
]);
attachmentsByItem.set('req_7', [
  {
    id: 'att_5',
    request_item_id: 'req_7',
    filename: 'Northstar_CardSettlements_Q4.csv',
    mime_type: 'text/csv',
    size_bytes: 98_440,
    uploaded_by: 'Dr. Samuel Okafor (Client)',
    uploaded_at: hoursAgo(14),
    data_url: 'data:text/csv;base64,TW9udGgsR3Jvc3MsRmVlcwpPY3QsODQyMDAsMjEwNApOb3YsODk0MDAsMjIzNQo=',
  },
]);
attachmentsByItem.set('req_9', [
  {
    id: 'att_6',
    request_item_id: 'req_9',
    filename: 'Kestrel_BoardMinutes_FY26.pdf',
    mime_type: 'application/pdf',
    size_bytes: 512_880,
    uploaded_by: 'Maren Lindqvist (Client)',
    uploaded_at: hoursAgo(5),
    data_url: 'data:text/plain;base64,S2VzdHJlbCBCb2FyZCBNaW51dGVzIEZZMjY=',
  },
]);

notesByItem.set('req_2', [
  {
    id: 'note_1',
    request_item_id: 'req_2',
    author: 'Priya Raman',
    body: 'Checked Q3 export against AP ledger — missing $18.4k in Q4 freight brokers. Sent rejection notice.',
    created_at: hoursAgo(6),
  },
]);
notesByItem.set('req_4', [
  {
    id: 'note_2',
    request_item_id: 'req_4',
    author: 'Hannah Lindholm',
    body: 'Balances tie to prior year retained earnings. Verifying depreciation journal entry before marking complete.',
    created_at: hoursAgo(8),
  },
]);

for (const item of requestItems) {
  historyByItem.set(item.id, [
    {
      id: `hist_${item.id}_1`,
      request_item_id: item.id,
      summary: `Requested "${item.label}" from ${item.client_name}`,
      actor: 'Hannah Lindholm',
      created_at: item.created_at,
    },
    ...(item.upload_count > 0
      ? [
          {
            id: `hist_${item.id}_2`,
            request_item_id: item.id,
            summary: `${item.client_name} uploaded file`,
            actor: item.client_name,
            created_at: item.updated_at,
          },
        ]
      : []),
  ]);
}

let auditLog: AuditLogEntry[] = [
  {
    id: 'aud_1',
    client_id: 'cli_meridian',
    engagement_id: 'eng_meridian_fy26',
    actor: 'Claire Vance',
    action: 'uploaded',
    target: 'W-2 & W-3 Annual Payroll Summary',
    humanized: 'Meridian Logistics LLC uploaded W-2 & W-3 Annual Payroll Summary',
    created_at: hoursAgo(2),
  },
  {
    id: 'aud_2',
    client_id: 'cli_kestrel',
    engagement_id: 'eng_kestrel_audit',
    actor: 'Maren Lindqvist',
    action: 'uploaded',
    target: 'Signed Board Minutes (Q1–Q4)',
    humanized: 'Kestrel Architecture Studio uploaded Signed Board Minutes (Q1–Q4)',
    created_at: hoursAgo(5),
  },
  {
    id: 'aud_3',
    client_id: 'cli_meridian',
    engagement_id: 'eng_meridian_fy26',
    actor: 'Priya Raman',
    action: 'rejected',
    target: '1099 Contractor Payment Schedule',
    humanized: 'Priya Raman rejected 1099 Contractor Payment Schedule for Meridian Logistics LLC',
    created_at: hoursAgo(6),
  },
  {
    id: 'aud_4',
    client_id: 'cli_meridian',
    engagement_id: 'eng_meridian_fy26',
    actor: 'Hannah Lindholm',
    action: 'in_review',
    target: 'Trial Balance & General Ledger',
    humanized: 'Hannah Lindholm started reviewing Trial Balance & General Ledger',
    created_at: hoursAgo(9),
  },
  {
    id: 'aud_5',
    client_id: 'cli_northstar',
    engagement_id: 'eng_northstar_q4',
    actor: 'Dr. Samuel Okafor',
    action: 'uploaded',
    target: 'Merchant Settlement Reports',
    humanized: 'Northstar Dental Group uploaded Merchant Settlement Reports',
    created_at: hoursAgo(14),
  },
  {
    id: 'aud_6',
    client_id: 'cli_northstar',
    engagement_id: 'eng_northstar_q4',
    actor: 'Devon Brooks',
    action: 'reminded',
    target: 'Insurance Reimbursement Ledger',
    humanized: 'Devon Brooks sent a reminder to Northstar Dental Group',
    created_at: hoursAgo(22),
  },
  {
    id: 'aud_7',
    client_id: 'cli_northstar',
    engagement_id: 'eng_northstar_q4',
    actor: 'Devon Brooks',
    action: 'completed',
    target: 'Equipment Financing Amortization',
    humanized: 'Devon Brooks marked Equipment Financing Amortization complete',
    created_at: daysOffset(-9),
  },
  {
    id: 'aud_8',
    client_id: 'cli_meridian',
    engagement_id: 'eng_meridian_fy26',
    actor: 'Hannah Lindholm',
    action: 'completed',
    target: 'Prior Year Federal Return (1120-S)',
    humanized: 'Hannah Lindholm marked Prior Year Federal Return (1120-S) complete',
    created_at: daysOffset(-14),
  },
  {
    id: 'aud_9',
    client_id: 'cli_kestrel',
    engagement_id: 'eng_kestrel_audit',
    actor: 'Devon Brooks',
    action: 'completed',
    target: 'Active Office Lease Agreement',
    humanized: 'Devon Brooks marked Active Office Lease Agreement complete',
    created_at: daysOffset(-20),
  },
  {
    id: 'aud_10',
    client_id: 'cli_harbor',
    engagement_id: 'eng_harbor_fy26',
    actor: 'Hannah Lindholm',
    action: 'paused_reminders',
    target: 'Year-End Inventory & Tax',
    humanized: 'Hannah Lindholm paused reminders for Harborview Roasters Inc.',
    created_at: daysOffset(-21),
  },
];

// --- Derived helpers ---
function enrichClient(record: ClientRecord): Client {
  const clientEngagements = engagementRecords.filter((e) => e.client_id === record.id);
  const clientItems = requestItems.filter((item) => item.client_id === record.id);
  const outstandingCount = clientItems.filter((item) => item.status !== 'complete').length;
  const activeEng = clientEngagements.find((e) => e.status !== 'completed') ?? clientEngagements[0];
  return {
    ...record,
    outstanding_count: outstandingCount,
    engagements_count: clientEngagements.length,
    primary_upload_token: activeEng?.public_token ?? null,
  };
}

function enrichEngagement(record: EngagementRecord, includeItems = false): Engagement {
  const client = clientRecords.find((c) => c.id === record.client_id);
  const items = requestItems.filter((item) => item.engagement_id === record.id);
  const completed = items.filter((item) => item.status === 'complete').length;
  const outstanding = items.length - completed;
  return {
    ...record,
    client_name: client?.name ?? 'Unknown Client',
    total_items: items.length,
    completed_items: completed,
    outstanding_items: outstanding,
    items: includeItems ? items.map(hydrateRequestItem) : undefined,
  };
}

function hydrateRequestItem(item: RequestItem): RequestItem {
  return {
    ...item,
    attachments: attachmentsByItem.get(item.id) ?? [],
    notes: notesByItem.get(item.id) ?? [],
    history: historyByItem.get(item.id) ?? [],
  };
}

function computeRetainerStatus(record: RetainerRecord): RetainerStatus {
  if (record.reminders_paused) return 'paused';
  const nowMs = Date.now();
  const dueMs = new Date(record.next_due_at).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  if (dueMs < nowMs) {
    if (
      record.last_reminded_at &&
      nowMs - new Date(record.last_reminded_at).getTime() < 2 * dayMs &&
      new Date(record.last_reminded_at).getTime() >= dueMs
    ) {
      return 'reminded';
    }
    return 'overdue';
  }
  if (dueMs - nowMs <= 7 * dayMs) {
    if (
      record.last_reminded_at &&
      nowMs - new Date(record.last_reminded_at).getTime() < 3 * dayMs
    ) {
      return 'reminded';
    }
    return 'due';
  }
  return 'upcoming';
}

function enrichRetainer(record: RetainerRecord): Retainer {
  const client = clientRecords.find((c) => c.id === record.client_id);
  return {
    ...record,
    client_name: client?.name ?? 'Unknown Client',
    client_contact_name: client?.contact_name ?? 'Primary Contact',
    client_email: client?.email ?? '',
    client_phone: client?.phone ?? '',
    currency: orgSettings.currency,
    status: computeRetainerStatus(record),
  };
}

function normalizeMonthlyCents(amountCents: number, cadence: BillingCadence): number {
  if (cadence === 'monthly') return amountCents;
  if (cadence === 'quarterly') return Math.round(amountCents / 3);
  return Math.round(amountCents / 12);
}

function buildRetainerSummary(list: Retainer[]): RetainerSummary {
  let monthlyRecurringCents = 0;
  let dueOrOverdueCents = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  let activeCount = 0;

  for (const r of list) {
    if (r.status !== 'paused') {
      activeCount += 1;
      monthlyRecurringCents += normalizeMonthlyCents(r.amount_cents, r.cadence);
    }
    if (r.status === 'overdue' || r.status === 'reminded') {
      const isPastDue = new Date(r.next_due_at).getTime() < Date.now();
      if (isPastDue || r.status === 'overdue') {
        overdueCount += 1;
        dueOrOverdueCents += r.amount_cents;
      } else {
        dueSoonCount += 1;
        dueOrOverdueCents += r.amount_cents;
      }
    } else if (r.status === 'due') {
      dueSoonCount += 1;
      dueOrOverdueCents += r.amount_cents;
    }
  }

  return {
    monthly_recurring_cents: monthlyRecurringCents,
    due_or_overdue_cents: dueOrOverdueCents,
    overdue_count: overdueCount,
    due_soon_count: dueSoonCount,
    active_count: activeCount,
  };
}

function advanceDueDate(isoDate: string, cadence: BillingCadence): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return daysFromLiveNow(30);
  if (cadence === 'monthly') date.setUTCMonth(date.getUTCMonth() + 1);
  else if (cadence === 'quarterly') date.setUTCMonth(date.getUTCMonth() + 3);
  else date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString();
}

function pushAudit(entry: Omit<AuditLogEntry, 'id' | 'created_at'>): AuditLogEntry {
  const full: AuditLogEntry = {
    ...entry,
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  };
  auditLog = [full, ...auditLog].slice(0, 100);
  return full;
}

function pushItemHistory(itemId: string, summary: string, actor: string) {
  const existing = historyByItem.get(itemId) ?? [];
  historyByItem.set(itemId, [
    {
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      request_item_id: itemId,
      summary,
      actor,
      created_at: new Date().toISOString(),
    },
    ...existing,
  ]);
}

function generatePublicToken(slugBase: string): string {
  const clean = slugBase.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'client';
  const suffix = Math.random().toString(36).slice(2, 7);
  return `alder-${clean}-${suffix}`;
}

function buildSnapshot(): PersistedStoreSnapshot {
  return {
    version: 1,
    updated_at: new Date().toISOString(),
    orgSettings,
    teamMembers,
    templates,
    clientRecords: clientRecords as PersistedClientRecord[],
    engagementRecords: engagementRecords as PersistedEngagementRecord[],
    retainerRecords: retainerRecords as PersistedRetainerRecord[],
    requestItems,
    attachmentsByItem: Object.fromEntries(attachmentsByItem.entries()),
    notesByItem: Object.fromEntries(notesByItem.entries()),
    historyByItem: Object.fromEntries(historyByItem.entries()),
    auditLog,
  };
}

function hydrateStoreFromDisk(): void {
  const persisted = loadPersistedStore();
  if (!persisted) {
    void persistStoreSnapshot(buildSnapshot());
    return;
  }

  orgSettings = persisted.orgSettings;
  teamMembers = persisted.teamMembers;
  templates = persisted.templates;
  clientRecords = persisted.clientRecords;
  engagementRecords = persisted.engagementRecords;
  retainerRecords = persisted.retainerRecords ?? retainerRecords;
  requestItems = persisted.requestItems;

  attachmentsByItem.clear();
  for (const [k, v] of Object.entries(persisted.attachmentsByItem ?? {})) {
    attachmentsByItem.set(k, v);
  }
  notesByItem.clear();
  for (const [k, v] of Object.entries(persisted.notesByItem ?? {})) {
    notesByItem.set(k, v);
  }
  historyByItem.clear();
  for (const [k, v] of Object.entries(persisted.historyByItem ?? {})) {
    historyByItem.set(k, v);
  }
  auditLog = persisted.auditLog ?? auditLog;
}

function saveStore(): void {
  void persistStoreSnapshot(buildSnapshot());
}

function getActiveActor(): WorkspaceActor {
  const admin =
    teamMembers.find((m) => m.role === 'admin' && m.status === 'active') ??
    teamMembers.find((m) => m.status === 'active') ??
    teamMembers[0];
  return admin
    ? { id: admin.id, name: admin.name, email: admin.email, role: admin.role }
    : {
        id: 'tm_1',
        name: 'Hannah Lindholm',
        email: 'hannah@alderreid.com',
        role: 'admin',
      };
}

interface AuthedRequest extends Request {
  workspaceActor?: WorkspaceActor;
}

function getActorName(req: AuthedRequest): string {
  return req.workspaceActor?.name ?? getActiveActor().name;
}

function getPrimaryPortalToken(): string | null {
  const nowMs = Date.now();
  const active =
    engagementRecords.find(
      (e) => e.status !== 'completed' && new Date(e.token_expires_at).getTime() > nowMs
    ) ?? engagementRecords[0];
  return active?.public_token ?? null;
}

function requireApiHandshake(req: AuthedRequest, res: Response, next: NextFunction) {
  const requestId = req.get('x-request-id');
  if (requestId) {
    res.setHeader('X-Request-Id', requestId);
  }
  res.setHeader('X-API-Version', API_VERSION);

  const authHeader = req.get('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = req.get('x-handshake-token')?.trim() || bearer;

  if (!token) {
    return res.status(401).json({
      error: 'Workspace handshake required.',
      code: 'HANDSHAKE_REQUIRED',
    });
  }

  const verified = verifyWorkspaceHandshake(token);
  if (!verified.valid || !verified.claims) {
    return res.status(401).json({
      error: verified.expired
        ? 'Workspace handshake expired. Reconnecting…'
        : 'Invalid workspace handshake token.',
      code: verified.expired ? 'HANDSHAKE_EXPIRED' : 'HANDSHAKE_REQUIRED',
    });
  }

  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (isMutation && !verifyRequestOriginAndHeader(req)) {
    return res.status(403).json({
      error: 'Request origin or client handshake header check failed.',
      code: 'HANDSHAKE_ORIGIN_REJECTED',
    });
  }

  req.workspaceActor = {
    id: verified.claims.actor_id,
    name: verified.claims.actor_name,
    email: verified.claims.actor_email,
    role: verified.claims.actor_role,
  };
  return next();
}

async function createServer() {
  hydrateStoreFromDisk();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '20mb' }));

  // --- Liveness & Workspace Handshake ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      api_version: API_VERSION,
      server_time: new Date().toISOString(),
      persistence: { driver: 'file-json', durable: true },
    });
  });

  app.get('/api/handshake', (req: Request, res: Response) => {
    const requestId = req.get('x-request-id');
    if (requestId) {
      res.setHeader('X-Request-Id', requestId);
    }
    res.setHeader('X-API-Version', API_VERSION);
    res.setHeader('Cache-Control', 'no-store');

    const actor = getActiveActor();
    const { token, expiresAt } = signWorkspaceHandshake(actor, orgSettings.id);
    res.json({
      ok: true,
      api_version: API_VERSION,
      handshake_token: token,
      expires_at: expiresAt,
      server_time: new Date().toISOString(),
      primary_portal_token: getPrimaryPortalToken(),
      persistence: { driver: 'file-json', durable: true },
      actor,
      org: orgSettings,
    });
  });

  // Protect all /api/* routes after /api/health and /api/handshake
  app.use('/api', requireApiHandshake);

  // --- Dashboard ---
  app.get('/api/dashboard', (_req: Request, res: Response) => {
    const nowMs = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    const outstandingItems = requestItems.filter((item) => item.status !== 'complete');
    const needsAttention = outstandingItems
      .filter((item) => nowMs - new Date(item.due_at).getTime() > threeDaysMs)
      .sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());

    const clientsNeedingAttention = new Set(needsAttention.map((item) => item.client_id)).size;

    let uploadsThisWeek = 0;
    for (const list of attachmentsByItem.values()) {
      for (const att of list) {
        if (nowMs - new Date(att.uploaded_at).getTime() <= sevenDaysMs) {
          uploadsThisWeek += 1;
        }
      }
    }

    const enrichedRetainers = retainerRecords
      .map(enrichRetainer)
      .sort((a, b) => new Date(a.next_due_at).getTime() - new Date(b.next_due_at).getTime());
    const retainerSummary = buildRetainerSummary(enrichedRetainers);
    const retainerAlerts = enrichedRetainers.filter(
      (r) => !r.reminders_paused && (r.status === 'overdue' || r.status === 'due' || r.status === 'reminded')
    );

    res.json({
      stats: {
        outstanding_items: outstandingItems.length,
        outstanding_trend_7d: -3,
        clients_needing_attention: clientsNeedingAttention,
        uploads_this_week: uploadsThisWeek,
        uploads_trend_7d: 2,
        monthly_recurring_cents: retainerSummary.monthly_recurring_cents,
        retainers_needing_reminder: retainerAlerts.length,
        due_retainer_cents: retainerSummary.due_or_overdue_cents,
      },
      has_engagements: engagementRecords.length > 0,
      needs_attention: needsAttention,
      retainer_alerts: retainerAlerts,
      recent_activity: auditLog.slice(0, 10),
    });
  });

  // --- Clients ---
  app.get('/api/clients', (req: Request, res: Response) => {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const status = String(req.query.status ?? 'all');
    const hasOutstanding = req.query.has_outstanding === 'true';

    let list = clientRecords.map(enrichClient);
    if (search) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.contact_name.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search)
      );
    }
    if (status === 'active' || status === 'archived') {
      list = list.filter((c) => c.status === status);
    }
    if (hasOutstanding) {
      list = list.filter((c) => c.outstanding_count > 0);
    }

    res.json(list);
  });

  app.post('/api/clients', (req: AuthedRequest, res: Response) => {
    const parsed = CreateClientInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please check the client details and try again.',
        details: Object.fromEntries(
          parsed.error.issues.map((i) => [String(i.path[0] ?? 'form'), i.message])
        ),
      });
    }

    const actorName = getActorName(req);
    const record: ClientRecord = {
      id: `cli_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: parsed.data.name.trim(),
      contact_name: parsed.data.contact_name.trim(),
      email: parsed.data.email.trim().toLowerCase(),
      phone: (parsed.data.phone ?? '').trim(),
      status: 'active',
      reminders_paused: orgSettings.reminder_pause_by_default,
      created_at: new Date().toISOString(),
    };
    clientRecords = [record, ...clientRecords];

    pushAudit({
      client_id: record.id,
      engagement_id: null,
      actor: actorName,
      action: 'created_client',
      target: record.name,
      humanized: `${actorName} added client ${record.name}`,
    });
    saveStore();

    res.status(201).json(enrichClient(record));
  });

  app.post('/api/clients/import', (req: AuthedRequest, res: Response) => {
    const schema = z.object({ rows: z.array(CsvImportRowPayloadSchema).min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'CSV rows contain invalid entries. Fix highlighted rows and retry.' });
    }

    const actorName = getActorName(req);
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const row of parsed.data.rows) {
      const normalizedEmail = row.email.trim().toLowerCase();
      const existingIndex = clientRecords.findIndex(
        (c) => c.email.toLowerCase() === normalizedEmail || c.name.toLowerCase() === row.name.trim().toLowerCase()
      );

      if (existingIndex >= 0) {
        if (row.strategy === 'skip') {
          skipped += 1;
          continue;
        }
        if (row.strategy === 'overwrite') {
          clientRecords[existingIndex] = {
            ...clientRecords[existingIndex],
            name: row.name.trim(),
            contact_name: row.contact_name.trim(),
            email: normalizedEmail,
            phone: row.phone.trim(),
          };
          updated += 1;
          continue;
        }
      }

      const fresh: ClientRecord = {
        id: `cli_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: row.name.trim(),
        contact_name: row.contact_name.trim(),
        email: normalizedEmail,
        phone: row.phone.trim(),
        status: 'active',
        reminders_paused: orgSettings.reminder_pause_by_default,
        created_at: new Date().toISOString(),
      };
      clientRecords = [fresh, ...clientRecords];
      created += 1;
    }

    pushAudit({
      client_id: null,
      engagement_id: null,
      actor: actorName,
      action: 'csv_import',
      target: `${created} created, ${updated} updated`,
      humanized: `Imported clients CSV (${created} new, ${updated} updated, ${skipped} skipped)`,
    });
    saveStore();

    res.json({
      created,
      updated,
      skipped,
      clients: clientRecords.map(enrichClient),
    });
  });

  app.get('/api/clients/:id', (req: Request, res: Response) => {
    const record = clientRecords.find((c) => c.id === req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Client not found.' });
    }
    const engagements = engagementRecords
      .filter((e) => e.client_id === record.id)
      .map((e) => enrichEngagement(e, false));
    const retainers = retainerRecords
      .filter((r) => r.client_id === record.id)
      .map(enrichRetainer)
      .sort((a, b) => new Date(a.next_due_at).getTime() - new Date(b.next_due_at).getTime());
    const activity = auditLog.filter((a) => a.client_id === record.id).slice(0, 20);
    res.json({
      client: enrichClient(record),
      engagements,
      retainers,
      activity,
    });
  });

  app.patch('/api/clients/:id', (req: AuthedRequest, res: Response) => {
    const record = clientRecords.find((c) => c.id === req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Client not found.' });
    }

    const schema = z.object({
      name: z.string().min(1).optional(),
      contact_name: z.string().min(1).optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      status: ClientStatusSchema.optional(),
      reminders_paused: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Check the client details and try again.' });
    }

    const actorName = getActorName(req);
    if (parsed.data.name !== undefined) {
      record.name = parsed.data.name.trim();
      for (const item of requestItems) {
        if (item.client_id === record.id) {
          item.client_name = record.name;
        }
      }
    }
    if (parsed.data.contact_name !== undefined) record.contact_name = parsed.data.contact_name.trim();
    if (parsed.data.email !== undefined) record.email = parsed.data.email.trim().toLowerCase();
    if (parsed.data.phone !== undefined) record.phone = parsed.data.phone.trim();

    if (parsed.data.status !== undefined && parsed.data.status !== record.status) {
      record.status = parsed.data.status;
      pushAudit({
        client_id: record.id,
        engagement_id: null,
        actor: actorName,
        action: record.status === 'archived' ? 'archived_client' : 'restored_client',
        target: record.name,
        humanized: `${actorName} ${record.status === 'archived' ? 'archived' : 'restored'} ${record.name}`,
      });
    }

    if (
      parsed.data.reminders_paused !== undefined &&
      parsed.data.reminders_paused !== record.reminders_paused
    ) {
      record.reminders_paused = parsed.data.reminders_paused;
      pushAudit({
        client_id: record.id,
        engagement_id: null,
        actor: actorName,
        action: record.reminders_paused ? 'paused_client_reminders' : 'resumed_client_reminders',
        target: record.name,
        humanized: `${actorName} ${record.reminders_paused ? 'paused' : 'resumed'} reminders for ${record.name}`,
      });
    }

    saveStore();
    res.json(enrichClient(record));
  });

  // --- Engagements ---
  app.get('/api/engagements', (req: Request, res: Response) => {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const status = String(req.query.status ?? 'all');
    const clientId = String(req.query.client_id ?? 'all');

    let list = engagementRecords.map((e) => enrichEngagement(e, false));
    if (clientId !== 'all') {
      list = list.filter((e) => e.client_id === clientId);
    }
    if (status !== 'all') {
      list = list.filter((e) => e.status === status);
    }
    if (search) {
      list = list.filter(
        (e) =>
          e.name.toLowerCase().includes(search) ||
          e.client_name.toLowerCase().includes(search) ||
          e.type.toLowerCase().includes(search) ||
          e.period.toLowerCase().includes(search)
      );
    }
    res.json(list);
  });

  app.post('/api/engagements', (req: AuthedRequest, res: Response) => {
    const parsed = CreateEngagementInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a client, engagement name, type, and period.' });
    }

    const client = clientRecords.find((c) => c.id === parsed.data.client_id);
    if (!client) {
      return res.status(404).json({ error: 'Selected client could not be found.' });
    }

    const actorName = getActorName(req);
    const engagement: EngagementRecord = {
      id: `eng_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      client_id: client.id,
      name: parsed.data.name.trim(),
      type: parsed.data.type.trim(),
      period: parsed.data.period.trim(),
      status: 'active',
      reminders_paused: client.reminders_paused || orgSettings.reminder_pause_by_default,
      public_token: generatePublicToken(client.name),
      token_expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      last_used_at: null,
      created_at: new Date().toISOString(),
    };
    engagementRecords = [engagement, ...engagementRecords];

    if (parsed.data.template_id) {
      const tpl = templates.find((t) => t.id === parsed.data.template_id);
      if (tpl) {
        const now = Date.now();
        const createdItems: RequestItem[] = tpl.items.map((ti, idx) => ({
          id: `req_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          engagement_id: engagement.id,
          client_id: client.id,
          client_name: client.name,
          engagement_name: engagement.name,
          label: ti.label,
          description: ti.description,
          required: ti.required,
          accepted_types: ti.accepted_types,
          status: 'requested',
          due_at: new Date(now + ti.due_offset_days * 24 * 60 * 60 * 1000).toISOString(),
          upload_count: 0,
          rejection_reason: null,
          assignee_id: teamMembers[0]?.id ?? null,
          assignee_name: teamMembers[0]?.name ?? null,
          completed_at: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));
        for (const item of createdItems) {
          pushItemHistory(item.id, `Created from template "${tpl.name}"`, actorName);
        }
        requestItems = [...createdItems, ...requestItems];
      }
    }

    pushAudit({
      client_id: client.id,
      engagement_id: engagement.id,
      actor: actorName,
      action: 'created_engagement',
      target: engagement.name,
      humanized: `Created engagement ${engagement.name} for ${client.name}`,
    });
    saveStore();

    res.status(201).json(enrichEngagement(engagement, true));
  });

  app.get('/api/engagements/:id', (req: Request, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement not found.' });
    }
    res.json(enrichEngagement(engagement, true));
  });

  app.patch('/api/engagements/:id', (req: AuthedRequest, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) {
      return res.status(404).json({ error: 'Engagement not found.' });
    }

    const schema = z.object({
      name: z.string().min(1).optional(),
      type: z.string().min(1).optional(),
      period: z.string().min(1).optional(),
      status: EngagementStatusSchema.optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Check the engagement details and try again.' });
    }

    const actorName = getActorName(req);
    if (parsed.data.name !== undefined) {
      engagement.name = parsed.data.name.trim();
      for (const item of requestItems) {
        if (item.engagement_id === engagement.id) {
          item.engagement_name = engagement.name;
        }
      }
    }
    if (parsed.data.type !== undefined) engagement.type = parsed.data.type.trim();
    if (parsed.data.period !== undefined) engagement.period = parsed.data.period.trim();

    if (parsed.data.status !== undefined && parsed.data.status !== engagement.status) {
      engagement.status = parsed.data.status;
      pushAudit({
        client_id: engagement.client_id,
        engagement_id: engagement.id,
        actor: actorName,
        action: 'updated_engagement_status',
        target: engagement.name,
        humanized: `${actorName} updated ${engagement.name} status to ${engagement.status.replace('_', ' ')}`,
      });
    }

    saveStore();
    res.json(enrichEngagement(engagement, true));
  });

  app.post('/api/engagements/:id/rotate-link', (req: AuthedRequest, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) return res.status(404).json({ error: 'Engagement not found.' });
    const client = clientRecords.find((c) => c.id === engagement.client_id);
    const actorName = getActorName(req);

    engagement.public_token = generatePublicToken(client?.name ?? engagement.name);
    engagement.token_expires_at = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    pushAudit({
      client_id: engagement.client_id,
      engagement_id: engagement.id,
      actor: actorName,
      action: 'rotated_portal_link',
      target: engagement.name,
      humanized: `${actorName} generated a fresh 30-day upload link for ${engagement.name}`,
    });
    saveStore();

    res.json(enrichEngagement(engagement, true));
  });

  app.post('/api/engagements/:id/items', (req: AuthedRequest, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) return res.status(404).json({ error: 'Engagement not found.' });

    const schema = z.object({
      label: z.string().min(1, 'Item label is required').max(180),
      description: z.string().max(600).optional().default(''),
      required: z.boolean().optional().default(true),
      accepted_types: z.array(AcceptedFileTypeSchema).min(1).optional().default(['pdf']),
      due_offset_days: z.number().int().min(0).max(365).optional().default(7),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid item label and file type.' });
    }

    const client = clientRecords.find((c) => c.id === engagement.client_id);
    const actorName = getActorName(req);
    const nowIso = new Date().toISOString();

    const item: RequestItem = {
      id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      engagement_id: engagement.id,
      client_id: engagement.client_id,
      client_name: client?.name ?? 'Client',
      engagement_name: engagement.name,
      label: parsed.data.label.trim(),
      description: parsed.data.description.trim(),
      required: parsed.data.required,
      accepted_types: parsed.data.accepted_types,
      status: 'requested',
      due_at: new Date(Date.now() + parsed.data.due_offset_days * 24 * 60 * 60 * 1000).toISOString(),
      upload_count: 0,
      rejection_reason: null,
      assignee_id: teamMembers[0]?.id ?? null,
      assignee_name: teamMembers[0]?.name ?? null,
      completed_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    requestItems = [...requestItems, item];
    pushItemHistory(item.id, `Added custom request "${item.label}"`, actorName);
    pushAudit({
      client_id: engagement.client_id,
      engagement_id: engagement.id,
      actor: actorName,
      action: 'added_request_item',
      target: item.label,
      humanized: `${actorName} requested ${item.label} for ${engagement.name}`,
    });
    saveStore();

    res.status(201).json(enrichEngagement(engagement, true));
  });

  app.post('/api/engagements/:id/apply-template', (req: AuthedRequest, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) return res.status(404).json({ error: 'Engagement not found.' });

    const templateId = String(req.body?.template_id ?? '');
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return res.status(404).json({ error: 'Template not found.' });

    const client = clientRecords.find((c) => c.id === engagement.client_id);
    const actorName = getActorName(req);
    const now = Date.now();
    const appended: RequestItem[] = tpl.items.map((ti, idx) => ({
      id: `req_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      engagement_id: engagement.id,
      client_id: engagement.client_id,
      client_name: client?.name ?? 'Client',
      engagement_name: engagement.name,
      label: ti.label,
      description: ti.description,
      required: ti.required,
      accepted_types: ti.accepted_types,
      status: 'requested',
      due_at: new Date(now + ti.due_offset_days * 24 * 60 * 60 * 1000).toISOString(),
      upload_count: 0,
      rejection_reason: null,
      assignee_id: teamMembers[0]?.id ?? null,
      assignee_name: teamMembers[0]?.name ?? null,
      completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
    for (const item of appended) {
      pushItemHistory(item.id, `Added via template "${tpl.name}"`, actorName);
    }
    requestItems = [...requestItems, ...appended];

    pushAudit({
      client_id: engagement.client_id,
      engagement_id: engagement.id,
      actor: actorName,
      action: 'applied_template',
      target: tpl.name,
      humanized: `Applied template "${tpl.name}" to ${engagement.name}`,
    });
    saveStore();

    res.json(enrichEngagement(engagement, true));
  });

  app.post('/api/engagements/:id/remind', (req: AuthedRequest, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) return res.status(404).json({ error: 'Engagement not found.' });
    const client = clientRecords.find((c) => c.id === engagement.client_id);
    const actorName = getActorName(req);

    const audit = pushAudit({
      client_id: engagement.client_id,
      engagement_id: engagement.id,
      actor: actorName,
      action: 'reminded',
      target: engagement.name,
      humanized: `Sent upload reminder to ${client?.name ?? 'client'} for ${engagement.name}`,
    });
    saveStore();

    res.json({ sent_at: audit.created_at, audit });
  });

  app.patch('/api/engagements/:id/reminders', (req: AuthedRequest, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) return res.status(404).json({ error: 'Engagement not found.' });

    const paused = Boolean(req.body?.paused);
    engagement.reminders_paused = paused;
    const client = clientRecords.find((c) => c.id === engagement.client_id);
    const actorName = getActorName(req);

    pushAudit({
      client_id: engagement.client_id,
      engagement_id: engagement.id,
      actor: actorName,
      action: paused ? 'paused_reminders' : 'resumed_reminders',
      target: engagement.name,
      humanized: `${paused ? 'Paused' : 'Resumed'} reminders for ${client?.name ?? 'client'}`,
    });
    saveStore();

    res.json(enrichEngagement(engagement, true));
  });

  app.get('/api/engagements/:id/export', (req: AuthedRequest, res: Response) => {
    const engagement = engagementRecords.find((e) => e.id === req.params.id);
    if (!engagement) return res.status(404).json({ error: 'Engagement not found.' });

    const enriched = enrichEngagement(engagement, true);
    const format = String(req.query.format ?? 'csv').toLowerCase();
    const safeSlug = engagement.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || engagement.id;

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-checklist.json"`);
      return res.send(JSON.stringify({ exported_at: new Date().toISOString(), org: orgSettings.name, engagement: enriched }, null, 2));
    }

    const header = ['Item', 'Required', 'Status', 'Due Date', 'Uploads', 'Assignee', 'Rejection Reason'];
    const lines = [
      header.join(','),
      ...(enriched.items ?? []).map((item) =>
        [
          escapeCsvCell(item.label),
          escapeCsvCell(item.required ? 'Yes' : 'No'),
          escapeCsvCell(item.status),
          escapeCsvCell(item.due_at.slice(0, 10)),
          escapeCsvCell(item.upload_count),
          escapeCsvCell(item.assignee_name ?? 'Unassigned'),
          escapeCsvCell(item.rejection_reason ?? ''),
        ].join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-checklist.csv"`);
    return res.send(lines.join('\n'));
  });

  // --- Requests ---
  app.get('/api/requests', (req: Request, res: Response) => {
    const clientId = String(req.query.client_id ?? 'all');
    const status = String(req.query.status ?? 'all');
    const dueRange = String(req.query.due_range ?? 'all');
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    let list = requestItems.map(hydrateRequestItem);
    if (clientId !== 'all') {
      list = list.filter((i) => i.client_id === clientId);
    }
    if (status !== 'all') {
      list = list.filter((i) => i.status === status);
    }
    if (dueRange === 'overdue') {
      list = list.filter((i) => new Date(i.due_at).getTime() < nowMs && i.status !== 'complete');
    } else if (dueRange === '7d') {
      list = list.filter((i) => {
        const due = new Date(i.due_at).getTime();
        return due >= nowMs && due <= nowMs + 7 * dayMs;
      });
    } else if (dueRange === '30d') {
      list = list.filter((i) => {
        const due = new Date(i.due_at).getTime();
        return due >= nowMs && due <= nowMs + 30 * dayMs;
      });
    }

    res.json(list);
  });

  app.get('/api/requests/:id', (req: Request, res: Response) => {
    const item = requestItems.find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Request item not found.' });
    res.json(hydrateRequestItem(item));
  });

  app.patch('/api/requests/:id/status', (req: AuthedRequest, res: Response) => {
    const item = requestItems.find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Request item not found.' });

    const statusParsed = RequestStatusSchema.safeParse(req.body?.status);
    if (!statusParsed.success) {
      return res.status(400).json({ error: 'Invalid status selected.' });
    }
    const nextStatus: RequestStatus = statusParsed.data;
    const reason = typeof req.body?.rejection_reason === 'string' ? req.body.rejection_reason.trim() : null;

    if (nextStatus === 'rejected' && !reason) {
      return res.status(400).json({ error: 'Add a plain-language rejection reason so the client knows what to resubmit.' });
    }

    const actorName = getActorName(req);
    item.status = nextStatus;
    item.rejection_reason = nextStatus === 'rejected' ? reason : null;
    item.completed_at = nextStatus === 'complete' ? new Date().toISOString() : null;
    item.updated_at = new Date().toISOString();

    pushItemHistory(
      item.id,
      nextStatus === 'rejected'
        ? `Marked rejected: "${reason}"`
        : `Status changed to ${nextStatus.replace('_', ' ')}`,
      actorName
    );

    pushAudit({
      client_id: item.client_id,
      engagement_id: item.engagement_id,
      actor: actorName,
      action: nextStatus,
      target: item.label,
      humanized:
        nextStatus === 'complete'
          ? `${actorName} marked ${item.label} complete`
          : nextStatus === 'rejected'
          ? `${actorName} rejected ${item.label} for ${item.client_name}`
          : `${actorName} moved ${item.label} to ${nextStatus.replace('_', ' ')}`,
    });
    saveStore();

    res.json(hydrateRequestItem(item));
  });

  app.post('/api/requests/:id/remind', (req: AuthedRequest, res: Response) => {
    const item = requestItems.find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Request item not found.' });
    const actorName = getActorName(req);

    pushItemHistory(item.id, `Reminder sent to ${item.client_name}`, actorName);
    const audit = pushAudit({
      client_id: item.client_id,
      engagement_id: item.engagement_id,
      actor: actorName,
      action: 'reminded',
      target: item.label,
      humanized: `Sent reminder to ${item.client_name} for ${item.label}`,
    });
    saveStore();

    res.json({ sent_at: audit.created_at, item: hydrateRequestItem(item) });
  });

  app.patch('/api/requests/:id/reassign', (req: AuthedRequest, res: Response) => {
    const item = requestItems.find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Request item not found.' });

    const assigneeId = req.body?.assignee_id ? String(req.body.assignee_id) : null;
    const member = assigneeId ? teamMembers.find((m) => m.id === assigneeId) : null;
    const actorName = getActorName(req);

    item.assignee_id = member?.id ?? null;
    item.assignee_name = member?.name ?? null;
    item.updated_at = new Date().toISOString();

    pushItemHistory(
      item.id,
      member ? `Reassigned to ${member.name}` : 'Unassigned',
      actorName
    );
    saveStore();

    res.json(hydrateRequestItem(item));
  });

  app.post('/api/requests/:id/notes', (req: AuthedRequest, res: Response) => {
    const item = requestItems.find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Request item not found.' });

    const body = String(req.body?.body ?? '').trim();
    if (!body || body.length > 1000) {
      return res.status(400).json({ error: 'Enter a note between 1 and 1000 characters.' });
    }

    const actorName = getActorName(req);
    const note: ItemNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      request_item_id: item.id,
      author: actorName,
      body,
      created_at: new Date().toISOString(),
    };
    notesByItem.set(item.id, [note, ...(notesByItem.get(item.id) ?? [])]);
    pushItemHistory(item.id, 'Added an internal note', actorName);
    saveStore();

    res.status(201).json(note);
  });

  app.post('/api/requests/bulk', (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      item_ids: z.array(z.string()).min(1),
      action: z.enum(['remind', 'complete', 'reassign']),
      assignee_id: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Select at least one item and a valid action.' });
    }

    const actorName = getActorName(req);
    const { item_ids, action, assignee_id } = parsed.data;
    const member = assignee_id ? teamMembers.find((m) => m.id === assignee_id) : null;
    const updated: RequestItem[] = [];

    for (const id of item_ids) {
      const item = requestItems.find((i) => i.id === id);
      if (!item) continue;

      if (action === 'complete') {
        item.status = 'complete';
        item.rejection_reason = null;
        item.completed_at = new Date().toISOString();
        item.updated_at = new Date().toISOString();
        pushItemHistory(item.id, 'Marked complete via bulk action', actorName);
      } else if (action === 'remind') {
        pushItemHistory(item.id, `Bulk reminder sent to ${item.client_name}`, actorName);
      } else if (action === 'reassign') {
        item.assignee_id = member?.id ?? null;
        item.assignee_name = member?.name ?? null;
        item.updated_at = new Date().toISOString();
        pushItemHistory(
          item.id,
          member ? `Reassigned to ${member.name}` : 'Cleared assignee',
          actorName
        );
      }
      updated.push(hydrateRequestItem(item));
    }

    pushAudit({
      client_id: null,
      engagement_id: null,
      actor: actorName,
      action: `bulk_${action}`,
      target: `${updated.length} items`,
      humanized:
        action === 'complete'
          ? `Marked ${updated.length} request items complete`
          : action === 'remind'
          ? `Sent reminders for ${updated.length} request items`
          : `Reassigned ${updated.length} request items to ${member?.name ?? 'Unassigned'}`,
    });
    saveStore();

    res.json({ updated });
  });

  // --- Templates ---
  app.get('/api/templates', (_req: Request, res: Response) => {
    res.json(templates);
  });

  app.get('/api/templates/:id', (req: Request, res: Response) => {
    const tpl = templates.find((t) => t.id === req.params.id);
    if (!tpl) return res.status(404).json({ error: 'Template not found.' });
    res.json(tpl);
  });

  app.post('/api/templates', (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().min(1),
      type: z.string().min(1),
      description: z.string().optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a template name and engagement type.' });
    }

    const created: Template = {
      id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: parsed.data.name.trim(),
      type: parsed.data.type.trim(),
      description: parsed.data.description.trim(),
      item_count: 1,
      updated_at: new Date().toISOString(),
      items: [
        {
          id: `tpli_${Date.now()}`,
          label: 'Primary Supporting Document',
          description: 'Describe what the client needs to upload.',
          required: true,
          accepted_types: ['pdf'],
          due_offset_days: 7,
          position: 0,
        },
      ],
    };
    templates = [created, ...templates];
    saveStore();
    res.status(201).json(created);
  });

  app.put('/api/templates/:id', (req: Request, res: Response) => {
    const idx = templates.findIndex((t) => t.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Template not found.' });

    const schema = z.object({
      name: z.string().min(1, 'Template name cannot be empty'),
      type: z.string().min(1, 'Engagement type cannot be empty'),
      description: z.string().optional().default(''),
      items: z.array(TemplateItemSchema),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Check your template items — every item needs a label and at least one file type.' });
    }

    const normalizedItems = parsed.data.items.map((item, position) => ({
      ...item,
      position,
    }));

    const updated: Template = {
      ...templates[idx],
      name: parsed.data.name.trim(),
      type: parsed.data.type.trim(),
      description: parsed.data.description.trim(),
      items: normalizedItems,
      item_count: normalizedItems.length,
      updated_at: new Date().toISOString(),
    };
    templates[idx] = updated;
    saveStore();
    res.json(updated);
  });

  app.delete('/api/templates/:id', (req: Request, res: Response) => {
    const idx = templates.findIndex((t) => t.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Template not found.' });
    templates.splice(idx, 1);
    saveStore();
    res.status(204).end();
  });

  // --- Reports ---
  function buildReportsData() {
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const rows = clientRecords
      .filter((c) => c.status === 'active')
      .map((client) => {
        const items = requestItems.filter((i) => i.client_id === client.id);
        const completed = items.filter((i) => i.status === 'complete');
        const outstanding = items.filter((i) => i.status !== 'complete');
        const overdue = outstanding.filter((i) => new Date(i.due_at).getTime() < nowMs);
        const activeEngs = engagementRecords.filter(
          (e) => e.client_id === client.id && e.status !== 'completed'
        ).length;

        const avgDays =
          completed.length > 0
            ? Number(
                (
                  completed.reduce((sum, item) => {
                    const start = new Date(item.created_at).getTime();
                    const end = new Date(item.completed_at ?? item.updated_at).getTime();
                    return sum + Math.max(0.5, (end - start) / dayMs);
                  }, 0) / completed.length
                ).toFixed(1)
              )
            : client.id === 'cli_harbor'
            ? 11.4
            : 6.2;

        const completionRate =
          items.length > 0 ? Math.round((completed.length / items.length) * 100) : 0;

        const clientMonthlyRecurringCents = retainerRecords
          .filter((r) => r.client_id === client.id && !r.reminders_paused)
          .reduce((sum, r) => sum + normalizeMonthlyCents(r.amount_cents, r.cadence), 0);

        return {
          client_id: client.id,
          client_name: client.name,
          active_engagements: activeEngs,
          outstanding_count: outstanding.length,
          overdue_count: overdue.length,
          avg_days_to_complete: avgDays,
          completion_rate: completionRate,
          completed_count: completed.length,
          monthly_recurring_cents: clientMonthlyRecurringCents,
        };
      });

    const retainerSummary = buildRetainerSummary(retainerRecords.map(enrichRetainer));

    return {
      avg_days_by_client: rows.map((r) => ({
        client_id: r.client_id,
        client_name: r.client_name,
        avg_days_to_complete: r.avg_days_to_complete,
        completed_count: r.completed_count,
      })),
      clients_by_outstanding: [...rows].sort((a, b) => b.outstanding_count - a.outstanding_count),
      recurring_revenue: retainerSummary,
    };
  }

  // --- Recurring Revenue Retainers ---
  app.get('/api/retainers', (req: Request, res: Response) => {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const status = String(req.query.status ?? 'all');
    const clientId = String(req.query.client_id ?? 'all');

    const allEnriched = retainerRecords
      .map(enrichRetainer)
      .sort((a, b) => new Date(a.next_due_at).getTime() - new Date(b.next_due_at).getTime());

    const summary = buildRetainerSummary(allEnriched);
    let filtered = allEnriched;

    if (clientId !== 'all') {
      filtered = filtered.filter((r) => r.client_id === clientId);
    }
    if (status === 'needs_reminder') {
      filtered = filtered.filter((r) => r.status === 'overdue' || r.status === 'due' || r.status === 'reminded');
    } else if (status !== 'all') {
      filtered = filtered.filter((r) => r.status === status);
    }
    if (search) {
      filtered = filtered.filter(
        (r) =>
          r.title.toLowerCase().includes(search) ||
          r.client_name.toLowerCase().includes(search) ||
          r.invoice_note.toLowerCase().includes(search)
      );
    }

    res.json({ retainers: filtered, summary });
  });

  app.post('/api/retainers', (req: AuthedRequest, res: Response) => {
    const parsed = CreateRetainerInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please check the recurring retainer details and try again.',
        details: Object.fromEntries(
          parsed.error.issues.map((i) => [String(i.path[0] ?? 'form'), i.message])
        ),
      });
    }

    const client = clientRecords.find((c) => c.id === parsed.data.client_id);
    if (!client) {
      return res.status(404).json({ error: 'Selected client could not be found.' });
    }

    const actorName = getActorName(req);
    const dueIso = new Date(parsed.data.next_due_at).toISOString();
    const record: RetainerRecord = {
      id: `ret_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      client_id: client.id,
      title: parsed.data.title.trim(),
      cadence: parsed.data.cadence,
      amount_cents: parsed.data.amount_cents,
      next_due_at: Number.isNaN(new Date(dueIso).getTime()) ? daysFromLiveNow(7) : dueIso,
      reminders_paused: Boolean(parsed.data.reminders_paused),
      auto_remind_days_before: parsed.data.auto_remind_days_before ?? 3,
      last_reminded_at: null,
      last_paid_at: null,
      reminder_count: 0,
      invoice_note: (parsed.data.invoice_note ?? '').trim(),
      created_at: new Date().toISOString(),
    };
    retainerRecords = [record, ...retainerRecords];

    pushAudit({
      client_id: client.id,
      engagement_id: null,
      actor: actorName,
      action: 'created_retainer',
      target: record.title,
      humanized: `Added recurring retainer "${record.title}" for ${client.name}`,
    });
    saveStore();

    res.status(201).json(enrichRetainer(record));
  });

  app.patch('/api/retainers/:id', (req: AuthedRequest, res: Response) => {
    const record = retainerRecords.find((r) => r.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Retainer schedule not found.' });

    const schema = z.object({
      title: z.string().min(1).optional(),
      cadence: BillingCadenceSchema.optional(),
      amount_cents: z.number().int().positive().optional(),
      next_due_at: z.string().min(1).optional(),
      reminders_paused: z.boolean().optional(),
      auto_remind_days_before: z.number().int().min(0).max(30).optional(),
      invoice_note: z.string().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Check the retainer details and try again.' });
    }

    const actorName = getActorName(req);
    if (parsed.data.title !== undefined) record.title = parsed.data.title.trim();
    if (parsed.data.cadence !== undefined) record.cadence = parsed.data.cadence;
    if (parsed.data.amount_cents !== undefined) record.amount_cents = parsed.data.amount_cents;
    if (parsed.data.next_due_at !== undefined) {
      const dt = new Date(parsed.data.next_due_at);
      if (!Number.isNaN(dt.getTime())) record.next_due_at = dt.toISOString();
    }
    if (parsed.data.auto_remind_days_before !== undefined) {
      record.auto_remind_days_before = parsed.data.auto_remind_days_before;
    }
    if (parsed.data.invoice_note !== undefined) record.invoice_note = parsed.data.invoice_note.trim();

    if (parsed.data.reminders_paused !== undefined && parsed.data.reminders_paused !== record.reminders_paused) {
      record.reminders_paused = parsed.data.reminders_paused;
      const client = clientRecords.find((c) => c.id === record.client_id);
      pushAudit({
        client_id: record.client_id,
        engagement_id: null,
        actor: actorName,
        action: record.reminders_paused ? 'paused_retainer_reminders' : 'resumed_retainer_reminders',
        target: record.title,
        humanized: `${record.reminders_paused ? 'Paused' : 'Resumed'} billing reminders for ${client?.name ?? 'client'} (${record.title})`,
      });
    }

    saveStore();
    res.json(enrichRetainer(record));
  });

  app.post('/api/retainers/:id/remind', (req: AuthedRequest, res: Response) => {
    const record = retainerRecords.find((r) => r.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Retainer schedule not found.' });
    const client = clientRecords.find((c) => c.id === record.client_id);
    const actorName = getActorName(req);

    record.last_reminded_at = new Date().toISOString();
    record.reminder_count += 1;

    const audit = pushAudit({
      client_id: record.client_id,
      engagement_id: null,
      actor: actorName,
      action: 'reminded_retainer',
      target: record.title,
      humanized: `Sent recurring payment reminder to ${client?.name ?? 'client'} for ${record.title}`,
    });
    saveStore();

    res.json({ sent_at: audit.created_at, retainer: enrichRetainer(record), audit });
  });

  app.post('/api/retainers/:id/mark-paid', (req: AuthedRequest, res: Response) => {
    const record = retainerRecords.find((r) => r.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Retainer schedule not found.' });
    const client = clientRecords.find((c) => c.id === record.client_id);
    const actorName = getActorName(req);

    record.last_paid_at = new Date().toISOString();
    record.next_due_at = advanceDueDate(record.next_due_at, record.cadence);

    const audit = pushAudit({
      client_id: record.client_id,
      engagement_id: null,
      actor: actorName,
      action: 'retainer_paid',
      target: record.title,
      humanized: `Recorded payment for ${client?.name ?? 'client'} — ${record.title}`,
    });
    saveStore();

    res.json({ retainer: enrichRetainer(record), audit });
  });

  app.post('/api/retainers/bulk', (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      retainer_ids: z.array(z.string()).min(1),
      action: z.enum(['remind', 'pause', 'resume']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Select at least one retainer schedule.' });
    }

    const actorName = getActorName(req);
    const updated: Retainer[] = [];
    for (const id of parsed.data.retainer_ids) {
      const record = retainerRecords.find((r) => r.id === id);
      if (!record) continue;
      if (parsed.data.action === 'remind') {
        record.last_reminded_at = new Date().toISOString();
        record.reminder_count += 1;
      } else if (parsed.data.action === 'pause') {
        record.reminders_paused = true;
      } else if (parsed.data.action === 'resume') {
        record.reminders_paused = false;
      }
      updated.push(enrichRetainer(record));
    }

    pushAudit({
      client_id: null,
      engagement_id: null,
      actor: actorName,
      action: `bulk_retainer_${parsed.data.action}`,
      target: `${updated.length} retainers`,
      humanized:
        parsed.data.action === 'remind'
          ? `Sent recurring payment reminders for ${updated.length} retainers`
          : parsed.data.action === 'pause'
          ? `Paused billing reminders for ${updated.length} retainers`
          : `Resumed billing reminders for ${updated.length} retainers`,
    });
    saveStore();

    res.json({ updated });
  });

  app.delete('/api/retainers/:id', (req: AuthedRequest, res: Response) => {
    const idx = retainerRecords.findIndex((r) => r.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Retainer schedule not found.' });
    const [removed] = retainerRecords.splice(idx, 1);
    const actorName = getActorName(req);
    pushAudit({
      client_id: removed.client_id,
      engagement_id: null,
      actor: actorName,
      action: 'deleted_retainer',
      target: removed.title,
      humanized: `${actorName} removed retainer schedule "${removed.title}"`,
    });
    saveStore();
    res.status(204).end();
  });

  app.get('/api/reports', (_req: Request, res: Response) => {
    res.json(buildReportsData());
  });

  app.get('/api/reports/org/export', (req: Request, res: Response) => {
    const format = String(req.query.format ?? 'csv').toLowerCase();
    const report = buildReportsData();

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="outstanding-org-report.json"');
      return res.send(JSON.stringify({ exported_at: new Date().toISOString(), org: orgSettings.name, ...report }, null, 2));
    }

    const header = [
      'Client',
      'Active Engagements',
      `Monthly Retainer (${orgSettings.currency})`,
      'Outstanding Items',
      'Overdue Items',
      'Avg Days to Complete',
      'Completion Rate (%)',
    ];
    const lines = [
      header.join(','),
      ...report.clients_by_outstanding.map((row) =>
        [
          escapeCsvCell(row.client_name),
          escapeCsvCell(row.active_engagements),
          escapeCsvCell(((row.monthly_recurring_cents ?? 0) / 100).toFixed(2)),
          escapeCsvCell(row.outstanding_count),
          escapeCsvCell(row.overdue_count),
          escapeCsvCell(row.avg_days_to_complete),
          escapeCsvCell(row.completion_rate),
        ].join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="outstanding-org-report.csv"');
    return res.send(lines.join('\n'));
  });

  // --- Settings & Team ---
  app.get('/api/settings', (_req: Request, res: Response) => {
    res.json({ org: orgSettings, team: teamMembers });
  });

  app.patch('/api/settings/org', (req: AuthedRequest, res: Response) => {
    const candidate = { ...orgSettings, ...req.body };
    const parsed = OrgSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please check your organization settings and try again.',
        details: Object.fromEntries(
          parsed.error.issues.map((i) => [String(i.path[0] ?? 'form'), i.message])
        ),
      });
    }
    if (!isSafeImageUrl(parsed.data.logo_url)) {
      return res.status(400).json({ error: 'Logo must be a valid image upload or HTTPS image URL.' });
    }
    orgSettings = parsed.data;
    saveStore();
    res.json(orgSettings);
  });

  app.post('/api/settings/team', (req: AuthedRequest, res: Response) => {
    const schema = z.object({
      name: z.string().min(1, 'Enter the team member’s full name'),
      email: z.string().email('Enter a valid work email address'),
      role: TeamRoleSchema,
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Check the team invite fields and try again.',
        details: Object.fromEntries(
          parsed.error.issues.map((i) => [String(i.path[0] ?? 'form'), i.message])
        ),
      });
    }

    const email = parsed.data.email.trim().toLowerCase();
    if (teamMembers.some((m) => m.email.toLowerCase() === email)) {
      return res.status(409).json({
        error: 'That email address is already on your team.',
        details: { email: 'This email address is already invited or active.' },
      });
    }

    const invited: TeamMember = {
      id: `tm_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: parsed.data.name.trim(),
      email,
      role: parsed.data.role,
      invited_at: new Date().toISOString(),
      status: 'invited',
    };
    teamMembers = [...teamMembers, invited];
    saveStore();
    res.status(201).json(invited);
  });

  app.patch('/api/settings/team/:id', (req: Request, res: Response) => {
    const member = teamMembers.find((m) => m.id === req.params.id);
    if (!member) return res.status(404).json({ error: 'Team member not found.' });

    const roleParsed = TeamRoleSchema.safeParse(req.body?.role);
    if (!roleParsed.success) return res.status(400).json({ error: 'Invalid role selected.' });
    member.role = roleParsed.data;
    saveStore();
    res.json(member);
  });

  app.delete('/api/settings/team/:id', (req: Request, res: Response) => {
    const idx = teamMembers.findIndex((m) => m.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Team member not found.' });
    if (teamMembers.length <= 1) {
      return res.status(400).json({ error: 'Keep at least one administrator on the team.' });
    }
    teamMembers.splice(idx, 1);
    saveStore();
    res.status(204).end();
  });

  // --- Public Client Portal Routes ---
  app.get('/public/portal/:token', (req: Request, res: Response) => {
    const token = String(req.params.token ?? '').trim();
    const orgBrand = {
      name: orgSettings.name,
      contact_email: orgSettings.contact_email,
      brand_color: orgSettings.brand_color,
      logo_url: orgSettings.logo_url,
    };

    const engagement = engagementRecords.find((e) => e.public_token === token);
    if (!engagement) {
      return res.json({
        org: orgBrand,
        expired: true,
        invalid: true,
        token,
        client: null,
        engagement: null,
        items: [],
        portal_session_token: signPortalHandshake(token, 'invalid'),
      });
    }

    const portalSessionToken = signPortalHandshake(token, engagement.id);
    const isExpired = new Date(engagement.token_expires_at).getTime() < Date.now();
    if (isExpired) {
      const client = clientRecords.find((c) => c.id === engagement.client_id);
      return res.json({
        org: orgBrand,
        expired: true,
        invalid: false,
        token,
        client: client
          ? { id: client.id, name: client.name, contact_name: client.contact_name, email: client.email }
          : null,
        engagement: {
          id: engagement.id,
          name: engagement.name,
          type: engagement.type,
          period: engagement.period,
          last_used_at: engagement.last_used_at,
        },
        items: [],
        portal_session_token: portalSessionToken,
      });
    }

    // Server-side update of last_used_at on valid portal load
    engagement.last_used_at = new Date().toISOString();
    saveStore();
    const client = clientRecords.find((c) => c.id === engagement.client_id);
    const items = requestItems
      .filter((item) => item.engagement_id === engagement.id)
      .map(hydrateRequestItem);

    return res.json({
      org: orgBrand,
      expired: false,
      invalid: false,
      token,
      client: client
        ? { id: client.id, name: client.name, contact_name: client.contact_name, email: client.email }
        : null,
      engagement: {
        id: engagement.id,
        name: engagement.name,
        type: engagement.type,
        period: engagement.period,
        last_used_at: engagement.last_used_at,
      },
      items,
      portal_session_token: portalSessionToken,
    });
  });

  app.post('/public/upload', (req: Request, res: Response) => {
    const parsed = PublicUploadInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please choose a valid file under 15 MB and try again.' });
    }

    const { token, request_item_id, filename, mime_type, size_bytes, data_url, note } = parsed.data;
    const portalHandshake = req.get('x-portal-handshake')?.trim() ?? '';
    if (!verifyRequestOriginAndHeader(req) || !verifyPortalHandshake(portalHandshake, token)) {
      return res.status(401).json({
        error: 'Portal upload handshake expired. Refreshing session…',
        code: 'PORTAL_HANDSHAKE_REQUIRED',
      });
    }

    const engagement = engagementRecords.find((e) => e.public_token === token);
    if (!engagement || new Date(engagement.token_expires_at).getTime() < Date.now()) {
      return res.status(403).json({ error: 'This upload link has expired. Request a new link from your advisor.' });
    }

    const item = requestItems.find(
      (i) => i.id === request_item_id && i.engagement_id === engagement.id
    );
    if (!item) {
      return res.status(404).json({ error: 'That document request could not be found.' });
    }

    if (!/^data:[a-z0-9.+/-]+;base64,/i.test(data_url)) {
      return res.status(400).json({ error: 'Invalid file encoding. Please reselect the file and try again.' });
    }

    const cleanName = sanitizeFilename(filename);
    const client = clientRecords.find((c) => c.id === engagement.client_id);
    const uploaderLabel = client ? `${client.contact_name} (Client)` : 'Client';

    const attachment: Attachment = {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      request_item_id: item.id,
      filename: cleanName,
      mime_type,
      size_bytes,
      uploaded_by: uploaderLabel,
      uploaded_at: new Date().toISOString(),
      data_url,
      note: note?.trim() || undefined,
    };

    attachmentsByItem.set(item.id, [attachment, ...(attachmentsByItem.get(item.id) ?? [])]);
    item.upload_count += 1;
    item.status = 'uploaded';
    item.rejection_reason = null;
    item.updated_at = new Date().toISOString();
    engagement.last_used_at = new Date().toISOString();

    pushItemHistory(item.id, `Client uploaded ${cleanName}`, uploaderLabel);
    pushAudit({
      client_id: item.client_id,
      engagement_id: item.engagement_id,
      actor: uploaderLabel,
      action: 'uploaded',
      target: item.label,
      humanized: `${item.client_name} uploaded ${item.label}`,
    });
    saveStore();

    res.status(201).json({ item: hydrateRequestItem(item) });
  });

  app.post('/public/request-link', (req: Request, res: Response) => {
    const token = String(req.body?.token ?? '').trim();
    const email = String(req.body?.email ?? '').trim();
    const portalHandshake = req.get('x-portal-handshake')?.trim() ?? '';
    if (!verifyRequestOriginAndHeader(req) || !verifyPortalHandshake(portalHandshake, token)) {
      return res.status(401).json({
        error: 'Portal handshake expired. Refreshing session…',
        code: 'PORTAL_HANDSHAKE_REQUIRED',
      });
    }

    const engagement = engagementRecords.find((e) => e.public_token === token);

    pushAudit({
      client_id: engagement?.client_id ?? null,
      engagement_id: engagement?.id ?? null,
      actor: email || 'Client',
      action: 'requested_new_link',
      target: engagement?.name ?? 'Upload portal',
      humanized: `Client requested a fresh upload link${engagement ? ` for ${engagement.name}` : ''}`,
    });
    saveStore();

    res.json({
      ok: true,
      message: `We notified ${orgSettings.name}. You will receive a fresh upload link shortly.`,
    });
  });

  // --- Vite dev middleware / static prod serving ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Outstanding server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Outstanding server:', err);
  process.exit(1);
});
