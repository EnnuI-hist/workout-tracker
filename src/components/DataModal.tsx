import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Edit3,
  FileText,
  FolderPlus,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type {
  AppDatabase,
  ExerciseCategory,
  ProgramExercise,
  WorkoutProgram,
} from '../types/workout.ts';
import { EXERCISE_CATEGORIES, getCategoryStyle, normalizeCategory } from '../utils/categories.ts';
import { exportJson, parseImportedJson } from '../utils/storage.ts';
import { formatProgramAsText, parseProgramText } from '../utils/textParser.ts';

interface DataModalProps {
  isOpen: boolean;
  onClose: () => void;
  db: AppDatabase;
  onImportDatabase: (nextDb: AppDatabase) => void;
  onSelectProgram: (programId: string) => void;
  onCreateProgram: (name: string, initialExercises?: ProgramExercise[]) => string;
  onRenameProgram: (programId: string, name: string) => void;
  onDeleteProgram: (programId: string) => void;
  onUpdateProgramExercises: (programId: string, nextExercises: ProgramExercise[]) => void;
  onResetProgram: () => string;
  onClearEntries: () => void;
  onChangeWeightStep: (step: 1.25 | 2.5) => void;
}

function NumericField({
  value,
  min = 1,
  max = 100,
  title,
  onCommit,
}: {
  value: number;
  min?: number;
  max?: number;
  title: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="text"
      inputMode="numeric"
      value={draft ?? String(value)}
      title={title}
      onFocus={(e) => {
        setDraft(String(value));
        e.target.select();
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(/\D/g, '');
        setDraft(raw);
        const parsed = parseInt(raw, 10);
        if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        if (draft !== null) {
          const parsed = parseInt(draft, 10);
          if (!Number.isNaN(parsed)) {
            onCommit(Math.min(max, Math.max(min, parsed)));
          }
          setDraft(null);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className="w-9 h-7 px-1 rounded-lg bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400 transition"
    />
  );
}

function CategorySelect({
  value,
  onChange,
  ariaLabel,
}: {
  value: ExerciseCategory;
  onChange: (next: ExerciseCategory) => void;
  ariaLabel: string;
}) {
  const style = getCategoryStyle(value);
  return (
    <label
      title="Выбрать категорию"
      className={`relative inline-flex items-center gap-1 h-7 px-2 rounded-full border text-[10px] font-semibold cursor-pointer shrink-0 transition ${style.pill}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot} shrink-0`} />
      <span>{style.label}</span>
      <ChevronDown className="w-2.5 h-2.5 opacity-75 shrink-0" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as ExerciseCategory)}
        aria-label={ariaLabel}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer bg-[#111827] text-slate-100"
      >
        {EXERCISE_CATEGORIES.map((cat) => (
          <option key={cat} value={cat} className="bg-[#111827] text-slate-100">
            {cat}
          </option>
        ))}
      </select>
    </label>
  );
}

function ProgramManualAddForm({
  onAdd,
  onError,
  hasExercises,
  onClear,
}: {
  onAdd: (exercise: ProgramExercise) => void;
  onError: (msg: string) => void;
  hasExercises: boolean;
  onClear: () => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExerciseCategory>('Спина');
  const [sets, setSets] = useState('3');
  const [minReps, setMinReps] = useState('6');
  const [maxReps, setMaxReps] = useState('12');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      onError('Введите название упражнения для добавления в программу.');
      return;
    }

    const targetSets = Math.max(1, Math.min(20, parseInt(sets, 10) || 3));
    const targetRepMin = Math.max(1, Math.min(200, parseInt(minReps, 10) || 6));
    const parsedMax = parseInt(maxReps, 10);
    const targetRepMax = Math.max(
      targetRepMin,
      Math.min(200, Number.isNaN(parsedMax) ? Math.max(targetRepMin, 12) : parsedMax)
    );

    onAdd({
      name: trimmed,
      category,
      targetSets,
      targetRepMin,
      targetRepMax,
    });
    setName('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl bg-[#161b26] border border-white/10 p-2.5 space-y-2"
    >
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Название упражнения..."
          className="flex-1 min-w-[150px] h-8 px-2.5 rounded-lg bg-[#0b0f19] border border-white/10 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-400 transition"
        />
        <CategorySelect
          value={category}
          onChange={setCategory}
          ariaLabel="Категория нового упражнения"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-[11px] text-slate-400">
          <span className="text-[10px] text-slate-500 pr-0.5">Цель:</span>
          <input
            type="text"
            inputMode="numeric"
            value={sets}
            onChange={(e) => setSets(e.target.value.replace(/\D/g, ''))}
            title="Количество подходов"
            aria-label="Количество подходов"
            className="w-8 h-7 px-1 rounded-lg bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
          />
          <span>×</span>
          <input
            type="text"
            inputMode="numeric"
            value={minReps}
            onChange={(e) => setMinReps(e.target.value.replace(/\D/g, ''))}
            title="Минимум повторений"
            aria-label="Минимум повторений"
            className="w-9 h-7 px-1 rounded-lg bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
          />
          <span>–</span>
          <input
            type="text"
            inputMode="numeric"
            value={maxReps}
            onChange={(e) => setMaxReps(e.target.value.replace(/\D/g, ''))}
            title="Максимум повторений"
            aria-label="Максимум повторений"
            className="w-9 h-7 px-1 rounded-lg bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
          />
          <span className="pl-0.5">повт.</span>
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          {hasExercises && (
            <button
              type="button"
              onClick={onClear}
              className="h-8 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold inline-flex items-center gap-1 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Очистить</span>
            </button>
          )}
          <button
            type="submit"
            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1 shadow-sm shadow-blue-600/25 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Добавить</span>
          </button>
        </div>
      </div>
    </form>
  );
}

export function DataModal({
  isOpen,
  onClose,
  db,
  onImportDatabase,
  onSelectProgram,
  onCreateProgram,
  onRenameProgram,
  onDeleteProgram,
  onUpdateProgramExercises,
  onResetProgram,
  onClearEntries,
  onChangeWeightStep,
}: DataModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [newProgramName, setNewProgramName] = useState('');
  const [newProgramText, setNewProgramText] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() =>
    db.activeProgramId ? new Set([db.activeProgramId]) : new Set()
  );
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [textEditingId, setTextEditingId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState('');

  const catalogCategoryMap = useMemo(() => {
    const map = new Map<string, ExerciseCategory>();
    for (const ex of db.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (key) map.set(key, ex.category);
    }
    return map;
  }, [db.exercises]);

  const parsedNewProgramExercises = useMemo(
    () => (newProgramText.trim() ? parseProgramText(newProgramText, catalogCategoryMap) : []),
    [newProgramText, catalogCategoryMap]
  );

  if (!isOpen) return null;

  const activeProgram =
    db.programs.find((p) => p.id === db.activeProgramId) ?? db.programs[0] ?? null;

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsedDb = parseImportedJson(text);
      onImportDatabase(parsedDb);
      setStatusMessage({
        type: 'success',
        text: `База импортирована: ${parsedDb.entries.length} трен., ${parsedDb.programs.length} прогр.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Не удалось прочитать JSON-файл.',
      });
    } finally {
      event.target.value = '';
    }
  };

  const handleCreateProgramClick = () => {
    const label = newProgramName.trim() || `Программа ${db.programs.length + 1}`;
    const parsedExercises = newProgramText.trim()
      ? parseProgramText(newProgramText, catalogCategoryMap)
      : [];
    const createdId = onCreateProgram(label, parsedExercises);
    setNewProgramName('');
    setNewProgramText('');
    setExpandedIds((prev) => new Set(prev).add(createdId));
    setStatusMessage({
      type: 'success',
      text:
        parsedExercises.length > 0
          ? `Создана программа «${label}» (${parsedExercises.length} упр.).`
          : `Создана программа «${label}». Добавьте упражнения внутрь карточки.`,
    });
  };

  const openTextEditorForProgram = (prog: WorkoutProgram) => {
    if (textEditingId === prog.id) {
      setTextEditingId(null);
      return;
    }
    setTextEditingId(prog.id);
    setTextDraft(formatProgramAsText(prog.exercises));
  };

  const saveTextEditorForProgram = (prog: WorkoutProgram) => {
    const categoryLookup = new Map<string, ExerciseCategory>(catalogCategoryMap);
    for (const ex of prog.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (key && ex.category) categoryLookup.set(key, normalizeCategory(ex.category));
    }
    const parsed = parseProgramText(textDraft, categoryLookup);
    onUpdateProgramExercises(prog.id, parsed);
    setTextEditingId(null);
    setStatusMessage({
      type: 'success',
      text: `Обновлён список «${prog.name || 'Без названия'}»: ${parsed.length} упр.`,
    });
  };

  const updateProgramItem = (
    prog: WorkoutProgram,
    idx: number,
    patch: Partial<ProgramExercise>
  ) => {
    const next = prog.exercises.map((p, i) => {
      if (i !== idx) return p;
      const merged = { ...p, ...patch };
      const targetRepMin = Math.max(1, merged.targetRepMin);
      const targetRepMax = Math.max(targetRepMin, merged.targetRepMax);
      return { ...merged, targetRepMin, targetRepMax };
    });
    onUpdateProgramExercises(prog.id, next);
  };

  const moveProgramItem = (prog: WorkoutProgram, idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= prog.exercises.length) return;
    const next = [...prog.exercises];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onUpdateProgramExercises(prog.id, next);
  };

  const removeProgramItem = (prog: WorkoutProgram, idx: number) => {
    onUpdateProgramExercises(
      prog.id,
      prog.exercises.filter((_, i) => i !== idx)
    );
  };

  const clearProgramExercises = (prog: WorkoutProgram) => {
    onUpdateProgramExercises(prog.id, []);
  };

  const addManualExerciseToProgram = (prog: WorkoutProgram, exercise: ProgramExercise) => {
    onUpdateProgramExercises(prog.id, [...prog.exercises, exercise]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl bg-[#111827] border border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/15 border border-blue-400/25 text-blue-400 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-white">Программа, данные и настройки</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Current DB stats */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#0f131a] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400">Тренировок</p>
              <p className="text-lg sm:text-xl font-bold text-white tabular-nums mt-0.5">
                {db.entries.length}
              </p>
            </div>
            <div className="rounded-xl bg-[#0f131a] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400">Программ</p>
              <p className="text-lg sm:text-xl font-bold text-white tabular-nums mt-0.5">
                {db.programs.length}
              </p>
            </div>
            <div className="rounded-xl bg-[#0f131a] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400">В активной</p>
              <p className="text-lg sm:text-xl font-bold text-white tabular-nums mt-0.5">
                {activeProgram ? activeProgram.exercises.length : 0}
              </p>
            </div>
          </div>

          {/* Program Manager Section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Программы тренировок ({db.programs.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  const fullBodyId = onResetProgram();
                  setExpandedIds((prev) => new Set(prev).add(fullBodyId));
                  setStatusMessage({
                    type: 'success',
                    text: 'Создана и активирована программа «Full-Body» (13 упр.).',
                  });
                }}
                className="h-8 px-3 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1.5 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Загрузить мою программу (13 упр. Full-Body)</span>
              </button>
            </div>

            {/* Create new program (name + multi-line exercise list) */}
            <div className="rounded-2xl bg-[#0f131a] border border-white/10 p-3 space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newProgramName}
                  onChange={(e) => setNewProgramName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateProgramClick();
                    }
                  }}
                  placeholder="Название новой программы (например, Фуллбоди А или Верх / Низ)..."
                  className="flex-1 h-9 px-3 rounded-xl bg-[#0b0f19] border border-white/10 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 transition"
                />
                <button
                  type="button"
                  onClick={handleCreateProgramClick}
                  className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 shadow-md shadow-blue-600/20 transition"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Создать</span>
                </button>
              </div>

              <div className="space-y-1">
                <textarea
                  value={newProgramText}
                  onChange={(e) => setNewProgramText(e.target.value)}
                  rows={4}
                  placeholder={`Быстрый ввод списка упражнений (1 строка = 1 упр., необязательно):\nТяга вертикального блока: 3x8-12\nЖим гантелей на наклонной (3x6-10)\nСкручивания`}
                  className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-blue-400/70 focus:ring-2 focus:ring-blue-500/30 font-mono leading-relaxed resize-y min-h-[82px] transition"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span>
                    Форматы: <code className="text-slate-400">Название: 3x8-12</code>,{' '}
                    <code className="text-slate-400">Название (3x8-12)</code> или просто название
                  </span>
                  {parsedNewProgramExercises.length > 0 && (
                    <span className="text-emerald-400 font-semibold tabular-nums">
                      Распознано: {parsedNewProgramExercises.length} упр.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Programs Accordion List */}
            {db.programs.length === 0 ? (
              <div className="rounded-2xl bg-[#0f131a] border border-dashed border-white/15 p-6 text-center space-y-1.5">
                <p className="text-xs font-semibold text-slate-300">
                  Программ тренировок пока нет
                </p>
                <p className="text-[11px] text-slate-500">
                  Введите название выше и нажмите «Создать», либо загрузите готовую программу Full-Body (13 упр.).
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-0.5">
                {db.programs.map((prog) => {
                  const isActive = activeProgram?.id === prog.id;
                  const isExpanded = expandedIds.has(prog.id);
                  const isRenaming = renamingId === prog.id;

                  return (
                    <div
                      key={prog.id}
                      className={`rounded-2xl border transition overflow-hidden ${
                        isActive
                          ? 'bg-[#161b26] border-blue-500/50 shadow-md shadow-blue-950/20'
                          : 'bg-[#0f131a] border-white/10 hover:border-white/20'
                      }`}
                    >
                      {/* Program Card Header */}
                      <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* Active Radio / Badge button */}
                          <button
                            type="button"
                            onClick={() => onSelectProgram(prog.id)}
                            title={isActive ? 'Активная программа' : 'Сделать программу активной'}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold shrink-0 transition ${
                              isActive
                                ? 'bg-blue-600/20 border-blue-400/60 text-blue-200'
                                : 'bg-[#0b0f19] border-white/10 text-slate-400 hover:text-blue-300 hover:border-blue-400/40'
                            }`}
                          >
                            <span
                              className={`w-3 h-3 rounded-full border flex items-center justify-center ${
                                isActive
                                  ? 'border-blue-400 bg-blue-500'
                                  : 'border-slate-500 bg-transparent'
                              }`}
                            >
                              {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </span>
                            <span>{isActive ? 'Активна' : 'Выбрать'}</span>
                          </button>

                          {/* Program Name or Rename Input */}
                          {isRenaming ? (
                            <div className="flex items-center gap-1.5 flex-1 min-w-[140px]">
                              <input
                                type="text"
                                value={prog.name}
                                autoFocus
                                onChange={(e) => onRenameProgram(prog.id, e.target.value)}
                                onBlur={() => setRenamingId(null)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === 'Escape') {
                                    setRenamingId(null);
                                  }
                                }}
                                placeholder="Название программы..."
                                className="flex-1 h-8 px-2.5 rounded-lg bg-[#0b0f19] border border-blue-400/60 text-xs font-semibold text-white outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                title="Готово"
                                className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleExpanded(prog.id)}
                              className="flex items-center gap-2 min-w-0 flex-1 text-left group"
                            >
                              <span className="text-sm font-bold text-white truncate group-hover:text-blue-200 transition">
                                {prog.name || 'Без названия'}
                              </span>
                              <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                                ({prog.exercises.length} упр.)
                              </span>
                            </button>
                          )}
                        </div>

                        {/* Program Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRenamingId(isRenaming ? null : prog.id)}
                            title="Переименовать программу"
                            aria-label={`Переименовать ${prog.name}`}
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-blue-300 hover:bg-white/5 flex items-center justify-center transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProgram(prog.id);
                              setStatusMessage({
                                type: 'success',
                                text: `Программа «${prog.name || 'Без названия'}» удалена.`,
                              });
                            }}
                            title="Удалить программу"
                            aria-label={`Удалить программу ${prog.name}`}
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleExpanded(prog.id)}
                            title={isExpanded ? 'Свернуть упражнения' : 'Развернуть упражнения'}
                            aria-label={isExpanded ? 'Свернуть' : 'Развернуть'}
                            className="w-8 h-8 rounded-lg bg-[#0b0f19] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Expanded Nested Exercise List */}
                      {isExpanded && (
                        <div className="border-t border-white/10 bg-[#0b0f19]/65 p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-400">
                              {textEditingId === prog.id
                                ? 'Редактирование списка текстом (1 строка = 1 упр.)'
                                : `Упражнения программы (${prog.exercises.length})`}
                            </span>
                            <button
                              type="button"
                              onClick={() => openTextEditorForProgram(prog)}
                              className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${
                                textEditingId === prog.id
                                  ? 'bg-blue-600/20 border-blue-400/50 text-blue-200'
                                  : 'bg-[#161b26] hover:bg-slate-800 border-white/10 text-slate-300'
                              }`}
                            >
                              <FileText className="w-3 h-3 text-blue-400" />
                              <span>{textEditingId === prog.id ? 'К карточкам' : 'Текстом'}</span>
                            </button>
                          </div>

                          {textEditingId === prog.id ? (
                            <div className="space-y-2">
                              <textarea
                                value={textDraft}
                                onChange={(e) => setTextDraft(e.target.value)}
                                rows={7}
                                placeholder={`Тяга вертикального блока: 3x8-12\nЖим гантелей на наклонной (3x6-10)\nСкручивания`}
                                className="w-full bg-[#161b26] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-600 outline-none focus:border-blue-400 font-mono leading-relaxed resize-y min-h-[120px]"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] text-slate-400 tabular-nums">
                                  Распознано: {parseProgramText(textDraft).length} упр.
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setTextEditingId(null)}
                                    className="h-8 px-3 rounded-lg bg-[#161b26] border border-white/10 text-xs text-slate-300 hover:text-white transition"
                                  >
                                    Отмена
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => saveTextEditorForProgram(prog)}
                                    className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Сохранить</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              {prog.exercises.length === 0 ? (
                                <p className="text-xs text-slate-500 text-center py-2">
                                  В этой программе пока нет упражнений.
                                </p>
                              ) : (
                                <div className="space-y-1.5">
                                  {prog.exercises.map((p, idx) => (
                                    <div
                                      key={`${prog.id}-${idx}`}
                                      className="rounded-xl bg-[#161b26] border border-white/10 p-2.5 space-y-2"
                                    >
                                      {/* Row 1: Order + Name + Reorder/Delete */}
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                          <span className="text-[11px] font-mono font-semibold text-slate-500 w-5 shrink-0">
                                            {String(idx + 1).padStart(2, '0')}
                                          </span>
                                          <input
                                            type="text"
                                            value={p.name}
                                            placeholder="Название упражнения..."
                                            onChange={(e) =>
                                              updateProgramItem(prog, idx, { name: e.target.value })
                                            }
                                            className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-[#0b0f19] border border-white/10 text-xs font-semibold text-white placeholder:text-slate-600 outline-none focus:border-blue-400"
                                          />
                                        </div>

                                        <div className="flex items-center gap-0.5 shrink-0">
                                          <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => moveProgramItem(prog, idx, -1)}
                                            title="Поднять выше"
                                            aria-label="Поднять выше"
                                            className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition"
                                          >
                                            <ArrowUp className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={idx === prog.exercises.length - 1}
                                            onClick={() => moveProgramItem(prog, idx, 1)}
                                            title="Опустить ниже"
                                            aria-label="Опустить ниже"
                                            className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition"
                                          >
                                            <ArrowDown className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => removeProgramItem(prog, idx)}
                                            title="Удалить из программы"
                                            aria-label={`Удалить ${p.name || idx + 1} из программы`}
                                            className="w-7 h-7 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Row 2: Category + Sets & Rep range */}
                                      <div className="flex flex-wrap items-center justify-between gap-2 pl-7">
                                        <CategorySelect
                                          value={normalizeCategory(p.category)}
                                          onChange={(cat) =>
                                            updateProgramItem(prog, idx, { category: cat })
                                          }
                                          ariaLabel={`Категория упражнения ${p.name || idx + 1}`}
                                        />

                                        <div className="flex items-center gap-1 text-[11px] text-slate-400">
                                          <NumericField
                                            value={p.targetSets}
                                            min={1}
                                            max={20}
                                            title="Подходы"
                                            onCommit={(val) =>
                                              updateProgramItem(prog, idx, { targetSets: val })
                                            }
                                          />
                                          <span>×</span>
                                          <NumericField
                                            value={p.targetRepMin}
                                            min={1}
                                            max={200}
                                            title="Мин. повторений"
                                            onCommit={(val) =>
                                              updateProgramItem(prog, idx, { targetRepMin: val })
                                            }
                                          />
                                          <span>–</span>
                                          <NumericField
                                            value={p.targetRepMax}
                                            min={1}
                                            max={200}
                                            title="Макс. повторений"
                                            onCommit={(val) =>
                                              updateProgramItem(prog, idx, { targetRepMax: val })
                                            }
                                          />
                                          <span className="pl-0.5">повт.</span>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Manual Add Form */}
                              <ProgramManualAddForm
                                onAdd={(exercise) => addManualExerciseToProgram(prog, exercise)}
                                onError={(text) => setStatusMessage({ type: 'error', text })}
                                hasExercises={prog.exercises.length > 0}
                                onClear={() => clearProgramExercises(prog)}
                              />
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Default Weight Step */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Шаг прибавки веса (по клику на «+ Вес»)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {([2.5, 1.25] as const).map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => onChangeWeightStep(step)}
                  className={`h-11 rounded-xl border text-sm font-semibold transition ${
                    db.settings.weightStep === step
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'bg-[#0f131a] border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  + {step} кг
                </button>
              ))}
            </div>
          </div>

          {/* Export / Import */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Резервное копирование (JSON)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  exportJson(db);
                  setStatusMessage({
                    type: 'success',
                    text: 'Файл резервной копии JSON скачан.',
                  });
                }}
                className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                Экспорт в JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-11 px-4 rounded-xl bg-[#0f131a] hover:bg-slate-800 border border-white/15 text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition"
              >
                <Upload className="w-4 h-4" />
                Импорт из JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileSelected}
                className="hidden"
              />
            </div>
          </div>

          {/* Status Message */}
          {statusMessage && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* Danger Zone */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full h-10 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Очистить всю историю тренировок
              </button>
            ) : (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 p-3 space-y-2">
                <div className="flex items-center gap-2 text-xs text-rose-200 font-medium">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Удалить все записи тренировок? Программы сохранятся.</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearEntries();
                      setConfirmClear(false);
                      setStatusMessage({
                        type: 'success',
                        text: 'Журнал записей очищен.',
                      });
                    }}
                    className="flex-1 h-9 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                  >
                    Да, очистить
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="flex-1 h-9 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium"
                  >
                    Отмена
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
