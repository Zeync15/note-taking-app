import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { LibraryGoals, LibraryJournal, LibraryPad, LibraryPie } from '@/components/Covers';
import { SettingsMenu } from '@/components/SettingsMenu';
import { shelfRects } from '@/lib/viewport';

export default function Library() {
  const navigate = useNavigate();
  const back = (useLocation().state as { back?: 'journal' | 'pad' } | null)?.back;

  // Remember where the notebook sits so its screen can grow it from here (and shrink it back).
  const open = (e: MouseEvent<HTMLButtonElement>, which: 'journal' | 'pad', to: string) => {
    const el = e.currentTarget.querySelector(which === 'journal' ? '.cover' : '.pn.top');
    shelfRects[which] = el?.getBoundingClientRect();
    navigate(to, { state: { animate: true } });
  };

  // A grid made for four notebooks: one row of four sideways, two by two upright.
  return (
    <section className={'view library' + (back ? ' enter from-' + back : '')} aria-label="Notebooks">
      <div className="lib-head">
        <h1>Notebooks</h1>
        <SettingsMenu />
      </div>
      <div className="shelf">
        <div className="shelf-grid">
          <button className="book book-journal" type="button" aria-label="Open Daily journal" onClick={(e) => open(e, 'journal', '/journal')}>
            <LibraryJournal />
            <span className="cap">Daily journal</span>
          </button>
          <button className="book book-pad" type="button" aria-label="Open Weekly To Do" onClick={(e) => open(e, 'pad', '/todo')}>
            <LibraryPad />
            <span className="cap">Weekly To Do</span>
          </button>
          <button className="book book-overview" type="button" aria-label="Open Overview" onClick={() => navigate('/overview/week')}>
            <LibraryPie />
            <span className="cap">Overview</span>
          </button>
          <button className="book book-goals" type="button" aria-label="Open Long term goals" onClick={() => navigate('/goals')}>
            <LibraryGoals />
            <span className="cap">Long term goals</span>
          </button>
        </div>
      </div>
    </section>
  );
}
