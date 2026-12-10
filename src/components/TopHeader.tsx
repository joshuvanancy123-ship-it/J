import { LoginRole } from '../types/quiz';

interface TopHeaderProps {
  activeRole: LoginRole;
  teacherAuthenticated: boolean;
  onSelectRole: (role: LoginRole) => void;
  onTeacherLogout: () => void;
}

export function TopHeader({
  activeRole,
  teacherAuthenticated,
  onSelectRole,
  onTeacherLogout,
}: TopHeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectRole('student')}
          className="shrink-0 whitespace-nowrap text-left text-lg font-bold tracking-tight text-slate-900 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          12th Chemistry Quiz
        </button>

        <nav
          aria-label="Portal navigation"
          className="flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onSelectRole('student')}
            className={`shrink-0 whitespace-nowrap border-b-2 py-1 transition-colors ${
              activeRole === 'student'
                ? 'border-blue-700 font-semibold text-slate-900'
                : 'border-transparent hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            Student Login
          </button>
          <button
            type="button"
            onClick={() => onSelectRole('teacher')}
            className={`shrink-0 whitespace-nowrap border-b-2 py-1 transition-colors ${
              activeRole === 'teacher'
                ? 'border-blue-700 font-semibold text-slate-900'
                : 'border-transparent hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            Teacher Profile
          </button>
        </nav>

        <div className="shrink-0">
          {teacherAuthenticated ? (
            <button
              type="button"
              onClick={onTeacherLogout}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              Teacher Logout
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectRole('teacher')}
              className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Teacher Login
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
