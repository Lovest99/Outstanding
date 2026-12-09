import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, GripVertical, Plus, Trash2 } from 'lucide-react';
import {
  ACCEPTED_FILE_TYPE_OPTIONS,
  type AcceptedFileType,
  type Template,
  type TemplateItem,
} from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Skeleton,
  Switch,
  cn,
  useToast,
} from '@/packages/ui';

interface SortableItemRowProps {
  item: TemplateItem;
  index: number;
  total: number;
  error?: string;
  onChange: (updated: TemplateItem) => void;
  onBlurSave: () => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: (item: TemplateItem) => void;
  onRequestDelete: (item: TemplateItem) => void;
}

function SortableItemRow({
  item,
  index,
  total,
  error,
  onChange,
  onBlurSave,
  onMove,
  onDuplicate,
  onRequestDelete,
}: SortableItemRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const toggleFileType = (type: AcceptedFileType) => {
    const exists = item.accepted_types.includes(type);
    if (exists && item.accepted_types.length === 1) return;
    const nextTypes = exists
      ? item.accepted_types.filter((t) => t !== type)
      : [...item.accepted_types, type];
    onChange({ ...item, accepted_types: nextTypes });
    onBlurSave();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'p-4 sm:p-5 space-y-4 transition-[border-color,box-shadow]',
        isDragging
          ? 'rounded-xl border border-[#1E3A5F] bg-white shadow-xl z-20'
          : 'surface-card'
      )}
    >
      <div className="flex items-start gap-2.5 sm:gap-3.5">
        <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
          <span
            aria-hidden="true"
            className="font-mono tabular-nums text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200/80 rounded-md px-1.5 py-0.5 leading-none"
          >
            {String(index + 1).padStart(2, '0')}
          </span>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Drag item ${index + 1} to reorder`}
            className="px-1.5 min-h-[36px] sm:min-h-[30px] text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </Button>
          {/* Keyboard & touch accessible move up / down controls */}
          <div className="flex flex-col gap-0.5">
            <Button
              variant="ghost"
              size="sm"
              disabled={index === 0}
              aria-label={`Move item ${index + 1} up`}
              onClick={() => onMove(index, index - 1)}
              className="px-1.5 min-h-[36px] sm:min-h-[26px] text-slate-400 hover:text-slate-700"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={index === total - 1}
              aria-label={`Move item ${index + 1} down`}
              onClick={() => onMove(index, index + 1)}
              className="px-1.5 min-h-[36px] sm:min-h-[26px] text-slate-400 hover:text-slate-700"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
            <div className="md:col-span-6">
              <Input
                label={`Item ${index + 1} label`}
                value={item.label}
                placeholder="e.g. December Bank Statement"
                onChange={(e) => onChange({ ...item, label: e.target.value })}
                onBlur={onBlurSave}
                error={error}
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Due offset
              </label>
              <div className="flex items-center gap-2">
                <div className="w-24">
                  <Input
                    aria-label={`Due offset days for ${item.label || `item ${index + 1}`}`}
                    type="number"
                    min={0}
                    max={365}
                    value={item.due_offset_days}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(365, Number(e.target.value) || 0));
                      onChange({ ...item, due_offset_days: val });
                    }}
                    onBlur={onBlurSave}
                    className="font-mono tabular-nums"
                  />
                </div>
                <span className="text-sm text-slate-600 whitespace-nowrap">days after start</span>
              </div>
            </div>

            <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2 md:pt-7">
              <Switch
                checked={item.required}
                onChange={(checked) => {
                  onChange({ ...item, required: checked });
                  onBlurSave();
                }}
                label="Required"
              />
            </div>
          </div>

          <Input
            label="Instructions for client"
            value={item.description}
            placeholder="Explain where to export or what pages to include"
            onChange={(e) => onChange({ ...item, description: e.target.value })}
            onBlur={onBlurSave}
          />

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
            <div>
              <p className="text-xs font-medium text-slate-600 mb-1.5">Accepted file types</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {ACCEPTED_FILE_TYPE_OPTIONS.map((opt) => {
                  const active = item.accepted_types.includes(opt.value);
                  return (
                    <Button
                      key={opt.value}
                      variant={active ? 'primary' : 'secondary'}
                      size="sm"
                      aria-pressed={active}
                      onClick={() => toggleFileType(opt.value)}
                      className="min-h-[40px] sm:min-h-[30px] px-2.5 text-xs"
                    >
                      {opt.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDuplicate(item)}
                aria-label={`Duplicate ${item.label}`}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Duplicate
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onRequestDelete(item)}
                className="text-red-700 hover:bg-red-50 hover:text-red-800"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TemplateEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [template, setTemplate] = useState<Template | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [savedTime, setSavedTime] = useState<string | null>(null);
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<TemplateItem | null>(null);
  const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState(false);
  const [deletingTemplate, setDeletingTemplate] = useState(false);

  const debounceRef = useRef<number | null>(null);
  const latestTemplateRef = useRef<Template | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (!id) return;
    let active = true;
    outstandingApi
      .getTemplate(id)
      .then((data) => {
        if (!active) return;
        setTemplate(data);
        latestTemplateRef.current = data;
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Template not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [id]);

  const persistTemplate = useCallback(
    async (draft: Template) => {
      const errs: Record<string, string> = {};
      for (const item of draft.items) {
        if (!item.label.trim()) {
          errs[item.id] = 'Enter a label for this item before saving.';
        }
      }
      setItemErrors(errs);
      if (!draft.name.trim() || Object.keys(errs).length > 0) {
        setSaveState('error');
        return;
      }

      setSaveState('saving');
      try {
        const saved = await outstandingApi.updateTemplate(draft.id, {
          name: draft.name,
          type: draft.type,
          description: draft.description,
          items: draft.items.map((item, position) => ({ ...item, position })),
        });
        setTemplate(saved);
        latestTemplateRef.current = saved;
        setSaveState('saved');
        setSavedTime(
          new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date())
        );
      } catch (err) {
        setSaveState('error');
        pushToast({
          tone: 'error',
          title: 'Auto-save failed',
          description: err instanceof Error ? err.message : 'Your last change could not be saved.',
        });
      }
    },
    [pushToast]
  );

  const scheduleAutoSave = useCallback(
    (draftOverride?: Template) => {
      if (draftOverride) {
        latestTemplateRef.current = draftOverride;
      }
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }
      debounceRef.current = window.setTimeout(() => {
        if (latestTemplateRef.current) {
          void persistTemplate(latestTemplateRef.current);
        }
      }, 450);
    },
    [persistTemplate]
  );

  const updateDraft = (updater: (prev: Template) => Template, immediateSave = false) => {
    setTemplate((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      latestTemplateRef.current = next;
      if (immediateSave) {
        void persistTemplate(next);
      }
      return next;
    });
  };

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (!template || fromIndex === toIndex || toIndex < 0 || toIndex >= template.items.length) return;
    const reordered = arrayMove(template.items, fromIndex, toIndex).map((item, position) => ({
      ...item,
      position,
    }));
    updateDraft((prev) => ({ ...prev, items: reordered, item_count: reordered.length }), true);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !template) return;

    const oldIndex = template.items.findIndex((i) => i.id === active.id);
    const newIndex = template.items.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    moveItem(oldIndex, newIndex);
  };

  const handleAddItem = () => {
    if (!template) return;
    const nextItem: TemplateItem = {
      id: `tpli_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: 'New document request',
      description: '',
      required: true,
      accepted_types: ['pdf'],
      due_offset_days: 7,
      position: template.items.length,
    };
    updateDraft(
      (prev) => ({
        ...prev,
        items: [...prev.items, nextItem],
        item_count: prev.items.length + 1,
      }),
      true
    );
  };

  const handleDuplicateItem = (source: TemplateItem) => {
    if (!template) return;
    const copy: TemplateItem = {
      ...source,
      id: `tpli_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: `${source.label} (copy)`,
    };
    const idx = template.items.findIndex((i) => i.id === source.id);
    const nextItems = [...template.items];
    nextItems.splice(idx + 1, 0, copy);
    updateDraft(
      (prev) => ({
        ...prev,
        items: nextItems.map((it, position) => ({ ...it, position })),
        item_count: nextItems.length,
      }),
      true
    );
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete || !template) return;
    const targetId = pendingDelete.id;
    setPendingDelete(null);
    updateDraft((prev) => {
      const remaining = prev.items
        .filter((i) => i.id !== targetId)
        .map((item, position) => ({ ...item, position }));
      return { ...prev, items: remaining, item_count: remaining.length };
    }, true);
    pushToast({
      tone: 'success',
      title: 'Checklist item deleted',
    });
  };

  const handleDeleteTemplate = async () => {
    if (!template) return;
    setDeletingTemplate(true);
    try {
      await outstandingApi.deleteTemplate(template.id);
      pushToast({
        tone: 'success',
        title: `Deleted template "${template.name}"`,
      });
      navigate('/app/templates');
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not delete template',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setDeletingTemplate(false);
      setConfirmDeleteTemplate(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !template) {
    return (
      <EmptyState
        title="Template not found"
        description={error ?? 'This template may have been deleted.'}
        ctaLabel="Back to templates"
        onCtaClick={() => window.history.back()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/app/templates"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Templates
        </Link>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500" aria-live="polite">
            {saveState === 'saving'
              ? 'Saving changes…'
              : saveState === 'saved'
              ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Saved{savedTime ? ` · ${savedTime}` : ''}</span>
                </>
              )
              : saveState === 'error'
              ? 'Check required fields to save'
              : 'Auto-saves on blur'}
          </span>
          <Button
            variant="secondary"
            size="sm"
            loading={saveState === 'saving'}
            onClick={() => void persistTemplate(template)}
          >
            Save now
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmDeleteTemplate(true)}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete template
          </Button>
        </div>
      </div>

      {/* Template Meta Header */}
      <div className="surface-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Template name"
            value={template.name}
            onChange={(e) => updateDraft((prev) => ({ ...prev, name: e.target.value }))}
            onBlur={() => scheduleAutoSave()}
            error={!template.name.trim() ? 'Template name is required.' : undefined}
          />
          <Input
            label="Engagement type"
            value={template.type}
            onChange={(e) => updateDraft((prev) => ({ ...prev, type: e.target.value }))}
            onBlur={() => scheduleAutoSave()}
          />
        </div>
        <Input
          label="Description"
          value={template.description}
          placeholder="Short note explaining when to apply this template"
          onChange={(e) => updateDraft((prev) => ({ ...prev, description: e.target.value }))}
          onBlur={() => scheduleAutoSave()}
        />
      </div>

      {/* Drag-to-reorder checklist items */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Checklist items ({template.items.length})
          </h2>
          <Button variant="secondary" size="sm" onClick={handleAddItem}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add item
          </Button>
        </div>

        {template.items.length === 0 ? (
          <EmptyState
            title="No checklist items yet"
            description="Add document items to specify what clients need to submit when this template is applied."
            ctaLabel="Add first item"
            onCtaClick={handleAddItem}
          />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={template.items.map((i) => i.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {template.items.map((item, idx) => (
                  <SortableItemRow
                    key={item.id}
                    item={item}
                    index={idx}
                    total={template.items.length}
                    error={itemErrors[item.id]}
                    onChange={(updatedItem) =>
                      updateDraft((prev) => ({
                        ...prev,
                        items: prev.items.map((i) => (i.id === updatedItem.id ? updatedItem : i)),
                      }))
                    }
                    onBlurSave={() => scheduleAutoSave()}
                    onMove={moveItem}
                    onDuplicate={handleDuplicateItem}
                    onRequestDelete={(target) => setPendingDelete(target)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}

        {template.items.length > 0 && (
          <div className="pt-1">
            <Button variant="secondary" fullWidth onClick={handleAddItem}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add checklist item
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        danger
        confirmLabel="Delete item"
        title="Delete checklist item?"
        description={`"${pendingDelete?.label || 'This item'}" will be removed from ${template.name}. Existing engagements will not be affected.`}
      />

      <ConfirmDialog
        open={confirmDeleteTemplate}
        onClose={() => setConfirmDeleteTemplate(false)}
        onConfirm={() => void handleDeleteTemplate()}
        loading={deletingTemplate}
        danger
        confirmLabel="Delete template"
        title={`Delete "${template.name}"?`}
        description="This reusable template will be removed. Existing client engagements created from it will remain intact."
      />
    </div>
  );
}
