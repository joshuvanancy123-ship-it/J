export type BookType = 'vol1' | 'vol2';
export type SectionId = 'A' | 'A2' | 'A3';
export type LoginRole = 'student' | 'teacher';

export const SECTIONS: SectionId[] = ['A', 'A2', 'A3'];

export interface QuizQuestion {
  s: string; // HTML-formatted question stem (may include chemical sub/sup, tables, SVGs)
  o: string[]; // 4 HTML-formatted options
  a: number; // 1-indexed correct option (1..4)
}

export interface QuizChapter {
  n: string;
  q: QuizQuestion[];
}

export interface StudentDetails {
  name: string;
  school: string;
  std: '12th Std';
  section: SectionId | '';
  group: string;
}

export interface QuizMarkEntry {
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

export interface SectionSheetConfig {
  webhookUrl: string;
  sheetUrl: string;
}

export interface ChapterLastScore {
  score: number;
  total: number;
}

export interface StudyPdfItem {
  id: string;
  title: string;
  unit: string;
  originalName: string;
  sizeBytes: number;
  uploadedAt: string;
}
