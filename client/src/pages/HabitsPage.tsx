import React, { useEffect, useState } from 'react';
import { habitsAPI } from '../api/services';
import Field from '../components/Field';
import Modal from '../components/Modal';
import { HabitTypeIcon, IconPlus, IconCheck, IconTrash, IconFlame } from '../components/Icons';
import { notify, notifyError } from '../utils/notify';

const TYPES = { dsa: 'DSA', project: 'Project', learning: 'Learning', other: 'Other' };

function HabitModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ title: '', type: 'dsa', recurrence: 'daily', githubLinked: false });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await habitsAPI.create(form);
      await onSaved();
      onClose();
    } catch (err) {
      notifyError(err);
      setLoading(false);
    }
  };

  return (
    <Modal title="New habit" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex-col gap-16">
        <Field label="Title">
          <input className="form-input" placeholder="Solve 2 DSA problems" maxLength={120} required autoFocus
            value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <div className="grid-2">
          <Field label="Type">
            <select className="form-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {Object.entries(TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="How often">
            <select className="form-select" value={form.recurrence} onChange={(e) => setForm({ ...form, recurrence: e.target.value })}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </Field>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={form.githubLinked} onChange={(e) => setForm({ ...form, githubLinked: e.target.checked })} />
          Count my GitHub commits towards this habit
        </label>
        <div className="flex gap-12">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary grow" disabled={loading}>{loading ? 'Creating...' : 'Create habit'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function HabitsPage() {
  const [habits, setHabits] = useState<any[] | null>(null);
  const [showModal, setShowModal] = useState(false);

  const load = () => habitsAPI.getAll().then((r) => setHabits(r.data.habits));
  useEffect(() => { load().catch(notifyError); }, []);

  const handleLog = async (habit: any) => {
    try {
      const { streak } = (await habitsAPI.log(habit._id)).data;
      setHabits((prev) => prev!.map((h) => (h._id === habit._id ? { ...h, currentStreak: streak, loggedToday: true } : h)));
      notify(`Logged. That's ${streak} ${habit.recurrence === 'weekly' ? 'week' : 'day'}${streak === 1 ? '' : 's'} in a row.`);
    } catch (err) { notifyError(err); }
  };

  const handleDelete = async (habit: any) => {
    if (!confirm(`Remove "${habit.title}"? Its past days stay in your activity.`)) return;
    try {
      await habitsAPI.remove(habit._id);
      setHabits((prev) => prev!.filter((h) => h._id !== habit._id));
    } catch (err) { notifyError(err); }
  };

  if (!habits) return <div className="loading-screen"><div className="loader" /></div>;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Habits</h1>
          <p className="page-subtitle">Build consistency, one day at a time</p>
        </div>
        <button id="create-habit-btn" className="btn btn-primary" onClick={() => setShowModal(true)}>
          <IconPlus size={16} /> New habit
        </button>
      </div>

      {habits.length === 0 ? (
        <div className="empty-state">
          <IconFlame size={48} color="var(--text-muted)" />
          <div className="empty-state-text">No habits yet. Create your first one.</div>
        </div>
      ) : (
        <div className="flex-col gap-12">
          {habits.map((habit) => (
            <div key={habit._id} className="habit-card">
              <div className="flex gap-16 grow" style={{ alignItems: 'center' }}>
                <div className="stat-icon lg"><HabitTypeIcon type={habit.type} size={22} /></div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{habit.title}</div>
                  <div className="text-xs text-muted">
                    {habit.recurrence === 'weekly' ? 'Weekly' : 'Daily'} · {TYPES[habit.type as keyof typeof TYPES]} · Best {habit.longestStreak}
                    {habit.githubLinked && <span className="text-accent"> · GitHub</span>}
                  </div>
                </div>
              </div>
              <div className="flex gap-12" style={{ alignItems: 'center' }}>
                <div className="habit-streak" title="Current streak"><IconFlame size={18} color="var(--warning)" /> {habit.currentStreak}</div>
                <button id={`log-habit-${habit._id}`} className="btn btn-success btn-sm" disabled={habit.loggedToday} onClick={() => handleLog(habit)}>
                  <IconCheck size={14} /> {habit.loggedToday ? 'Done today' : 'Log'}
                </button>
                <button className="btn btn-danger btn-icon btn-sm" onClick={() => handleDelete(habit)} aria-label={`Remove ${habit.title}`}>
                  <IconTrash size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && <HabitModal onClose={() => setShowModal(false)} onSaved={load} />}
    </div>
  );
}
