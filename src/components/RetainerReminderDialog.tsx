import React, { useEffect, useState } from 'react';
import { Bell, Check, Copy, Mail, MessageSquare } from 'lucide-react';
import type { Retainer } from '@/packages/core/schemas/outstanding';
import { formatAbsoluteDate, formatCadenceShort, formatCurrency } from '@/packages/core/utils/date';
import { Button, Modal, Textarea, useToast } from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';

export interface RetainerReminderDialogProps {
  retainer: Retainer | null;
  onClose: () => void;
  onConfirmRemind: (retainer: Retainer) => Promise<void>;
}

export function RetainerReminderDialog({
  retainer,
  onClose,
  onConfirmRemind,
}: RetainerReminderDialogProps) {
  const { pushToast } = useToast();
  const { org } = useOrg();
  const [sending, setSending] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const firmName = org?.name ?? 'Alder & Reid Advisory';
  const amountFormatted = retainer ? formatCurrency(retainer.amount_cents, retainer.currency) : '';
  const dueFormatted = retainer ? formatAbsoluteDate(retainer.next_due_at) : '';
  const cadenceLabel = retainer ? formatCadenceShort(retainer.cadence) : '';

  const defaultMessage = retainer
    ? `Hi ${retainer.client_contact_name}, this is a quick reminder from ${firmName} regarding your ${retainer.title} (${amountFormatted}${cadenceLabel}), due ${dueFormatted}.${
        retainer.invoice_note ? ` Reference: ${retainer.invoice_note}.` : ''
      } Please let us know once payment has been scheduled or reply with any questions.`
    : '';

  const [messageText, setMessageText] = useState(defaultMessage);

  useEffect(() => {
    if (retainer) {
      setMessageText(defaultMessage);
      setCopiedMsg(false);
    }
  }, [retainer, defaultMessage]);

  const cleanPhone = (retainer?.client_phone ?? '').replace(/[^\d]/g, '');
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;
  const emailUrl = `mailto:${encodeURIComponent(
    retainer?.client_email ?? ''
  )}?subject=${encodeURIComponent(
    retainer
      ? `Payment reminder: ${retainer.title} (${amountFormatted}) — ${firmName}`
      : 'Payment reminder'
  )}&body=${encodeURIComponent(messageText)}`;

  const handleCopy = async () => {
    if (!messageText) return;
    try {
      await navigator.clipboard.writeText(messageText);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
      pushToast({
        tone: 'success',
        title: 'Reminder message copied',
        description: `Ready to paste for ${retainer?.client_name}.`,
      });
    } catch {
      pushToast({
        tone: 'error',
        title: 'Could not copy automatically',
        description: 'Select the message text and copy manually.',
      });
    }
  };

  const handleSendAndLog = async () => {
    if (!retainer) return;
    setSending(true);
    try {
      await onConfirmRemind(retainer);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={Boolean(retainer)}
      onClose={onClose}
      title="Payment reminder"
      description={
        retainer
          ? `${retainer.client_name} · ${amountFormatted}${cadenceLabel} · Due ${dueFormatted}`
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button variant="primary" loading={sending} onClick={() => void handleSendAndLog()}>
            <Bell className="h-4 w-4" aria-hidden="true" />
            Send & log
          </Button>
        </>
      }
    >
      {retainer && (
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200/85 bg-slate-50/75 px-3 py-2 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <p className="font-medium text-slate-900 truncate">{retainer.client_contact_name}</p>
              <p className="text-slate-500 truncate">{retainer.client_email}</p>
            </div>
            <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
              {amountFormatted}
              {cadenceLabel}
            </span>
          </div>

          <Textarea
            label="Reminder message"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="min-h-[80px] text-sm"
          />

          <div className="grid grid-cols-3 gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <MessageSquare className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
            <a
              href={emailUrl}
              className="inline-flex min-h-[40px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <Mail className="h-4 w-4 text-[#1E3A5F] shrink-0" aria-hidden="true" />
              <span>Email</span>
            </a>
            <Button
              variant="secondary"
              onClick={() => void handleCopy()}
              className="min-h-[40px] sm:min-h-[38px] px-2.5 text-xs sm:text-sm"
            >
              {copiedMsg ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
              <span>{copiedMsg ? 'Copied' : 'Copy text'}</span>
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
