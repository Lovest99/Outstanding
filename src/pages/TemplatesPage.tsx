import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, ArrowRight, Search } from 'lucide-react';
import type { Template } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatAbsoluteDate } from '@/packages/core/utils/date';
import {
  Button,
  CardSkeleton,
  EmptyState,
  Input,
  Modal,
  Select,
  Textarea,
  useToast,
} from '@/packages/ui';

export function TemplatesPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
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

  const templateTypes = useMemo(() => {
    const unique = Array.from(new Set(templates.map((t) => t.type).filter(Boolean))).sort();
    return unique;
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (typeFilter !== 'all' && tpl.type !== typeFilter) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.type.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.items.some((it) => it.label.toLowerCase().includes(q))
      );
    });
  }, [templates, search, typeFilter]);

  const hasFilters = search.trim().length > 0 || typeFilter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
            Templates
          </h1>
          <p className="mt-1 text-base sm:text-sm text-slate-600">
            Reusable document checklists you can apply to new engagements in one click.
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          New template
        </Button>
      </div>

      {!loading && templates.length > 0 && (
        <div className="surface-card p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-8">
            <Input
              aria-label="Search templates"
              placeholder="Search templates or checklist items…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="sm:col-span-4">
            <Select
              aria-label="Filter templates by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All engagement types' },
                ...templateTypes.map((t) => ({ value: t, label: t })),
              ]}
            />
          </div>
        </div>
      )}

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
      ) : filteredTemplates.length === 0 ? (
        <EmptyState
          title="No matching templates"
          description="Try a different search keyword or reset the engagement type filter."
          ctaLabel={hasFilters ? 'Reset filters' : undefined}
          onCtaClick={
            hasFilters
              ? () => {
                  setSearch('');
                  setTypeFilter('all');
                }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((tpl) => {
            const previewItems = tpl.items.slice(0, 3);
            const moreCount = Math.max(0, tpl.items.length - previewItems.length);
            const requiredCount = tpl.items.filter((i) => i.required).length;
            const optionalCount = Math.max(0, tpl.items.length - requiredCount);
            return (
              <Link
                key={tpl.id}
                to={`/app/templates/${tpl.id}`}
                className="group surface-card-interactive flex flex-col justify-between p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500 truncate">{tpl.type}</p>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                      {requiredCount} req{optionalCount > 0 ? ` · ${optionalCount} opt` : ''}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-slate-900 group-hover:text-[#1E3A5F] transition-colors">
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
        description="Create a reusable document checklist for future engagements."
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
        <form id="new-template-form" onSubmit={handleCreate} className="space-y-2.5">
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
            className="min-h-[64px]"
          />
        </form>
      </Modal>
    </div>
  );
}
