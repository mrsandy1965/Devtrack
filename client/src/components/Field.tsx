import { ReactNode } from 'react';

/** Wrapping the control in its label ties the two together for screen readers and clicks. */
export default function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="form-group">
      <span className="form-label">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}
