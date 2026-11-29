import {
  Check,
  Dumbbell,
  Edit3,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  CatalogExercise,
  ExerciseCategory,
  ProgramExercise,
} from '../types/workout.ts';
import { generateId } from '../utils/calculations.ts';
import { EXERCISE_CATEGORIES, getCategoryStyle } from '../utils/categories.ts';

interface ExercisesViewProps {
  exercises: CatalogExercise[];
  program: ProgramExercise[];
  onAddExercise: (exercise: CatalogExercise) => void;
  onUpdateExercise: (exercise: CatalogExercise) => void;
  onDeleteExercise: (id: string) => void;
  onSyncFromProgram: () => void;
  onNotify: (message: string) => void;
}

export function ExercisesView({
  exercises,
  program,
  onAddExercise,
  onUpdateExercise,
  onDeleteExercise,
  onSyncFromProgram,
  onNotify,
}: ExercisesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ExerciseCategory | 'Все'>('Все');

  // Create form state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ExerciseCategory>('Спина');
  const [newSets, setNewSets] = useState('3');
  const [newMinReps, setNewMinReps] = useState('6');
  const [newMaxReps, setNewMaxReps] = useState('12');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<ExerciseCategory>('Другое');
  const [editSets, setEditSets] = useState('3');
  const [editMinReps, setEditMinReps] = useState('6');
  const [editMaxReps, setEditMaxReps] = useState('12');

  const categoryCounts = useMemo(() => {
    const counts = new Map<ExerciseCategory, number>();
    for (const cat of EXERCISE_CATEGORIES) counts.set(cat, 0);
    for (const ex of exercises) {
      counts.set(ex.category, (counts.get(ex.category) ?? 0) + 1);
    }
    return counts;
  }, [exercises]);

  const missingFromProgramCount = useMemo(() => {
    const existingKeys = new Set(exercises.map((e) => e.name.trim().toLowerCase()));
    let count = 0;
    const seen = new Set<string>();
    for (const p of program) {
      const key = p.name.trim().toLowerCase();
      if (key && !existingKeys.has(key) && !seen.has(key)) {
        seen.add(key);
        count++;
      }
    }
    return count;
  }, [exercises, program]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedCategory !== 'Все' && ex.category !== selectedCategory) return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exercises, selectedCategory, searchQuery]);

  const parseTargets = (rawSets: string, rawMin: string, rawMax: string) => {
    const targetSets = Math.max(1, Math.min(20, parseInt(rawSets, 10) || 3));
    const targetRepMin = Math.max(1, Math.min(999, parseInt(rawMin, 10) || 6));
    const parsedMax = parseInt(rawMax, 10);
    const targetRepMax = Math.max(
      targetRepMin,
      Math.min(999, Number.isNaN(parsedMax) ? Math.max(targetRepMin, 12) : parsedMax)
    );
    return { targetSets, targetRepMin, targetRepMax };
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      onNotify('Введите название упражнения.');
      return;
    }
    const exists = exercises.some(
      (ex) => ex.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      onNotify('Упражнение с таким названием уже есть в базе.');
      return;
    }

    const { targetSets, targetRepMin, targetRepMax } = parseTargets(
      newSets,
      newMinReps,
      newMaxReps
    );

    onAddExercise({
      id: generateId(),
      name: trimmed,
      category: newCategory,
      targetSets,
      targetRepMin,
      targetRepMax,
    });

    setNewName('');
    setNewSets('3');
    setNewMinReps('6');
    setNewMaxReps('12');
    onNotify(`Упражнение «${trimmed}» добавлено в базу.`);
  };

  const startEdit = (ex: CatalogExercise) => {
    setEditingId(ex.id);
    setEditName(ex.name);
    setEditCategory(ex.category);
    setEditSets(String(ex.targetSets));
    setEditMinReps(String(ex.targetRepMin));
    setEditMaxReps(String(ex.targetRepMax));
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      onNotify('Название упражнения не может быть пустым.');
      return;
    }
    const duplicate = exercises.some(
      (ex) => ex.id !== id && ex.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      onNotify('Упражнение с таким названием уже существует.');
      return;
    }

    const { targetSets, targetRepMin, targetRepMax } = parseTargets(
      editSets,
      editMinReps,
      editMaxReps
    );

    onUpdateExercise({
      id,
      name: trimmed,
      category: editCategory,
      targetSets,
      targetRepMin,
      targetRepMax,
    });
    setEditingId(null);
    onNotify('Упражнение обновлено.');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            База упражнений
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Всего в базе: {exercises.length} упр. · используется для быстрого добавления в тренировку
          </p>
        </div>

        {missingFromProgramCount > 0 && (
          <button
            type="button"
            onClick={onSyncFromProgram}
            className="h-9 px-3 rounded-xl bg-[#111827] hover:bg-[#172033] border border-white/10 hover:border-white/20 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 self-start sm:self-auto transition"
          >
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            <span>Добавить из программы (+{missingFromProgramCount})</span>
          </button>
        )}
      </div>

      {/* Create Exercise Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-[#111827] border border-white/10 p-4 space-y-3 shadow-lg shadow-black/20"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-400/25 flex items-center justify-center">
            <Plus className="w-4 h-4 text-blue-400" />
          </div>
          <h3 className="text-sm font-bold text-white">Новое упражнение</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-5 space-y-1">
            <label className="block text-[11px] font-medium text-slate-400">
              Название
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Например: Жим штанги лёжа"
              className="w-full h-9 px-3 rounded-xl bg-[#0b0f19] border border-white/10 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 transition"
            />
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label className="block text-[11px] font-medium text-slate-400">
              Группа мышц
            </label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as ExerciseCategory)}
              className="w-full h-9 px-2.5 rounded-xl bg-[#0b0f19] border border-white/10 text-xs font-medium text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 transition"
            >
              {EXERCISE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#111827] text-slate-100">
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4 space-y-1">
            <label className="block text-[11px] font-medium text-slate-400">
              По умолчанию (подх. × от – до повт.)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={newSets}
                onChange={(e) => setNewSets(e.target.value.replace(/\D/g, ''))}
                aria-label="Подходов по умолчанию"
                title="Подходы"
                className="w-11 h-9 px-1 rounded-xl bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400 transition"
              />
              <span className="text-xs text-slate-500">×</span>
              <input
                type="text"
                inputMode="numeric"
                value={newMinReps}
                onChange={(e) => setNewMinReps(e.target.value.replace(/\D/g, ''))}
                aria-label="Минимум повторений по умолчанию"
                title="От повторений"
                className="w-12 h-9 px-1 rounded-xl bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400 transition"
              />
              <span className="text-xs text-slate-500">–</span>
              <input
                type="text"
                inputMode="numeric"
                value={newMaxReps}
                onChange={(e) => setNewMaxReps(e.target.value.replace(/\D/g, ''))}
                aria-label="Максимум повторений по умолчанию"
                title="До повторений"
                className="w-12 h-9 px-1 rounded-xl bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400 transition"
              />
              <button
                type="submit"
                className="flex-1 h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/25 transition shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Search & Category Filter */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по названию упражнения..."
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#111827] border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-400/70 focus:ring-2 focus:ring-blue-500/30 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Сбросить поиск"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg text-slate-400 hover:text-white flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('Все')}
            className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold transition ${
              selectedCategory === 'Все'
                ? 'bg-blue-600 border-blue-500 text-white shadow-sm shadow-blue-500/30'
                : 'bg-[#111827] border-white/10 text-slate-400 hover:text-slate-200 hover:border-white/20'
            }`}
          >
            Все ({exercises.length})
          </button>
          {EXERCISE_CATEGORIES.map((cat) => {
            const style = getCategoryStyle(cat);
            const count = categoryCounts.get(cat) ?? 0;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-blue-600 border-blue-500 text-white shadow-sm shadow-blue-500/30'
                    : 'bg-[#111827] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : style.dot}`} />
                <span>{cat}</span>
                <span className={active ? 'text-blue-100' : 'text-slate-500'}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Exercise List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#111827] border border-dashed border-white/15 p-8 text-center space-y-2">
          <Dumbbell className="w-7 h-7 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">
            {exercises.length === 0
              ? 'База упражнений пуста'
              : 'Ничего не найдено'}
          </p>
          <p className="text-xs text-slate-400">
            {exercises.length === 0
              ? 'Добавьте первое упражнение через форму выше.'
              : 'Попробуйте изменить запрос поиска или фильтр по группе мышц.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((ex) => {
            const accent = getCategoryStyle(ex.category);
            const isEditing = editingId === ex.id;

            if (isEditing) {
              return (
                <div
                  key={ex.id}
                  className={`rounded-2xl bg-[#111827] border border-blue-400/50 border-l-4 ${accent.borderLeft} p-3.5 space-y-2.5 shadow-md shadow-black/25`}
                >
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        saveEdit(ex.id);
                      } else if (e.key === 'Escape') {
                        cancelEdit();
                      }
                    }}
                    placeholder="Название упражнения..."
                    className="w-full h-9 px-3 rounded-xl bg-[#0b0f19] border border-white/10 text-xs font-semibold text-white outline-none focus:border-blue-400 transition"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value as ExerciseCategory)}
                      className="h-8 px-2.5 rounded-lg bg-[#0b0f19] border border-white/10 text-xs text-white outline-none focus:border-blue-400"
                    >
                      {EXERCISE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat} className="bg-[#111827] text-slate-100">
                          {cat}
                        </option>
                      ))}
                    </select>

                    <div className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editSets}
                        onChange={(e) => setEditSets(e.target.value.replace(/\D/g, ''))}
                        aria-label="Подходы"
                        className="w-9 h-8 rounded-lg bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                      />
                      <span>×</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editMinReps}
                        onChange={(e) => setEditMinReps(e.target.value.replace(/\D/g, ''))}
                        aria-label="От повторений"
                        className="w-10 h-8 rounded-lg bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                      />
                      <span>–</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editMaxReps}
                        onChange={(e) => setEditMaxReps(e.target.value.replace(/\D/g, ''))}
                        aria-label="До повторений"
                        className="w-10 h-8 rounded-lg bg-[#0b0f19] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => saveEdit(ex.id)}
                        className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1 transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Сохранить</span>
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="h-8 px-2.5 rounded-lg bg-[#0b0f19] hover:bg-slate-800 border border-white/10 text-xs text-slate-300 transition"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={ex.id}
                className={`rounded-2xl bg-[#111827] border border-white/10 hover:border-white/20 border-l-4 ${accent.borderLeft} p-3.5 flex flex-col justify-between gap-2.5 transition`}
              >
                <div className="flex justify-between items-start gap-2">
                  <h3 className="text-[15px] font-semibold text-white leading-snug tracking-tight break-words min-w-0 flex-1">
                    {ex.name}
                  </h3>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(ex)}
                      title="Редактировать упражнение"
                      aria-label={`Редактировать ${ex.name}`}
                      className="w-7 h-7 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 flex items-center justify-center transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteExercise(ex.id);
                        onNotify(`Упражнение «${ex.name}» удалено из базы.`);
                      }}
                      title="Удалить из базы"
                      aria-label={`Удалить ${ex.name}`}
                      className="w-7 h-7 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${accent.pill}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                    <span>{accent.label}</span>
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/80 text-[10px] font-semibold text-slate-300 tabular-nums">
                    {ex.targetSets} × {ex.targetRepMin}–{ex.targetRepMax} повт.
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
