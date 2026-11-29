import type {
  AppDatabase,
  AppSettings,
  CatalogExercise,
  ProgramExercise,
  WorkoutDraftState,
  WorkoutEntry,
  WorkoutProgram,
} from '../types/workout.ts';
import { generateId } from './calculations.ts';
import { normalizeCategory } from './categories.ts';
import { DEFAULT_PROGRAM } from './defaultProgram.ts';

const DB_KEY = 'ironpulse_gym_db_v2';
const DRAFT_KEY = 'ironpulse_entry_draft_v3';

export const DEFAULT_SETTINGS: AppSettings = { weightStep: 2.5 };

export function programToCatalog(program: ProgramExercise[]): CatalogExercise[] {
  const seen = new Set<string>();
  const result: CatalogExercise[] = [];
  for (const p of program) {
    const trimmed = p.name.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const targetRepMin = Math.max(1, Math.round(Number(p.targetRepMin) || 6));
    const targetRepMax = Math.max(targetRepMin, Math.round(Number(p.targetRepMax) || 12));
    result.push({
      id: generateId(),
      name: trimmed,
      category: normalizeCategory(p.category),
      targetSets: Math.max(1, Math.min(20, Math.round(Number(p.targetSets) || 3))),
      targetRepMin,
      targetRepMax,
    });
  }
  return result;
}

export function createEmptyDatabase(): AppDatabase {
  return {
    version: 2,
    programs: [],
    activeProgramId: null,
    program: [],
    exercises: programToCatalog(DEFAULT_PROGRAM),
    entries: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return createEmptyDatabase();
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    return normalizeDb(parsed);
  } catch {
    return createEmptyDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch (e) {
    console.error('Failed to save DB:', e);
  }
}

export function loadEntryDraft(): WorkoutDraftState | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkoutDraftState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.exercises)) {
      return null;
    }
    return {
      date: typeof parsed.date === 'string' ? parsed.date : '',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      bodyWeight: typeof parsed.bodyWeight === 'string' ? parsed.bodyWeight : undefined,
      duration: typeof parsed.duration === 'string' ? parsed.duration : undefined,
      exercises: parsed.exercises,
      textMode: Boolean(parsed.textMode),
      rawText: typeof parsed.rawText === 'string' ? parsed.rawText : '',
    };
  } catch {
    return null;
  }
}

export function saveEntryDraft(draft: WorkoutDraftState | null): void {
  try {
    if (!draft) {
      localStorage.removeItem(DRAFT_KEY);
    } else {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }
  } catch (e) {
    console.error('Failed to save entry draft:', e);
  }
}

export function exportJson(db: AppDatabase): void {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ironpulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedJson(text: string): AppDatabase {
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object') throw new Error('Некорректный JSON');
  const candidate = parsed as Partial<AppDatabase>;
  if (
    !Array.isArray(candidate.programs) &&
    !Array.isArray(candidate.program) &&
    !Array.isArray(candidate.entries) &&
    !Array.isArray(candidate.exercises)
  ) {
    throw new Error('JSON не содержит полей programs, program, exercises или entries.');
  }
  return normalizeDb(candidate);
}

function normalizeExercises(rawProgram: unknown): ProgramExercise[] {
  if (!Array.isArray(rawProgram)) return [];
  return rawProgram
    .filter(
      (p): p is ProgramExercise =>
        Boolean(
          p &&
            typeof p === 'object' &&
            typeof (p as ProgramExercise).name === 'string' &&
            (p as ProgramExercise).name.trim().length > 0
        )
    )
    .map((p) => {
      const targetSets = Math.max(1, Math.round(Number(p.targetSets) || 2));
      const targetRepMin = Math.max(1, Math.round(Number(p.targetRepMin) || 6));
      const targetRepMax = Math.max(targetRepMin, Math.round(Number(p.targetRepMax) || 12));
      return {
        name: p.name.trim(),
        category: normalizeCategory(p.category),
        targetSets,
        targetRepMin,
        targetRepMax,
      };
    });
}

function normalizePrograms(raw: Partial<AppDatabase>): {
  programs: WorkoutProgram[];
  activeProgramId: string | null;
  program: ProgramExercise[];
} {
  let programs: WorkoutProgram[] = [];

  if (Array.isArray(raw.programs)) {
    programs = raw.programs
      .filter((p): p is WorkoutProgram => Boolean(p && typeof p === 'object'))
      .map((p, idx) => ({
        id: typeof p.id === 'string' && p.id.trim() ? p.id : generateId(),
        name:
          typeof p.name === 'string' && p.name.trim()
            ? p.name.trim()
            : `Программа ${idx + 1}`,
        exercises: normalizeExercises(p.exercises),
      }));
  } else if (Array.isArray(raw.program) && raw.program.length > 0) {
    const legacyExercises = normalizeExercises(raw.program);
    if (legacyExercises.length > 0) {
      programs = [
        {
          id: generateId(),
          name: 'Моя программа',
          exercises: legacyExercises,
        },
      ];
    }
  }

  let activeProgramId: string | null = null;
  if (
    typeof raw.activeProgramId === 'string' &&
    programs.some((p) => p.id === raw.activeProgramId)
  ) {
    activeProgramId = raw.activeProgramId;
  } else if (programs.length > 0) {
    activeProgramId = programs[0].id;
  }

  const active = programs.find((p) => p.id === activeProgramId) ?? null;

  return {
    programs,
    activeProgramId,
    program: active ? active.exercises : [],
  };
}

function normalizeCatalogExercises(
  rawExercises: unknown,
  fallbackProgram: ProgramExercise[]
): CatalogExercise[] {
  if (!Array.isArray(rawExercises)) {
    const source = fallbackProgram.length > 0 ? fallbackProgram : DEFAULT_PROGRAM;
    return programToCatalog(source);
  }

  const seen = new Set<string>();
  const result: CatalogExercise[] = [];
  for (const item of rawExercises) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<CatalogExercise>;
    if (typeof candidate.name !== 'string') continue;
    const trimmed = candidate.name.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const targetRepMin = Math.max(1, Math.round(Number(candidate.targetRepMin) || 6));
    const targetRepMax = Math.max(
      targetRepMin,
      Math.round(Number(candidate.targetRepMax) || 12)
    );
    result.push({
      id: typeof candidate.id === 'string' && candidate.id.trim() ? candidate.id : generateId(),
      name: trimmed,
      category: normalizeCategory(candidate.category),
      targetSets: Math.max(1, Math.min(20, Math.round(Number(candidate.targetSets) || 3))),
      targetRepMin,
      targetRepMax,
    });
  }
  return result;
}

function normalizeDb(raw: Partial<AppDatabase>): AppDatabase {
  const { programs, activeProgramId, program } = normalizePrograms(raw);
  const exercises = normalizeCatalogExercises(raw.exercises, program);

  const entries: WorkoutEntry[] = Array.isArray(raw.entries)
    ? raw.entries
        .filter(
          (e): e is WorkoutEntry =>
            Boolean(
              e &&
                typeof e === 'object' &&
                typeof (e as WorkoutEntry).id === 'string' &&
                typeof (e as WorkoutEntry).date === 'string' &&
                Array.isArray((e as WorkoutEntry).exercises)
            )
        )
        .map((e) => {
          const bw = Number(e.bodyWeight);
          const dur = Number(e.duration);
          return {
            id: e.id,
            date: e.date,
            createdAt: typeof e.createdAt === 'number' ? e.createdAt : undefined,
            bodyWeight: Number.isFinite(bw) && bw > 0 ? Math.round(bw * 10) / 10 : undefined,
            duration: Number.isFinite(dur) && dur > 0 ? Math.round(dur) : undefined,
            notes: typeof e.notes === 'string' && e.notes.trim() ? e.notes.trim() : undefined,
            exercises: e.exercises
              .filter((ex) => ex && typeof ex.name === 'string' && Array.isArray(ex.sets))
              .map((ex) => {
                const maxR = Number(ex.actualMaxReps);
                const minR = Number(ex.actualMinReps);
                const pSets = Number(ex.plannedSets);
                return {
                  name: ex.name.trim(),
                  actualMaxReps:
                    Number.isFinite(maxR) && maxR > 0 ? Math.round(maxR) : undefined,
                  actualMinReps:
                    Number.isFinite(minR) && minR > 0 ? Math.round(minR) : undefined,
                  plannedSets:
                    Number.isFinite(pSets) && pSets > 0 ? Math.round(pSets) : undefined,
                  sets: ex.sets
                    .map((s) => ({
                      weight: Math.max(0, Number(s?.weight) || 0),
                      reps: Math.max(0, Math.round(Number(s?.reps) || 0)),
                    }))
                    .filter((s) => s.reps > 0),
                };
              })
              .filter((ex) => ex.name.length > 0 && ex.sets.length > 0),
          };
        })
        .filter((e) => e.exercises.length > 0)
    : [];

  const ws = (raw.settings as AppSettings | undefined)?.weightStep;
  const settings: AppSettings = {
    weightStep: ws === 1.25 || ws === 2.5 ? ws : DEFAULT_SETTINGS.weightStep,
  };

  return { version: 2, programs, activeProgramId, program, exercises, entries, settings };
}
