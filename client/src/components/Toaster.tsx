import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Notice } from '../utils/notify';

export default function Toaster() {
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    let timer: number;
    const show = (e: Event) => {
      const detail = (e as CustomEvent<Notice>).detail;
      setNotice(detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => setNotice(null), detail.upgrade ? 8000 : 4000);
    };
    window.addEventListener('devtrack:notice', show);
    return () => { window.removeEventListener('devtrack:notice', show); clearTimeout(timer); };
  }, []);

  return (
    <div role="status" aria-live="polite">
      {notice && (
        <div className="toast">
          {notice.message}
          {notice.upgrade && <Link to="/settings" className="btn btn-primary btn-sm mt-8" onClick={() => setNotice(null)}>See Pro</Link>}
        </div>
      )}
    </div>
  );
}
