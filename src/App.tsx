import { useCallback, useEffect, useState } from 'react';
import { QuizRunner } from './components/QuizRunner';
import { StudentPdfLibrary } from './components/StudentPdfLibrary';
import { TeacherLoginView } from './components/TeacherLoginView';
import { TeacherProfileView } from './components/TeacherProfileView';
import { TopHeader } from './components/TopHeader';
import {
  BookType,
  ChapterLastScore,
  LoginRole,
  SECTIONS,
  SectionId,
  StudentDetails,
} from './types/quiz';
import { BOOK_INFO } from './utils/chemistryFormat';

const GROUPS = ['Maths Biology', 'Pure Science', 'Computer Science', 'Other Group'];

function formatNow(): string {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function LiveClockInput() {
  const [clock, setClock] = useState<string>(() => formatNow());

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(formatNow());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <input
      type="text"
      value={clock}
      readOnly
      tabIndex={-1}
      className="font-mono-num mt-1.5 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-medium text-slate-600"
    />
  );
}

export default function App() {
  const [role, setRole] = useState<LoginRole>('student');
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number | null>(null);

  const [bookType, setBookType] = useState<BookType>('vol1');
  const [student, setStudent] = useState<StudentDetails>({
    name: '',
    school: '',
    std: '12th Std',
    section: '',
    group: '',
  });
  const [formError, setFormError] = useState<string>('');
  const [scores, setScores] = useState<Record<string, ChapterLastScore>>({});

  const chapters = BOOK_INFO[bookType].data;

  const handleSelectRole = (nextRole: LoginRole) => {
    setRole(nextRole);
    if (nextRole === 'student') {
      setActiveChapterIdx(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTeacherLogout = () => {
    setTeacherToken(null);
    setRole('student');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSessionExpired = useCallback(() => {
    setTeacherToken(null);
  }, []);

  const handleStartChapter = (chapterIdx: number) => {
    if (!student.name.trim()) {
      setFormError('Please enter Student Name before starting the quiz.');
      document.getElementById('student-name-input')?.focus();
      return;
    }
    if (!student.section) {
      setFormError('Please select your Section (A, A2, or A3) below Std.');
      document.getElementById('student-section-select')?.focus();
      return;
    }
    if (!student.group) {
      setFormError('Please select your Group.');
      document.getElementById('student-group-select')?.focus();
      return;
    }

    setFormError('');
    setActiveChapterIdx(chapterIdx);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleScoreRecorded = (
    bType: BookType,
    chapterIdx: number,
    score: number,
    total: number
  ) => {
    setScores((prev) => ({
      ...prev,
      [`${bType}-${chapterIdx}`]: { score, total },
    }));
  };

  let totalCorrect = 0;
  let totalQuestions = 0;
  chapters.forEach((_, idx) => {
    const entry = scores[`${bookType}-${idx}`];
    if (entry) {
      totalCorrect += entry.score;
      totalQuestions += entry.total;
    }
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopHeader
        activeRole={role}
        teacherAuthenticated={Boolean(teacherToken)}
        onSelectRole={handleSelectRole}
        onTeacherLogout={handleTeacherLogout}
      />

      {role === 'teacher' && !teacherToken && (
        <TeacherLoginView
          onAuthenticated={(token) => setTeacherToken(token)}
          onBackToStudent={() => handleSelectRole('student')}
        />
      )}

      {role === 'teacher' && teacherToken && (
        <TeacherProfileView
          token={teacherToken}
          onSessionExpired={handleSessionExpired}
        />
      )}

      {role === 'student' && activeChapterIdx !== null && (
        <QuizRunner
          bookType={bookType}
          chapterIdx={activeChapterIdx}
          chapter={chapters[activeChapterIdx]}
          student={{ ...student, name: student.name.trim(), school: student.school.trim() }}
          onScoreRecorded={handleScoreRecorded}
          onExit={() => setActiveChapterIdx(null)}
        />
      )}

      {role === 'student' && activeChapterIdx === null && (
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          {/* Masthead + Role Selector */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div>
                <p className="text-xs font-semibold tracking-wide text-blue-700">
                  Created By Tirunelveli
                </p>
                <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  12th Std Chemistry - Book Back One Mark Quiz
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Separate chapter-wise Book Back one-mark tests across Volume 1 (Units 1–7) and
                  Volume 2 (Units 8–15). On submission, your name, mark, unit, and section (A, A2,
                  A3) are stored automatically in the Teacher Profile and linked Google Sheet, with
                  WhatsApp sharing.
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1 self-start rounded-lg bg-slate-100 p-1 md:self-center">
                <button
                  type="button"
                  onClick={() => handleSelectRole('student')}
                  className="whitespace-nowrap rounded-md bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-xs"
                >
                  Student Login
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectRole('teacher')}
                  className="whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Teacher Login
                </button>
              </div>
            </div>
          </section>

          {/* Student Entrance Details Form */}
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Student Login &amp; Details</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Enter your Student Name and select Section A, A2, or A3 below Std to begin.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                {formError}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Student Name
                <input
                  id="student-name-input"
                  type="text"
                  value={student.name}
                  onChange={(e) => {
                    setFormError('');
                    setStudent((prev) => ({ ...prev, name: e.target.value }));
                  }}
                  placeholder="Eg: PRAJAN K S"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                School Name
                <input
                  type="text"
                  value={student.school}
                  onChange={(e) => setStudent((prev) => ({ ...prev, school: e.target.value }))}
                  placeholder="Eg: GBHSS TIRUNELVELI"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </label>

              {/* Std + Section directly below Std */}
              <div className="space-y-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Std
                  <input
                    type="text"
                    value={student.std}
                    readOnly
                    className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-700"
                  />
                </label>

                <div>
                  <label
                    htmlFor="student-section-select"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Section (A / A2 / A3)
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {SECTIONS.map((sec) => {
                      const active = student.section === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            setFormError('');
                            setStudent((prev) => ({ ...prev, section: sec }));
                          }}
                          className={`rounded-lg border px-3 py-2.5 text-sm font-bold transition-colors ${
                            active
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50/50'
                          }`}
                        >
                          Section {sec}
                        </button>
                      );
                    })}
                  </div>
                  <select
                    id="student-section-select"
                    value={student.section}
                    onChange={(e) => {
                      setFormError('');
                      setStudent((prev) => ({
                        ...prev,
                        section: e.target.value as SectionId | '',
                      }));
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2 text-sm font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    <option value="" disabled>
                      Select Section (A, A2, A3)
                    </option>
                    {SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Select Group
                  <select
                    id="student-group-select"
                    value={student.group}
                    onChange={(e) => {
                      setFormError('');
                      setStudent((prev) => ({ ...prev, group: e.target.value }));
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    <option value="" disabled>
                      Select Group
                    </option>
                    {GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Date &amp; Time
                  <LiveClockInput />
                </label>
              </div>
            </div>
          </section>

          {/* Chemistry Volume Selection */}
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">Select Chemistry Volume</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(['vol1', 'vol2'] as BookType[]).map((bKey) => {
                const active = bookType === bKey;
                const info = BOOK_INFO[bKey];
                return (
                  <button
                    key={bKey}
                    type="button"
                    onClick={() => setBookType(bKey)}
                    className={`rounded-xl border-2 px-4 py-4 text-left transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-400 hover:bg-white'
                    }`}
                  >
                    <div className="text-sm font-bold">{info.name}</div>
                    <div
                      className={`mt-1 text-xs font-normal ${
                        active ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {info.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Separate Chapters List */}
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {BOOK_INFO[bookType].shortLabel} – Separate Chapters
              </h2>
              <span className="font-mono-num text-xs font-medium text-slate-500">
                {chapters.length} Chapters ·{' '}
                {chapters.reduce((sum, ch) => sum + ch.q.length, 0)} Book Back Questions
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {chapters.map((ch, idx) => {
                const last = scores[`${bookType}-${idx}`];
                return (
                  <div
                    key={`${bookType}-${idx}`}
                    className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{ch.n}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono-num">{ch.q.length} questions</span>
                        {last && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono-num font-semibold text-emerald-700">
                              Last score: {last.score}/{last.total}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartChapter(idx)}
                      className="shrink-0 self-start whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 sm:self-auto"
                    >
                      {last ? 'Retry' : 'Start'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Session Scoreboard */}
          {totalQuestions > 0 && (
            <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-center">
              <h2 className="text-base font-bold text-slate-900">
                Scoreboard – {BOOK_INFO[bookType].shortLabel}
              </h2>
              <div className="font-mono-num mt-2 text-3xl font-bold text-blue-700">
                {totalCorrect} / {totalQuestions}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Total across attempted chapters ({Math.round((totalCorrect * 100) / totalQuestions)}
                %)
              </p>
            </section>
          )}

          {/* Study Materials & Notes (PDF Downloads) */}
          <StudentPdfLibrary />

          <footer className="mt-8 border-t border-slate-200 pt-5 text-center text-xs text-slate-500">
            12th Std Chemistry - Book Back One Mark Quiz · Created By Tirunelveli
          </footer>
        </main>
      )}
    </div>
  );
}
