import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

type SectionId = 'A' | 'A2' | 'A3';
type BookType = 'vol1' | 'vol2';

interface QuizMarkEntry {
  id: string;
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
  percentage: number;
  submittedAt: string;
  syncedToGoogleSheet: boolean;
}

interface SectionSheetConfig {
  webhookUrl: string;
  sheetUrl: string;
}

type SectionConfigs = Record<SectionId, SectionSheetConfig>;

interface TeacherAuthRecord {
  salt: string;
  hash: string;
}

interface StudyPdfRecord {
  id: string;
  title: string;
  unit: string;
  originalName: string;
  storedName: string;
  sizeBytes: number;
  uploadedAt: string;
}

const VALID_SECTIONS: SectionId[] = ['A', 'A2', 'A3'];
const DATA_DIR = path.resolve(process.cwd(), 'data');
const PDFS_DIR = path.resolve(DATA_DIR, 'pdfs');
const MARKS_FILE = path.resolve(DATA_DIR, 'marks.json');
const CONFIG_FILE = path.resolve(DATA_DIR, 'sheet-config.json');
const TEACHER_AUTH_FILE = path.resolve(DATA_DIR, 'teacher-auth.json');
const PDFS_META_FILE = path.resolve(DATA_DIR, 'pdfs.json');
const MAX_PDF_BYTES = 15 * 1024 * 1024;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const DEFAULT_CONFIGS: SectionConfigs = {
  A: { webhookUrl: '', sheetUrl: '' },
  A2: { webhookUrl: '', sheetUrl: '' },
  A3: { webhookUrl: '', sheetUrl: '' },
};

function ensureSafePath(filePath: string): string {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return resolved;
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    const safePath = ensureSafePath(filePath);
    if (!fs.existsSync(safePath)) return fallback;
    const raw = fs.readFileSync(safePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  const safePath = ensureSafePath(filePath);
  const tmpPath = `${safePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

function isValidSection(value: unknown): value is SectionId {
  return typeof value === 'string' && (VALID_SECTIONS as string[]).includes(value);
}

function validateGoogleUrl(
  rawUrl: unknown,
  allowedHosts: string[]
): { valid: boolean; cleaned: string; error?: string } {
  if (typeof rawUrl !== 'string') {
    return { valid: false, cleaned: '', error: 'URL must be a string' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, cleaned: '' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, cleaned: '', error: 'URL must use https://' };
    }
    const hostOk = allowedHosts.some(
      (h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`)
    );
    if (!hostOk) {
      return {
        valid: false,
        cleaned: '',
        error: `Host must be one of: ${allowedHosts.join(', ')}`,
      };
    }
    return { valid: true, cleaned: parsed.toString() };
  } catch {
    return { valid: false, cleaned: '', error: 'Invalid URL format' };
  }
}

function getEnvTeacherPassword(): string {
  return (process.env.TEACHER_PASSWORD || '').trim();
}

function getStoredTeacherAuth(): TeacherAuthRecord | null {
  const rec = readJsonFile<TeacherAuthRecord | null>(TEACHER_AUTH_FILE, null);
  if (rec && typeof rec.salt === 'string' && typeof rec.hash === 'string') {
    return rec;
  }
  return null;
}

function isTeacherPasswordConfigured(): boolean {
  return getEnvTeacherPassword().length > 0 || getStoredTeacherAuth() !== null;
}

function verifyPasswordConstantTime(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyScryptPassword(input: string, record: TeacherAuthRecord): boolean {
  try {
    const derived = crypto.scryptSync(input, record.salt, 64);
    const stored = Buffer.from(record.hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function verifyTeacherPassword(candidate: string): boolean {
  const envPass = getEnvTeacherPassword();
  if (envPass.length > 0) {
    return verifyPasswordConstantTime(candidate, envPass);
  }
  const stored = getStoredTeacherAuth();
  if (!stored) return false;
  return verifyScryptPassword(candidate, stored);
}

function issueTeacherToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role: 'teacher', expiresAt, nonce })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyTeacherToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      expiresAt?: number;
    };
    return (
      decoded.role === 'teacher' &&
      typeof decoded.expiresAt === 'number' &&
      decoded.expiresAt > Date.now()
    );
  } catch {
    return false;
  }
}

function requireTeacherAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !verifyTeacherToken(match[1])) {
    res.status(401).json({ error: 'Teacher authentication required' });
    return;
  }
  next();
}

function getConfigs(): SectionConfigs {
  const saved = readJsonFile<Partial<SectionConfigs>>(CONFIG_FILE, DEFAULT_CONFIGS);
  return {
    A: {
      webhookUrl: saved.A?.webhookUrl || '',
      sheetUrl: saved.A?.sheetUrl || '',
    },
    A2: {
      webhookUrl: saved.A2?.webhookUrl || '',
      sheetUrl: saved.A2?.sheetUrl || '',
    },
    A3: {
      webhookUrl: saved.A3?.webhookUrl || '',
      sheetUrl: saved.A3?.sheetUrl || '',
    },
  };
}

function getMarks(): QuizMarkEntry[] {
  const items = readJsonFile<QuizMarkEntry[]>(MARKS_FILE, []);
  return Array.isArray(items) ? items : [];
}

function getStudyPdfs(): StudyPdfRecord[] {
  const items = readJsonFile<StudyPdfRecord[]>(PDFS_META_FILE, []);
  return Array.isArray(items) ? items : [];
}

function ensureSafePdfPath(storedName: string): string {
  if (!fs.existsSync(PDFS_DIR)) {
    fs.mkdirSync(PDFS_DIR, { recursive: true });
  }
  const safeName = path.basename(storedName);
  const resolved = path.resolve(PDFS_DIR, safeName);
  if (!resolved.startsWith(PDFS_DIR + path.sep)) {
    throw new Error('Invalid PDF path');
  }
  return resolved;
}

function sanitizeDownloadFilename(name: string): string {
  const base = path.basename(name).replace(/[^A-Za-z0-9._ -]/g, '_').trim();
  const safe = base || 'study_material.pdf';
  return safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`;
}

async function forwardToAppsScript(webhookUrl: string, entry: QuizMarkEntry): Promise<boolean> {
  const check = validateGoogleUrl(webhookUrl, [
    'script.google.com',
    'script.googleusercontent.com',
  ]);
  if (!check.valid || !check.cleaned) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(check.cleaned, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: entry.studentName,
        mark: `${entry.score}/${entry.total}`,
        score: entry.score,
        total: entry.total,
        percentage: `${entry.percentage}%`,
        wrong: entry.wrong,
        unanswered: entry.unanswered,
        section: `Section ${entry.section}`,
        std: entry.std,
        group: entry.group,
        school: entry.school || '-',
        bookType: entry.bookLabel,
        unit: entry.unit,
        chapter: entry.chapter,
        submittedAt: entry.submittedAt,
      }),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();

  // Teacher-protected: upload binary PDF (registered before 64kb JSON parser)
  app.post(
    '/api/teacher/pdfs',
    requireTeacherAuth,
    express.raw({ type: 'application/pdf', limit: MAX_PDF_BYTES }),
    (req: Request, res: Response) => {
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'Valid PDF file body is required' });
        return;
      }
      if (buf.length > MAX_PDF_BYTES) {
        res.status(413).json({ error: 'PDF must be 15 MB or smaller' });
        return;
      }
      if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'File must be a valid PDF document' });
        return;
      }

      const decodeHeader = (val: string | string[] | undefined, fallback: string) => {
        if (typeof val !== 'string' || !val.trim()) return fallback;
        try {
          return decodeURIComponent(val).trim();
        } catch {
          return val.trim();
        }
      };

      const rawFilename = decodeHeader(req.headers['x-pdf-filename'], 'study_material.pdf');
      const rawTitle = decodeHeader(req.headers['x-pdf-title'], '');
      const rawUnit = decodeHeader(req.headers['x-pdf-unit'], 'All Units').slice(0, 60);

      const originalName = sanitizeDownloadFilename(rawFilename);
      const title = (rawTitle || originalName.replace(/\.pdf$/i, '')).slice(0, 140);
      const id = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
      const storedName = `${id}.pdf`;

      const destPath = ensureSafePdfPath(storedName);
      fs.writeFileSync(destPath, buf);

      const record: StudyPdfRecord = {
        id,
        title,
        unit: rawUnit || 'All Units',
        originalName,
        storedName,
        sizeBytes: buf.length,
        uploadedAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }),
      };

      const existing = getStudyPdfs();
      existing.unshift(record);
      writeJsonFile(PDFS_META_FILE, existing);

      res.status(201).json({
        pdf: {
          id: record.id,
          title: record.title,
          unit: record.unit,
          originalName: record.originalName,
          sizeBytes: record.sizeBytes,
          uploadedAt: record.uploadedAt,
        },
      });
    }
  );

  app.use(express.json({ limit: '64kb' }));

  // Public student PDF list
  app.get('/api/pdfs', (_req: Request, res: Response) => {
    const list = getStudyPdfs().map((p) => ({
      id: p.id,
      title: p.title,
      unit: p.unit,
      originalName: p.originalName,
      sizeBytes: p.sizeBytes,
      uploadedAt: p.uploadedAt,
    }));
    res.json({ pdfs: list });
  });

  // Public student PDF download
  app.get('/api/pdfs/:id/download', (req: Request, res: Response) => {
    const id = req.params.id;
    const record = getStudyPdfs().find((p) => p.id === id);
    if (!record) {
      res.status(404).json({ error: 'PDF not found' });
      return;
    }
    try {
      const filePath = ensureSafePdfPath(record.storedName);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'PDF file missing on server' });
        return;
      }
      const safeDownloadName = sanitizeDownloadFilename(record.originalName);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
      res.sendFile(filePath);
    } catch {
      res.status(400).json({ error: 'Invalid PDF path' });
    }
  });

  // Teacher-protected: delete uploaded PDF
  app.delete('/api/teacher/pdfs/:id', requireTeacherAuth, (req: Request, res: Response) => {
    const id = req.params.id;
    const list = getStudyPdfs();
    const target = list.find((p) => p.id === id);
    if (!target) {
      res.status(404).json({ error: 'PDF not found' });
      return;
    }
    try {
      const filePath = ensureSafePdfPath(target.storedName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // ignore missing file cleanup errors
    }
    const next = list.filter((p) => p.id !== id);
    writeJsonFile(PDFS_META_FILE, next);
    res.json({ ok: true });
  });

  // Public student config check (returns only non-sensitive section sheet view links)
  app.get('/api/public/sheet-links', (_req: Request, res: Response) => {
    const configs = getConfigs();
    res.json({
      A: configs.A.sheetUrl,
      A2: configs.A2.sheetUrl,
      A3: configs.A3.sheetUrl,
    });
  });

  // Public student submission: stores name, mark, unit, section on server & forwards to section's Google Sheet
  app.post('/api/marks', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const studentName = typeof body.studentName === 'string' ? body.studentName.trim() : '';
    const school = typeof body.school === 'string' ? body.school.trim().slice(0, 120) : '';
    const std = typeof body.std === 'string' ? body.std.trim().slice(0, 20) : '12th Std';
    const section = body.section;
    const group = typeof body.group === 'string' ? body.group.trim().slice(0, 60) : '';
    const bookType =
      body.bookType === 'vol2' ? 'vol2' : body.bookType === 'vol1' ? 'vol1' : null;
    const bookLabel =
      typeof body.bookLabel === 'string' ? body.bookLabel.trim().slice(0, 60) : '';
    const unit = typeof body.unit === 'string' ? body.unit.trim().slice(0, 80) : '';
    const chapter = typeof body.chapter === 'string' ? body.chapter.trim().slice(0, 160) : '';
    const score = Number(body.score);
    const total = Number(body.total);
    const wrong = Number(body.wrong);
    const unanswered = Number(body.unanswered);
    const submittedAt =
      typeof body.submittedAt === 'string' && body.submittedAt.trim()
        ? body.submittedAt.trim().slice(0, 60)
        : new Date().toLocaleString('en-IN');

    if (!studentName || studentName.length > 100) {
      res.status(400).json({ error: 'Valid Student Name is required' });
      return;
    }
    if (!isValidSection(section)) {
      res.status(400).json({ error: 'Section must be A, A2, or A3' });
      return;
    }
    if (!bookType || !chapter || !unit) {
      res.status(400).json({ error: 'Book type, unit, and chapter are required' });
      return;
    }
    if (
      !Number.isInteger(score) ||
      !Number.isInteger(total) ||
      total <= 0 ||
      score < 0 ||
      score > total ||
      !Number.isInteger(wrong) ||
      wrong < 0 ||
      !Number.isInteger(unanswered) ||
      unanswered < 0
    ) {
      res.status(400).json({ error: 'Invalid mark values' });
      return;
    }

    const percentage = Math.round((score * 100) / total);
    const configs = getConfigs();
    const sectionCfg = configs[section];

    const entry: QuizMarkEntry = {
      id: `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      studentName,
      school,
      std,
      section,
      group: group || '-',
      bookType,
      bookLabel:
        bookLabel || (bookType === 'vol1' ? 'Volume 1 (Units 1–7)' : 'Volume 2 (Units 8–15)'),
      unit,
      chapter,
      score,
      total,
      wrong,
      unanswered,
      percentage,
      submittedAt,
      syncedToGoogleSheet: false,
    };

    if (sectionCfg.webhookUrl.trim()) {
      entry.syncedToGoogleSheet = await forwardToAppsScript(sectionCfg.webhookUrl, entry);
    }

    const marks = getMarks();
    marks.unshift(entry);
    writeJsonFile(MARKS_FILE, marks);

    res.status(201).json({
      entry,
      syncStatus: sectionCfg.webhookUrl.trim()
        ? entry.syncedToGoogleSheet
          ? 'synced'
          : 'sync-error'
        : 'local-only',
    });
  });

  // Teacher auth status
  app.get('/api/teacher/status', (_req: Request, res: Response) => {
    res.json({
      configured: isTeacherPasswordConfigured(),
      envManaged: getEnvTeacherPassword().length > 0,
    });
  });

  // First-run teacher password setup (only allowed when no env password and no stored hash exist)
  app.post('/api/teacher/setup', (req: Request, res: Response) => {
    if (isTeacherPasswordConfigured()) {
      res.status(409).json({ error: 'Teacher password is already configured' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4 || password.length > 100) {
      res.status(400).json({ error: 'Password must be between 4 and 100 characters' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    writeJsonFile(TEACHER_AUTH_FILE, { salt, hash });

    const session = issueTeacherToken();
    res.status(201).json(session);
  });

  // Teacher login
  app.post('/api/teacher/login', (req: Request, res: Response) => {
    if (!isTeacherPasswordConfigured()) {
      res.status(409).json({ error: 'Teacher password has not been initialized yet' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !verifyTeacherPassword(password)) {
      res.status(401).json({ error: 'Invalid teacher password' });
      return;
    }
    const session = issueTeacherToken();
    res.json(session);
  });

  // Teacher-protected: list all marks + configs
  app.get('/api/teacher/marks', requireTeacherAuth, (req: Request, res: Response) => {
    const marks = getMarks();
    const sectionParam = req.query.section;
    const filtered =
      typeof sectionParam === 'string' && isValidSection(sectionParam)
        ? marks.filter((m) => m.section === sectionParam)
        : marks;

    res.json({
      marks: filtered,
      allMarksCountBySection: {
        A: marks.filter((m) => m.section === 'A').length,
        A2: marks.filter((m) => m.section === 'A2').length,
        A3: marks.filter((m) => m.section === 'A3').length,
      },
      configs: getConfigs(),
    });
  });

  // Teacher-protected: delete single mark row
  app.delete('/api/teacher/marks/:id', requireTeacherAuth, (req: Request, res: Response) => {
    const id = req.params.id;
    const marks = getMarks();
    const next = marks.filter((m) => m.id !== id);
    writeJsonFile(MARKS_FILE, next);
    res.json({ ok: true });
  });

  // Teacher-protected: clear all marks in a section
  app.delete(
    '/api/teacher/section/:section',
    requireTeacherAuth,
    (req: Request, res: Response) => {
      const section = req.params.section;
      if (!isValidSection(section)) {
        res.status(400).json({ error: 'Invalid section' });
        return;
      }
      const next = getMarks().filter((m) => m.section !== section);
      writeJsonFile(MARKS_FILE, next);
      res.json({ ok: true });
    }
  );

  // Teacher-protected: update Google Sheet & Apps Script URLs per section (A, A2, A3)
  app.put('/api/teacher/config', requireTeacherAuth, (req: Request, res: Response) => {
    const body = req.body as Partial<Record<SectionId, Partial<SectionSheetConfig>>>;
    const current = getConfigs();
    const next: SectionConfigs = { ...current };

    for (const sec of VALID_SECTIONS) {
      const incoming = body?.[sec];
      if (!incoming) continue;

      if (incoming.sheetUrl !== undefined) {
        const check = validateGoogleUrl(incoming.sheetUrl, ['docs.google.com']);
        if (!check.valid) {
          res.status(400).json({ error: `Section ${sec} Google Sheet Link: ${check.error}` });
          return;
        }
        next[sec].sheetUrl = check.cleaned;
      }

      if (incoming.webhookUrl !== undefined) {
        const check = validateGoogleUrl(incoming.webhookUrl, [
          'script.google.com',
          'script.googleusercontent.com',
        ]);
        if (!check.valid) {
          res.status(400).json({ error: `Section ${sec} Apps Script URL: ${check.error}` });
          return;
        }
        next[sec].webhookUrl = check.cleaned;
      }
    }

    writeJsonFile(CONFIG_FILE, next);
    res.json({ configs: next });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
