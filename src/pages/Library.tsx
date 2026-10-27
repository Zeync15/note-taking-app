import { useNavigate } from 'react-router';
import { LibraryJournal, LibraryPad } from '@/components/Covers';
import { SettingsMenu } from '@/components/SettingsMenu';

export default function Library() {
  const navigate = useNavigate();
  return (
    <section className="view" aria-label="Notebooks">
      <div className="lib-head">
        <h1>Notebooks</h1>
        <SettingsMenu />
      </div>
      <div className="shelf">
        <button className="book" type="button" aria-label="Open Daily journal" onClick={() => navigate('/journal', { state: { animate: true } })}>
          <LibraryJournal />
          <span className="cap">
            <strong>Daily journal</strong>
            <span>Opens to today</span>
          </span>
        </button>
        <button className="book" type="button" aria-label="Open Weekly To Do" onClick={() => navigate('/todo')}>
          <LibraryPad />
          <span className="cap">
            <strong>Weekly To Do</strong>
            <span>Opens to this week</span>
          </span>
        </button>
      </div>
    </section>
  );
}
