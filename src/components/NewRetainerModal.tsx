import React, { useEffect, useState } from 'react';
import type { BillingCadence, Client, Retainer } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { Button, Input, Modal, Select, Switch, Textarea, useToast } from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';

export interface NewRetainerModalProps {
  open: boolean;
  onClose: () => void;
  defaultClientId?: string;
  onCreated?: (retainer: Retainer) => void;
}

function defaultDueDateInput(): string {
  const dt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

export function NewRetainerModal({
  open,
  onClose,
  defaultClientId,
  onCreated,
}: NewRetainerModalProps) {
  const { pushToast } = useToast();
  const { org } = useOrg();

  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState(defaultClientId ?? '');
  const [title, setTitle] = useState('');
  const [cadence, setCadence] = useState<BillingCadence>('monthly');
  const [amountInput, setAmountInput] = useState('2500');
  const [dueDate, setDueDate] = useState(defaultDueDateInput);
  const [leadDays, setLeadDays] = useState('3');
  const [invoiceNote, setInvoiceNote] = useState('');
  const [remindersPaused, setRemindersPaused] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setDueDate(defaultDueDateInput());
    outstandingApi
      .getClients()
      .then((c) => {
        setClients(c);
        if (defaultClientId) {
          setClientId(defaultClientId);
        } else if (c.length > 0 && !clientId) {
          setClientId(c[0].id);
        }
      })
      .catch(() => {
        // Handled on submit if missing
      });
  }, [open, defaultClientId, clientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!clientId) errs.client_id = 'Select a client.';
    if (!title.trim()) errs.title = 'Enter a retainer or advisory fee title.';
    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      errs.amount = 'Enter a valid amount greater than zero.';
    }
    if (!dueDate) errs.next_due_at = 'Select the next billing due date.';

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const created = await outstandingApi.createRetainer({
        client_id: clientId,
        title: title.trim(),
        cadence,
        amount_cents: Math.round(parsedAmount * 100),
        next_due_at: new Date(`${dueDate}T12:00:00.000Z`).toISOString(),
        auto_remind_days_before: Math.max(0, Math.min(30, Number(leadDays) || 3)),
        invoice_note: invoiceNote.trim(),
        reminders_paused: remindersPaused,
      });
      pushToast({
        tone: 'success',
        title: `Added "${created.title}"`,
        description: `Recurring billing reminders scheduled for ${created.client_name}.`,
      });
      setTitle('');
      setInvoiceNote('');
      onCreated?.(created);
      onClose();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not add retainer',
        description: err instanceof Error ? err.message : 'Please check your entries and try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New recurring retainer"
      description="Schedule recurring consulting fees and automatic client payment reminders."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="new-retainer-form" variant="primary" loading={submitting}>
            Save retainer
          </Button>
        </>
      }
    >
      <form id="new-retainer-form" onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Client"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          disabled={Boolean(defaultClientId)}
          error={errors.client_id}
          options={
            clients.length === 0
              ? [{ value: '', label: 'Loading clients…' }]
              : clients.map((c) => ({ value: c.id, label: c.name }))
          }
        />

        <Input
          label="Retainer / fee description"
          placeholder="e.g. Monthly Fractional CFO Retainer"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={errors.title}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label={`Amount (${org?.currency ?? 'USD'})`}
            type="number"
            min="1"
            step="0.01"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            error={errors.amount}
            className="font-mono tabular-nums"
          />
          <Select
            label="Billing cadence"
            value={cadence}
            onChange={(e) => setCadence(e.target.value as BillingCadence)}
            options={[
              { value: 'monthly', label: 'Monthly' },
              { value: 'quarterly', label: 'Quarterly' },
              { value: 'annual', label: 'Annual' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Next due date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            error={errors.next_due_at}
            className="font-mono"
          />
          <Input
            label="Remind days before due"
            type="number"
            min={0}
            max={30}
            value={leadDays}
            onChange={(e) => setLeadDays(e.target.value)}
            className="font-mono tabular-nums"
          />
        </div>

        <Textarea
          label="Payment / invoice reference (optional)"
          placeholder="e.g. ACH / Wire · INV-2026-1208 · Net 15"
          value={invoiceNote}
          onChange={(e) => setInvoiceNote(e.target.value)}
          className="min-h-[76px]"
        />

        <Switch
          checked={remindersPaused}
          onChange={setRemindersPaused}
          label="Start with billing reminders paused"
          description="Keep on schedule without sending automated payment follow-ups yet."
        />
      </form>
    </Modal>
  );
}
