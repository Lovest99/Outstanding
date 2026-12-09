import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type {
  Attachment,
  AuditLogEntry,
  BillingCadence,
  ItemHistoryEvent,
  ItemNote,
  OrgSettings,
  RequestItem,
  TeamMember,
  Template,
} from '../schemas/outstanding';

export interface PersistedClientRecord {
  id: string;
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  status: 'active' | 'archived';
  reminders_paused: boolean;
  created_at: string;
}

export interface PersistedEngagementRecord {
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

export interface PersistedRetainerRecord {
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

export interface PersistedStoreSnapshot {
  version: 1;
  updated_at: string;
  orgSettings: OrgSettings;
  teamMembers: TeamMember[];
  templates: Template[];
  clientRecords: PersistedClientRecord[];
  engagementRecords: PersistedEngagementRecord[];
  retainerRecords: PersistedRetainerRecord[];
  requestItems: RequestItem[];
  attachmentsByItem: Record<string, Attachment[]>;
  notesByItem: Record<string, ItemNote[]>;
  historyByItem: Record<string, ItemHistoryEvent[]>;
  auditLog: AuditLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'outstanding-db.json');

let writeQueue: Promise<void> = Promise.resolve();

export function loadPersistedStore(): PersistedStoreSnapshot | null {
  try {
    if (!fs.existsSync(DB_FILE)) return null;
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as PersistedStoreSnapshot;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !parsed.orgSettings ||
      !Array.isArray(parsed.clientRecords) ||
      !Array.isArray(parsed.engagementRecords) ||
      !Array.isArray(parsed.requestItems)
    ) {
      return null;
    }
    return parsed;
  } catch (err) {
    console.warn('Could not load persisted Outstanding store, using seeded state:', err);
    return null;
  }
}

export function persistStoreSnapshot(snapshot: PersistedStoreSnapshot): Promise<void> {
  const payload = JSON.stringify(snapshot, null, 2);
  writeQueue = writeQueue
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
      await fsp.writeFile(tmpFile, payload, 'utf8');
      await fsp.rename(tmpFile, DB_FILE);
    })
    .catch((err) => {
      console.error('Failed to persist Outstanding store:', err);
    });
  return writeQueue;
}
