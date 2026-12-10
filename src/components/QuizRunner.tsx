import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  BookType,
  QuizChapter,
  QuizMarkEntry,
  SectionId,
  StudentDetails,
} from '../types/quiz';
import {
  BOOK_INFO,
  OPTION_LABELS,
  prepareQuizQuestions,
} from '../utils/chemistryFormat';
import {
  buildWhatsAppResultUrl,
  downloadSectionCsv,
  extractUnitLabel,
  fetchPublicSheetLinks,
  isSafeExternalHttpUrl,
  submitMarkToServer,
} from '../utils/sectionSheets';

interface QuizRunnerProps {
  bookType: BookType;
  chapterIdx: number;
  chapter: QuizChapter;
  student: StudentDetails;
  onScoreRecorded: (bookType: BookType, chapterIdx: number, score: number, total: number) => void;
  onExit: () => void;
}

export function QuizRunner({
  bookType,
  chapterIdx,
  chapter,
  student,
  onScoreRecorded,
  onExit,
}: QuizRunnerProps) {
  const [attemptKey, setAttemptKey] = useState(0);
  const questions = useMemo(
    () => prepareQuizQuestions(chapter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapter, attemptKey]
  );

  const [answers, setAnswers] = useState<number[]>(() => questions.map(() => 0));
  const [startedAt, setStartedAt] = useState(() =>
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
  );
  const [submittedEntry, setSubmittedEntry] = useState<QuizMarkEntry | null>(null);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'local-only' | 'sync-error' | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unansweredPromptCount, setUnansweredPromptCount] = useState<number | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);
  const [sectionSheetUrl, setSectionSheetUrl] = useState('');

  const sectionId: SectionId = (student.section || 'A') as SectionId;
  const unitLabel = extractUnitLabel(chapter.n);

  useEffect(() => {
    fetchPublicSheetLinks().then((links) => {
      setSectionSheetUrl(links[sectionId] || '');
    });
  }, [sectionId]);

  const answeredCount = answers.filter((a) => a > 0).length;
  const liveCorrectCount = answers.reduce(
    (acc, a, idx) => (a > 0 && a === questions[idx].a ? acc + 1 : acc),
    0
  );

  const handlePickOption = (qIdx: number, optionNumber: number) => {
    if (submittedEntry || answers[qIdx] !== 0) return;
    setAnswers((prev) => {
      const next = prev.slice();
      next[qIdx] = optionNumber;
      return next;
    });
  };

  const executeSubmit = async () => {
    setUnansweredPromptCount(null);
    setSubmitError('');
    setIsSubmitting(true);

    const total = questions.length;
    const unanswered = answers.filter((a) => a === 0).length;
    const score = answers.reduce(
      (acc, a, idx) => (a > 0 && a === questions[idx].a ? acc + 1 : acc),
      0
    );
    const wrong = total - unanswered - score;
    const submitTimestamp = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });

    try {
      const result = await submitMarkToServer({
        studentName: student.name,
        school: student.school,
        std: student.std,
        section: sectionId,
        group: student.group,
        bookType,
        bookLabel: BOOK_INFO[bookType].shortLabel,
        unit: unitLabel,
        chapter: chapter.n,
        score,
        total,
        wrong,
        unanswered,
        submittedAt: submitTimestamp,
      });

      onScoreRecorded(bookType, chapterIdx, score, total);
      setSubmittedEntry(result.entry);
      setSyncStatus(result.syncStatus);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save exam result. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestSubmit = () => {
    const unanswered = answers.filter((a) => a === 0).length;
    if (unanswered > 0) {
      setUnansweredPromptCount(unanswered);
      return;
    }
    void executeSubmit();
  };

  const handleRetry = () => {
    const newQuestions = prepareQuizQuestions(chapter);
    setAnswers(newQuestions.map(() => 0));
    setSubmittedEntry(null);
    setSyncStatus(null);
    setSubmitError('');
    setUnansweredPromptCount(null);
    setStartedAt(
      new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })
    );
    setAttemptKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const safeSheetHref = isSafeExternalHttpUrl(sectionSheetUrl) ? sectionSheetUrl.trim() : '';
  const whatsappUrl = submittedEntry
    ? buildWhatsAppResultUrl(submittedEntry, safeSheetHref)
    : '';

  const handleCopyResult = async () => {
    if (!submittedEntry) return;
    const text = [
      '12th Chemistry One Mark Quiz - Tirunelveli',
      `Section: Section ${submittedEntry.section}`,
      `Name: ${submittedEntry.studentName}`,
      `Unit: ${submittedEntry.unit}`,
      `Chapter: ${submittedEntry.chapter}`,
      `School: ${submittedEntry.school || '-'}`,
      `Std / Section / Group: ${submittedEntry.std} - ${submittedEntry.section} - ${submittedEntry.group}`,
      `Score: ${submittedEntry.score}/${submittedEntry.total} (${submittedEntry.percentage}%)`,
      `Wrong: ${submittedEntry.wrong}  Unanswered: ${submittedEntry.unanswered}`,
      `Date & Time: ${submittedEntry.submittedAt}`,
      safeSheetHref ? `Google Sheet: ${safeSheetHref}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedResult(true);
      setTimeout(() => setCopiedResult(false), 2000);
    } catch {
      setCopiedResult(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Created By Tirunelveli · {BOOK_INFO[bookType].shortLabel} · {unitLabel}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              {chapter.n}
              {submittedEntry ? ' – Result' : ''}
            </h1>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="no-print shrink-0 self-start whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            All Chapters
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="inline font-medium text-slate-500">Student Name: </dt>
            <dd className="inline font-semibold text-slate-900">{student.name}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-slate-500">School: </dt>
            <dd className="inline font-medium text-slate-900">{student.school || '-'}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-slate-500">Std &amp; Section: </dt>
            <dd className="inline font-semibold text-blue-700">
              {student.std} · Section {sectionId}
            </dd>
          </div>
          <div>
            <dt className="inline font-medium text-slate-500">Group: </dt>
            <dd className="inline font-medium text-slate-900">{student.group}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="inline font-medium text-slate-500">Date &amp; Time: </dt>
            <dd className="font-mono-num inline text-xs text-slate-700">
              {submittedEntry ? submittedEntry.submittedAt : startedAt}
            </dd>
          </div>
        </dl>
      </div>

      {submitError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {submitError}
        </div>
      )}

      {submittedEntry && (
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="text-center">
            <div
              className={`font-mono-num text-4xl font-bold ${
                submittedEntry.score * 2 >= submittedEntry.total
                  ? 'text-emerald-700'
                  : 'text-red-700'
              }`}
            >
              {submittedEntry.score} / {submittedEntry.total}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Correct: {submittedEntry.score}
              </span>
              <span className="inline-flex items-center gap-1.5 text-red-700">
                <XCircle className="h-4 w-4" /> Wrong: {submittedEntry.wrong}
              </span>
              <span className="text-slate-600">Unanswered: {submittedEntry.unanswered}</span>
              <span className="font-mono-num text-slate-900">{submittedEntry.percentage}%</span>
            </div>
          </div>

          <div className="no-print mt-5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
            <p className="font-semibold">
              Saved automatically to Teacher Profile · Section {submittedEntry.section} (
              {submittedEntry.unit})
            </p>
            <p className="mt-0.5 text-xs text-emerald-800">
              {syncStatus === 'synced'
                ? `Name (${submittedEntry.studentName}), Mark (${submittedEntry.score}/${submittedEntry.total}), and ${submittedEntry.unit} were automatically recorded in the Teacher Profile and synced to the Section ${submittedEntry.section} Google Sheet.`
                : `Name (${submittedEntry.studentName}), Mark (${submittedEntry.score}/${submittedEntry.total}), and ${submittedEntry.unit} were automatically stored in the Teacher Profile under Section ${submittedEntry.section}.`}
            </p>
          </div>

          <div className="no-print mt-5 flex flex-wrap items-center gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              Share on WhatsApp
            </a>

            <button
              type="button"
              onClick={() => downloadSectionCsv(submittedEntry.section, [submittedEntry])}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Download Result (.csv)
            </button>

            {safeSheetHref && (
              <a
                href={safeSheetHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-100"
              >
                <ExternalLink className="h-4 w-4" />
                Open Section {submittedEntry.section} Google Sheet
              </a>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print / PDF (A4)
            </button>

            <button
              type="button"
              onClick={handleCopyResult}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-4 w-4" />
              {copiedResult ? 'Copied Result' : 'Copy Result'}
            </button>

            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              Retry
            </button>

            <button
              type="button"
              onClick={onExit}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Home
            </button>
          </div>
        </section>
      )}

      {!submittedEntry && (
        <div className="no-print sticky top-[61px] z-20 mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs backdrop-blur-xs">
          <span className="font-mono-num">
            Score: {liveCorrectCount} / {answeredCount} answered
          </span>
          <span className="font-mono-num text-xs font-medium text-slate-500">
            {questions.length} questions · Section {sectionId}
          </span>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {questions.map((question, qIdx) => {
          const picked = answers[qIdx];

          return (
            <article
              key={`${attemptKey}-${qIdx}`}
              className="print-break-avoid overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
            >
              <div className="mb-3 flex items-start gap-2 text-[15px] font-semibold leading-relaxed text-slate-900">
                <span className="font-mono-num shrink-0 text-slate-500">{qIdx + 1}.</span>
                <div
                  className="min-w-0 flex-1"
                  dangerouslySetInnerHTML={{ __html: question.s }}
                />
              </div>

              <div className="space-y-1.5">
                {question.o.map((optText, optIdx) => {
                  const optNum = optIdx + 1;
                  const isCorrect = optNum === question.a;
                  const isPicked = optNum === picked;
                  const showFeedback = Boolean(submittedEntry) || picked > 0;

                  let stateClass =
                    'border-slate-200 bg-slate-50/50 text-slate-800 hover:border-blue-400 hover:bg-blue-50/40';
                  let statusLabel = '';

                  if (showFeedback) {
                    if (isCorrect) {
                      stateClass = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                      statusLabel = isPicked ? 'Your answer (Correct)' : 'Correct answer';
                    } else if (isPicked) {
                      stateClass = 'border-red-500 bg-red-50 text-red-900';
                      statusLabel = 'Your answer (Wrong)';
                    } else {
                      stateClass = 'border-slate-200 bg-white text-slate-600';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={Boolean(submittedEntry) || picked > 0}
                      onClick={() => handlePickOption(qIdx, optNum)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors disabled:cursor-default ${stateClass}`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono-num shrink-0 font-semibold">
                          ({OPTION_LABELS[optIdx]})
                        </span>
                        <span dangerouslySetInnerHTML={{ __html: optText }} />
                      </span>
                      {statusLabel && (
                        <span className="shrink-0 whitespace-nowrap text-xs font-bold">
                          {isCorrect ? '✔ ' : '✘ '}
                          {statusLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {submittedEntry && picked === 0 && (
                <p className="mt-2 text-xs font-medium text-slate-500">Not answered</p>
              )}
            </article>
          );
        })}
      </div>

      {!submittedEntry && (
        <div className="no-print mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleRequestSubmit}
            className="rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Submitting & Saving Mark...' : 'Submit Exam'}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      )}

      {unansweredPromptCount !== null && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">Submit Exam?</h2>
            <p className="mt-2 text-sm text-slate-600">
              You have <strong>{unansweredPromptCount}</strong> unanswered question
              {unansweredPromptCount === 1 ? '' : 's'}. Your name, mark, and{' '}
              <strong>{unitLabel}</strong> will be saved automatically to the Teacher Profile under{' '}
              <strong>Section {sectionId}</strong>.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setUnansweredPromptCount(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Continue Quiz
              </button>
              <button
                type="button"
                onClick={() => void executeSubmit()}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Submit Anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
