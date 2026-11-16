import type { ReactNode } from 'react';
import { ChevronLeft } from './Icons';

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
