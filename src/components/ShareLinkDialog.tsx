import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, Mail, MessageSquare, ExternalLink } from 'lucide-react';
import { Button, Input, Modal, Textarea, useToast } from '@/packages/ui';

export interface ShareLinkDialogProps {
  open: boolean;
  onClose: () => void;
  clientName: string;
  contactEmail?: string;
  contactPhone?: string;
  engagementName?: string;
  token: string | null;
}

export function ShareLinkDialog({
  open,
  onClose,
  clientName,
  contactEmail,
  contactPhone,
  engagementName,
  token,
}: ShareLinkDialogProps) {
  const { pushToast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const portalPath = token ? `/p/${token}` : '';
  const fullUrl = token ? `${origin}${portalPath}` : '';

  const defaultMessage = `Hi ${clientName}, please upload your requested documents${
    engagementName ? ` for ${engagementName}` : ''
  } using this secure link (no login required): ${fullUrl}`;

  const [messageText, setMessageText] = useState(defaultMessage);

  useEffect(() => {
    if (open) {
      setMessageText(defaultMessage);
      setCopiedLink(false);
      setCopiedMsg(false);
    }
  }, [open, defaultMessage]);

  const cleanPhone = (contactPhone ?? '').replace(/[^\d]/g, '');
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;
  const emailUrl = `mailto:${encodeURIComponent(
    contactEmail ?? ''
  )}?subject=${encodeURIComponent(
    `Document upload link${engagementName ? ` — ${engagementName}` : ''}`
  )}&body=${encodeURIComponent(messageText)}`;

  const copyText = async (text: string, kind: 'link' | 'message') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'link') {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedMsg(true);
        window.setTimeout(() => setCopiedMsg(false), 2000);
      }
      pushToast({
        tone: 'success',
        title: kind === 'link' ? 'Upload link copied' : 'Preset message copied',
        description: `Ready to paste and share with ${clientName}.`,
      });
    } catch {
      pushToast({
        tone: 'error',
        title: 'Could not copy automatically',
        description: 'Select the field above and press Ctrl+C or Cmd+C.',
      });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share upload link"
      description={
        token
          ? `Send this private, passwordless link to ${clientName}.`
          : `${clientName} needs an active engagement before an upload link can be shared.`
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      {token ? (
        <div className="space-y-3">
          <div className="flex items-end gap-2">
            <Input
              label="Client portal link"
              value={fullUrl}
              readOnly
              onFocus={(e) => e.currentTarget.select()}
              className="font-mono text-xs"
            />
            <Button
              variant="primary"
              onClick={() => void copyText(fullUrl, 'link')}
              className="min-h-[40px] sm:min-h-[38px] shrink-0"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedLink ? 'Copied' : 'Copy'}
            </Button>
          </div>

          <div className="border-t border-slate-200/90 pt-3 space-y-2.5">
            <Textarea
              label="Preset message"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="min-h-[68px] text-sm"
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
                onClick={() => void copyText(messageText, 'message')}
                className="min-h-[40px] sm:min-h-[38px] px-2.5 text-xs sm:text-sm"
              >
                {copiedMsg ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
                <span>{copiedMsg ? 'Copied' : 'Copy text'}</span>
              </Button>
            </div>
          </div>

          <div className="border-t border-slate-200/90 pt-2.5 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500 truncate">
              Preview {clientName}’s upload view
            </p>
            <Link
              to={portalPath}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
            >
              Open portal
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          Add an engagement from the client detail page to generate a secure upload link.
        </p>
      )}
    </Modal>
  );
}
