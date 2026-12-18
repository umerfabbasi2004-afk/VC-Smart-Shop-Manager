import { useMemo, useRef, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatDisplayDate, formatTimestamp, isValidISODate } from '../core/dates';
import {
  NOTE_CATEGORIES,
  NOTE_PRIORITIES,
  type BusinessNote,
  type ISODateString,
  type NoteCategory,
  type NoteFormInput,
  type NotePriority,
  type ShopSettings,
} from '../core/types';
import { validateNoteInput, type NoteFieldErrors } from '../core/validation';
import { DateInput } from '../components/ui/DateInput';
import { EmptyState } from '../components/ui/EmptyState';

interface NotesViewProps {
  notes: readonly BusinessNote[];
  settings: ShopSettings;
  todayIso: ISODateString;
  onCreateNote: (input: NoteFormInput) => Promise<void>;
  onUpdateNote: (id: string, input: NoteFormInput) => Promise<void>;
  onDeleteNote: (note: BusinessNote) => void;
}

export function NotesView({
  notes,
  settings,
  todayIso,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}: NotesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<BusinessNote | null>(null);

  const [date, setDate] = useState<string>(todayIso);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NoteCategory>('Daily Observation');
  const [priority, setPriority] = useState<NotePriority | ''>('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<NoteFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const submittingRef = useRef(false);

  const df = settings.dateFormat;

  const openNewComposer = () => {
    setEditingNote(null);
    setDate(todayIso);
    setTitle('');
    setCategory('Daily Observation');
    setPriority('');
    setDescription('');
    setErrors({});
    setIsComposerOpen(true);
  };

  const openEditComposer = (note: BusinessNote) => {
    setEditingNote(note);
    setDate(note.date);
    setTitle(note.title);
    setCategory(note.category);
    setPriority(note.priority ?? '');
    setDescription(note.description);
    setErrors({});
    setIsComposerOpen(true);
  };

  const closeComposer = () => {
    if (isSaving) return;
    setIsComposerOpen(false);
    setEditingNote(null);
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const input: NoteFormInput = { date, title, description, category, priority };
    const checked = validateNoteInput(input);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSaving(true);
    try {
      if (editingNote) {
        await onUpdateNote(editingNote.id, input);
      } else {
        await onCreateNote(input);
      }
      setIsComposerOpen(false);
      setEditingNote(null);
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const validDateFilter = isValidISODate(dateFilter) ? dateFilter : null;

    return notes
      .filter((n) => {
        if (categoryFilter && n.category !== categoryFilter) return false;
        if (priorityFilter && (n.priority ?? '') !== priorityFilter) return false;
        if (validDateFilter && n.date !== validDateFilter) return false;
        if (q) {
          const hitTitle = n.title.toLowerCase().includes(q);
          const hitDesc = n.description.toLowerCase().includes(q);
          const hitCat = n.category.toLowerCase().includes(q);
          if (!hitTitle && !hitDesc && !hitCat) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date > b.date ? -1 : 1;
        return a.updatedAt > b.updatedAt ? -1 : 1;
      });
  }, [notes, searchQuery, categoryFilter, priorityFilter, dateFilter]);

  const hasFilters = Boolean(searchQuery.trim() || categoryFilter || priorityFilter || dateFilter);

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('');
    setPriorityFilter('');
    setDateFilter('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary">
          Keep daily observations, reminders, and future plans separate from your sales ledger.
        </p>
        <button
          type="button"
          onClick={openNewComposer}
          className="ui-btn-primary min-h-[40px] px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>New note</span>
        </button>
      </div>

      {notes.length > 0 && (
        <section className="ui-card p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search notes"
                placeholder="Search notes…"
                className="ui-input h-10 pr-3 pl-9 text-sm"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="ui-input h-10 px-3 text-sm"
              >
                <option value="">All categories</option>
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="ui-input h-10 px-3 text-sm"
              >
                <option value="">All priorities</option>
                {NOTE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <DateInput
                value={dateFilter}
                onChange={setDateFilter}
                dateFormat={df}
                placeholder={`Filter date (${df})`}
                ariaLabel="Filter notes by date"
              />
            </div>
          </div>

          {hasFilters && (
            <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
              <span className="font-mono tabular-nums">
                Showing {filteredNotes.length} of {notes.length} notes
              </span>
              <button
                type="button"
                onClick={clearFilters}
                className="font-medium text-accent-ink hover:underline"
              >
                Reset filters
              </button>
            </div>
          )}
        </section>
      )}

      <section className="ui-card overflow-hidden">
        {notes.length === 0 ? (
          <EmptyState
            title="No business notes yet"
            description="Record supplier reminders, daily shop observations, stock ideas, or future expansion plans linked to any calendar date."
            actionLabel="Add first note"
            onAction={openNewComposer}
          />
        ) : filteredNotes.length === 0 ? (
          <EmptyState
            compact
            title="No matching notes"
            description="No notes match your search term or selected filters."
            actionLabel="Reset filters"
            onAction={clearFilters}
          />
        ) : (
          <ul className="divide-y divide-line">
            {filteredNotes.map((note) => (
              <li key={note.id} className="p-5 sm:px-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-ink">{note.title}</h2>
                    <p className="mt-1 text-xs text-ink-muted">
                      <span className="font-mono tabular-nums">
                        {formatDisplayDate(note.date, df)}
                      </span>
                      {' · '}
                      <span>{note.category}</span>
                      {note.priority && (
                        <>
                          {' · '}
                          <span
                            className={
                              note.priority === 'High'
                                ? 'font-medium text-danger-ink'
                                : note.priority === 'Medium'
                                  ? 'font-medium text-warn-ink'
                                  : ''
                            }
                          >
                            {note.priority} priority
                          </span>
                        </>
                      )}
                    </p>
                    {note.description && (
                      <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
                        {note.description}
                      </p>
                    )}
                    <p className="mt-3 font-mono text-[11px] tabular-nums text-ink-muted">
                      Updated {formatTimestamp(note.updatedAt, settings.timezone, df)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditComposer(note)}
                      aria-label={`Edit note ${note.title}`}
                      className="ui-icon-btn p-2 text-ink-secondary hover:bg-hover hover:text-ink"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note)}
                      aria-label={`Delete note ${note.title}`}
                      className="ui-icon-btn p-2 text-danger-ink hover:bg-danger-soft"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isComposerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="note-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeComposer();
          }}
        >
          <div className="ui-modal w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 id="note-modal-title" className="text-base font-semibold text-ink">
                {editingNote ? 'Edit business note' : 'New business note'}
              </h2>
              <button
                type="button"
                onClick={closeComposer}
                aria-label="Close note form"
                className="ui-icon-btn p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="note-title"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Title
                </label>
                <input
                  id="note-title"
                  type="text"
                  maxLength={140}
                  value={title}
                  placeholder="e.g. Check flour supplier rates"
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                  }}
                  className={`ui-input h-10 px-3 text-sm ${errors.title ? 'ui-input-error' : ''}`}
                />
                {errors.title && <p className="mt-1 text-xs text-danger-ink">{errors.title}</p>}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="note-date"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Date
                  </label>
                  <DateInput
                    id="note-date"
                    value={date}
                    onChange={(next) => {
                      setDate(next);
                      if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                    }}
                    dateFormat={df}
                    hasError={Boolean(errors.date)}
                  />
                  {errors.date && <p className="mt-1 text-xs text-danger-ink">{errors.date}</p>}
                </div>

                <div>
                  <label
                    htmlFor="note-category"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Category
                  </label>
                  <select
                    id="note-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NoteCategory)}
                    className="ui-input h-10 px-2.5 text-sm"
                  >
                    {NOTE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="note-priority"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Priority (optional)
                  </label>
                  <select
                    id="note-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as NotePriority | '')}
                    className="ui-input h-10 px-2.5 text-sm"
                  >
                    <option value="">None</option>
                    {NOTE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="note-description"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Description
                </label>
                <textarea
                  id="note-description"
                  rows={5}
                  maxLength={4000}
                  value={description}
                  placeholder="Write details, follow-up steps, or observations…"
                  onChange={(e) => setDescription(e.target.value)}
                  className="ui-input p-3 text-sm leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeComposer}
                  disabled={isSaving}
                  className="ui-btn-secondary min-h-[40px] px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="ui-btn-primary min-h-[40px] px-5 py-2 text-sm"
                >
                  {isSaving ? 'Saving…' : editingNote ? 'Save changes' : 'Save note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
