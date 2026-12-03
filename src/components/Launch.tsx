import { useEffect, useState } from 'react';
import { LibraryJournal } from '@/components/Covers';

/** For the first 300 ms of a start only the desk shows; a quicker start goes straight to the Library. */
const WAIT_MS = 300;
/** Once loaded, the launch screen fades out over the Library. */
const OUT_MS = 250;

/**
 * Starting the app (design canvas, "Starting the app", approved 3 December 2026), on every cold start. For the first
 * 300 ms only the desk shows, and if the notebooks are loaded by then the Library comes straight in. Otherwise the
 * journal's cover fades in at the middle of the desk (200 ms) and breathes, 100% to 103% and a touch brighter and back
 * every 1.6 s, until they are loaded; then it fades out over the Library (250 ms). With Reduce Motion on the cover
 * stays still. Nothing inside a notebook shows a loading animation: everything loads once, here.
 */
export default function Launch({ loading }: { loading: boolean }) {
  const [phase, setPhase] = useState<'wait' | 'show' | 'out' | 'gone'>(loading ? 'wait' : 'gone');

  useEffect(() => {
    if (!loading) {
      setPhase((p) => (p === 'show' ? 'out' : p === 'out' ? p : 'gone'));
      return;
    }
    setPhase((p) => (p === 'show' ? p : 'wait'));
    const t = setTimeout(() => setPhase((p) => (p === 'wait' ? 'show' : p)), WAIT_MS);
    return () => clearTimeout(t);
  }, [loading]);

  useEffect(() => {
    if (phase !== 'out') return;
    const t = setTimeout(() => setPhase('gone'), OUT_MS);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div className={'launch' + (phase === 'out' ? ' out' : '')} role="status">
      <span className="sr-only">Opening your notebooks</span>
      {phase !== 'wait' && (
        <span className="launch-size" aria-hidden="true">
          <span className="book launch-book">
            <LibraryJournal />
          </span>
        </span>
      )}
    </div>
  );
}
