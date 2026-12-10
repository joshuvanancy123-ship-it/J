import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { SECTIONS, SectionId, SectionSheetConfig } from '../types/quiz';
import {
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  isSafeExternalHttpUrl,
  saveTeacherSheetConfigs,
} from '../utils/sectionSheets';

interface SheetSetupModalProps {
  open: boolean;
  token: string;
  initialConfigs: Record<SectionId, SectionSheetConfig>;
  onClose: () => void;
  onSaved: (updated: Record<SectionId, SectionSheetConfig>) => void;
}

export function SheetSetupModal({
  open,
  token,
  initialConfigs,
  onClose,
  onSaved,
}: SheetSetupModalProps) {
  const [configs, setConfigs] = useState<Record<SectionId, SectionSheetConfig>>(initialConfigs);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setConfigs(initialConfigs);
      setError('');
    }
  }, [open, initialConfigs]);

  if (!open) return null;

  const handleChange = (
    section: SectionId,
    field: keyof SectionSheetConfig,
    value: string
  ) => {
    setError('');
    setConfigs((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const saved = await saveTeacherSheetConfigs(token, configs);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Google Sheet setup');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      setCopiedScript(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-setup-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="sheet-setup-title" className="text-lg font-bold text-slate-900">
              Separate Google Sheet Setup (Sections A, A2, A3)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Student Name, Mark, and Unit are always stored automatically in the Teacher Profile.
              Link separate Google Sheets for Sections A, A2, and A3 below to auto-append live
              rows on student submission.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
          >
            {error}
          </div>
        )}

        <div className="mt-5 space-y-5">
          {SECTIONS.map((sec) => {
            const safeSheetUrl = isSafeExternalHttpUrl(configs[sec].sheetUrl)
              ? configs[sec].sheetUrl.trim()
              : '';
            return (
              <div
                key={sec}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Section {sec} Google Sheet
                  </h3>
                  {safeSheetUrl && (
                    <a
                      href={safeSheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                    >
                      Open Sheet <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Google Sheet Link (docs.google.com)
                    <input
                      type="url"
                      value={configs[sec].sheetUrl}
                      onChange={(e) => handleChange(sec, 'sheetUrl', e.target.value)}
                      placeholder={`https://docs.google.com/spreadsheets/d/... (Section ${sec})`}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </label>

                  <label className="block text-xs font-medium text-slate-700">
                    Apps Script Web App URL (script.google.com)
                    <input
                      type="url"
                      value={configs[sec].webhookUrl}
                      onChange={(e) => handleChange(sec, 'webhookUrl', e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => setShowInstructions((v) => !v)}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            {showInstructions
              ? 'Hide Google Apps Script setup steps'
              : 'How to auto-save student Name, Mark, and Unit to Google Sheets (Apps Script)'}
          </button>

          {showInstructions && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>
                  Create 3 separate Google Sheets (one each for Section A, Section A2, and Section
                  A3).
                </li>
                <li>
                  In each sheet, open <strong>Extensions → Apps Script</strong> and paste the script
                  below.
                </li>
                <li>
                  Click <strong>Deploy → New deployment → Web app</strong>, set{' '}
                  <strong>Who has access: Anyone</strong>, and paste the Web App URL above.
                </li>
              </ol>
              <div className="mt-3 flex items-center justify-between">
                <span className="font-semibold text-slate-800">Apps Script Code</span>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {copiedScript ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Script
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                {GOOGLE_APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Sheet Setup'}
          </button>
        </div>
      </div>
    </div>
  );
}
