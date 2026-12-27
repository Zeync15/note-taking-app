import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as api from '@/lib/api';
import { photoSrc, recipes } from '@/lib/stores';
import type { PhotoResult, Recipe } from '@/lib/types';
import { Close, Search } from '@/components/Icons';

/**
 * Unsplash asks that every link back to it says which app it came from. The name is the one the app is registered
 * under with Unsplash (VITE_UNSPLASH_APP); it is the only thing about this app those links carry.
 */
export const UNSPLASH_REF = `?utm_source=${encodeURIComponent((import.meta.env.VITE_UNSPLASH_APP as string | undefined) || 'notebook')}&utm_medium=referral`;

/** How long after the last key a search goes out, so typing a word is one search (a new app gets 50 an hour). */
const TYPING_MS = 450;

/**
 * Choosing a recipe's photo from Unsplash, the way Notion does (design canvas, proposal 7d, 24 December 2026). It
 * opens already searching for the recipe's name; type to search for something else. Tap a photo and it is the
 * recipe's photo. Photos come 24 at a time; the next ones load by themselves near the end. The iPhone gets a sheet
 * from the bottom, the iPad a panel in the middle; tapping outside it, its X or Escape closes it with nothing chosen.
 */
/** How far from the end of the photos the next ones are asked for. */
const NEAR_END = 400;

interface Found {
  for: string;
  photos: PhotoResult[];
  page: number;
  more: boolean;
  /** The search failed; `stuck`: a later page did, and what was found before it still shows. */
  error?: boolean;
  stuck?: boolean;
}

export function PhotoPicker({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const [query, setQuery] = useState(recipe.name.trim());
  const [found, setFound] = useState<Found | null>(null);
  const fetching = useRef(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let stale = false;
    // the first search, for the recipe's name, goes at once
    const t = setTimeout(() => {
      api.searchPhotos(q).then(
        (r) => !stale && setFound({ for: q, page: 1, ...r }),
        () => !stale && setFound({ for: q, page: 1, photos: [], more: false, error: true }),
      );
    }, found ? TYPING_MS : 0);
    return () => {
      stale = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  // the next 24, once the end of the photos is near; a photo Unsplash gives twice shows once
  const loadMore = () => {
    if (!found?.more || fetching.current) return;
    const { for: q, page } = found;
    const add = (next: (f: Found) => Found) => setFound((f) => (f && f.for === q && f.page === page ? next(f) : f));
    fetching.current = true;
    api
      .searchPhotos(q, page + 1)
      .then(
        (r) => add((f) => ({ ...f, page: page + 1, more: r.more, photos: [...f.photos, ...r.photos.filter((p) => !f.photos.some((x) => x.id === p.id))] })),
        () => add((f) => ({ ...f, more: false, stuck: true })),
      )
      .finally(() => (fetching.current = false));
  };

  const choose = (p: PhotoResult) => {
    recipes.update(recipe.id, { photo: { id: p.id, raw: p.raw, by: p.by, by_url: p.by_url, color: p.color } });
    void api.reportPhotoChosen(p);
    onClose();
  };

  const q = query.trim();
  const waiting = !!q && found?.for !== q;
  let message: string | null = null;
  if (!q) message = 'Type what to look for.';
  else if (waiting) message = 'Searching…';
  else if (found?.error) message = navigator.onLine ? "Couldn't search just now. Try again in a moment." : 'No internet. Photos can be searched once you are back online.';
  else if (!found?.photos.length) message = 'No photos found. Try other words.';

  return createPortal(
    <div className="pp-wrap">
      <button type="button" className="pp-scrim" aria-label="Close without choosing" onClick={onClose} />
      <div className="pp" role="dialog" aria-modal="true" aria-label="Choose a photo">
        <div className="pp-head">
          <h2>Choose a photo</h2>
          <button className="icon-btn" type="button" aria-label="Close without choosing" onClick={onClose}>
            <Close size={22} strokeWidth={2.2} />
          </button>
        </div>
        <div className="pp-search">
          <Search size={18} />
          <label className="sr-only" htmlFor="photo-search">
            Search Unsplash
          </label>
          <input id="photo-search" type="text" value={query} placeholder="Search photos" enterKeyHint="search" autoComplete="off" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        </div>
        <div
          className="pp-grid ios-scroll"
          onScroll={(e) => {
            const g = e.currentTarget;
            if (!message && g.scrollHeight - g.scrollTop - g.clientHeight < NEAR_END) loadMore();
          }}
        >
          {message ? (
            <p className="pp-msg">{message}</p>
          ) : (
            found!.photos.map((p) => (
              <button key={p.id} type="button" className="pp-photo" aria-label={(p.alt || 'Photo') + ', by ' + p.by} style={{ background: p.color }} onClick={() => choose(p)}>
                <img alt="" src={photoSrc(p, 'card')} crossOrigin="anonymous" loading="lazy" draggable={false} />
              </button>
            ))
          )}
          {!message && (found!.more || found!.stuck) && <p className="pp-more">{found!.more ? 'Loading more…' : "Couldn't load more just now."}</p>}
        </div>
        <p className="pp-foot">
          Photos from{' '}
          <a href={'https://unsplash.com/' + UNSPLASH_REF} target="_blank" rel="noreferrer">
            Unsplash
          </a>
        </p>
      </div>
    </div>,
    document.body,
  );
}
