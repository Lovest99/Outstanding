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
          ? `Send this private link to ${clientName}. No client account or password is required.`
          : `${clientName} does not have an active engagement yet. Create an engagement first to generate an upload link.`
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      {token ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              label="Client portal link"
              value={fullUrl}
              readOnly
              onFocus={(e) => e.currentTarget.select()}
              className="font-mono text-xs"
            />
            <div className="sm:pt-7">
              <Button
                variant="primary"
                onClick={() => void copyText(fullUrl, 'link')}
                className="w-full sm:w-auto"
              >
                {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedLink ? 'Copied' : 'Copy link'}
              </Button>
            </div>
          </div>

          <div className="border-t border-slate-200/90 pt-4 space-y-3">
            <Textarea
              label="Customize client message"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="min-h-[84px] text-sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <MessageSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                WhatsApp
              </a>
              <a
                href={emailUrl}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <Mail className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                Email
              </a>
              <Button
                variant="secondary"
                onClick={() => void copyText(messageText, 'message')}
              >
                {copiedMsg ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedMsg ? 'Copied' : 'Copy text'}
              </Button>
            </div>
          </div>

          <div className="border-t border-slate-200/90 pt-4 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Preview exactly what {clientName} sees on desktop and mobile.
            </p>
            <Link
              to={portalPath}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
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
