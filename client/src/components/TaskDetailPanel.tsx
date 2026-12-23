import React, { useCallback, useEffect, useState, useRef } from 'react';
import { tasksAPI } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { notifyError } from '../utils/notify';
import { IconTrash, IconCheck } from '../components/Icons';

const STATUS_OPTIONS   = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'cancelled'];
const PRIORITY_OPTIONS = ['urgent', 'high', 'medium', 'low', 'no_priority'];

const PRIORITY_COLORS: Record<string, string> = {
  urgent: '#ef4444', high: '#f97316', medium: '#f59e0b',
  low: '#6b7280', no_priority: 'var(--text-muted)',
};

function formatAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const days  = Math.floor(hours / 24);
  if (days > 0)  return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (mins > 0)  return `${mins}m ago`;
  return 'just now';
}

interface TaskDetailPanelProps {
  taskId: string;
  onClose: () => void;
  onUpdate?: (task: any) => void;
  onDelete?: (taskId: string) => void;
}

export default function TaskDetailPanel({ taskId, onClose, onUpdate, onDelete }: TaskDetailPanelProps) {
  const { user } = useAuth();
  const [data, setData]       = useState<any>(null);
  const [comment, setComment] = useState('');
  const [subtask, setSubtask] = useState('');
  const [saving, setSaving]   = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => tasksAPI.get(taskId).then((r) => setData(r.data)), [taskId]);
  useEffect(() => {
    load().catch((err) => { notifyError(err); onClose(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClose is a new function on every render of the parent
  }, [load]);

  const update = async (patch: any) => {
    setSaving(true);
    try {
      const res = await tasksAPI.update(taskId, patch);
      onUpdate?.(res.data.task);
      await load(); // brings in the new history entry too
    } catch (err) { notifyError(err); }
    finally { setSaving(false); }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    try {
      const res = await tasksAPI.addComment(taskId, comment.trim());
      setData((prev: any) => ({ ...prev, comments: [...prev.comments, res.data.comment] }));
      setComment('');
    } catch (err) { notifyError(err); }
  };

  const deleteComment = async (commentId: string) => {
    try {
      await tasksAPI.deleteComment(taskId, commentId);
      setData((prev: any) => ({ ...prev, comments: prev.comments.filter((c: any) => c._id !== commentId) }));
    } catch (err) { notifyError(err); }
  };

  const deleteTask = async () => {
    if (!confirm('Delete this task?')) return;
    try {
      await tasksAPI.delete(taskId);
      onDelete?.(taskId);
      onClose();
    } catch (err) { notifyError(err); }
  };

  // Close on backdrop click
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', handler); document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  if (!data) return (
    <div className="task-panel-overlay">
      <div className="task-panel" ref={panelRef}>
        <div className="flex-center" style={{ height: 200 }}><div className="loader" /></div>
      </div>
    </div>
  );

  const { task, comments, activity } = data;
  const setSubtasks = (subtasks: any[]) => update({ subtasks });

  return (
    <div className="task-panel-overlay">
      <div className="task-panel slide-in" ref={panelRef}>
        {/* Header */}
        <div className="task-panel-header">
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕ Close</button>
          {saving && <span className="text-xs text-muted">Saving…</span>}
        </div>

        <div className="task-panel-body">
          {/* Title */}
          <input
            className="task-title-input"
            defaultValue={task.title}
            maxLength={255}
            aria-label="Title"
            onBlur={(e) => { if (e.target.value.trim() && e.target.value !== task.title) update({ title: e.target.value }); }}
          />

          {/* Description */}
          <textarea
            className="task-desc-input"
            aria-label="Description"
            maxLength={10000}
            placeholder="Add a description…"
            defaultValue={task.description}
            rows={4}
            onBlur={(e) => { if (e.target.value !== task.description) update({ description: e.target.value }); }}
          />

          {/* Metadata row */}
          <div className="task-meta-grid">
            <div className="task-meta-item">
              <span className="task-meta-label">Status</span>
              <select className="form-select task-meta-select"
                value={task.status} onChange={(e) => update({ status: e.target.value })}>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s.replace('_', ' ')}</option>
                ))}
              </select>
            </div>

            <div className="task-meta-item">
              <span className="task-meta-label">Priority</span>
              <select className="form-select task-meta-select"
                value={task.priority} onChange={(e) => update({ priority: e.target.value })}
                style={{ color: PRIORITY_COLORS[task.priority] }}>
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p.replace('_', ' ')}</option>
                ))}
              </select>
            </div>

            <div className="task-meta-item">
              <span className="task-meta-label">Due Date</span>
              <input type="date" className="form-input task-meta-date"
                value={task.dueDate ? task.dueDate.slice(0, 10) : ''}
                onChange={(e) => update({ dueDate: e.target.value || null })} />
            </div>

            <div className="task-meta-item">
              <span className="task-meta-label">Estimate</span>
              <select className="form-select task-meta-select"
                value={task.estimate} onChange={(e) => update({ estimate: Number(e.target.value) })}>
                {[0, 1, 2, 3, 5, 8, 13, 21].map((n) => (
                  <option key={n} value={n}>{n === 0 ? 'None' : `${n} pts`}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="task-section-title">Checklist</div>
          <div>
            {task.subtasks.map((s: any, i: number) => (
              <div key={i} className="flex-between">
                <label className="check-row" style={s.completed ? { textDecoration: 'line-through', color: 'var(--text-muted)' } : undefined}>
                  <input type="checkbox" checked={s.completed}
                    onChange={() => setSubtasks(task.subtasks.map((x: any, k: number) => (k === i ? { ...x, completed: !x.completed } : x)))} />
                  {s.title}
                </label>
                <button className="btn btn-icon text-muted" style={{ background: 'none' }} aria-label={`Remove ${s.title}`}
                  onClick={() => setSubtasks(task.subtasks.filter((_: any, k: number) => k !== i))}>
                  <IconTrash size={12} />
                </button>
              </div>
            ))}
            <form onSubmit={(e) => { e.preventDefault(); if (subtask.trim()) { setSubtasks([...task.subtasks, { title: subtask.trim(), completed: false }]); setSubtask(''); } }}>
              <input className="form-input" placeholder="Add an item" aria-label="Add a checklist item" maxLength={255} value={subtask} onChange={(e) => setSubtask(e.target.value)} />
            </form>
          </div>

          {/* Activity + Comments */}
          <div className="task-section-title">Activity</div>

          <div className="task-activity">
            {activity.map((a: any) => (
              <div key={a._id} className="activity-item">
                <div className="activity-dot" />
                <div className="activity-content">
                  <span className="text-sm">{a.metadata?.message}</span>
                  <span className="text-xs text-muted"> · {formatAgo(a.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="task-section-title">Comments</div>

          <div className="flex-col gap-12" style={{ marginBottom: 16 }}>
            {comments.map((c: any) => (
              <div key={c._id} className="comment-item">
                <div className="comment-avatar">{c.userId?.name?.[0]?.toUpperCase() || 'U'}</div>
                <div className="comment-body">
                  <div className="flex-between">
                    <span className="text-sm fw-600">{c.userId?.name || 'User'}</span>
                    <div className="flex gap-8" style={{ alignItems: 'center' }}>
                      <span className="text-xs text-muted">{formatAgo(c.createdAt)}</span>
                      {c.userId?._id === user?._id && (
                        <button className="btn btn-danger btn-icon" style={{ padding: '2px 4px' }}
                          onClick={() => deleteComment(c._id)}>
                          <IconTrash size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-sm" style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{c.content}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Add comment */}
          <form onSubmit={submitComment} className="flex gap-8">
            <input className="form-input" style={{ flex: 1 }} placeholder="Write a comment…"
              value={comment} onChange={(e) => setComment(e.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm" aria-label="Send comment">
              <IconCheck size={14} />
            </button>
          </form>

          {/* Delete task */}
          <div style={{ marginTop: 32, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)', width: '100%' }}
              onClick={deleteTask}>
              <IconTrash size={14} /> Delete task
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
