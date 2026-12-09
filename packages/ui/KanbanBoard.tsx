import React, { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  type DragEndEvent,
  closestCorners,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Paperclip, GripVertical } from 'lucide-react';
import {
  REQUEST_STATUSES,
  type RequestItem,
  type RequestStatus,
} from '@/packages/core/schemas/outstanding';
import { formatAbsoluteDate, formatRelativeDue } from '@/packages/core/utils/date';
import { Button } from './Button';
import { Checkbox, Select } from './Input';
import { REQUEST_STATUS_META, StatusPill } from './StatusPill';
import { cn } from './cn';

const COLUMN_TOP_ACCENT: Record<RequestStatus, string> = {
  requested: 'bg-slate-400',
  uploaded: 'bg-blue-500',
  in_review: 'bg-amber-500',
  rejected: 'bg-red-500',
  complete: 'bg-emerald-500',
};

function initialsFromName(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export interface KanbanBoardProps {
  items: RequestItem[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onStatusChange: (item: RequestItem, nextStatus: RequestStatus) => void;
  onItemClick: (item: RequestItem) => void;
}

function KanbanCardSurface({
  item,
  selected,
  isOverlay = false,
  dragHandleProps,
  onToggleSelect,
  onStatusChange,
  onItemClick,
}: {
  item: RequestItem;
  selected: boolean;
  isOverlay?: boolean;
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>;
  onToggleSelect?: (id: string) => void;
  onStatusChange?: (item: RequestItem, nextStatus: RequestStatus) => void;
  onItemClick?: (item: RequestItem) => void;
}) {
  const due = formatRelativeDue(item.due_at);

  return (
    <div
      className={cn(
        'rounded-lg border bg-white p-3.5 transition-[border-color,box-shadow] duration-150',
        isOverlay
          ? 'border-[#1E3A5F] shadow-xl rotate-[0.5deg] w-[216px]'
          : selected
          ? 'border-[#1E3A5F] ring-1 ring-[#1E3A5F] shadow-[0_1px_3px_rgba(30,58,95,0.12)]'
          : 'border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)]'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {onToggleSelect ? (
          <Checkbox
            checked={selected}
            onChange={() => onToggleSelect(item.id)}
            ariaLabel={`Select ${item.label}`}
            className="min-h-[24px]"
          />
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1">
          {item.assignee_name && (
            <span
              title={`Assigned to ${item.assignee_name}`}
              aria-label={`Assigned to ${item.assignee_name}`}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-600"
            >
              {initialsFromName(item.assignee_name)}
            </span>
          )}
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Drag ${item.label} to another status`}
            className="min-h-[28px] px-1 text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing"
            {...dragHandleProps}
          >
            <GripVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div
        onClick={() => !isOverlay && onItemClick?.(item)}
        className={cn(!isOverlay && 'cursor-pointer group/card')}
      >
        <Button
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            onItemClick?.(item);
          }}
          className="mt-1.5 w-full justify-start px-0 py-0 min-h-0 h-auto text-left whitespace-normal font-medium text-slate-900 hover:bg-transparent group-hover/card:text-[#1E3A5F]"
        >
          <span className="line-clamp-2 text-sm leading-snug">{item.label}</span>
        </Button>

        <p className="mt-1 text-xs text-slate-500 truncate">
          {item.client_name} · {item.engagement_name}
        </p>

        {item.rejection_reason && item.status === 'rejected' && (
          <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-800 line-clamp-2 leading-relaxed">
            {item.rejection_reason}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          <span
            className={cn(
              'font-mono tabular-nums',
              due.isOverdue && item.status !== 'complete' ? 'text-red-700 font-medium' : 'text-slate-500'
            )}
            title={formatAbsoluteDate(item.due_at)}
          >
            {due.label}
          </span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-500">
            <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
            {item.upload_count}
          </span>
        </div>
      </div>

      {!isOverlay && onStatusChange && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-100">
          <Select
            aria-label={`Change status for ${item.label}`}
            value={item.status}
            onChange={(e) => onStatusChange(item, e.target.value as RequestStatus)}
            options={REQUEST_STATUSES.map((s) => ({
              value: s,
              label: REQUEST_STATUS_META[s].label,
            }))}
            className="min-h-[32px] py-1 text-xs"
          />
        </div>
      )}
    </div>
  );
}

function DraggableKanbanCard({
  item,
  selected,
  onToggleSelect,
  onStatusChange,
  onItemClick,
}: {
  item: RequestItem;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onStatusChange: (item: RequestItem, nextStatus: RequestStatus) => void;
  onItemClick: (item: RequestItem) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: item.id,
    data: { status: item.status },
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(isDragging && 'opacity-30')}
    >
      <KanbanCardSurface
        item={item}
        selected={selected}
        dragHandleProps={{ ...attributes, ...listeners }}
        onToggleSelect={onToggleSelect}
        onStatusChange={onStatusChange}
        onItemClick={onItemClick}
      />
    </div>
  );
}

function KanbanColumn({
  status,
  items,
  selectedIds,
  onToggleSelect,
  onStatusChange,
  onItemClick,
}: {
  status: RequestStatus;
  items: RequestItem[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onStatusChange: (item: RequestItem, nextStatus: RequestStatus) => void;
  onItemClick: (item: RequestItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex flex-col rounded-xl border overflow-hidden min-h-[440px] transition-colors duration-150',
        isOver
          ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04]'
          : 'border-slate-200/90 bg-slate-100/65'
      )}
    >
      {/* Subtle 2px top semantic status rule */}
      <div className={cn('h-0.5 w-full', COLUMN_TOP_ACCENT[status])} aria-hidden="true" />

      <div className="p-3 flex flex-col flex-1">
        <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
          <StatusPill status={status} />
          <span className="text-xs font-mono tabular-nums font-medium text-slate-500">
            {items.length}
          </span>
        </div>

        <div className="flex flex-col gap-2.5 flex-1">
          {items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white/55 px-3 py-8 text-center text-xs text-slate-400">
              Drop item here
            </div>
          ) : (
            items.map((item) => (
              <DraggableKanbanCard
                key={item.id}
                item={item}
                selected={selectedIds.has(item.id)}
                onToggleSelect={onToggleSelect}
                onStatusChange={onStatusChange}
                onItemClick={onItemClick}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function KanbanBoard({
  items,
  selectedIds,
  onToggleSelect,
  onStatusChange,
  onItemClick,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const activeItem = activeId ? items.find((i) => i.id === activeId) ?? null : null;

  const grouped = REQUEST_STATUSES.reduce<Record<RequestStatus, RequestItem[]>>(
    (acc, status) => {
      acc[status] = items.filter((item) => item.status === status);
      return acc;
    },
    {
      requested: [],
      uploaded: [],
      in_review: [],
      rejected: [],
      complete: [],
    }
  );

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const nextStatus = over.id as RequestStatus;
    if (!REQUEST_STATUSES.includes(nextStatus)) return;
    const item = items.find((i) => i.id === active.id);
    if (!item || item.status === nextStatus) return;
    onStatusChange(item, nextStatus);
  };

  return (
    <>
      {/* Desktop 5-column Kanban */}
      <div className="hidden lg:block overflow-x-auto pb-2 -mx-1 px-1">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={(e) => setActiveId(String(e.active.id))}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <div className="grid grid-cols-5 gap-3.5 items-start min-w-[1040px] xl:min-w-0">
            {REQUEST_STATUSES.map((status) => (
              <KanbanColumn
                key={status}
                status={status}
                items={grouped[status]}
                selectedIds={selectedIds}
                onToggleSelect={onToggleSelect}
                onStatusChange={onStatusChange}
                onItemClick={onItemClick}
              />
            ))}
          </div>
          <DragOverlay>
            {activeItem ? (
              <KanbanCardSurface
                item={activeItem}
                selected={selectedIds.has(activeItem.id)}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Mobile & Tablet Grouped List with sticky section headers */}
      <div className="lg:hidden space-y-5">
        {REQUEST_STATUSES.map((status) => {
          const list = grouped[status];
          if (list.length === 0) return null;
          return (
            <section key={status} aria-label={REQUEST_STATUS_META[status].label}>
              <div className="sticky top-14 md:top-16 z-10 flex items-center justify-between border-y border-slate-200 bg-[#F7F8FA]/95 backdrop-blur-sm px-4 sm:px-3 py-2.5 -mx-4 sm:mx-0 sm:rounded-lg sm:border">
                <StatusPill status={status} />
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {list.length} {list.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <div className="mt-2.5 space-y-2.5">
                {list.map((item) => {
                  const due = formatRelativeDue(item.due_at);
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'rounded-xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
                        selectedIds.has(item.id)
                          ? 'border-[#1E3A5F] ring-1 ring-[#1E3A5F]'
                          : 'border-slate-200/90'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={selectedIds.has(item.id)}
                          onChange={() => onToggleSelect(item.id)}
                          ariaLabel={`Select ${item.label}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <Button
                              variant="ghost"
                              onClick={() => onItemClick(item)}
                              className="w-full justify-start px-0 py-0 min-h-0 h-auto text-left whitespace-normal font-semibold text-base text-slate-900 hover:bg-transparent"
                            >
                              {item.label}
                            </Button>
                            {item.assignee_name && (
                              <span
                                title={`Assigned to ${item.assignee_name}`}
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-600"
                              >
                                {initialsFromName(item.assignee_name)}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-slate-600">
                            {item.client_name} · {item.engagement_name}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                            <span
                              className={
                                due.isOverdue && item.status !== 'complete'
                                  ? 'text-red-700 font-medium'
                                  : ''
                              }
                            >
                              {due.label} · {formatAbsoluteDate(item.due_at)}
                            </span>
                            <span>{item.upload_count} uploads</span>
                          </div>
                          {item.rejection_reason && item.status === 'rejected' && (
                            <p className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 leading-relaxed">
                              {item.rejection_reason}
                            </p>
                          )}
                          <div className="mt-3">
                            <Select
                              aria-label={`Status for ${item.label}`}
                              value={item.status}
                              onChange={(e) => onStatusChange(item, e.target.value as RequestStatus)}
                              options={REQUEST_STATUSES.map((s) => ({
                                value: s,
                                label: REQUEST_STATUS_META[s].label,
                              }))}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
