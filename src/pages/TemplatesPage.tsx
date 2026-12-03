import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, ArrowRight } from 'lucide-react';
import type { Template } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatAbsoluteDate } from '@/packages/core/utils/date';
import {
  Button,
  CardSkeleton,
  EmptyState,
  Input,
  Modal,
  Textarea,
  useToast,
} from '@/packages/ui';

export function TemplatesPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('Tax Preparation');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await outstandingApi.getTemplates();
      setTemplates(list);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not load templates',
        description: err instanceof Error ? err.message : 'Try refreshing the page.',
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Give this template a clear name.';
    if (!type.trim()) errs.type = 'Specify the engagement type (e.g. Tax Preparation).';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setCreating(true);
    try {
      const created = await outstandingApi.createTemplate({
        name: name.trim(),
        type: type.trim(),
        description: description.trim(),
      });
      setCreateOpen(false);
      setName('');
      setDescription('');
      pushToast({
        tone: 'success',
        title: `Created "${created.name}"`,
      });
      navigate(`/app/templates/${created.id}`);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not create template',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Templates</h1>
          <p className="mt-1 text-base sm:text-sm text-slate-600">
            Reusable document checklists you can apply to new engagements in one click.
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New template
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : templates.length === 0 ? (
        <EmptyState
          title="No checklist templates yet"
          description="Create a reusable template for your most common engagements so your team never rebuilds checklists from scratch."
          ctaLabel="New template"
          onCtaClick={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => {
            const previewItems = tpl.items.slice(0, 3);
            const moreCount = Math.max(0, tpl.items.length - previewItems.length);
            return (
              <Link
                key={tpl.id}
                to={`/app/templates/${tpl.id}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.05)] transition-[border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">{tpl.type}</p>
                  <h2 className="mt-1 text-base font-semibold text-slate-900 group-hover:text-[#1E3A5F] transition-colors">
                    {tpl.name}
                  </h2>
                  {tpl.description && (
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {tpl.description}
                    </p>
                  )}

                  {previewItems.length > 0 && (
                    <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      {previewItems.map((item, idx) => (
                        <li key={item.id} className="flex items-baseline gap-2 truncate">
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span className="truncate">{item.label}</span>
                        </li>
                      ))}
                      {moreCount > 0 && (
                        <li className="text-[11px] text-slate-400 pl-6">
                          +{moreCount} more {moreCount === 1 ? 'item' : 'items'}
                        </li>
                      )}
                    </ul>
                  )}
                </div>

                <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono tabular-nums font-medium text-slate-700">
                    {tpl.item_count} {tpl.item_count === 1 ? 'item' : 'items'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500 group-hover:text-[#1E3A5F]">
                    Updated {formatAbsoluteDate(tpl.updated_at)}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New template"
        description="Start a reusable checklist template and customize its document items."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" form="new-template-form" variant="primary" loading={creating}>
              Create template
            </Button>
          </>
        }
      >
        <form id="new-template-form" onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Template name"
            placeholder="e.g. Monthly Bookkeeping Pack"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
          />
          <Input
            label="Engagement type"
            placeholder="e.g. Tax Preparation, Advisory Close, Audit"
            value={type}
            onChange={(e) => setType(e.target.value)}
            error={errors.type}
          />
          <Textarea
            label="Description (optional)"
            placeholder="When should your team use this template?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[76px]"
          />
        </form>
      </Modal>
    </div>
  );
}
