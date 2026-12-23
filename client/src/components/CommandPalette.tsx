import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { tasksAPI } from '../api/services';
import { notifyError } from '../utils/notify';

interface CommandPaletteProps {
  onClose: () => void;
}

const QUICK_ACTIONS = [
  { label: 'Dashboard',    path: '/dashboard',   icon: '⬡' },
  { label: 'All projects', path: '/projects',    icon: '▤' },
  { label: 'Habits',       path: '/habits',      icon: '◎' },
  { label: 'Focus',        path: '/focus',       icon: '◷' },
  { label: 'Applications', path: '/internships', icon: '◆' },
  { label: 'GitHub',       path: '/github',      icon: '◉' },
  { label: 'Settings',     path: '/settings',    icon: '◈' },
];

const boardOf = (task: any) => `/projects/${task.projectId?._id || task.projectId}/board`;

export default function CommandPalette({ onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => { inputRef.current?.focus(); }, []);

  const searching = query.trim().length >= 2;
  const paths = searching ? results.map(boardOf) : QUICK_ACTIONS.map((a) => a.path);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await tasksAPI.search(query.trim());
        setResults(res.data.results || []);
        setSelected(0);
      } catch (err) { notifyError(err); }
      finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape')    { onClose(); return; }
    if (e.key === 'ArrowDown') { setSelected((s) => Math.min(s + 1, paths.length - 1)); e.preventDefault(); }
    if (e.key === 'ArrowUp')   { setSelected((s) => Math.max(s - 1, 0)); e.preventDefault(); }
    if (e.key === 'Enter' && paths[selected]) {
      navigate(paths[selected]);
      onClose();
    }
  };

  return (
    <div className="palette-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette">
        <div className="palette-search">
          <span className="palette-icon">⌕</span>
          <input
            ref={inputRef}
            className="palette-input"
            placeholder="Search tasks, navigate…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelected(0); }}
            onKeyDown={handleKeyDown}
          />
          {loading && <div className="loader" style={{ width: 16, height: 16 }} />}
          <span className="palette-esc" onClick={onClose}>ESC</span>
        </div>

        <div className="palette-body">
          {searching ? (
            results.length > 0 ? (
              <>
                <div className="palette-section-label">Tasks</div>
                {results.map((task, i) => (
                  <div key={task._id}
                    className={`palette-item ${i === selected ? 'selected' : ''}`}
                    onClick={() => {
                      navigate(boardOf(task));
                      onClose();
                    }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 11, padding: '1px 6px', borderRadius: 4, background: 'var(--accent-glow)', color: 'var(--accent-light)', fontFamily: 'monospace' }}>
                        {task.status?.replace('_', ' ')}
                      </span>
                      <span style={{ flex: 1, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {task.title}
                      </span>
                    </div>
                    {task.projectId?.name && (
                      <span className="text-xs text-muted">{task.projectId.name}</span>
                    )}
                  </div>
                ))}
              </>
            ) : (
              <div className="palette-empty">No tasks found for "{query}"</div>
            )
          ) : (
            <>
              <div className="palette-section-label">Quick Navigation</div>
              {QUICK_ACTIONS.map((a, i) => (
                <div key={a.path} className={`palette-item ${i === selected ? 'selected' : ''}`}
                  onClick={() => { navigate(a.path); onClose(); }}>
                  <span style={{ fontSize: 16, width: 20, textAlign: 'center' }}>{a.icon}</span>
                  <span style={{ fontSize: 14 }}>{a.label}</span>
                  <span className="text-xs text-muted" style={{ marginLeft: 'auto' }}>{a.path}</span>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="palette-footer">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>ESC close</span>
        </div>
      </div>
    </div>
  );
}
