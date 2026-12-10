import { useEffect, useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { StudyPdfItem } from '../types/quiz';
import { fetchStudyPdfs, formatFileSize, getPdfDownloadUrl } from '../utils/sectionSheets';

export function StudentPdfLibrary() {
  const [pdfs, setPdfs] = useState<StudyPdfItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unitFilter, setUnitFilter] = useState('ALL');

  useEffect(() => {
    let active = true;
    fetchStudyPdfs()
      .then((list) => {
        if (active) setPdfs(list);
      })
      .catch(() => {
        if (active) setPdfs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const units = useMemo(
    () => Array.from(new Set(pdfs.map((p) => p.unit).filter(Boolean))),
    [pdfs]
  );

  const visiblePdfs = useMemo(() => {
    if (unitFilter === 'ALL') return pdfs;
    return pdfs.filter((p) => p.unit === unitFilter);
  }, [pdfs, unitFilter]);

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Study Materials &amp; Notes (PDF Download)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            PDF notes and question papers uploaded by your teacher for all 12th Std students.
          </p>
        </div>

        {units.length > 1 && (
          <select
            aria-label="Filter PDFs by unit"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Units</option>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <p className="py-6 text-center text-sm text-slate-500">Loading study PDFs...</p>
      ) : visiblePdfs.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          No study PDFs uploaded by the teacher yet.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {visiblePdfs.map((pdf) => (
            <div
              key={pdf.id}
              className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-lg bg-blue-50 p-2 text-blue-700">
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

              <a
                href={getPdfDownloadUrl(pdf.id)}
                download={pdf.originalName}
                className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 sm:self-auto"
              >
                <Download className="h-4 w-4" />
                Download PDF
              </a>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
