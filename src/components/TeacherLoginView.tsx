import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import {
  fetchTeacherStatus,
  loginTeacher,
  setupTeacherPassword,
} from '../utils/sectionSheets';

interface TeacherLoginViewProps {
  onAuthenticated: (token: string) => void;
  onBackToStudent: () => void;
}

export function TeacherLoginView({
  onAuthenticated,
  onBackToStudent,
}: TeacherLoginViewProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchTeacherStatus()
      .then((res) => {
        if (!active) return;
        setConfigured(res.configured);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to reach server. Please try again.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = password.trim();
    if (!configured) {
      if (trimmed.length < 4) {
        setError('Teacher password must be at least 4 characters.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await setupTeacherPassword(trimmed);
        onAuthenticated(res.token);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to activate teacher password');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Please enter the teacher password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginTeacher(password);
      onAuthenticated(res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid teacher password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Created By Tirunelveli</p>
            <h1 className="text-lg font-bold text-slate-900">
              {statusLoading
                ? 'Teacher Login'
                : configured
                  ? 'Teacher Profile Login'
                  : 'Activate Teacher Password'}
            </h1>
          </div>
        </div>

        {statusLoading ? (
          <p className="mt-6 text-sm text-slate-500">Checking teacher access status...</p>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <p className="text-sm text-slate-600">
              {configured
                ? 'Enter your teacher password to open the Teacher Profile and view all Section A, A2, and A3 student marks.'
                : 'First-time setup: enter your teacher password once (for example, the password you want teachers to use) to lock and open the Teacher Profile.'}
            </p>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="teacher-password-input"
                className="block text-xs font-semibold text-slate-700"
              >
                {configured ? 'Teacher Password' : 'Set Teacher Password'}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="teacher-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setError('');
                    setPassword(e.target.value);
                  }}
                  placeholder={configured ? 'Enter teacher password' : 'Enter password to activate'}
                  autoFocus
                  className="w-full rounded-lg border border-slate-300 bg-slate-50/50 py-2.5 pr-10 pl-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {submitting
                  ? 'Verifying...'
                  : configured
                    ? 'Enter Teacher Profile'
                    : 'Save Password & Enter Teacher Profile'}
              </button>
              <button
                type="button"
                onClick={onBackToStudent}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Back to Student Login
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
