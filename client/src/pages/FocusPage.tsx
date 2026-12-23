import { useCallback, useEffect, useState } from 'react';
import { focusAPI, habitsAPI } from '../api/services';
import { IconPlay, IconStop, IconReset } from '../components/Icons';
import { notify, notifyError } from '../utils/notify';

interface Running { id: string; endsAt: number; minutes: number }

// Kept across reloads, and the end time rather than a tick count: browsers slow
// timers in background tabs, so counting ticks would run long.
const KEY = 'dt_focus';
const restore = (): Running | null => {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
};

const formatTime = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const RADIUS = 90;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function FocusPage() {
  const [duration, setDuration] = useState(25);
  const [running, setRunning] = useState<Running | null>(restore);
  const [now, setNow] = useState(() => Date.now());
  const [habits, setHabits] = useState<any[]>([]);
  const [habitId, setHabitId] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);

  const loadHistory = useCallback(async () => {
    const [histRes, statsRes] = await Promise.all([focusAPI.getHistory(), focusAPI.getStats()]);
    setHistory(histRes.data.sessions.filter((s: any) => s.completed).slice(0, 10));
    setStats(statsRes.data.stats);
  }, []);

  useEffect(() => {
    habitsAPI.getAll().then((r) => setHabits(r.data.habits)).catch(notifyError);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- set only once the requests return
    loadHistory().catch(notifyError);
  }, [loadHistory]);

  const clear = () => { localStorage.removeItem(KEY); setRunning(null); };

  const finish = useCallback(async (session: Running) => {
    clear();
    try {
      await focusAPI.end(session.id);
      await loadHistory();
    } catch (err) { notifyError(err); }
  }, [loadHistory]);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= running.endsAt) {
        notify('Focus session complete');
        finish(running);
      }
    };
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [running, finish]);

  const start = async () => {
    try {
      const { session } = (await focusAPI.start({ duration, habitId: habitId || undefined })).data;
      const next = { id: session._id, endsAt: Date.now() + duration * 60_000, minutes: duration };
      localStorage.setItem(KEY, JSON.stringify(next));
      setNow(Date.now());
      setRunning(next);
    } catch (err) { notifyError(err); }
  };

  const discard = async () => {
    const session = running!;
    clear();
    await focusAPI.remove(session.id).catch(notifyError);
  };

  const left = running ? Math.max(0, Math.ceil((running.endsAt - now) / 1000)) : duration * 60;
  const progress = running ? 1 - left / (running.minutes * 60) : 0;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Focus</h1>
          <p className="page-subtitle">Pomodoro timer for deep work</p>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card flex-col gap-24" style={{ padding: 40, alignItems: 'center' }}>
          <div style={{ position: 'relative', width: 220, height: 220 }}>
            <svg width="220" height="220" viewBox="0 0 220 220" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="110" cy="110" r={RADIUS} stroke="var(--border)" strokeWidth="10" fill="none" />
              <circle cx="110" cy="110" r={RADIUS} stroke="url(#timerGrad)" strokeWidth="10" fill="none" strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE * (1 - progress)} style={{ transition: 'stroke-dashoffset 0.5s linear' }} />
              <defs>
                <linearGradient id="timerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6c63ff" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
            </svg>
            <div className="timer-face">
              <span className="timer-display" role="timer">{formatTime(left)}</span>
              <span className="text-xs text-muted">{running ? 'Focus in progress' : 'Ready to focus'}</span>
            </div>
          </div>

          {!running && (
            <div className="flex-col gap-12 w-full">
              <label className="form-group">
                <span className="form-label">Length</span>
                <select className="form-select" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                  {[15, 25, 30, 45, 60, 90].map((d) => <option key={d} value={d}>{d} minutes</option>)}
                </select>
              </label>
              <label className="form-group">
                <span className="form-label">Habit (optional)</span>
                <select className="form-select" value={habitId} onChange={(e) => setHabitId(e.target.value)}>
                  <option value="">None</option>
                  {habits.map((h) => <option key={h._id} value={h._id}>{h.title}</option>)}
                </select>
              </label>
            </div>
          )}

          <div className="flex gap-12">
            {!running ? (
              <button id="start-focus-btn" className="btn btn-primary" onClick={start}><IconPlay size={16} /> Start</button>
            ) : (
              <>
                <button id="end-focus-btn" className="btn btn-success" onClick={() => finish(running)}><IconStop size={16} /> Finish now</button>
                <button className="btn btn-ghost" onClick={discard}><IconReset size={16} /> Discard</button>
              </>
            )}
          </div>
        </div>

        <div className="flex-col gap-16">
          {stats && (
            <div className="grid-2">
              {[['Last 7 days', stats.weekly], ['Last 30 days', stats.monthly]].map(([label, s]) => (
                <div className="card" key={label}>
                  <div className="card-title">{label}</div>
                  <div className="card-value">{s.totalMinutes}<span className="text-muted" style={{ fontSize: 16 }}> min</span></div>
                  <div className="text-xs text-muted">{s.sessionCount} sessions</div>
                </div>
              ))}
            </div>
          )}
          <div className="card">
            <div className="card-title mb-16">Recent sessions</div>
            {history.length === 0 && <div className="text-muted text-sm text-center">No sessions yet</div>}
            {history.map((s) => (
              <div key={s._id} className="list-row">
                <span><strong>{s.actualMinutes} min</strong>{s.habitId && <span className="text-muted"> · {s.habitId.title}</span>}</span>
                <span className="text-muted">{new Date(s.sessionDate).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
