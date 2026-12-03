import React, { useId, useRef, useState } from 'react';
import { FileText, Upload, X, Check } from 'lucide-react';
import {
  ACCEPTED_FILE_TYPE_OPTIONS,
  type AcceptedFileType,
} from '@/packages/core/schemas/outstanding';
import { formatBytes } from '@/packages/core/utils/date';
import { Button } from './Button';
import { Textarea } from './Input';
import { cn } from './cn';

const MAX_IMAGE_TARGET_BYTES = 1024 * 1024; // 1MB target
const MAX_NON_IMAGE_BYTES = 15 * 1024 * 1024; // 15MB cap

async function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

async function compressImageUnderOneMb(file: File): Promise<{
  dataUrl: string;
  sizeBytes: number;
  mimeType: string;
  wasCompressed: boolean;
}> {
  if (!file.type.startsWith('image/') || file.size <= MAX_IMAGE_TARGET_BYTES) {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl,
      sizeBytes: file.size,
      mimeType: file.type || 'application/octet-stream',
      wasCompressed: false,
    };
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Unable to load image for compression'));
      image.src = bitmapUrl;
    });

    const canvas = document.createElement('canvas');
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    const maxDim = 2048;
    if (width > maxDim || height > maxDim) {
      const scale = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const fallbackUrl = await readFileAsDataUrl(file);
      return { dataUrl: fallbackUrl, sizeBytes: file.size, mimeType: file.type, wasCompressed: false };
    }
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.86;
    let blob: Blob | null = null;
    while (quality >= 0.45) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      );
      if (blob && blob.size <= MAX_IMAGE_TARGET_BYTES) {
        break;
      }
      quality -= 0.1;
    }

    if (!blob) {
      const fallbackUrl = await readFileAsDataUrl(file);
      return { dataUrl: fallbackUrl, sizeBytes: file.size, mimeType: file.type, wasCompressed: false };
    }

    const dataUrl = await readFileAsDataUrl(blob);
    return {
      dataUrl,
      sizeBytes: blob.size,
      mimeType: 'image/jpeg',
      wasCompressed: true,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export interface FileUploadSubmitPayload {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  note: string;
}

export interface FileUploadProps {
  acceptedTypes?: AcceptedFileType[];
  brandColor?: string;
  submitLabel?: string;
  disabled?: boolean;
  onSubmit: (payload: FileUploadSubmitPayload, onProgress: (pct: number) => void) => Promise<void>;
}

export function FileUpload({
  acceptedTypes = ['pdf', 'image', 'csv', 'xlsx', 'docx'],
  brandColor,
  submitLabel = 'Submit document',
  disabled = false,
  onSubmit,
}: FileUploadProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [prepared, setPrepared] = useState<{
    filename: string;
    mimeType: string;
    sizeBytes: number;
    originalBytes: number;
    wasCompressed: boolean;
    dataUrl: string;
  } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  const acceptAttr = acceptedTypes
    .map((type) => ACCEPTED_FILE_TYPE_OPTIONS.find((opt) => opt.value === type)?.accept)
    .filter(Boolean)
    .join(',');

  const acceptedLabels = acceptedTypes
    .map((type) => ACCEPTED_FILE_TYPE_OPTIONS.find((opt) => opt.value === type)?.label)
    .filter(Boolean)
    .join(', ');

  const handleFileSelected = async (file: File) => {
    setError(null);

    if (!file.type.startsWith('image/') && file.size > MAX_NON_IMAGE_BYTES) {
      setError('This file is larger than 15 MB. Please upload a smaller file or compress it first.');
      return;
    }

    setPreparing(true);
    try {
      const result = await compressImageUnderOneMb(file);
      setPrepared({
        filename: file.name,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
        originalBytes: file.size,
        wasCompressed: result.wasCompressed,
        dataUrl: result.dataUrl,
      });
    } catch {
      setError('We could not read that file. Please select another file and try again.');
    } finally {
      setPreparing(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || submitting) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prepared) {
      setError('Choose a document to upload before submitting.');
      return;
    }
    setError(null);
    setSubmitting(true);
    setProgress(25);
    try {
      await onSubmit(
        {
          filename: prepared.filename,
          mimeType: prepared.mimeType,
          sizeBytes: prepared.sizeBytes,
          dataUrl: prepared.dataUrl,
          note: note.trim(),
        },
        (pct) => setProgress(pct)
      );
      setProgress(100);
      setPrepared(null);
      setNote('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Upload did not finish. Check your connection and try again.'
      );
      setProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  const isPreviewImage = Boolean(prepared?.mimeType.startsWith('image/'));

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !submitting) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'rounded-xl border border-dashed p-4 sm:p-5 transition-colors duration-150',
          dragging
            ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04]'
            : error
            ? 'border-red-300 bg-red-50/40'
            : prepared
            ? 'border-slate-300 bg-white border-solid'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
        )}
      >
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept={acceptAttr || undefined}
          disabled={disabled || submitting}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void handleFileSelected(file);
            }
            e.target.value = '';
          }}
          className="sr-only"
        />

        {!prepared ? (
          <div className="flex flex-col items-center text-center py-2">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <Upload className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="text-base sm:text-sm font-medium text-slate-900">
              {preparing ? 'Preparing & optimizing file…' : 'Drop your file here or tap to browse'}
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              Accepted: {acceptedLabels || 'PDF, Images, Spreadsheets'} · Large photos automatically compress under 1 MB
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || submitting || preparing}
              className="mt-3.5"
            >
              Choose file
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                {isPreviewImage ? (
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    <img
                      src={prepared.dataUrl}
                      alt={prepared.filename}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{prepared.filename}</p>
                  <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-600">
                    {formatBytes(prepared.sizeBytes)}
                    {prepared.wasCompressed && (
                      <span className="ml-1.5 text-emerald-700 font-sans font-medium">
                        (compressed from {formatBytes(prepared.originalBytes)})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPrepared(null)}
                disabled={submitting}
                aria-label="Remove selected file"
                className="px-2"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {submitting && progress > 0 && (
          <div className="mt-3.5 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
              <span>Uploading securely…</span>
              <span className="font-mono tabular-nums">{progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${progress}%`,
                  backgroundColor: brandColor || '#1E3A5F',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {prepared && (
        <div className="space-y-3">
          <Textarea
            label="Optional note for your advisor"
            placeholder="Add any context about this document (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 500))}
            maxLength={500}
            showCharCount
            disabled={submitting}
            className="min-h-[76px]"
          />
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            style={brandColor ? { backgroundColor: brandColor } : undefined}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Uploading…' : submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}
