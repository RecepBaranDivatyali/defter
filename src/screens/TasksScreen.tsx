import React, { useState } from 'react';
import { usePlannerStore } from '../state';
import { STRINGS } from '../strings';
import {
  diffDays,
  groupTasksBySection,
  resolveOwner,
} from '../domain';
import { useLocalNow } from '../hooks';
import type {
  Task,
  TaskPriority,
  TaskSortOrder,
  OwnerFilter,
} from '../domain';
import {
  PriorityIndicator,
  EmptyState,
  SheetModal,
} from '../components';

type FilterOption = 'all' | 'active' | 'overdue' | 'done';

export const TasksScreen: React.FC = () => {
  const tasks = usePlannerStore((state) => state.tasks);
  const courses = usePlannerStore((state) => state.courses);
  const categories = usePlannerStore((state) => state.categories);
  const addTask = usePlannerStore((state) => state.addTask);
  const updateTask = usePlannerStore((state) => state.updateTask);
  const deleteTask = usePlannerStore((state) => state.deleteTask);
  const toggleTask = usePlannerStore((state) => state.toggleTask);

  const now = useLocalNow();
  const coursesById = new Map(courses.map((c) => [c.id, c]));

  // Sıralama ve Filtre
  const [sortOrder, setSortOrder] = useState<TaskSortOrder>('priority');
  const [filter, setFilter] = useState<FilterOption>('all');
  const [rawOwnerFilterKey, setOwnerFilterKey] = useState<string>('all');

  // Silinen kategori veya ders seçili kalmışsa 'Tümü'ne dön (yetim filtre koruması)
  const isOwnerValid = (key: string): boolean => {
    if (key === 'all' || key === 'none') return true;
    if (key.startsWith('course:')) {
      const cid = key.slice(7);
      return courses.some((c) => c.id === cid);
    }
    if (key.startsWith('category:')) {
      const catId = key.slice(9);
      return categories.some((c) => c.id === catId);
    }
    return false;
  };
  const ownerFilterKey = isOwnerValid(rawOwnerFilterKey) ? rawOwnerFilterKey : 'all';

  const parseOwnerFilter = (key: string): OwnerFilter => {
    if (key === 'none') return 'none';
    if (key.startsWith('course:')) return { courseId: key.slice(7) };
    if (key.startsWith('category:')) return { categoryId: key.slice(9) };
    return 'all';
  };

  // Modal Durumları
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Form alanları
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [hasTime, setHasTime] = useState(false);
  const [notes, setNotes] = useState('');
  const [taskOwnerKey, setTaskOwnerKey] = useState<string>('');

  const openNewTaskModal = () => {
    setEditingTask(null);
    setTitle('');
    setPriority('medium');
    setDueDate('');
    setDueTime('17:00');
    setHasTime(false);
    setNotes('');
    setTaskOwnerKey(
      ownerFilterKey !== 'all' && ownerFilterKey !== 'none' ? ownerFilterKey : ''
    );
    setIsModalOpen(true);
  };

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setPriority(task.priority);
    if (task.due) {
      if (task.due.includes('T')) {
        const [d, t] = task.due.split('T');
        setDueDate(d);
        setDueTime(t.slice(0, 5));
        setHasTime(true);
      } else {
        setDueDate(task.due);
        setDueTime('17:00');
        setHasTime(false);
      }
    } else {
      setDueDate('');
      setDueTime('17:00');
      setHasTime(false);
    }
    setNotes(task.notes || '');
    if (task.courseId && courses.some((c) => c.id === task.courseId)) {
      setTaskOwnerKey(`course:${task.courseId}`);
    } else if (task.categoryId && categories.some((c) => c.id === task.categoryId)) {
      setTaskOwnerKey(`category:${task.categoryId}`);
    } else {
      setTaskOwnerKey('');
    }
    setIsModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    let dueIso: string | undefined;
    if (dueDate) {
      dueIso = hasTime && dueTime ? `${dueDate}T${dueTime}` : dueDate;
    }

    let courseId: string | undefined;
    let categoryId: string | undefined;
    if (taskOwnerKey.startsWith('course:')) {
      courseId = taskOwnerKey.slice(7);
    } else if (taskOwnerKey.startsWith('category:')) {
      categoryId = taskOwnerKey.slice(9);
    }

    if (editingTask) {
      updateTask({
        ...editingTask,
        title: title.trim(),
        priority,
        due: dueIso,
        notes: notes.trim() || undefined,
        courseId,
        categoryId,
      });
    } else {
      addTask({
        title: title.trim(),
        priority,
        due: dueIso,
        notes: notes.trim() || undefined,
        courseId,
        categoryId,
      });
    }

    setIsModalOpen(false);
  };

  // Görevleri gruplandır
  const ownerFilter = parseOwnerFilter(ownerFilterKey);
  const sections = groupTasksBySection(
    tasks,
    now,
    sortOrder,
    ownerFilter
  );

  // Filtre uygulama
  const getFilteredSections = () => {
    if (filter === 'active') {
      return {
        overdue: sections.overdue,
        today: sections.today,
        thisWeek: sections.thisWeek,
        later: sections.later,
        undated: sections.undated,
        done: [],
      };
    }
    if (filter === 'overdue') {
      return {
        overdue: sections.overdue,
        today: [],
        thisWeek: [],
        later: [],
        undated: [],
        done: [],
      };
    }
    if (filter === 'done') {
      return {
        overdue: [],
        today: [],
        thisWeek: [],
        later: [],
        undated: [],
        done: sections.done,
      };
    }
    return sections;
  };

  const currentSections = getFilteredSections();
  const totalShown =
    currentSections.overdue.length +
    currentSections.today.length +
    currentSections.thisWeek.length +
    currentSections.later.length +
    currentSections.undated.length +
    currentSections.done.length;

  const sectionConfig: {
    key: keyof typeof currentSections;
    label: string;
    items: Task[];
  }[] = [
    { key: 'overdue', label: STRINGS.tasks.sections.overdue, items: currentSections.overdue },
    { key: 'today', label: STRINGS.tasks.sections.today, items: currentSections.today },
    { key: 'thisWeek', label: STRINGS.tasks.sections.thisWeek, items: currentSections.thisWeek },
    { key: 'later', label: STRINGS.tasks.sections.later, items: currentSections.later },
    { key: 'undated', label: STRINGS.tasks.sections.undated, items: currentSections.undated },
    { key: 'done', label: STRINGS.tasks.sections.done, items: currentSections.done },
  ];

  const formatDueDateLabel = (task: Task, isOverdueItem: boolean) => {
    if (!task.due) return null;
    const taskDate = task.due.slice(0, 10);
    const time = task.due.includes('T') ? task.due.slice(11, 16) : null;

    if (isOverdueItem) {
      const days = diffDays(now.date, taskDate);
      const fullLabel = days > 0 ? STRINGS.tasks.daysOverdue(days) : 'Gecikmiş';
      return (
        <div
          className="mono t-danger"
          title={fullLabel}
          style={{
            fontSize: 'var(--fs-0)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            lineHeight: 1.25,
          }}
        >
          <span>{days > 0 ? `${days}g geç` : 'Gecikmiş'}</span>
          {time && <span>{time}</span>}
        </div>
      );
    }

    if (taskDate === now.date) {
      return (
        <div
          className="mono bold"
          style={{
            fontSize: 'var(--fs-0)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            lineHeight: 1.25,
          }}
        >
          <span>{STRINGS.tasks.dueToday}</span>
          {time && <span>{time}</span>}
        </div>
      );
    }

    return (
      <div
        className="mono muted"
        title={taskDate}
        style={{
          fontSize: 'var(--fs-0)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          lineHeight: 1.25,
        }}
      >
        <span className="only-desktop-inline">{taskDate}</span>
        <span className="only-mobile-inline">{taskDate.slice(5)}</span>
        {time && <span>{time}</span>}
      </div>
    );
  };

  return (
    <div className="container" style={{ paddingBlock: 'var(--sp-6)' }}>
      {/* Başlık ve Butonlar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--sp-4)',
          marginBottom: 'var(--sp-6)',
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>{STRINGS.tasks.title}</h1>
          <p className="caption faint" style={{ marginTop: 'var(--sp-1)' }}>
            {STRINGS.tasks.subtitle}
          </p>
        </div>

        <button
          type="button"
          className="btn"
          onClick={openNewTaskModal}
        >
          {STRINGS.tasks.newTask}
        </button>
      </div>

      {/* Kontrol Şeridi: Filtre ve Sıralama */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--sp-3)',
          marginBottom: 'var(--sp-5)',
          paddingBottom: 'var(--sp-3)',
          borderBottom: 'var(--bw) solid var(--rule)',
        }}
      >
        {/* Filtre Segmenti */}
        <div className="seg" role="radiogroup" aria-label={STRINGS.tasks.filterLabel}>
          <label className="seg__opt">
            <input
              type="radio"
              name="task-filter"
              checked={filter === 'all'}
              onChange={() => setFilter('all')}
            />
            <span>{STRINGS.tasks.filterAll}</span>
          </label>
          <label className="seg__opt">
            <input
              type="radio"
              name="task-filter"
              checked={filter === 'active'}
              onChange={() => setFilter('active')}
            />
            <span>{STRINGS.tasks.filterActive}</span>
          </label>
          <label className="seg__opt">
            <input
              type="radio"
              name="task-filter"
              checked={filter === 'overdue'}
              onChange={() => setFilter('overdue')}
            />
            <span>{STRINGS.tasks.filterOverdue}</span>
          </label>
          <label className="seg__opt">
            <input
              type="radio"
              name="task-filter"
              checked={filter === 'done'}
              onChange={() => setFilter('done')}
            />
            <span>{STRINGS.tasks.filterDone}</span>
          </label>
        </div>

        {/* Sahip Filtresi (Ders / Kategori) ve Sıralama Seçimi */}
        <div className="cluster" style={{ gap: 'var(--sp-3)' }}>
          <div className="row" style={{ gap: 'var(--sp-2)' }}>
            <span className="caption faint">{STRINGS.tasks.filterOwner}:</span>
            <select
              className="select"
              aria-label={STRINGS.tasks.filterOwner}
              value={ownerFilterKey}
              onChange={(e) => setOwnerFilterKey(e.target.value)}
              style={{ minHeight: '2rem', padding: '0 var(--sp-2)', fontSize: 'var(--fs-1)', width: 'auto' }}
            >
              <option value="all">{STRINGS.tasks.filterOwnerAll}</option>
              <option value="none">{STRINGS.tasks.filterUnassigned}</option>
              {courses.length > 0 && (
                <optgroup label={STRINGS.tasks.coursesGroup}>
                  {courses.map((c) => (
                    <option key={c.id} value={`course:${c.id}`}>
                      {c.code ? `${c.name} (${c.code})` : c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {categories.length > 0 && (
                <optgroup label={STRINGS.tasks.categoriesGroup}>
                  {categories.map((cat) => (
                    <option key={cat.id} value={`category:${cat.id}`}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="row" style={{ gap: 'var(--sp-2)' }}>
            <span className="caption faint">{STRINGS.tasks.sort}:</span>
            <select
              className="select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as TaskSortOrder)}
              style={{ minHeight: '2rem', padding: '0 var(--sp-2)', fontSize: 'var(--fs-1)', width: 'auto' }}
            >
              <option value="priority">{STRINGS.tasks.sortPriorityDue}</option>
              <option value="due">{STRINGS.tasks.sortDue}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Görev Listesi */}
      {tasks.length === 0 ? (
        <EmptyState
          title={STRINGS.tasks.emptyTitle}
          text={STRINGS.tasks.emptyHint}
          actionLabel={STRINGS.tasks.newTask}
          onAction={openNewTaskModal}
        />
      ) : totalShown === 0 ? (
        <EmptyState
          title={STRINGS.tasks.emptyFilterTitle}
          actionLabel={STRINGS.tasks.clearFilter}
          onAction={() => {
            setFilter('all');
            setOwnerFilterKey('all');
          }}
        />
      ) : (
        <div className="stack" style={{ gap: 'var(--sp-6)' }}>
          {sectionConfig.map(({ key, label, items }) => {
            if (items.length === 0) return null;

            return (
              <section key={key}>
                <div className="eyebrow" style={{ marginBottom: 'var(--sp-3)' }}>
                  <span>{label}</span>
                  <span className="mono faint">· {items.length}</span>
                </div>

                <div className="ledger">
                  {items.map((task) => {
                    const isOverdueItem = key === 'overdue';
                    const owner = resolveOwner(task, courses, categories);
                    const ownerBadgeText =
                      task.courseId && coursesById.get(task.courseId)?.code
                        ? coursesById.get(task.courseId)!.code
                        : owner.name;

                    return (
                      <div
                        key={task.id}
                        className="ledger__row"
                        style={{
                          borderLeft: isOverdueItem
                            ? '3px solid var(--red)'
                            : '3px solid transparent',
                          cursor: 'pointer',
                        }}
                        onClick={() => openEditTaskModal(task)}
                      >
                        {/* Sol Marjin: Son Tarih veya Durum */}
                        <div className="ledger__margin">
                          {formatDueDateLabel(task, isOverdueItem) || (
                            <span className="faint">—</span>
                          )}
                        </div>

                        {/* Sağ Gövde: Checkbox + Başlık + Not + Önem */}
                        <div className="ledger__body">
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 'var(--sp-3)',
                            }}
                          >
                            <label
                              className="check-hit"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                className="check"
                                checked={task.done}
                                onChange={() => toggleTask(task.id)}
                                aria-label={`Görevi tamamla: ${task.title}`}
                              />
                            </label>

                            <div className="grow" style={{ minWidth: 0 }}>
                              <div className="cluster" style={{ gap: 'var(--sp-2)' }}>
                                <span
                                  style={{
                                    fontWeight: 600,
                                    fontSize: 'var(--fs-2)',
                                    textDecoration: task.done ? 'line-through' : 'none',
                                    color: task.done ? 'var(--ink-3)' : 'var(--ink)',
                                  }}
                                >
                                  {task.title}
                                </span>
                                {ownerBadgeText && (
                                  <span
                                    className="tag"
                                    style={{
                                      borderLeft: `3px solid ${owner.color || 'var(--ink)'}`,
                                      borderColor: owner.color || 'var(--ink)',
                                      color: 'var(--ink)',
                                    }}
                                  >
                                    {ownerBadgeText}
                                  </span>
                                )}
                              </div>
                              {task.notes && (
                                <div className="caption muted truncate" style={{ marginTop: '2px' }}>
                                  {task.notes}
                                </div>
                              )}
                            </div>

                            <PriorityIndicator priority={task.priority} showLabel />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* GÖREV EKLE / DÜZENLE MODALI (SheetModal) */}
      <SheetModal
        isOpen={isModalOpen}
        title={editingTask ? STRINGS.tasks.editTask : STRINGS.tasks.newTask}
        onClose={() => setIsModalOpen(false)}
      >
        <form onSubmit={handleSaveTask} className="stack" style={{ gap: 'var(--sp-4)' }}>
          <div className="field">
            <label className="field__label">{STRINGS.tasks.taskTitle}</label>
            <input
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.tasks.ownerSelectLabel}</label>
            <select
              className="select"
              value={taskOwnerKey}
              onChange={(e) => setTaskOwnerKey(e.target.value)}
            >
              <option value="">{STRINGS.tasks.ownerNone}</option>
              {courses.length > 0 && (
                <optgroup label={STRINGS.tasks.coursesGroup}>
                  {courses.map((c) => (
                    <option key={c.id} value={`course:${c.id}`}>
                      {c.code ? `${c.name} (${c.code})` : c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {categories.length > 0 && (
                <optgroup label={STRINGS.tasks.categoriesGroup}>
                  {categories.map((cat) => (
                    <option key={cat.id} value={`category:${cat.id}`}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.tasks.priority}</label>
            <div className="seg" role="radiogroup" aria-label="Önem Derecesi">
              <label className="seg__opt" data-status="cancelled">
                <input
                  type="radio"
                  name="task-prio"
                  checked={priority === 'low'}
                  onChange={() => setPriority('low')}
                />
                <span>{STRINGS.tasks.priorityLow}</span>
              </label>
              <label className="seg__opt">
                <input
                  type="radio"
                  name="task-prio"
                  checked={priority === 'medium'}
                  onChange={() => setPriority('medium')}
                />
                <span>{STRINGS.tasks.priorityMedium}</span>
              </label>
              <label className="seg__opt" data-status="excused">
                <input
                  type="radio"
                  name="task-prio"
                  checked={priority === 'high'}
                  onChange={() => setPriority('high')}
                />
                <span>{STRINGS.tasks.priorityHigh}</span>
              </label>
              <label className="seg__opt" data-status="absent">
                <input
                  type="radio"
                  name="task-prio"
                  checked={priority === 'urgent'}
                  onChange={() => setPriority('urgent')}
                />
                <span>{STRINGS.tasks.priorityUrgent}</span>
              </label>
            </div>
          </div>

          <div className="field">
            <label className="field__label">{STRINGS.tasks.dueDate}</label>
            <input
              type="date"
              className="input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          {dueDate && (
            <div className="stack" style={{ gap: 'var(--sp-2)' }}>
              <label className="row" style={{ gap: 'var(--sp-2)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="check"
                  checked={hasTime}
                  onChange={(e) => setHasTime(e.target.checked)}
                />
                <span style={{ fontSize: 'var(--fs-1)', fontWeight: 600 }}>
                  {STRINGS.tasks.hasTime}
                </span>
              </label>

              {hasTime && (
                <div className="field">
                  <label className="field__label">{STRINGS.tasks.dueTime}</label>
                  <input
                    type="time"
                    className="input"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          <div className="field">
            <label className="field__label">{STRINGS.tasks.notes}</label>
            <textarea
              className="textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              marginTop: 'var(--sp-4)',
              borderTop: 'var(--bw) solid var(--rule)',
              paddingTop: 'var(--sp-4)',
            }}
          >
            {editingTask ? (
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => {
                  if (window.confirm(STRINGS.tasks.confirmDeleteTask)) {
                    deleteTask(editingTask.id);
                    setIsModalOpen(false);
                  }
                }}
              >
                {STRINGS.tasks.deleteTask}
              </button>
            ) : (
              <div />
            )}

            <div className="row" style={{ gap: 'var(--sp-2)' }}>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setIsModalOpen(false)}
              >
                {STRINGS.common.cancel}
              </button>
              <button type="submit" className="btn btn--sm">
                {STRINGS.common.save}
              </button>
            </div>
          </div>
        </form>
      </SheetModal>
    </div>
  );
};
