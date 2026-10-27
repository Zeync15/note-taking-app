import type { ReactNode } from 'react';
import { useSaveStatus } from '@/lib/save';
import { Check, ChevronLeft } from './Icons';

export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="bar-back" type="button" onClick={onClick}>
      <ChevronLeft />
      {label}
    </button>
  );
}

export function TopBar({ back, title, subtitle, actions, center }: { back: ReactNode; title: string; subtitle?: string; actions?: ReactNode; center?: boolean }) {
  return (
    <header className={'bar' + (center ? ' bar-center' : '')}>
      <div className="bar-left">{back}</div>
      <div className="bar-title">
        <strong>{title}</strong>
        {subtitle && <span>{subtitle}</span>}
      </div>
      <div className="bar-actions">{actions}</div>
    </header>
  );
}

/** "Saved ✓" that appears briefly after a save, or a quiet warning if one failed. */
export function SavedIndicator() {
  const status = useSaveStatus();
  const text = status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : status === 'error' ? 'Offline, will retry' : '';
  return (
    <span className={'saved' + (status === 'idle' ? ' hide' : '') + (status === 'error' ? ' err' : '')} role="status" aria-live="polite">
      {status === 'saved' && <Check size={16} />}
      {text}
    </span>
  );
}
