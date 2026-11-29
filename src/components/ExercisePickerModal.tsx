import {
  Check,
  Dumbbell,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CatalogExercise, ExerciseCategory } from '../types/workout.ts';
import { generateId } from '../utils/calculations.ts';
import { EXERCISE_CATEGORIES, getCategoryStyle } from '../utils/categories.ts';

interface ExercisePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogExercises: CatalogExercise[];
  existingExerciseNames: string[];
  onAddSelected: (selected: CatalogExercise[]) => void;
  onCreateCatalogExercise: (exercise: CatalogExercise) => void;
  onNotify: (message: string) => void;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
  alreadyAddedLabel?: string;
  allowTargetCustomization?: boolean;
}

interface TargetDraft {
  sets: string;
  min: string;
  max: string;
}

export function ExercisePickerModal({
  isOpen,
  onClose,
  catalogExercises,
  existingExerciseNames,
  onAddSelected,
  onCreateCatalogExercise,
  onNotify,
  title = 'Выбрать из базы упражнений',
  subtitle = 'Отметьте одно или несколько упражнений для текущей тренировки',
  confirmLabel = 'Добавить в тренировку',
  alreadyAddedLabel = 'уже в тренировке',
  allowTargetCustomization = false,
}: ExercisePickerModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ExerciseCategory | 'Все'>('Все');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [customTargets, setCustomTargets] = useState<Record<string, TargetDraft>>({});

  // Inline create form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ExerciseCategory>('Спина');
  const [newSets, setNewSets] = useState('3');
  const [newMinReps, setNewMinReps] = useState('6');
  const [newMaxReps, setNewMaxReps] = useState('12');

  const existingNameSet = useMemo(
    () => new Set(existingExerciseNames.map((n) => n.trim().toLowerCase())),
    [existingExerciseNames]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogExercises.filter((ex) => {
      if (selectedCategory !== 'Все' && ex.category !== selectedCategory) return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [catalogExercises, selectedCategory, searchQuery]);

  if (!isOpen) return null;

  const toggleSelection = (ex: CatalogExercise) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(ex.id)) {
        next.delete(ex.id);
      } else {
        next.add(ex.id);
        if (allowTargetCustomization) {
          setCustomTargets((curr) =>
            curr[ex.id]
              ? curr
              : {
                  ...curr,
                  [ex.id]: {
                    sets: String(ex.targetSets),
                    min: String(ex.targetRepMin),
                    max: String(ex.targetRepMax),
                  },
                }
          );
        }
      }
      return next;
    });
  };

  const updateCustomTarget = (id: string, field: keyof TargetDraft, value: string) => {
    const clean = value.replace(/\D/g, '');
    setCustomTargets((prev) => ({
      ...prev,
      [id]: {
        sets: prev[id]?.sets ?? '3',
        min: prev[id]?.min ?? '6',
        max: prev[id]?.max ?? '12',
        [field]: clean,
      },
    }));
  };

  const handleOpenCreateForm = (prefillName = '') => {
    setShowCreateForm(true);
    if (prefillName && !newName.trim()) {
      setNewName(prefillName);
    }
    if (selectedCategory !== 'Все') {
      setNewCategory(selectedCategory);
    }
  };

  const handleCreateNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      onNotify('Введите название нового упражнения.');
      return;
    }
    const existing = catalogExercises.find(
      (ex) => ex.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setSelectedIds((prev) => new Set(prev).add(existing.id));
      setShowCreateForm(false);
      setNewName('');
      onNotify(`«${existing.name}» уже есть в базе — выбрано для добавления.`);
      return;
    }

    const targetSets = Math.max(1, Math.min(20, parseInt(newSets, 10) || 3));
    const targetRepMin = Math.max(1, Math.min(999, parseInt(newMinReps, 10) || 6));
    const parsedMax = parseInt(newMaxReps, 10);
    const targetRepMax = Math.max(
      targetRepMin,
      Math.min(999, Number.isNaN(parsedMax) ? Math.max(targetRepMin, 12) : parsedMax)
    );

    const created: CatalogExercise = {
      id: generateId(),
      name: trimmed,
      category: newCategory,
      targetSets,
      targetRepMin,
      targetRepMax,
    };

    onCreateCatalogExercise(created);
    setSelectedIds((prev) => new Set(prev).add(created.id));
    if (allowTargetCustomization) {
      setCustomTargets((prev) => ({
        ...prev,
        [created.id]: {
          sets: String(created.targetSets),
          min: String(created.targetRepMin),
          max: String(created.targetRepMax),
        },
      }));
    }
    setShowCreateForm(false);
    setNewName('');
    setNewSets('3');
    setNewMinReps('6');
    setNewMaxReps('12');
    onNotify(`«${created.name}» добавлено в общую базу и отмечено.`);
  };

  const handleConfirmAdd = () => {
    const chosen = catalogExercises
      .filter((ex) => selectedIds.has(ex.id))
      .map((ex) => {
        if (!allowTargetCustomization) return ex;
        const t = customTargets[ex.id];
        if (!t) return ex;
        const targetSets = Math.max(1, Math.min(20, parseInt(t.sets, 10) || ex.targetSets));
        const targetRepMin = Math.max(1, Math.min(999, parseInt(t.min, 10) || ex.targetRepMin));
        const parsedMax = parseInt(t.max, 10);
        const targetRepMax = Math.max(
          targetRepMin,
          Math.min(999, Number.isNaN(parsedMax) ? Math.max(targetRepMin, ex.targetRepMax) : parsedMax)
        );
        return { ...ex, targetSets, targetRepMin, targetRepMax };
      });
    if (chosen.length === 0) return;
    onAddSelected(chosen);
    setSelectedIds(new Set());
    setCustomTargets({});
    setSearchQuery('');
    setShowCreateForm(false);
    onClose();
  };

  const handleCloseModal = () => {
    setSelectedIds(new Set());
    setCustomTargets({});
    setSearchQuery('');
    setShowCreateForm(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl bg-[#111827] border border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/15 border border-blue-400/25 text-blue-400 flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                {title}
              </h3>
              <p className="text-[11px] text-slate-400">
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Закрыть окно выбора"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search, Filter & Quick Create Toggle */}
        <div className="px-5 pt-3.5 pb-3 border-b border-white/10 space-y-2.5 shrink-0">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                placeholder="Поиск упражнения по названию..."
                className="w-full h-9 pl-9 pr-8 rounded-xl bg-[#0b0f19] border border-white/10 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Очистить поиск"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded text-slate-400 hover:text-white flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                showCreateForm
                  ? setShowCreateForm(false)
                  : handleOpenCreateForm(searchQuery.trim())
              }
              className={`h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition ${
                showCreateForm
                  ? 'bg-slate-800 border-white/20 text-white'
                  : 'bg-[#0b0f19] hover:bg-slate-800 border-white/10 hover:border-blue-400/50 text-blue-300'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Новое в базу</span>
              <span className="sm:hidden">Новое</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('Все')}
              className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold transition ${
                selectedCategory === 'Все'
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-[#0b0f19] border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              Все ({catalogExercises.length})
            </button>
            {EXERCISE_CATEGORIES.map((cat) => {
              const style = getCategoryStyle(cat);
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#0b0f19] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : style.dot}`} />
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>

          {/* Inline Create New Exercise Form */}
          {showCreateForm && (
            <form
              onSubmit={handleCreateNew}
              className="rounded-xl bg-[#0b0f19] border border-blue-400/35 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  Создать новое упражнение в общую базу
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Скрыть
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Название упражнения..."
                  className="sm:col-span-6 h-8 px-2.5 rounded-lg bg-[#111827] border border-white/10 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-400"
                />

                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ExerciseCategory)}
                  className="sm:col-span-3 h-8 px-2 rounded-lg bg-[#111827] border border-white/10 text-xs text-white outline-none focus:border-blue-400"
                >
                  {EXERCISE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-[#111827] text-slate-100">
                      {cat}
                    </option>
                  ))}
                </select>

                <div className="sm:col-span-3 flex items-center gap-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newSets}
                    onChange={(e) => setNewSets(e.target.value.replace(/\D/g, ''))}
                    title="Подходы"
                    aria-label="Подходы"
                    className="w-9 h-8 rounded-lg bg-[#111827] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                  />
                  <span className="text-[11px] text-slate-500">×</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newMinReps}
                    onChange={(e) => setNewMinReps(e.target.value.replace(/\D/g, ''))}
                    title="От повторений"
                    aria-label="От повторений"
                    className="w-10 h-8 rounded-lg bg-[#111827] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                  />
                  <span className="text-[11px] text-slate-500">–</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newMaxReps}
                    onChange={(e) => setNewMaxReps(e.target.value.replace(/\D/g, ''))}
                    title="До повторений"
                    aria-label="До повторений"
                    className="w-10 h-8 rounded-lg bg-[#111827] border border-white/10 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Сохранить в базу и выбрать</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Scrollable Exercise List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="rounded-xl bg-[#0b0f19] border border-dashed border-white/15 p-6 text-center space-y-3">
              <p className="text-xs font-semibold text-slate-300">
                {catalogExercises.length === 0
                  ? 'База упражнений пока пуста.'
                  : 'Подходящих упражнений не найдено.'}
              </p>
              {!showCreateForm && (
                <button
                  type="button"
                  onClick={() => handleOpenCreateForm(searchQuery.trim())}
                  className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {searchQuery.trim()
                      ? `Создать «${searchQuery.trim()}» в базу`
                      : 'Создать новое упражнение'}
                  </span>
                </button>
              )}
            </div>
          ) : (
            filtered.map((ex) => {
              const accent = getCategoryStyle(ex.category);
              const isSelected = selectedIds.has(ex.id);
              const alreadyAdded = existingNameSet.has(ex.name.trim().toLowerCase());
              const draftTarget = customTargets[ex.id];

              return (
                <div
                  key={ex.id}
                  onClick={() => toggleSelection(ex)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleSelection(ex);
                    }
                  }}
                  className={`w-full text-left rounded-xl border border-l-4 ${accent.borderLeft} px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition ${
                    isSelected
                      ? 'bg-blue-500/15 border-blue-400/55 shadow-sm'
                      : 'bg-[#0b0f19] border-white/10 hover:border-white/25 hover:bg-[#131b2b]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                        isSelected
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-[#111827] border-slate-600 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold text-white break-words">
                          {ex.name}
                        </span>
                        {alreadyAdded && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-400">
                            {alreadyAddedLabel}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.2 rounded-full border text-[10px] font-semibold ${accent.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                          <span>{accent.label}</span>
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                          {ex.targetSets} × {ex.targetRepMin}–{ex.targetRepMax} повт.
                        </span>
                      </div>
                    </div>
                  </div>

                  {allowTargetCustomization && isSelected && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0"
                    >
                      <span className="text-[10px] text-slate-400">Цель:</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={draftTarget?.sets ?? String(ex.targetSets)}
                        onChange={(e) => updateCustomTarget(ex.id, 'sets', e.target.value)}
                        title="Подходы"
                        aria-label={`Подходы для ${ex.name}`}
                        className="w-8 h-7 rounded-lg bg-[#111827] border border-white/15 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                      />
                      <span className="text-[11px] text-slate-500">×</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={draftTarget?.min ?? String(ex.targetRepMin)}
                        onChange={(e) => updateCustomTarget(ex.id, 'min', e.target.value)}
                        title="От повторений"
                        aria-label={`От повторений для ${ex.name}`}
                        className="w-9 h-7 rounded-lg bg-[#111827] border border-white/15 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                      />
                      <span className="text-[11px] text-slate-500">–</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={draftTarget?.max ?? String(ex.targetRepMax)}
                        onChange={(e) => updateCustomTarget(ex.id, 'max', e.target.value)}
                        title="До повторений"
                        aria-label={`До повторений для ${ex.name}`}
                        className="w-9 h-7 rounded-lg bg-[#111827] border border-white/15 text-center text-xs font-bold text-white tabular-nums outline-none focus:border-blue-400"
                      />
                      <span className="text-[10px] text-slate-400">повт.</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#0b0f19]/70 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-400 tabular-nums">
            Выбрано: <strong className="text-white">{selectedIds.size}</strong>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCloseModal}
              className="h-9 px-3.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-white/10 text-xs font-semibold text-slate-300 transition"
            >
              Отмена
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={handleConfirmAdd}
              className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg shadow-blue-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>
                {confirmLabel}{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
