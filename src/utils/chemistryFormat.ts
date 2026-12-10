import { CHEMISTRY_VOL1_CHAPTERS } from '../data/chemistryVol1';
import { CHEMISTRY_VOL2_CHAPTERS } from '../data/chemistryVol2';
import { BookType, QuizChapter, QuizQuestion } from '../types/quiz';

export const BOOK_INFO: Record<
  BookType,
  { name: string; shortLabel: string; subtitle: string; data: QuizChapter[] }
> = {
  vol1: {
    name: 'Volume 1 – Book Back One Mark Questions (Units 1 to 7)',
    shortLabel: 'Volume 1 (Units 1–7)',
    subtitle: 'Metallurgy, p-Block I & II, Transition Elements, Coordination, Solid State & Kinetics',
    data: CHEMISTRY_VOL1_CHAPTERS,
  },
  vol2: {
    name: 'Volume 2 – Book Back One Mark Questions (Units 8 to 15)',
    shortLabel: 'Volume 2 (Units 8–15)',
    subtitle: 'Ionic Equilibrium, Electrochemistry, Surface, Organic Chemistry, Biomolecules & Everyday Life',
    data: CHEMISTRY_VOL2_CHAPTERS,
  },
};

export const OPTION_LABELS = ['a', 'b', 'c', 'd'];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function prepareQuizQuestions(chapter: QuizChapter): QuizQuestion[] {
  return shuffleArray(chapter.q).map((item) => {
    const indices = shuffleArray(item.o.map((_, idx) => idx));
    return {
      s: item.s,
      o: indices.map((idx) => item.o[idx]),
      a: indices.indexOf(item.a - 1) + 1,
    };
  });
}
