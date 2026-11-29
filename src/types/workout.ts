/* ─── Compact diary-style workout tracker types ─── */

export type ExerciseCategory =
  | 'Спина'
  | 'Грудь'
  | 'Ноги'
  | 'Плечи'
  | 'Руки'
  | 'Кор'
  | 'Другое';

export interface ProgramExercise {
  name: string;
  category?: ExerciseCategory;
  targetSets: number;
  targetRepMin: number;
  targetRepMax: number;
}

export interface WorkoutProgram {
  id: string;
  name: string;
  exercises: ProgramExercise[];
}

export interface SetEntry {
  weight: number;
  reps: number;
}

export interface ExerciseEntry {
  name: string;
  sets: SetEntry[];
  actualMaxReps?: number;
  actualMinReps?: number;
  plannedSets?: number;
}

export interface WorkoutEntry {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt?: number;
  bodyWeight?: number;
  duration?: number;
  exercises: ExerciseEntry[];
  notes?: string;
}

export interface DraftSet {
  weight: string;
  reps: string;
}

export interface DraftExercise {
  id?: string;
  name: string;
  weight?: string;
  actualMaxReps?: string;
  actualMinReps?: string;
  targetSets?: number;
  isCustom?: boolean;
  category?: ExerciseCategory;
  targetRepMin?: number;
  targetRepMax?: number;
  sets: DraftSet[];
}

export interface WorkoutDraftState {
  date: string;
  notes: string;
  bodyWeight?: string;
  duration?: string;
  exercises: DraftExercise[];
  textMode: boolean;
  rawText: string;
}

export interface CatalogExercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  targetSets: number;
  targetRepMin: number;
  targetRepMax: number;
}

export interface AppSettings {
  weightStep: 1.25 | 2.5;
}

export interface AppDatabase {
  version: number;
  programs: WorkoutProgram[];
  activeProgramId: string | null;
  program: ProgramExercise[];
  exercises: CatalogExercise[];
  entries: WorkoutEntry[];
  settings: AppSettings;
}

export type NavTab = 'entry' | 'journal' | 'analytics' | 'exercises';
