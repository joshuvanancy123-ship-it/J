import {
  BookType,
  QuizMarkEntry,
  SECTIONS,
  SectionId,
  SectionSheetConfig,
  StudyPdfItem,
} from '../types/quiz';

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getPdfDownloadUrl(id: string): string {
  return `/api/pdfs/${encodeURIComponent(id)}/download`;
}

export async function fetchStudyPdfs(): Promise<StudyPdfItem[]> {
  const res = await fetch('/api/pdfs');
  if (!res.ok) {
    throw new Error('Failed to load study PDFs');
  }
  const data = (await res.json()) as { pdfs?: StudyPdfItem[] };
  return Array.isArray(data.pdfs) ? data.pdfs : [];
}

export async function uploadTeacherPdf(
  token: string,
  file: File,
  title: string,
  unit: string
): Promise<StudyPdfItem> {
  const res = await fetch('/api/teacher/pdfs', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/pdf',
      'X-Pdf-Title': encodeURIComponent(title.trim()),
      'X-Pdf-Unit': encodeURIComponent(unit.trim() || 'All Units'),
      'X-Pdf-Filename': encodeURIComponent(file.name),
    },
    body: file,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to upload PDF');
  }
  const data = (await res.json()) as { pdf: StudyPdfItem };
  return data.pdf;
}

export async function deleteTeacherPdf(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/teacher/pdfs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Failed to delete PDF');
  }
}

export function extractUnitLabel(chapterTitle: string): string {
  const match = chapterTitle.match(/^(Units?\s+\d+(?:[–-]\d+)?)/i);
  if (match) return match[1];
  return chapterTitle.split(/[–:]/)[0].trim() || chapterTitle;
}

export async function fetchPublicSheetLinks(): Promise<Record<SectionId, string>> {
  try {
    const res = await fetch('/api/public/sheet-links');
    if (!res.ok) return { A: '', A2: '', A3: '' };
    const data = (await res.json()) as Partial<Record<SectionId, string>>;
    return {
      A: data.A || '',
      A2: data.A2 || '',
      A3: data.A3 || '',
    };
  } catch {
    return { A: '', A2: '', A3: '' };
  }
}

export async function submitMarkToServer(payload: {
  studentName: string;
  school: string;
  std: string;
  section: SectionId;
  group: string;
  bookType: BookType;
  bookLabel: string;
  unit: string;
  chapter: string;
  score: number;
  total: number;
  wrong: number;
  unanswered: number;
  submittedAt: string;
}): Promise<{
  entry: QuizMarkEntry;
  syncStatus: 'synced' | 'local-only' | 'sync-error';
}> {
  const res = await fetch('/api/marks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to save mark');
  }
  return (await res.json()) as {
    entry: QuizMarkEntry;
    syncStatus: 'synced' | 'local-only' | 'sync-error';
  };
}

export async function fetchTeacherStatus(): Promise<{
  configured: boolean;
  envManaged: boolean;
}> {
  const res = await fetch('/api/teacher/status');
  if (!res.ok) {
    throw new Error('Failed to check teacher login status');
  }
  return (await res.json()) as { configured: boolean; envManaged: boolean };
}

export async function setupTeacherPassword(
  password: string
): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/teacher/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to set teacher password');
  }
  return (await res.json()) as { token: string; expiresAt: number };
}

export async function loginTeacher(
  password: string
): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch('/api/teacher/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Invalid teacher password');
  }
  return (await res.json()) as { token: string; expiresAt: number };
}

export async function fetchTeacherMarks(token: string): Promise<{
  marks: QuizMarkEntry[];
  allMarksCountBySection: Record<SectionId, number>;
  configs: Record<SectionId, SectionSheetConfig>;
}> {
  const res = await fetch('/api/teacher/marks', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unauthorized');
  }
  return (await res.json()) as {
    marks: QuizMarkEntry[];
    allMarksCountBySection: Record<SectionId, number>;
    configs: Record<SectionId, SectionSheetConfig>;
  };
}

export async function deleteTeacherMark(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/teacher/marks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Failed to delete mark entry');
  }
}

export async function clearTeacherSection(token: string, section: SectionId): Promise<void> {
  const res = await fetch(`/api/teacher/section/${encodeURIComponent(section)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Failed to clear section records');
  }
}

export async function saveTeacherSheetConfigs(
  token: string,
  configs: Record<SectionId, SectionSheetConfig>
): Promise<Record<SectionId, SectionSheetConfig>> {
  const res = await fetch('/api/teacher/config', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(configs),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to save Google Sheet configuration');
  }
  const data = (await res.json()) as { configs: Record<SectionId, SectionSheetConfig> };
  return data.configs;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSectionCsv(section: SectionId | 'ALL', entries: QuizMarkEntry[]): string {
  const headers = [
    'S.No',
    'Student Name',
    'Section',
    'Unit',
    'Chapter',
    'Mark',
    'Score',
    'Total',
    'Percentage',
    'Quiz Type',
    'Std',
    'Group',
    'School',
    'Wrong',
    'Unanswered',
    'Google Sheet Sync',
    'Date & Time',
  ];
  const rows = entries.map((e, idx) =>
    [
      idx + 1,
      e.studentName,
      `Section ${e.section}`,
      e.unit,
      e.chapter,
      `${e.score}/${e.total}`,
      e.score,
      e.total,
      `${e.percentage}%`,
      e.bookLabel,
      e.std,
      e.group,
      e.school || '-',
      e.wrong,
      e.unanswered,
      e.syncedToGoogleSheet ? 'Synced' : 'Saved on Teacher Portal',
      e.submittedAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}

export function downloadSectionCsv(section: SectionId | 'ALL', entries: QuizMarkEntry[]): void {
  const csv = buildSectionCsv(section, entries);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download =
    section === 'ALL'
      ? '12th_Chemistry_All_Sections_Sheet.csv'
      : `12th_Chemistry_Section_${section}_Sheet.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function isSafeExternalHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildWhatsAppResultUrl(
  entry: QuizMarkEntry,
  sectionSheetUrl?: string
): string {
  const lines = [
    '12th Chemistry One Mark Quiz - Tirunelveli',
    `Section: Section ${entry.section}`,
    `Student Name: ${entry.studentName}`,
    `Unit: ${entry.unit}`,
    `Chapter: ${entry.chapter}`,
    `Mark: ${entry.score}/${entry.total} (${entry.percentage}%)`,
    `Std: ${entry.std} | Group: ${entry.group}`,
    `School: ${entry.school || '-'}`,
    `Type: ${entry.bookLabel}`,
    `Wrong: ${entry.wrong} | Unanswered: ${entry.unanswered}`,
    `Date & Time: ${entry.submittedAt}`,
  ];
  if (sectionSheetUrl?.trim() && isSafeExternalHttpUrl(sectionSheetUrl)) {
    lines.push(`Google Sheet (Section ${entry.section}): ${sectionSheetUrl.trim()}`);
  }
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildWhatsAppFullSectionSheetUrl(
  section: SectionId | 'ALL',
  entries: QuizMarkEntry[],
  sectionSheetUrl?: string
): string {
  const heading =
    section === 'ALL'
      ? `All Sections (A, A2, A3) Mark Sheet (${entries.length} record${entries.length === 1 ? '' : 's'})`
      : `Section ${section} Mark Sheet (${entries.length} record${entries.length === 1 ? '' : 's'})`;

  const lines = ['12th Chemistry One Mark Quiz - Tirunelveli', heading];
  if (section !== 'ALL' && sectionSheetUrl?.trim() && isSafeExternalHttpUrl(sectionSheetUrl)) {
    lines.push(`Google Sheet Link: ${sectionSheetUrl.trim()}`);
  }
  lines.push('');
  if (entries.length === 0) {
    lines.push('No marks recorded yet.');
  } else {
    entries.slice(0, 35).forEach((e, idx) => {
      lines.push(
        `${idx + 1}. ${e.studentName} (Sec ${e.section}) - ${e.score}/${e.total} (${e.percentage}%) [${e.unit}]`
      );
    });
    if (entries.length > 35) {
      lines.push(`...and ${entries.length - 35} more entries (see exported CSV/Sheet).`);
    }
  }
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Student Name", "Section", "Unit", "Chapter", "Mark",
      "Score", "Total", "Percentage", "Quiz Type", "Std",
      "Group", "School", "Wrong", "Unanswered", "Date & Time"
    ]);
  }
  var data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    data.studentName, data.section, data.unit, data.chapter, data.mark,
    data.score, data.total, data.percentage, data.bookType, data.std,
    data.group, data.school, data.wrong, data.unanswered, data.submittedAt
  ]);
  return ContentService.createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export { SECTIONS };
