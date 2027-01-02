import { useEffect } from 'react';

export function useEscapeToClose(open: boolean, onClose: () => void, disabled = false): void {
  useEffect(() => {
    if (!open || disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, disabled]);
}
