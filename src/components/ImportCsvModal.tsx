import React, { useState } from 'react';
import { Upload, AlertTriangle } from 'lucide-react';
import {
  type Client,
  type CsvConflictStrategy,
  type CsvImportRowPayload,
} from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { Button, FilePickerButton, Modal, Select, useToast } from '@/packages/ui';

interface ParsedCsvRow {
  rowNumber: number;
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  conflictWith?: Client;
  strategy: CsvConflictStrategy;
  error?: string;
}

const SAMPLE_CSV = `name,contact_name,email,phone
Meridian Logistics LLC,Claire Vance,claire@meridianlogistics.co,+1 415 555 0142
Cascadia Solar Partners,Nadia Chen,nadia@cascadiasolar.io,+1 206 555 0177
Bramwell Medical Supply,Arthur Patel,arthur@bramwellmed.com,+1 617 555 0131`;

function parseCsvText(raw: string, existingClients: Client[]): ParsedCsvRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxName = headers.findIndex((h) => h === 'name' || h === 'company' || h === 'client');
  const idxContact = headers.findIndex((h) => h === 'contact_name' || h === 'contact');
  const idxEmail = headers.findIndex((h) => h === 'email');
  const idxPhone = headers.findIndex((h) => h === 'phone');

  return lines.slice(1).map((line, i) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const name = idxName >= 0 ? cols[idxName] ?? '' : cols[0] ?? '';
    const contact_name = idxContact >= 0 ? cols[idxContact] ?? '' : cols[1] ?? '';
    const email = idxEmail >= 0 ? cols[idxEmail] ?? '' : cols[2] ?? '';
    const phone = idxPhone >= 0 ? cols[idxPhone] ?? '' : cols[3] ?? '';

    let error: string | undefined;
    if (!name) error = 'Missing client name';
    else if (!contact_name) error = 'Missing contact name';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) error = 'Invalid email address';

    const conflictWith = existingClients.find(
      (c) =>
        c.email.toLowerCase() === email.toLowerCase() ||
        c.name.toLowerCase() === name.toLowerCase()
    );

    return {
      rowNumber: i + 2,
      name,
      contact_name,
      email,
      phone,
      conflictWith,
      strategy: conflictWith ? 'skip' : 'create_new',
      error,
    };
  });
}

export interface ImportCsvModalProps {
  open: boolean;
  onClose: () => void;
  existingClients: Client[];
  onImported: (clients: Client[]) => void;
}

export function ImportCsvModal({
  open,
  onClose,
  existingClients,
  onImported,
}: ImportCsvModalProps) {
  const { pushToast } = useToast();
  const [dragging, setDragging] = useState(false);
  const [rows, setRows] = useState<ParsedCsvRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const loadCsvString = (text: string, name: string) => {
    setParseError(null);
    const parsed = parseCsvText(text, existingClients);
    if (parsed.length === 0) {
      setParseError(
        'Could not find any client rows. Include a header row (name, contact_name, email, phone) and at least one client row.'
      );
      setRows([]);
      setFileName(null);
      return;
    }
    setFileName(name);
    setRows(parsed);
  };

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setParseError('Select a .csv file and try again.');
      return;
    }
    const text = await file.text();
    loadCsvString(text, file.name);
  };

  const updateStrategy = (rowNumber: number, strategy: CsvConflictStrategy) => {
    setRows((prev) =>
      prev.map((row) => (row.rowNumber === rowNumber ? { ...row, strategy } : row))
    );
  };

  const validRows = rows.filter((r) => !r.error);
  const invalidCount = rows.length - validRows.length;
  const conflictCount = rows.filter((r) => r.conflictWith).length;

  const handleImport = async () => {
    if (validRows.length === 0) {
      setParseError('Fix invalid rows or upload another CSV before importing.');
      return;
    }
    setImporting(true);
    try {
      const payload: CsvImportRowPayload[] = validRows.map((r) => ({
        name: r.name,
        contact_name: r.contact_name,
        email: r.email,
        phone: r.phone,
        strategy: r.strategy,
      }));
      const result = await outstandingApi.importClientsCsv(payload);
      onImported(result.clients);
      pushToast({
        tone: 'success',
        title: 'CSV import complete',
        description: `${result.created} created, ${result.updated} updated, ${result.skipped} skipped.`,
      });
      setRows([]);
      setFileName(null);
      onClose();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Import failed',
        description: err instanceof Error ? err.message : 'Please review your CSV and try again.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Import clients from CSV"
      description="Drop a CSV with columns: name, contact_name, email, phone. Resolve duplicates row by row before importing."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={importing}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleImport}
            disabled={validRows.length === 0}
            loading={importing}
          >
            Import {validRows.length > 0 ? `${validRows.length} clients` : 'CSV'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
          className={`rounded-xl border border-dashed p-5 sm:p-6 text-center transition-colors ${
            dragging ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04]' : 'border-slate-300 bg-slate-50/60'
          }`}
        >
          <Upload className="mx-auto h-5 w-5 text-slate-500 mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">
            {fileName ? `Loaded: ${fileName}` : 'Drag and drop a CSV file here'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Existing clients are matched by email or company name so you can resolve conflicts individually.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <FilePickerButton accept=".csv,text/csv" onFileSelect={(file) => void handleFile(file)}>
              Choose CSV file
            </FilePickerButton>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => loadCsvString(SAMPLE_CSV, 'sample-clients.csv')}
            >
              Load sample CSV
            </Button>
          </div>
        </div>

        {parseError && (
          <p role="alert" className="text-sm text-red-700">
            {parseError}
          </p>
        )}

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Parsed <strong className="font-mono tabular-nums text-slate-900">{rows.length}</strong> rows
                {conflictCount > 0 && (
                  <>
                    {' · '}
                    <span className="text-amber-800 font-medium">
                      {conflictCount} {conflictCount === 1 ? 'conflict' : 'conflicts'} detected
                    </span>
                  </>
                )}
                {invalidCount > 0 && (
                  <>
                    {' · '}
                    <span className="text-red-700 font-medium">
                      {invalidCount} invalid (ignored)
                    </span>
                  </>
                )}
              </span>
            </div>

            {/* Desktop Table Preview */}
            <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="px-3.5 py-2.5">Client</th>
                    <th className="px-3.5 py-2.5">Contact</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5 w-44">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-slate-900">{row.name || '—'}</p>
                        <p className="text-xs text-slate-500 font-mono">{row.phone || 'No phone'}</p>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <p className="text-slate-800">{row.contact_name || '—'}</p>
                        <p className="text-xs text-slate-500">{row.email || '—'}</p>
                      </td>
                      <td className="px-3.5 py-2.5">
                        {row.error ? (
                          <span className="text-xs font-medium text-red-700">{row.error}</span>
                        ) : row.conflictWith ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Matches existing
                          </span>
                        ) : (
                          <span className="text-xs text-emerald-700 font-medium">Ready to create</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {row.error ? (
                          <span className="text-xs text-slate-400">Excluded</span>
                        ) : row.conflictWith ? (
                          <Select
                            aria-label={`Conflict resolution for ${row.name}`}
                            value={row.strategy}
                            onChange={(e) =>
                              updateStrategy(row.rowNumber, e.target.value as CsvConflictStrategy)
                            }
                            options={[
                              { value: 'skip', label: 'Skip row' },
                              { value: 'overwrite', label: 'Overwrite existing' },
                              { value: 'create_new', label: 'Create new copy' },
                            ]}
                            className="min-h-[34px] py-1 text-xs"
                          />
                        ) : (
                          <span className="text-xs text-slate-600">Create new</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Card Preview (375px optimized) */}
            <div className="sm:hidden space-y-2.5">
              {rows.map((row) => (
                <div
                  key={row.rowNumber}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{row.name || '—'}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {row.contact_name || '—'} · {row.email || '—'}
                      </p>
                    </div>
                    {row.error ? (
                      <span className="text-xs font-medium text-red-700 shrink-0">{row.error}</span>
                    ) : row.conflictWith ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 shrink-0">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Conflict
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700 shrink-0">New</span>
                    )}
                  </div>
                  {!row.error && row.conflictWith && (
                    <Select
                      aria-label={`Conflict resolution for ${row.name}`}
                      value={row.strategy}
                      onChange={(e) =>
                        updateStrategy(row.rowNumber, e.target.value as CsvConflictStrategy)
                      }
                      options={[
                        { value: 'skip', label: 'Skip row' },
                        { value: 'overwrite', label: 'Overwrite existing' },
                        { value: 'create_new', label: 'Create new copy' },
                      ]}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
