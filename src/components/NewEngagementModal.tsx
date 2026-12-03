import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Client, Engagement, Template } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { Button, Input, Modal, Select, useToast } from '@/packages/ui';

export interface NewEngagementModalProps {
  open: boolean;
  onClose: () => void;
  defaultClientId?: string;
  onCreated?: (engagement: Engagement) => void;
}

export function NewEngagementModal({
  open,
  onClose,
  defaultClientId,
  onCreated,
}: NewEngagementModalProps) {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [clients, setClients] = useState<Client[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [clientId, setClientId] = useState(defaultClientId ?? '');
  const [name, setName] = useState('');
  const [type, setType] = useState('Tax Preparation');
  const [period, setPeriod] = useState('FY 2026');
  const [templateId, setTemplateId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([outstandingApi.getClients(), outstandingApi.getTemplates()])
      .then(([clientList, templateList]) => {
        if (!active) return;
        setClients(clientList);
        setTemplates(templateList);
        if (defaultClientId) {
          setClientId(defaultClientId);
        } else if (clientList.length > 0 && !clientId) {
          setClientId(clientList[0].id);
        }
      })
      .catch(() => {
        // Keep form interactive
      });
    return () => {
      active = false;
    };
  }, [open, defaultClientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!clientId) nextErrors.clientId = 'Select a client for this engagement.';
    if (!name.trim()) nextErrors.name = 'Enter an engagement name (e.g. FY26 Tax Return).';
    if (!type.trim()) nextErrors.type = 'Enter an engagement type.';
    if (!period.trim()) nextErrors.period = 'Enter the reporting period.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const created = await outstandingApi.createEngagement({
        client_id: clientId,
        name: name.trim(),
        type: type.trim(),
        period: period.trim(),
        template_id: templateId || undefined,
      });
      pushToast({
        tone: 'success',
        title: 'Engagement created',
        description: `${created.name} is ready for document collection.`,
      });
      setName('');
      setTemplateId('');
      onClose();
      if (onCreated) {
        onCreated(created);
      } else {
        navigate(`/app/engagements/${created.id}`);
      }
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not create engagement',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New engagement"
      description="Create a document collection checklist and generate a unique client upload link."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="new-engagement-form" variant="primary" loading={submitting}>
            Create engagement
          </Button>
        </>
      }
    >
      <form id="new-engagement-form" onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Client"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          error={errors.clientId}
          placeholder="Select a client"
          options={clients.map((c) => ({ value: c.id, label: c.name }))}
        />
        <Input
          label="Engagement name"
          placeholder="e.g. FY26 Corporate Tax Pack"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Type"
            placeholder="e.g. Tax Preparation"
            value={type}
            onChange={(e) => setType(e.target.value)}
            error={errors.type}
          />
          <Input
            label="Period"
            placeholder="e.g. FY 2026 or Q4 2026"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            error={errors.period}
          />
        </div>
        <Select
          label="Start from template (optional)"
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          options={[
            { value: '', label: 'Blank checklist (add items later)' },
            ...templates.map((t) => ({
              value: t.id,
              label: `${t.name} (${t.item_count} items)`,
            })),
          ]}
        />
      </form>
    </Modal>
  );
}
