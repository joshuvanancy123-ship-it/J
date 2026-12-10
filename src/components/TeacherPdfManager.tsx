import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileText, Trash2, Upload } from 'lucide-react';
import { StudyPdfItem } from '../types/quiz';
import {
  deleteTeacherPdf,
  fetchStudyPdfs,
  formatFileSize,
  getPdfDownloadUrl,
  uploadTeacherPdf,
} from '../utils/sectionSheets';

const UNIT_OPTIONS = [
  'All Units',
  'Unit 1: Metallurgy',
  'Unit 2: p-Block Elements - I',
  'Unit 3: p-Block Elements - II',
  'Unit 4: Transition & Inner Transition Elements',
  'Unit 5: Coordination Chemistry',
  'Unit 6: Solid State',
  'Unit 7: Chemical Kinetics',
  'Unit 8: Ionic Equilibrium',
  'Unit 9: Electrochemistry',
  'Unit 10: Surface Chemistry',
  'Unit 11: Hydroxy Compounds',
  'Unit 12: Carbonyl Compounds',
  'Unit 13: Organic Nitrogen Compounds',
  'Unit 14: Biomolecules',
  'Unit 15: Chemistry in Everyday Life',
];

interface TeacherPdfManagerProps {
  token: string;
}

export function TeacherPdfManager({ token }: TeacherPdfManagerProps) {
  const [pdfs, setPdfs] = useState<StudyPdfItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [unit, setUnit] = useState('All Units');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPdfs = useCallback(async () => {
    try {
      const list = await fetchStudyPdfs();
      setPdfs(list);
    } catch {
      setError('Unable to load uploaded PDFs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPdfs();
  }, [loadPdfs]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError('');
    setSuccessMsg('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Please select a valid .pdf file.');
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('PDF file size must be 15 MB or smaller.');
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.pdf$/i, ''));
    }
  };

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!selectedFile) {
      setError('Please choose a PDF file to upload.');
      return;
    }

    setUploading(true);
    try {
      const created = await uploadTeacherPdf(
        token,
        selectedFile,
        title.trim() || selectedFile.name.replace(/\.pdf$/i, ''),
        unit
      );
      setPdfs((prev) => [created, ...prev]);
      setTitle('');
      setUnit('All Units');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setSuccessMsg(`Uploaded "${created.title}" — now available for all students to download.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload PDF.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    setSuccessMsg('');
    try {
      await deleteTeacherPdf(token, id);
      setPdfs((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Failed to delete PDF.');
    }
  };

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-bold text-slate-900">
          Upload Study Material PDFs (Available to All Students)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Upload formula sheets, one-mark notes, or question papers as PDF (max 15 MB). Every
          uploaded PDF appears immediately in the Student Portal for download.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900">
          {successMsg}
        </div>
      )}

      <form
        onSubmit={(e) => void handleUpload(e)}
        className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end"
      >
        <label className="block text-xs font-semibold text-slate-700 md:col-span-4">
          PDF Title
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Eg: Unit 1 Important One-Mark Notes"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block text-xs font-semibold text-slate-700 md:col-span-3">
          Unit
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-slate-700 md:col-span-3">
          Select PDF File
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-slate-300 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-800 hover:file:bg-slate-200"
          />
        </label>

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload PDF'}
          </button>
        </div>
      </form>

      <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading PDFs...</p>
        ) : pdfs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No PDFs uploaded yet. Upload a PDF above for students to download.
          </p>
        ) : (
          pdfs.map((pdf) => (
            <div
              key={pdf.id}
              className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-lg bg-slate-100 p-2 text-slate-700">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">{pdf.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    <span>{pdf.unit}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num">{formatFileSize(pdf.sizeBytes)}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num">{pdf.uploadedAt}</span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={getPdfDownloadUrl(pdf.id)}
                  download={pdf.originalName}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => void handleDelete(pdf.id)}
                  aria-label={`Delete ${pdf.title}`}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
