import { useEffect, useRef } from 'react';

/**
 * Desk keyboard affordance: pressing "/" focuses the page's search field,
 * unless the user is already typing somewhere. Attach the returned ref via
 * TextField's inputRef.
 */
export default function useSlashFocus() {
  const ref = useRef(null);
  useEffect(() => {
    function onKey(e) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) return;
      e.preventDefault();
      ref.current?.focus();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return ref;
}
