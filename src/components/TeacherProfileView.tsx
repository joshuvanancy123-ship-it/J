import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { QuizMarkEntry, SECTIONS, SectionId, SectionSheetConfig } from '../types/quiz';
import {
  buildWhatsAppFullSectionSheetUrl,
  buildWhatsAppResultUrl,
  clearTeacherSection,
  deleteTeacherMark,
  downloadSectionCsv,
  fetchTeacherMarks,
  isSafeExternalHttpUrl,
} from '../utils/sectionSheets';
import { SheetSetupModal } from './SheetSetupModal';
import { TeacherPdfManager } from './TeacherPdfManager';

interface TeacherProfileViewProps {
  token: string;
  onSessionExpired: () => void;
}

export function TeacherProfileView({
  token,
  onSessionExpired,
}: TeacherProfileViewProps) {
  const [sectionFilter, setSectionFilter] = useState<SectionId | 'ALL'>('ALL');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [marks, setMarks] = useState<QuizMarkEntry[]>([]);
  const [countsBySection, setCountsBySection] = useState<Record<SectionId, number>>({
    A: 0,
    A2: 0,
    A3: 0,
  });
  const [configs, setConfigs] = useState<Record<SectionId, SectionSheetConfig>>({
    A: { webhookUrl: '', sheetUrl: '' },
    A2: { webhookUrl: '', sheetUrl: '' },
    A3: { webhookUrl: '', sheetUrl: '' },
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [error, setError] = useState('');
  const [setupOpen, setSetupOpen] = useState(false);
  const [confirmClearSection, setConfirmClearSection] = useState<SectionId | null>(null);

  const onSessionExpiredRef = useRef(onSessionExpired);
  onSessionExpiredRef.current = onSessionExpired;

  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (!hasLoadedRef.current) {
      setInitialLoading(true);
    } else {
      setRefreshing(true);
    }
    setError('');
    try {
      const data = await fetchTeacherMarks(token);
      setMarks(data.marks);
      setCountsBySection(data.allMarksCountBySection);
      setConfigs(data.configs);
      hasLoadedRef.current = true;
      setLastUpdated(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load student marks';
      if (msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('authentication')) {
        onSessionExpiredRef.current();
        return;
      }
      setError(msg);
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const availableUnits = useMemo(() => {
    return Array.from(new Set(marks.map((m) => m.unit).filter(Boolean)));
  }, [marks]);

  const filteredMarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return marks.filter((m) => {
      if (sectionFilter !== 'ALL' && m.section !== sectionFilter) return false;
      if (unitFilter !== 'ALL' && m.unit !== unitFilter) return false;
      if (q && !m.studentName.toLowerCase().includes(q) && !m.school.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [marks, sectionFilter, unitFilter, searchQuery]);

  const avgPct =
    filteredMarks.length > 0
      ? Math.round(
          filteredMarks.reduce((acc, item) => acc + item.percentage, 0) / filteredMarks.length
        )
      : 0;
  const topMark =
    filteredMarks.length > 0
      ? filteredMarks.reduce(
          (best, cur) => (cur.percentage > best.percentage ? cur : best),
          filteredMarks[0]
        )
      : null;

  const activeSheetUrl =
    sectionFilter !== 'ALL' && isSafeExternalHttpUrl(configs[sectionFilter].sheetUrl)
      ? configs[sectionFilter].sheetUrl.trim()
      : '';

  const whatsappHref = buildWhatsAppFullSectionSheetUrl(
    sectionFilter,
    filteredMarks,
    activeSheetUrl
  );

  const handleDeleteRow = async (id: string) => {
    try {
      await deleteTeacherMark(token, id);
      await loadData();
    } catch {
      setError('Failed to remove record.');
    }
  };

  const handleConfirmClear = async () => {
    if (!confirmClearSection) return;
    try {
      await clearTeacherSection(token, confirmClearSection);
      setConfirmClearSection(null);
      await loadData();
    } catch {
      setError('Failed to clear section records.');
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-700">
            Teacher Profile · Created By Tirunelveli
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            All Student Marks &amp; Section Sheets
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Automatic student mark submissions organized by Section (A, A2, A3) and Unit.
          </p>
        </div>

        {/* Section Tabs: All, A, A2, A3 */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setConfirmClearSection(null);
              setSectionFilter('ALL');
            }}
            className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              sectionFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Sections · {marks.length}
          </button>
          {SECTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => {
                setConfirmClearSection(null);
                setSectionFilter(sec);
              }}
              className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                sectionFilter === sec
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Section {sec} · {countsBySection[sec]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">
            {sectionFilter === 'ALL' ? 'Total Student Submissions' : `Section ${sectionFilter} Count`}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-slate-900">
            {filteredMarks.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Average Percentage</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-blue-700">
            {filteredMarks.length > 0 ? `${avgPct}%` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Top Score</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-700">
            {topMark ? `${topMark.score}/${topMark.total}` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Google Sheet Sync</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            {SECTIONS.filter((s) => configs[s].webhookUrl.trim()).length} / 3 Sections Linked
          </div>
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50/50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by unit"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Units</option>
            {availableUnits.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Share on WhatsApp
          </a>

          <button
            type="button"
            disabled={filteredMarks.length === 0}
            onClick={() => downloadSectionCsv(sectionFilter, filteredMarks)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>

          {activeSheetUrl && (
            <a
              href={activeSheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Section {sectionFilter} Sheet
            </a>
          )}

          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Settings className="h-3.5 w-3.5" />
            Google Sheet Setup
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadData()}
            aria-label="Refresh marks"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {sectionFilter !== 'ALL' && filteredMarks.length > 0 && (
        <div className="mt-3 flex justify-end">
          {confirmClearSection === sectionFilter ? (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs">
              <span className="font-medium text-red-800">
                Clear all Section {sectionFilter} student marks?
              </span>
              <button
                type="button"
                onClick={() => void handleConfirmClear()}
                className="rounded bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearSection(null)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearSection(sectionFilter)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Section {sectionFilter} Marks
            </button>
          )}
        </div>
      )}

      {/* Marks Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {initialLoading ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500">
            Loading student marks...
          </div>
        ) : filteredMarks.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="text-base font-semibold text-slate-900">
              No student submissions found
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              When students log in, select Section A, A2, or A3, and click Submit Exam, their name,
              mark, and unit automatically appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3">Unit / Chapter</th>
                  <th className="px-4 py-3">Mark</th>
                  <th className="px-4 py-3">%</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Google Sheet</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMarks.map((entry, idx) => {
                  const secUrl = isSafeExternalHttpUrl(configs[entry.section].sheetUrl)
                    ? configs[entry.section].sheetUrl.trim()
                    : '';
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="font-mono-num px-4 py-3 text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {entry.studentName}
                        <div className="text-xs font-normal text-slate-500">
                          {entry.group}
                          {entry.school ? ` · ${entry.school}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-blue-800">
                        Section {entry.section}
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <div className="text-xs font-semibold text-slate-900">{entry.unit}</div>
                        <div className="truncate text-xs text-slate-500" title={entry.chapter}>
                          {entry.chapter}
                        </div>
                      </td>
                      <td className="font-mono-num px-4 py-3 font-bold text-slate-900">
                        {entry.score}/{entry.total}
                      </td>
                      <td
                        className={`font-mono-num px-4 py-3 font-semibold ${
                          entry.percentage >= 50 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {entry.percentage}%
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{entry.bookLabel}</td>
                      <td className="px-4 py-3 text-xs">
                        {entry.syncedToGoogleSheet ? (
                          <span className="font-semibold text-emerald-700">Synced</span>
                        ) : (
                          <span className="text-slate-500">Stored</span>
                        )}
                      </td>
                      <td className="font-mono-num whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {entry.submittedAt}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={buildWhatsAppResultUrl(entry, secUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Share on WhatsApp"
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleDeleteRow(entry.id)}
                            aria-label={`Delete ${entry.studentName}`}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom Refresh Bar */}
      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>
          {lastUpdated ? `Last updated at ${lastUpdated}` : 'Loaded'}
        </span>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh Marks'}
        </button>
      </div>

      <TeacherPdfManager token={token} />

      <SheetSetupModal
        open={setupOpen}
        token={token}
        initialConfigs={configs}
        onClose={() => setSetupOpen(false)}
        onSaved={(updated) => setConfigs(updated)}
      />
    </main>
  );
}
