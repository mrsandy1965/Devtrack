import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  DndContext, closestCorners, KeyboardSensor, PointerSensor, useDroppable, useSensor, useSensors, DragOverlay, DragStartEvent, DragEndEvent
} from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { projectsAPI, tasksAPI } from '../api/services';
import { IconPlus } from '../components/Icons';
import TaskDetailPanel from '../components/TaskDetailPanel';
import { isPast, showDay } from '../utils/dates';
import { notifyError } from '../utils/notify';

// ── Priority config ────────────────────────────────────────────────────────────
const PRIORITY_COLOR: Record<string, string> = {
  urgent:      'var(--priority-urgent)',
  high:        'var(--priority-high)',
  medium:      'var(--priority-medium)',
  low:         'var(--priority-low)',
  no_priority: 'var(--text-muted)',
};

const STATUS_CONFIG: Record<string, any> = {
  backlog:    { label: 'Backlog',     color: 'var(--status-backlog)'  },
  todo:       { label: 'Todo',        color: 'var(--status-todo)'     },
  in_progress:{ label: 'In Progress', color: 'var(--status-in-progress)' },
  in_review:  { label: 'In Review',   color: 'var(--status-in-review)'},
  done:       { label: 'Done',        color: 'var(--status-done)'     },
  cancelled:  { label: 'Cancelled',   color: 'var(--text-muted)'      },
};

const COLUMNS = ['backlog', 'todo', 'in_progress', 'in_review', 'done'];

// ── Task Card ──────────────────────────────────────────────────────────────────
function PriorityIcon({ priority, size = 14 }: { priority: string; size?: number }) {
  const color = PRIORITY_COLOR[priority] || PRIORITY_COLOR.no_priority;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color} role="img" aria-label={priority.replace('_', ' ')}>
      {priority === 'urgent'      && <path d="M8 1a1 1 0 0 1 1 1v6a1 1 0 0 1-2 0V2a1 1 0 0 1 1-1zm0 10a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/>}
      {priority === 'high'        && <path d="M2 12l6-8 6 8H2z"/>}
      {priority === 'medium'      && <rect x="2" y="6" width="12" height="4" rx="1"/>}
      {priority === 'low'         && <path d="M2 4l6 8 6-8H2z"/>}
      {priority === 'no_priority' && <circle cx="8" cy="8" r="3" fill="none" stroke={color} strokeWidth="2"/>}
    </svg>
  );
}

function TaskCard({ task, onClick, isDragging }: { task: any; onClick: (task: any) => void; isDragging: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: task._id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const isOverdue = task.dueDate && isPast(task.dueDate) && task.status !== 'done';

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}
      className="task-card" onClick={() => onClick(task)}>
      {/* Labels */}
      {task.labels?.length > 0 && (
        <div className="flex gap-4" style={{ marginBottom: 6 }}>
          {task.labels.map((l: any, i: number) => (
            <span key={i} style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: l.color + '33', color: l.color, fontWeight: 600, letterSpacing: 0.3 }}>
              {l.name}
            </span>
          ))}
        </div>
      )}

      {/* Title */}
      <div style={{ fontWeight: 500, fontSize: 13, lineHeight: 1.4, marginBottom: 8, color: task.status === 'done' ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration: task.status === 'done' ? 'line-through' : 'none' }}>
        {task.title}
      </div>

      {/* Footer */}
      <div className="flex-between" style={{ alignItems: 'center', marginTop: 'auto' }}>
        <div className="flex gap-8" style={{ alignItems: 'center' }}>
          <PriorityIcon priority={task.priority} />
          {task.estimate > 0 && (
            <span style={{ fontSize: 10, color: 'var(--text-muted)', background: 'var(--bg-secondary)', padding: '1px 5px', borderRadius: 4 }}>
              {task.estimate}pt
            </span>
          )}
        </div>
        {task.dueDate && (
          <span style={{ fontSize: 10, color: isOverdue ? 'var(--danger)' : 'var(--text-muted)' }}>
            {showDay(task.dueDate)}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Quick Add ──────────────────────────────────────────────────────────────────
function QuickAdd({ projectId, status, onAdd }: { projectId: string; status: string; onAdd: (task: any) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const res = await tasksAPI.create(projectId, { title: title.trim(), status });
      onAdd(res.data.task);
      setTitle('');
      setOpen(false);
    } catch (err) { notifyError(err); }
  };

  if (!open) return (
    <button className="quick-add-btn" onClick={() => setOpen(true)}>
      <IconPlus size={13} color="var(--text-muted)" />
      <span>Add task</span>
    </button>
  );

  return (
    <form onSubmit={handleSubmit} className="quick-add-form">
      <input autoFocus className="form-input" style={{ fontSize: 13, padding: '6px 10px' }}
        placeholder="Task title…" value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }} />
      <div className="flex gap-6 mt-6">
        <button type="submit" className="btn btn-primary btn-sm" style={{ flex: 1 }}>Add</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

// ── Board Column ───────────────────────────────────────────────────────────────
function BoardColumn({ status, tasks, projectId, onTaskClick, activeId, onAdd }: any) {
  const config = STATUS_CONFIG[status];
  const taskIds = tasks.map((t: any) => t._id);
  // Makes the column itself a target, so a card can land in an empty one
  const { setNodeRef } = useDroppable({ id: status });

  return (
    <div className="board-column">
      <div className="board-column-header">
        <div className="flex gap-8" style={{ alignItems: 'center' }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: config.color, flexShrink: 0 }} />
          <span style={{ fontWeight: 600, fontSize: 13 }}>{config.label}</span>
          <span className="board-column-count">{tasks.length}</span>
        </div>
      </div>

      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div className="board-column-body" ref={setNodeRef}>
          {tasks.map((task: any) => (
            <TaskCard
              key={task._id}
              task={task}
              onClick={onTaskClick}
              isDragging={activeId === task._id}
            />
          ))}
          <QuickAdd projectId={projectId} status={status} onAdd={onAdd} />
        </div>
      </SortableContext>
    </div>
  );
}

// ── Board Page ─────────────────────────────────────────────────────────────────
export default function BoardPage() {
  const { id: projectId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<any>(null);
  const [board, setBoard] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<any>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const loadBoard = useCallback(async () => {
    if (!projectId) return;
    const [projRes, boardRes] = await Promise.all([
      projectsAPI.get(projectId),
      projectsAPI.getBoard(projectId),
    ]);
    setProject(projRes.data.project);
    setBoard(boardRes.data.board);
  }, [projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- set only once the requests return
    loadBoard().catch(notifyError).finally(() => setLoading(false));
  }, [loadBoard]);

  const handleDragStart = ({ active }: DragStartEvent) => setActiveId(active.id as string);

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    if (!over || active.id === over.id) return;

    const columnOf = (id: unknown) => Object.keys(board).find((col) => col === id || board[col].some((t) => t._id === id));
    const from = columnOf(active.id);
    const to = columnOf(over.id);
    if (!from || !to) return;

    const fromIndex = board[from].findIndex((t) => t._id === active.id);
    const task = { ...board[from][fromIndex], status: to };
    const target = board[to].filter((t) => t._id !== active.id);
    const overIndex = board[to].findIndex((t) => t._id === over.id);
    target.splice(overIndex < 0 ? target.length : overIndex, 0, task);

    const previous = board;
    setBoard({ ...board, [from]: board[from].filter((t) => t._id !== active.id), [to]: target });
    try {
      if (from !== to) await tasksAPI.update(task._id, { status: to });
      await tasksAPI.reorder(target.map((t, orderIndex) => ({ id: t._id, orderIndex, status: to })));
    } catch (err) {
      setBoard(previous);
      notifyError(err);
    }
  };

  const handleTaskAdded = (task: any) => {
    setBoard((prev) => ({
      ...prev,
      [task.status]: [...(prev[task.status] || []), task],
    }));
  };

  /** Swaps the task in place, or moves it to the end of its new column. */
  const handleTaskUpdated = (updated: any) => setBoard((prev) => {
    if (prev[updated.status]?.some((t) => t._id === updated._id)) {
      return { ...prev, [updated.status]: prev[updated.status].map((t) => (t._id === updated._id ? updated : t)) };
    }
    const next = Object.fromEntries(Object.entries(prev).map(([col, tasks]) => [col, tasks.filter((t) => t._id !== updated._id)]));
    return { ...next, [updated.status]: [...(next[updated.status] || []), updated] };
  });

  const handleTaskDeleted = (id: string) => setBoard((prev) =>
    Object.fromEntries(Object.entries(prev).map(([col, tasks]) => [col, tasks.filter((t) => t._id !== id)])));

  if (loading) return <div className="loading-screen"><div className="loader" /></div>;
  if (!project) return <div className="empty-state">This project isn't here any more.</div>;

  const activeTask = Object.values(board).flat().find((t) => t._id === activeId);

  return (
    <div className="fade-in board-page">
      {/* Header */}
      <div className="page-header" style={{ flexShrink: 0 }}>
        <div className="flex gap-12" style={{ alignItems: 'center' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')}>
            ← Projects
          </button>
          <span style={{ color: 'var(--border)', fontSize: 18 }}>|</span>
          <h1 className="page-title" style={{ margin: 0, fontSize: 18 }}>{project?.name}</h1>
        </div>
        <div className="flex gap-8">
          <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/projects/${projectId}/issues`)}>
            List View
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/projects/${projectId}/cycles`)}>
            Cycles
          </button>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="board-container">
        <DndContext sensors={sensors} collisionDetection={closestCorners}
          onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {COLUMNS.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              tasks={board[status] || []}
              projectId={projectId}
              onTaskClick={setSelectedTask}
              activeId={activeId}
              onAdd={handleTaskAdded}
            />
          ))}
          <DragOverlay>
            {activeTask && <TaskCard task={activeTask} onClick={() => {}} isDragging={false} />}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Task Detail Panel */}
      {selectedTask && (
        <TaskDetailPanel
          taskId={selectedTask._id}
          onClose={() => setSelectedTask(null)}
          onUpdate={handleTaskUpdated}
          onDelete={handleTaskDeleted}
        />
      )}
    </div>
  );
}
