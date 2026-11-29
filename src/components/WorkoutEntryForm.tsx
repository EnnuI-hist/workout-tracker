import {
  Activity,
  AlertCircle,
  AlignLeft,
  ArrowRightLeft,
  Check,
  ChevronDown,
  Clock,
  Dumbbell,
  Eraser,
  FileText,
  Flame,
  History,
  Layers,
  Plus,
  Save,
  Scale,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type {
  CatalogExercise,
  DraftExercise,
  ExerciseCategory,
  ExerciseEntry,
  ProgramExercise,
  SetEntry,
  WorkoutDraftState,
  WorkoutEntry,
} from '../types/workout.ts';
import {
  checkDoubleProgression,
  createDraftExercises,
  entryTonnage,
  findLastBodyWeight,
  findPreviousPerformance,
  formatFullDate,
  formatNum,
  formatSetsCompact,
  generateId,
  getTodayISO,
  getWeekdayName,
  sortEntriesNewestFirst,
} from '../utils/calculations.ts';
import { EXERCISE_CATEGORIES, getCategoryStyle } from '../utils/categories.ts';
import { matchToProgramName, parseWorkoutTextDetailed } from '../utils/textParser.ts';
import { ExercisePickerModal } from './ExercisePickerModal.tsx';

interface WorkoutEntryFormProps {
  program: ProgramExercise[];
  activeProgramName?: string;
  catalogExercises: CatalogExercise[];
  entries: WorkoutEntry[];
  weightStep: 1.25 | 2.5;
  draft: WorkoutDraftState;
  onChangeDraft: (updater: (prev: WorkoutDraftState) => WorkoutDraftState) => void;
  onCreateCatalogExercise: (exercise: CatalogExercise) => void;
  onSave: (entry: WorkoutEntry) => void;
  onNotify: (message: string) => void;
}

function InlineTargetInputs({
  setsCount,
  minReps,
  maxReps,
  exerciseName,
  allowEmptyRange,
  onChangeSetsCount,
  onChangeRange,
}: {
  setsCount: number;
  minReps: number | undefined;
  maxReps: number | undefined;
  exerciseName: string;
  allowEmptyRange: boolean;
  onChangeSetsCount: (nextSets: number) => void;
  onChangeRange: (nextMin: number | undefined, nextMax: number | undefined) => void;
}) {
  const [setsDraft, setSetsDraft] = useState<string | null>(null);
  const [minDraft, setMinDraft] = useState<string | null>(null);
  const [maxDraft, setMaxDraft] = useState<string | null>(null);

  const labelPrefix = exerciseName.trim() || 'упражнения';

  return (
    <div
      className="relative z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 text-[10px] font-semibold text-slate-300"
      title="Подходы × От – До повторений"
    >
      <input
        type="text"
        inputMode="numeric"
        value={setsDraft ?? String(setsCount)}
        aria-label={`Количество подходов для ${labelPrefix}`}
        onFocus={(e) => {
          setSetsDraft(String(setsCount));
          e.target.select();
        }}
        onChange={(e) => {
          const clean = e.target.value.replace(/\D/g, '');
          setSetsDraft(clean);
          if (clean !== '') {
            const parsed = Math.min(20, Math.max(1, parseInt(clean, 10)));
            onChangeSetsCount(parsed);
          }
        }}
        onBlur={() => {
          if (setsDraft !== null) {
            const parsed = parseInt(setsDraft, 10);
            if (!Number.isNaN(parsed)) {
              onChangeSetsCount(Math.min(20, Math.max(1, parsed)));
            }
            setSetsDraft(null);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="w-6 h-5 rounded-md bg-[#0b0f19] border border-white/10 text-center text-[11px] font-bold text-white tabular-nums outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-500/40 transition"
      />
      <span className="text-slate-500 select-none">×</span>
      <input
        type="text"
        inputMode="numeric"
        value={minDraft ?? (minReps !== undefined ? String(minReps) : '')}
        placeholder="от"
        aria-label={`Минимум повторений для ${labelPrefix}`}
        onFocus={(e) => {
          setMinDraft(minReps !== undefined ? String(minReps) : '');
          e.target.select();
        }}
        onChange={(e) => {
          const clean = e.target.value.replace(/\D/g, '');
          setMinDraft(clean);
          if (clean === '') {
            if (allowEmptyRange) onChangeRange(undefined, maxReps);
            return;
          }
          const parsed = Math.min(999, Math.max(1, parseInt(clean, 10)));
          const nextMax = maxReps !== undefined ? Math.max(parsed, maxReps) : undefined;
          onChangeRange(parsed, nextMax);
        }}
        onBlur={() => {
          if (minDraft !== null) {
            if (minDraft === '' && allowEmptyRange) {
              onChangeRange(undefined, maxReps);
            } else {
              const parsed = parseInt(minDraft, 10);
              if (!Number.isNaN(parsed)) {
                const clamped = Math.min(999, Math.max(1, parsed));
                const nextMax = maxReps !== undefined ? Math.max(clamped, maxReps) : undefined;
                onChangeRange(clamped, nextMax);
              }
            }
            setMinDraft(null);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="w-7 h-5 rounded-md bg-[#0b0f19] border border-white/10 text-center text-[11px] font-bold text-white placeholder:text-slate-600 placeholder:font-normal tabular-nums outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-500/40 transition"
      />
      <span className="text-slate-500 select-none">–</span>
      <input
        type="text"
        inputMode="numeric"
        value={maxDraft ?? (maxReps !== undefined ? String(maxReps) : '')}
        placeholder="до"
        aria-label={`Максимум повторений для ${labelPrefix}`}
        onFocus={(e) => {
          setMaxDraft(maxReps !== undefined ? String(maxReps) : '');
          e.target.select();
        }}
        onChange={(e) => {
          const clean = e.target.value.replace(/\D/g, '');
          setMaxDraft(clean);
          if (clean === '') {
            if (allowEmptyRange) onChangeRange(minReps, undefined);
            return;
          }
          const parsed = Math.min(999, Math.max(1, parseInt(clean, 10)));
          if (minReps === undefined || parsed >= minReps) {
            onChangeRange(minReps, parsed);
          }
        }}
        onBlur={() => {
          if (maxDraft !== null) {
            if (maxDraft === '' && allowEmptyRange) {
              onChangeRange(minReps, undefined);
            } else {
              const parsed = parseInt(maxDraft, 10);
              if (!Number.isNaN(parsed)) {
                const clamped = Math.min(999, Math.max(1, parsed));
                const nextMax = minReps !== undefined ? Math.max(minReps, clamped) : clamped;
                onChangeRange(minReps, nextMax);
              }
            }
            setMaxDraft(null);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="w-7 h-5 rounded-md bg-[#0b0f19] border border-white/10 text-center text-[11px] font-bold text-white placeholder:text-slate-600 placeholder:font-normal tabular-nums outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-500/40 transition"
      />
      <span className="text-slate-400 pl-0.5 select-none">повт.</span>
    </div>
  );
}

function parseDraftSets(sets: Array<{ weight: string; reps: string }>): SetEntry[] {
  const result: SetEntry[] = [];
  for (const s of sets) {
    const reps = parseInt(s.reps.trim(), 10);
    if (Number.isNaN(reps) || reps <= 0) continue;
    const rawW = s.weight.trim().replace(',', '.');
    const weight = rawW === '' ? 0 : parseFloat(rawW);
    if (Number.isNaN(weight) || weight < 0) continue;
    result.push({ weight: Math.round(weight * 100) / 100, reps });
  }
  return result;
}

function buildProgressionTarget(ex: DraftExercise): ProgramExercise | undefined {
  const name = ex.name.trim();
  if (
    !name ||
    ex.targetRepMin === undefined ||
    ex.targetRepMax === undefined ||
    ex.sets.length === 0
  ) {
    return undefined;
  }
  const targetRepMin = Math.max(1, ex.targetRepMin);
  const targetRepMax = Math.max(targetRepMin, ex.targetRepMax);
  return {
    name,
    category: ex.category,
    targetSets: ex.sets.length,
    targetRepMin,
    targetRepMax,
  };
}

export function WorkoutEntryForm({
  program,
  activeProgramName,
  catalogExercises,
  entries,
  weightStep,
  draft,
  onChangeDraft,
  onCreateCatalogExercise,
  onSave,
  onNotify,
}: WorkoutEntryFormProps) {
  const [isSavingAnim, setIsSavingAnim] = useState(false);
  const [autofilledExIdx, setAutofilledExIdx] = useState<number | null>(null);
  const [editingNameKey, setEditingNameKey] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const autofillTimerRef = useRef<number | null>(null);

  const programMap = useMemo(() => {
    const map = new Map<string, ProgramExercise>();
    for (const p of program) map.set(p.name.toLowerCase(), p);
    return map;
  }, [program]);

  const programNames = useMemo(() => program.map((p) => p.name), [program]);

  const previousMap = useMemo(() => {
    const map = new Map<string, SetEntry[]>();
    for (const p of program) {
      const key = p.name.trim().toLowerCase();
      if (!key || map.has(key)) continue;
      const prev = findPreviousPerformance(entries, p.name);
      if (prev) map.set(key, prev);
    }
    for (const ex of draft.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (!key || map.has(key)) continue;
      const prev = findPreviousPerformance(entries, ex.name);
      if (prev) map.set(key, prev);
    }
    return map;
  }, [entries, program, draft.exercises]);

  const lastWorkout = useMemo(() => {
    if (entries.length === 0) return null;
    return sortEntriesNewestFirst(entries)[0] ?? null;
  }, [entries]);

  const lastBodyWeight = useMemo(() => findLastBodyWeight(entries), [entries]);

  const parsedTextPreview = useMemo(() => {
    if (!draft.textMode || !draft.rawText.trim()) {
      return {
        exercises: [] as Array<ExerciseEntry & { matchedFrom?: string }>,
        unparsedLines: [] as string[],
        detectedNotes: undefined as string | undefined,
      };
    }
    const res = parseWorkoutTextDetailed(draft.rawText);
    const mapped = res.exercises.map((ex) => {
      const matched = matchToProgramName(ex.name, programNames);
      return {
        name: matched ?? ex.name,
        sets: ex.sets,
        matchedFrom: matched && matched.toLowerCase() !== ex.name.trim().toLowerCase() ? ex.name : undefined,
      };
    });
    return { exercises: mapped, unparsedLines: res.unparsedLines, detectedNotes: res.detectedNotes };
  }, [draft.textMode, draft.rawText, programNames]);

  /* ─── Live summary metrics (real-time for both modes) ─── */

  const liveSummary = useMemo(() => {
    let completedSets = 0;
    let totalTonnage = 0;
    let filledExercises = 0;
    const progressionHints: Array<{ name: string; source: 'current' | 'previous' }> = [];

    if (draft.textMode) {
      filledExercises = parsedTextPreview.exercises.length;
      for (const ex of parsedTextPreview.exercises) {
        completedSets += ex.sets.length;
        for (const s of ex.sets) {
          totalTonnage += s.weight * s.reps;
        }
        const prog = programMap.get(ex.name.trim().toLowerCase());
        if (checkDoubleProgression(ex.sets, prog).shouldIncrease) {
          progressionHints.push({ name: ex.name, source: 'current' });
        }
      }
    } else {
      for (const ex of draft.exercises) {
        const name = ex.name.trim();
        const currentSets = parseDraftSets(ex.sets);
        if (name && currentSets.length > 0) {
          filledExercises++;
          completedSets += currentSets.length;
          for (const s of currentSets) {
            totalTonnage += s.weight * s.reps;
          }
        }

        if (name) {
          const progTarget = buildProgressionTarget(ex);
          const prev = previousMap.get(name.toLowerCase());
          const dp = checkDoubleProgression(currentSets, progTarget);
          const dpPrev = prev ? checkDoubleProgression(prev, progTarget) : null;
          const prevMaxW = prev ? Math.max(...prev.map((s) => s.weight)) : 0;
          const currMaxW = currentSets.length > 0 ? Math.max(...currentSets.map((s) => s.weight)) : 0;
          const alreadyRaised = prev !== undefined && currentSets.length > 0 && currMaxW > prevMaxW;

          if (dp.shouldIncrease) {
            progressionHints.push({ name, source: 'current' });
          } else if (dpPrev?.shouldIncrease && !alreadyRaised) {
            progressionHints.push({ name, source: 'previous' });
          }
        }
      }
    }

    const totalTarget = draft.textMode
      ? Math.max(program.length, filledExercises)
      : draft.exercises.length;
    const progressPct = totalTarget > 0 ? Math.min(100, Math.round((filledExercises / totalTarget) * 100)) : 0;

    return {
      filledExercises,
      totalTarget,
      progressPct,
      completedSets,
      totalTonnage: Math.round(totalTonnage),
      progressionHints,
    };
  }, [draft.textMode, draft.exercises, parsedTextPreview.exercises, program.length, programMap, previousMap]);

  /* ─── Handlers ─── */

  const updateSet = (exIdx: number, setIdx: number, field: 'weight' | 'reps', value: string) => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx
          ? { ...ex, sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, [field]: value } : s)) }
          : ex
      ),
    }));
  };

  const updateExerciseName = (exIdx: number, name: string) => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx ? { ...ex, name } : ex
      ),
    }));
  };

  const addSet = (exIdx: number) => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx
          ? {
              ...ex,
              sets: [
                ...ex.sets,
                {
                  weight: ex.sets[ex.sets.length - 1]?.weight ?? '',
                  reps: '',
                },
              ],
            }
          : ex
      ),
    }));
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx && ex.sets.length > 1
          ? { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) }
          : ex
      ),
    }));
  };

  const handleSetsCountChange = (
    exIdx: number,
    exerciseName: string,
    targetCount: number
  ) => {
    const desired = Math.min(20, Math.max(1, targetCount));
    const currentSets = draft.exercises[exIdx]?.sets ?? [];
    const prevPerf = exerciseName.trim()
      ? previousMap.get(exerciseName.trim().toLowerCase())
      : undefined;
    const nextSets = [...currentSets];

    if (desired > nextSets.length) {
      while (nextSets.length < desired) {
        const lastWeight =
          nextSets[nextSets.length - 1]?.weight ??
          (prevPerf?.[nextSets.length]?.weight !== undefined
            ? String(prevPerf[nextSets.length].weight)
            : prevPerf?.[prevPerf.length - 1]?.weight !== undefined
            ? String(prevPerf[prevPerf.length - 1].weight)
            : '');
        nextSets.push({ weight: lastWeight, reps: '' });
      }
    } else if (desired < nextSets.length) {
      for (let idx = nextSets.length - 1; idx >= 0 && nextSets.length > desired; idx--) {
        if (nextSets.length <= 1) break;
        if (nextSets[idx].reps.trim() === '') {
          nextSets.splice(idx, 1);
        }
      }
    }

    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) => (i === exIdx ? { ...ex, sets: nextSets } : ex)),
    }));
  };

  const handleAddSelectedFromCatalog = (selected: CatalogExercise[]) => {
    if (selected.length === 0) return;
    const toAdd: DraftExercise[] = selected.map((item) => ({
      id: generateId(),
      name: item.name,
      category: item.category,
      targetRepMin: item.targetRepMin,
      targetRepMax: item.targetRepMax,
      sets: Array.from({ length: item.targetSets }, () => ({
        weight: '',
        reps: '',
      })),
    }));
    onChangeDraft((prev) => ({
      ...prev,
      exercises: [...prev.exercises, ...toAdd],
    }));
    onNotify(
      toAdd.length === 1
        ? `Добавлено: «${toAdd[0].name}»`
        : `Добавлено в тренировку: ${toAdd.length} упр.`
    );
  };

  const handleRangeChange = (
    exIdx: number,
    nextMin: number | undefined,
    nextMax: number | undefined
  ) => {
    const cleanMin = nextMin !== undefined ? Math.max(1, nextMin) : undefined;
    const cleanMax =
      nextMax !== undefined
        ? cleanMin !== undefined
          ? Math.max(cleanMin, nextMax)
          : Math.max(1, nextMax)
        : undefined;
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx ? { ...ex, targetRepMin: cleanMin, targetRepMax: cleanMax } : ex
      ),
    }));
  };

  const handleCategoryChange = (
    exIdx: number,
    nextCategory: ExerciseCategory
  ) => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx ? { ...ex, category: nextCategory } : ex
      ),
    }));
  };

  const removeExercise = (exIdx: number) => {
    const removed = draft.exercises[exIdx];
    const removedKey = removed?.id ?? String(exIdx);
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((_, i) => i !== exIdx),
    }));
    setAutofilledExIdx((prev) => {
      if (prev === null) return null;
      if (prev === exIdx) return null;
      return prev > exIdx ? prev - 1 : prev;
    });
    setEditingNameKey((prev) => (prev === removedKey ? null : prev));
  };

  const applyPreviousToRow = (exIdx: number, prevSets: SetEntry[]) => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx
          ? {
              ...ex,
              sets: prevSets.map((s) => ({
                weight: String(s.weight),
                reps: String(s.reps),
              })),
            }
          : ex
      ),
    }));
    if (autofillTimerRef.current !== null) {
      window.clearTimeout(autofillTimerRef.current);
    }
    setAutofilledExIdx(exIdx);
    autofillTimerRef.current = window.setTimeout(() => setAutofilledExIdx(null), 1100);
  };

  const bumpRowWeight = (exIdx: number) => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => {
            const cur = parseFloat(s.weight.replace(',', '.'));
            const next = Number.isNaN(cur) ? weightStep : Math.round((cur + weightStep) * 100) / 100;
            return { ...s, weight: String(next) };
          }),
        };
      }),
    }));
    onNotify(`Вес увеличен на +${weightStep} кг`);
  };

  const handleFillAllFromPrevious = () => {
    onChangeDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        const prevSets = findPreviousPerformance(entries, ex.name);
        if (!prevSets || prevSets.length === 0) return ex;
        if (parseDraftSets(ex.sets).length > 0) return ex;
        return {
          ...ex,
          sets: prevSets.map((s) => ({
            weight: String(s.weight),
            reps: String(s.reps),
          })),
        };
      }),
    }));
    onNotify('Подставлены подходы с прошлой тренировки.');
  };

  const handleClearTable = () => {
    onChangeDraft((prev) => ({
      ...prev,
      notes: '',
      exercises: [],
    }));
  };

  const handleLoadFromProgram = () => {
    if (program.length === 0) return;
    onChangeDraft((prev) => ({
      ...prev,
      exercises: createDraftExercises(program, entries),
    }));
    onNotify(`Загружено из программы: ${program.length} упр.`);
  };

  const handleInsertTextTemplate = () => {
    const lines = program.map((p) => {
      const prev = previousMap.get(p.name.toLowerCase());
      if (prev && prev.length > 0) {
        const weightsHint = prev.map((s) => `${s.weight}x`).join(', ');
        return `${p.name}: ${weightsHint}`;
      }
      return `${p.name}: `;
    });
    onChangeDraft((prev) => ({
      ...prev,
      rawText: lines.join('\n'),
    }));
  };

  const handleCopyTableToText = () => {
    const lines: string[] = [];
    for (const ex of draft.exercises) {
      const parsed = parseDraftSets(ex.sets);
      if (ex.name.trim() && parsed.length > 0) {
        lines.push(`${ex.name.trim()}: ${formatSetsCompact(parsed)}`);
      }
    }
    if (lines.length === 0) {
      handleInsertTextTemplate();
      return;
    }
    onChangeDraft((prev) => ({
      ...prev,
      rawText: lines.join('\n'),
    }));
    onNotify('Заполненные строки перенесены в текст.');
  };

  const handleApplyTextToTable = () => {
    if (parsedTextPreview.exercises.length === 0) {
      onNotify('Нет распознанных упражнений для переноса.');
      return;
    }

    onChangeDraft((prev) => {
      const parsedByName = new Map<string, ExerciseEntry>();
      for (const ex of parsedTextPreview.exercises) {
        parsedByName.set(ex.name.trim().toLowerCase(), { name: ex.name, sets: ex.sets });
      }

      const matchedKeys = new Set<string>();
      const updatedExisting: DraftExercise[] = prev.exercises.map((ex) => {
        const key = ex.name.trim().toLowerCase();
        const parsed = key ? parsedByName.get(key) : undefined;
        if (!parsed) return ex;
        matchedKeys.add(key);
        return {
          ...ex,
          sets: parsed.sets.map((s) => ({ weight: String(s.weight), reps: String(s.reps) })),
        };
      });

      const appendedRows: DraftExercise[] = [];
      for (const ex of parsedTextPreview.exercises) {
        const key = ex.name.trim().toLowerCase();
        if (matchedKeys.has(key)) continue;
        matchedKeys.add(key);
        const prog = programMap.get(key);
        appendedRows.push({
          id: generateId(),
          name: prog?.name ?? ex.name,
          isCustom: !prog,
          category: prog?.category ?? 'Другое',
          targetRepMin: prog?.targetRepMin,
          targetRepMax: prog?.targetRepMax,
          sets: ex.sets.map((s) => ({ weight: String(s.weight), reps: String(s.reps) })),
        });
      }

      return {
        ...prev,
        notes: prev.notes || parsedTextPreview.detectedNotes || '',
        textMode: false,
        exercises: [...updatedExisting, ...appendedRows],
      };
    });
    onNotify(`Перенесено в таблицу: ${parsedTextPreview.exercises.length} упр.`);
  };

  const handleSave = () => {
    let exercises: ExerciseEntry[];
    let finalNotes = draft.notes.trim();

    if (draft.textMode) {
      exercises = parsedTextPreview.exercises.map(({ name, sets }) => ({ name, sets }));
      if (!finalNotes && parsedTextPreview.detectedNotes) {
        finalNotes = parsedTextPreview.detectedNotes;
      }
    } else {
      exercises = draft.exercises
        .map((ex) => ({
          name: ex.name.trim(),
          sets: parseDraftSets(ex.sets),
        }))
        .filter((ex) => ex.name.length > 0 && ex.sets.length > 0);
    }

    if (exercises.length === 0) {
      onNotify('Введите хотя бы одно упражнение с количеством повторений.');
      return;
    }

    const rawWeight = (draft.bodyWeight ?? '').trim().replace(',', '.');
    const parsedWeight = rawWeight !== '' ? parseFloat(rawWeight) : NaN;
    const bodyWeight =
      !Number.isNaN(parsedWeight) && parsedWeight > 0
        ? Math.round(parsedWeight * 10) / 10
        : undefined;

    const rawDuration = (draft.duration ?? '').trim();
    const parsedDuration = rawDuration !== '' ? parseInt(rawDuration, 10) : NaN;
    const duration =
      !Number.isNaN(parsedDuration) && parsedDuration > 0
        ? Math.round(parsedDuration)
        : undefined;

    setIsSavingAnim(true);
    window.setTimeout(() => setIsSavingAnim(false), 320);

    onSave({
      id: generateId(),
      date: draft.date || getTodayISO(),
      createdAt: Date.now(),
      bodyWeight,
      duration,
      exercises,
      notes: finalNotes || undefined,
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Новая запись тренировки
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {program.length > 0
              ? `Активная программа${activeProgramName ? `: ${activeProgramName}` : ''} · ${program.length} упр.`
              : activeProgramName
              ? `Активная программа: ${activeProgramName} (пока без упражнений)`
              : 'Свободная запись · выберите или создайте программу в «Программа / JSON»'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5">
            <input
              type="date"
              value={draft.date}
              onChange={(e) => onChangeDraft((prev) => ({ ...prev, date: e.target.value }))}
              aria-label="Дата тренировки"
              className="h-9 px-3 rounded-xl bg-[#111827] border border-white/10 text-xs font-medium text-slate-200 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 transition"
            />
            {(() => {
              const dateVal = draft.date || getTodayISO();
              const weekdayLong = getWeekdayName(dateVal, 'long');
              const weekdayShort = getWeekdayName(dateVal, 'short');
              if (!weekdayLong) return null;
              return (
                <span
                  title={`День недели: ${weekdayLong}`}
                  className="h-9 px-2.5 rounded-xl bg-[#111827] border border-white/10 text-xs font-semibold text-blue-300 inline-flex items-center select-none"
                >
                  <span className="sm:hidden">{weekdayShort}</span>
                  <span className="hidden sm:inline">{weekdayLong}</span>
                </span>
              );
            })()}
          </div>

          <label
            title="Действующий вес тела (кг)"
            className="h-9 px-2.5 rounded-xl bg-[#111827] border border-white/10 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/30 flex items-center gap-1.5 transition"
          >
            <Scale className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span className="text-[11px] font-medium text-slate-400 hidden sm:inline">Вес:</span>
            <input
              type="number"
              step="0.1"
              min="20"
              max="400"
              inputMode="decimal"
              value={draft.bodyWeight ?? ''}
              onChange={(e) =>
                onChangeDraft((prev) => ({ ...prev, bodyWeight: e.target.value }))
              }
              placeholder={lastBodyWeight !== undefined ? String(lastBodyWeight) : '82.5'}
              aria-label="Действующий вес (кг)"
              className="w-12 bg-transparent text-xs font-semibold text-white placeholder:text-slate-500 outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-[11px] text-slate-500 select-none">кг</span>
          </label>

          <label
            title="Время тренировки (мин)"
            className="h-9 px-2.5 rounded-xl bg-[#111827] border border-white/10 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/30 flex items-center gap-1.5 transition"
          >
            <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-[11px] font-medium text-slate-400 hidden sm:inline">Время:</span>
            <input
              type="number"
              step="1"
              min="1"
              max="600"
              inputMode="numeric"
              value={draft.duration ?? ''}
              onChange={(e) =>
                onChangeDraft((prev) => ({
                  ...prev,
                  duration: e.target.value.replace(/\D/g, ''),
                }))
              }
              placeholder="65"
              aria-label="Время тренировки (мин)"
              className="w-10 bg-transparent text-xs font-semibold text-white placeholder:text-slate-500 outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-[11px] text-slate-500 select-none">мин</span>
          </label>

          <div className="inline-flex rounded-xl bg-[#111827] border border-white/10 p-0.5">
            <button
              type="button"
              onClick={() => onChangeDraft((prev) => ({ ...prev, textMode: false }))}
              className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                !draft.textMode
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
              <span>Таблица</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDraft((prev) => ({ ...prev, textMode: true }))}
              className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                draft.textMode
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Быстрый текстовый ввод</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Desktop Layout (70% / 30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-[7fr_3fr] gap-4 items-start">
        {/* ─── Left Column: Workout Cards / Quick Text ─── */}
        <div className="space-y-3 min-w-0">
          {/* Notes + Quick tools */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={draft.notes}
              onChange={(e) => onChangeDraft((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Заметка к тренировке (самочувствие, нюансы — необязательно)..."
              className="flex-1 h-9 px-3.5 rounded-xl bg-[#111827] border border-white/10 text-xs text-white placeholder:text-slate-500 outline-none focus:bg-[#0b0f19] focus:border-blue-400/70 focus:ring-2 focus:ring-blue-500/30 transition"
            />

            {!draft.textMode && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {entries.length > 0 && draft.exercises.length > 0 && (
                  <button
                    type="button"
                    onClick={handleFillAllFromPrevious}
                    title="Заполнить пустые упражнения результатами прошлой тренировки"
                    className="h-9 px-2.5 rounded-xl bg-[#111827] hover:bg-[#172033] border border-white/10 hover:border-white/20 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition"
                  >
                    <History className="w-3.5 h-3.5 text-blue-400" />
                    <span className="hidden sm:inline">Как в прошлый раз</span>
                    <span className="sm:hidden">Прошлая</span>
                  </button>
                )}
                {draft.exercises.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTable}
                    title="Удалить все карточки упражнений"
                    className="h-9 px-2.5 rounded-xl bg-[#111827] hover:bg-[#172033] border border-white/10 hover:border-white/20 text-xs font-semibold text-slate-400 hover:text-slate-200 flex items-center gap-1 transition"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Очистить</span>
                  </button>
                )}
                {program.length > 0 && draft.exercises.length > 0 && (
                  <button
                    type="button"
                    onClick={handleLoadFromProgram}
                    className="h-9 px-2.5 rounded-xl bg-[#111827] hover:bg-[#172033] border border-white/10 hover:border-white/20 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition"
                  >
                    <Layers className="w-3.5 h-3.5 text-blue-400" />
                    <span>Из программы</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {draft.textMode ? (
            /* ─── Quick Text Input Mode ─── */
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3 shadow-lg shadow-black/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-300">
                    Вставьте или введите тренировку текстом (1 упражнение = 1 строка):
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {program.length > 0 && (
                      <button
                        type="button"
                        onClick={handleInsertTextTemplate}
                        className="h-7 px-2.5 rounded-lg bg-[#0b0f19] hover:bg-slate-800 border border-white/10 text-[11px] font-semibold text-slate-300 transition"
                      >
                        Вставить шаблон ({program.length} упр.)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyTableToText}
                      className="h-7 px-2.5 rounded-lg bg-[#0b0f19] hover:bg-slate-800 border border-white/10 text-[11px] font-semibold text-slate-300 transition"
                    >
                      Из таблицы
                    </button>
                    {draft.rawText && (
                      <button
                        type="button"
                        onClick={() => onChangeDraft((prev) => ({ ...prev, rawText: '' }))}
                        className="h-7 px-2 rounded-lg bg-[#0b0f19] hover:bg-slate-800 border border-white/10 text-[11px] text-slate-400 hover:text-rose-300 transition"
                      >
                        Очистить
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  value={draft.rawText}
                  onChange={(e) => onChangeDraft((prev) => ({ ...prev, rawText: e.target.value }))}
                  rows={13}
                  placeholder={`Тяга вертикального блока: 60x10, 60x9, 60x8\nЖим гантелей на наклонной скамье: 20x10, 20x9\nТяга в рычажном хаммере: 50x12, 50x10, 50x10\nСкручивания: 15, 15, 15\n...`}
                  className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-blue-400/70 focus:ring-2 focus:ring-blue-500/30 font-mono leading-relaxed resize-y min-h-[180px] transition"
                />

                <p className="text-[11px] text-slate-500">
                  Поддерживаются разделители <code className="text-slate-400">:</code>,{' '}
                  <code className="text-slate-400">—</code>, <code className="text-slate-400"> - </code> и записи{' '}
                  <code className="text-slate-400">60x10</code>, <code className="text-slate-400">60×10</code>,{' '}
                  <code className="text-slate-400">60*10</code> (для упражнений без веса можно писать просто{' '}
                  <code className="text-slate-400">15, 15, 14</code>).
                </p>
              </div>

              {(parsedTextPreview.exercises.length > 0 || parsedTextPreview.unparsedLines.length > 0) && (
                <div className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white">
                        Распознано упражнений: {parsedTextPreview.exercises.length}
                      </span>
                    </div>
                    {parsedTextPreview.exercises.length > 0 && (
                      <button
                        type="button"
                        onClick={handleApplyTextToTable}
                        className="h-7 px-2.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-400/35 text-[11px] font-semibold text-blue-300 flex items-center gap-1 transition"
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        Открыть в таблице
                      </button>
                    )}
                  </div>

                  {parsedTextPreview.exercises.length > 0 && (
                    <div className="divide-y divide-white/5 rounded-xl bg-[#0b0f19] border border-white/10">
                      {parsedTextPreview.exercises.map((ex, i) => {
                        const prog = programMap.get(ex.name.toLowerCase());
                        const dp = checkDoubleProgression(ex.sets, prog);
                        return (
                          <div
                            key={`${ex.name}-${i}`}
                            className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-slate-200 font-medium">{ex.name}</span>
                              {ex.matchedFrom && (
                                <span className="text-[10px] text-slate-500">
                                  (из «{ex.matchedFrom}»)
                                </span>
                              )}
                              {dp.shouldIncrease && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-bold">
                                  + Вес
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-slate-200 tabular-nums">
                              {formatSetsCompact(ex.sets)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {parsedTextPreview.unparsedLines.length > 0 && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Не распознаны строки ({parsedTextPreview.unparsedLines.length}):</span>
                      </div>
                      <ul className="text-[11px] text-amber-200/80 font-mono space-y-0.5 pl-5 list-disc">
                        {parsedTextPreview.unparsedLines.map((line, idx) => (
                          <li key={idx}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* ─── Compact 2-Column Grid of Exercise Cards ─── */
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {draft.exercises.length === 0 ? (
                <div className="xl:col-span-2 rounded-2xl bg-[#111827] border border-dashed border-white/15 p-8 text-center space-y-4">
                  <Dumbbell className="w-7 h-7 text-slate-500 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-200">
                      Список упражнений пуст
                    </p>
                    <p className="text-xs text-slate-400">
                      Выберите упражнения из базы{program.length > 0 ? ' или загрузите из выбранной программы.' : '.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsPickerOpen(true)}
                      className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-lg shadow-blue-600/20 transition"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Добавить упражнение</span>
                    </button>
                    {program.length > 0 && (
                      <button
                        type="button"
                        onClick={handleLoadFromProgram}
                        className="h-10 px-4 rounded-xl bg-[#0b0f19] hover:bg-slate-800 border border-white/10 hover:border-white/25 text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition"
                      >
                        <Layers className="w-4 h-4 text-blue-400" />
                        <span>Загрузить из программы ({program.length})</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                draft.exercises.map((ex, exIdx) => {
                  const rowKey = ex.id ?? String(exIdx);
                  const trimmedName = ex.name.trim();
                  const progTarget = buildProgressionTarget(ex);
                  const prev = trimmedName
                    ? (previousMap.get(trimmedName.toLowerCase()) ?? null)
                    : null;
                  const currentCategory: ExerciseCategory = ex.category ?? 'Другое';
                  const accent = getCategoryStyle(currentCategory);
                  const repMin = ex.targetRepMin;
                  const repMax = ex.targetRepMax;
                  const repsPlaceholder =
                    repMin !== undefined && repMax !== undefined
                      ? repMin === repMax
                        ? String(repMin)
                        : `${repMin}-${repMax}`
                      : repMin !== undefined
                      ? String(repMin)
                      : repMax !== undefined
                      ? String(repMax)
                      : 'повт';

                  const currentSets = parseDraftSets(ex.sets);
                  const dp = checkDoubleProgression(currentSets, progTarget);
                  const dpPrev = prev ? checkDoubleProgression(prev, progTarget) : null;

                  const prevMaxW = prev ? Math.max(...prev.map((s) => s.weight)) : 0;
                  const currMaxW = currentSets.length > 0 ? Math.max(...currentSets.map((s) => s.weight)) : 0;
                  const alreadyRaisedWeight =
                    prev !== undefined && currentSets.length > 0 && currMaxW > prevMaxW;

                  const showBadge =
                    dp.shouldIncrease || Boolean(dpPrev?.shouldIncrease && !alreadyRaisedWeight);
                  const badgeTitle = dp.shouldIncrease
                    ? `${dp.reason}. Нажми, чтобы прибавить +${weightStep} кг`
                    : `Прошлая тренировка: ${dpPrev?.reason ?? ''}. Нажми, чтобы прибавить +${weightStep} кг`;

                  const hasAnyFilled = currentSets.length > 0;
                  const isAutofilled = autofilledExIdx === exIdx;
                  const isEditingName = Boolean(ex.isCustom) || editingNameKey === rowKey;

                  return (
                    <div
                      key={rowKey}
                      className={`rounded-2xl border border-l-4 ${accent.borderLeft} p-3.5 flex flex-col justify-between gap-2.5 transition-all duration-200 ${
                        isAutofilled ? 'animate-autofill' : ''
                      } ${
                        showBadge
                          ? 'bg-gradient-to-br from-emerald-500/[0.08] via-[#111827] to-[#111827] border-emerald-400/35 hover:border-emerald-400/55 shadow-md shadow-emerald-950/20'
                          : hasAnyFilled
                          ? 'bg-[#111827] border-blue-400/30 hover:border-blue-400/45 shadow-sm shadow-black/20'
                          : 'bg-[#111827] border-white/10 hover:border-white/20 hover:bg-[#141c2e]'
                      }`}
                    >
                      {/* Top: Title + Category/Target pills */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex items-start gap-1.5 min-w-0 flex-1">
                            <span className="mt-0.5 text-[11px] font-mono font-semibold text-slate-500 select-none shrink-0">
                              {String(exIdx + 1).padStart(2, '0')}
                            </span>

                            {isEditingName ? (
                              <input
                                type="text"
                                value={ex.name}
                                autoFocus={editingNameKey === rowKey}
                                onChange={(e) => updateExerciseName(exIdx, e.target.value)}
                                onBlur={() => {
                                  if (editingNameKey === rowKey) setEditingNameKey(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === 'Escape') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                placeholder="Название упражнения..."
                                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs font-semibold text-white placeholder:text-slate-500 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 transition"
                              />
                            ) : (
                              <h3
                                onClick={() => setEditingNameKey(rowKey)}
                                title="Нажмите, чтобы переименовать в этой тренировке"
                                className="text-[15px] font-semibold text-white leading-snug tracking-tight break-words min-w-0 cursor-text hover:text-blue-200 transition"
                              >
                                {ex.name}
                              </h3>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {showBadge && (
                              <button
                                type="button"
                                onClick={() => bumpRowWeight(exIdx)}
                                title={badgeTitle}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-[10px] font-bold text-emerald-300 shadow-sm active:scale-95 transition"
                              >
                                <TrendingUp className="w-3 h-3" />
                                <span>+ Вес</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeExercise(exIdx)}
                              title="Удалить упражнение"
                              aria-label={`Удалить упражнение ${ex.name || exIdx + 1}`}
                              className="w-7 h-7 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center shrink-0 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Interactive Category Pill + Target Range Pill */}
                        <div className="flex flex-wrap items-center gap-1.5 pl-5">
                          <label
                            title="Нажмите, чтобы выбрать категорию"
                            className={`relative inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold cursor-pointer transition ${accent.pill}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${accent.dot} shrink-0`} />
                            <span>{accent.label}</span>
                            <ChevronDown className="w-2.5 h-2.5 opacity-75 shrink-0" />
                            <select
                              value={currentCategory}
                              onChange={(e) =>
                                handleCategoryChange(
                                  exIdx,
                                  e.target.value as ExerciseCategory
                                )
                              }
                              aria-label={`Категория для ${ex.name || 'упражнения'}`}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer bg-[#111827] text-slate-100"
                            >
                              {EXERCISE_CATEGORIES.map((cat) => (
                                <option
                                  key={cat}
                                  value={cat}
                                  className="bg-[#111827] text-slate-100"
                                >
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </label>
                          <InlineTargetInputs
                            setsCount={ex.sets.length}
                            minReps={repMin}
                            maxReps={repMax}
                            exerciseName={ex.name}
                            allowEmptyRange={true}
                            onChangeSetsCount={(nextSets) =>
                              handleSetsCountChange(exIdx, ex.name, nextSets)
                            }
                            onChangeRange={(nextMin, nextMax) =>
                              handleRangeChange(exIdx, nextMin, nextMax)
                            }
                          />
                        </div>
                      </div>

                      {/* Middle: Compact contrast set pills [kg × reps] + circular '+' */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ex.sets.map((s, sIdx) => {
                          const prevSet = prev?.[sIdx] ?? prev?.[prev.length - 1];
                          const hasReps = (parseInt(s.reps.trim(), 10) || 0) > 0;

                          const cellClasses = isAutofilled
                            ? 'bg-blue-500/20 border-blue-400/70 ring-2 ring-blue-400/35'
                            : hasReps
                            ? showBadge
                              ? 'bg-emerald-500/15 border-emerald-400/55 focus-within:ring-2 focus-within:ring-emerald-400/45 focus-within:border-emerald-400'
                              : 'bg-blue-500/15 border-blue-400/55 focus-within:ring-2 focus-within:ring-blue-400/45 focus-within:border-blue-400'
                            : showBadge
                            ? 'bg-slate-900/90 border-slate-700/80 hover:border-emerald-400/45 focus-within:ring-2 focus-within:ring-emerald-400/40 focus-within:border-emerald-400'
                            : 'bg-slate-900/90 border-slate-700/80 hover:border-slate-500/80 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-400';

                          return (
                            <div key={sIdx} className="flex items-center group animate-set-pop">
                              <div
                                className={`flex items-center h-9 rounded-xl border transition-all duration-150 ${cellClasses}`}
                              >
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={s.weight}
                                  onChange={(e) => updateSet(exIdx, sIdx, 'weight', e.target.value)}
                                  placeholder={prevSet ? String(prevSet.weight) : 'кг'}
                                  aria-label={`${ex.name || 'Упражнение'}, подход ${sIdx + 1}, вес`}
                                  className="w-[46px] h-full px-1 bg-transparent text-center text-xs sm:text-[13px] font-bold text-white outline-none tabular-nums placeholder:text-slate-500"
                                />
                                <span className="text-[11px] font-semibold text-slate-500 select-none">
                                  ×
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={s.reps}
                                  onChange={(e) => updateSet(exIdx, sIdx, 'reps', e.target.value)}
                                  placeholder={repsPlaceholder}
                                  aria-label={`${ex.name || 'Упражнение'}, подход ${sIdx + 1}, повторения`}
                                  className="w-[40px] h-full px-1 bg-transparent text-center text-xs sm:text-[13px] font-bold text-white outline-none tabular-nums placeholder:text-slate-500"
                                />
                              </div>

                              {ex.sets.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeSet(exIdx, sIdx)}
                                  className="ml-0.5 w-4 h-6 rounded text-slate-600 hover:text-rose-400 opacity-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition flex items-center justify-center"
                                  aria-label="Удалить подход"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => addSet(exIdx)}
                          title="Добавить подход"
                          aria-label="Добавить подход"
                          className="h-9 w-9 rounded-full bg-slate-900/90 border border-dashed border-slate-600/80 text-slate-300 hover:text-blue-300 hover:border-blue-400 hover:bg-blue-500/15 active:scale-90 flex items-center justify-center shrink-0 transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Bottom: One-click clickable Previous workout badge */}
                      {prev && (
                        <button
                          type="button"
                          onClick={() => applyPreviousToRow(exIdx, prev)}
                          title="Нажмите, чтобы подставить прошлые веса и повторения"
                          className={`w-full px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 transition text-left group ${
                            isAutofilled
                              ? 'bg-blue-500/15 border-blue-400/50 text-blue-200'
                              : 'bg-slate-900/80 hover:bg-blue-500/10 border-slate-700/70 hover:border-blue-400/40 text-slate-400'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            {isAutofilled ? (
                              <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            ) : (
                              <History className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-400 shrink-0 transition" />
                            )}
                            <span className="shrink-0">
                              {isAutofilled ? 'Подставлено:' : 'Прошлая:'}
                            </span>
                            <span className="font-mono font-semibold text-slate-200 truncate tabular-nums">
                              {formatSetsCompact(prev)}
                            </span>
                          </span>
                          <span className="text-[10px] font-semibold text-blue-400/80 group-hover:text-blue-300 shrink-0">
                            {isAutofilled ? '✓' : 'Вставить'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}

              {/* Add exercise button (when cards already exist) */}
              {draft.exercises.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsPickerOpen(true)}
                  className="xl:col-span-2 w-full h-10 rounded-2xl bg-[#111827] hover:bg-[#151e30] border border-dashed border-white/15 hover:border-blue-400/40 text-xs font-semibold text-slate-300 hover:text-blue-300 inline-flex items-center justify-center gap-2 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Добавить упражнение</span>
                </button>
              )}
            </div>
          )}

          {/* Mobile Save Button */}
          <button
            type="button"
            onClick={handleSave}
            className={`lg:hidden w-full h-12 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition ${
              isSavingAnim ? 'scale-[0.98] ring-4 ring-emerald-400/30' : ''
            }`}
          >
            <Save className="w-4 h-4" />
            <span>
              Сохранить запись
              {liveSummary.filledExercises > 0 ? ` (${liveSummary.filledExercises} упр.)` : ''}
            </span>
          </button>
        </div>

        {/* ─── Right Sidebar (30%): Live Summary & Last Workout ─── */}
        <aside className="lg:sticky lg:top-20 space-y-4">
          {/* Live Current Workout Summary */}
          <div className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3.5 shadow-xl shadow-black/25">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-400/25 flex items-center justify-center">
                  <Activity className="w-4 h-4 text-blue-400" />
                </div>
                <h3 className="text-sm font-bold text-white">Сводка текущей тренировки</h3>
              </div>
              <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                {liveSummary.filledExercises}/{liveSummary.totalTarget}
              </span>
            </div>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-[#0b0f19] border border-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${liveSummary.progressPct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Выполнено упражнений:{' '}
                <span className="text-slate-200 font-semibold">{liveSummary.progressPct}%</span>
              </p>
            </div>

            {/* Real-time stats */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#0b0f19] border border-white/10 p-3 space-y-0.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Подходы</span>
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                </div>
                <p className="text-xl font-bold text-white tabular-nums">
                  {liveSummary.completedSets}
                </p>
              </div>

              <div className="rounded-xl bg-[#0b0f19] border border-white/10 p-3 space-y-0.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Тоннаж</span>
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <p className="text-xl font-bold text-white tabular-nums">
                  {formatNum(liveSummary.totalTonnage)}{' '}
                  <span className="text-xs font-medium text-slate-400">кг</span>
                </p>
              </div>
            </div>

            {/* Progression hint */}
            <div className="rounded-xl bg-[#0b0f19] border border-white/10 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Подсказка по прогрессии</span>
              </div>

              {liveSummary.progressionHints.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-emerald-300/90">
                    Пора поднять вес ({liveSummary.progressionHints.length} упр.):
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {liveSummary.progressionHints.slice(0, 4).map((hint) => (
                      <span
                        key={hint.name}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-medium truncate max-w-full"
                      >
                        + {hint.name}
                      </span>
                    ))}
                    {liveSummary.progressionHints.length > 4 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-slate-400">
                        +{liveSummary.progressionHints.length - 4}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {liveSummary.completedSets > 0
                    ? 'Продолжайте добирать повторения до верхней границы диапазона.'
                    : 'Введите повторения или нажмите «Вставить» на прошлой записи.'}
                </p>
              )}
            </div>

            {/* Desktop Save Button */}
            <button
              type="button"
              onClick={handleSave}
              className={`hidden lg:flex w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 active:scale-[0.98] text-white font-semibold text-sm items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition-all ${
                isSavingAnim ? 'scale-[0.97] ring-4 ring-emerald-400/35' : ''
              }`}
            >
              <Save className="w-4 h-4" />
              <span>
                Сохранить запись
                {liveSummary.filledExercises > 0 ? ` (${liveSummary.filledExercises})` : ''}
              </span>
            </button>
          </div>

          {/* Last Workout Reference Mini-Card */}
          <div className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3 shadow-lg shadow-black/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
                  <History className="w-3.5 h-3.5 text-slate-300" />
                </div>
                <h3 className="text-sm font-bold text-white">Последняя тренировка</h3>
              </div>
              {lastWorkout && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0b0f19] border border-white/10 text-slate-300 tabular-nums">
                  {formatNum(Math.round(entryTonnage(lastWorkout)))} кг
                </span>
              )}
            </div>

            {lastWorkout ? (
              <div className="space-y-2">
                <div className="text-xs text-slate-400 capitalize flex items-center justify-between">
                  <span>{formatFullDate(lastWorkout.date)}</span>
                  <span className="text-[11px] text-slate-500">
                    {lastWorkout.exercises.length} упр.
                  </span>
                </div>

                {lastWorkout.notes && (
                  <p className="text-[11px] text-slate-400 italic bg-[#0b0f19] border border-white/5 rounded-lg px-2.5 py-1.5">
                    📝 {lastWorkout.notes}
                  </p>
                )}

                <div className="space-y-1.5 rounded-xl bg-[#0b0f19] border border-white/10 p-3">
                  {lastWorkout.exercises.slice(0, 6).map((ex, i) => (
                    <div
                      key={`${ex.name}-${i}`}
                      className="flex items-baseline justify-between gap-2 text-[11px] leading-snug"
                    >
                      <span className="text-slate-300 truncate">{ex.name}</span>
                      <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                        {formatSetsCompact(ex.sets)}
                      </span>
                    </div>
                  ))}
                  {lastWorkout.exercises.length > 6 && (
                    <p className="text-[10px] text-slate-500 pt-0.5">
                      + ещё {lastWorkout.exercises.length - 6} упр. в журнале
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Сохранённых тренировок пока нет. После первой записи здесь появится быстрый ориентир.
              </p>
            )}
          </div>
        </aside>
      </div>

      <ExercisePickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        catalogExercises={catalogExercises}
        existingExerciseNames={draft.exercises.map((ex) => ex.name)}
        onAddSelected={handleAddSelectedFromCatalog}
        onCreateCatalogExercise={onCreateCatalogExercise}
        onNotify={onNotify}
      />
    </div>
  );
}
