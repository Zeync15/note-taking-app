// Searches Unsplash for the Recipes notebook's photo picker (24 December 2026).
//
// Unsplash's API key has to stay secret, so it lives here as the secret UNSPLASH_ACCESS_KEY, never in the app.
// The app calls this function instead of Unsplash, and it only answers a signed-in user of this project
// (sign-ups are off, so that is the owner).
//
//   { "action": "search", "query": "whiskey sour", "page": 1 }  ->  { "photos": [{ id, raw, by, by_url, color, alt, download_location }], "more": true }
//   { "action": "chosen", "download_location": "https://api.unsplash.com/photos/<id>/download?ixid=…" }  ->  { "ok": true }
//
// A search gives 24 photos at a time (Unsplash allows 30 at most); "more" says whether there is a page after this one.
// Every page counts as one of the 50 requests an hour a new Unsplash application gets.
//
// "chosen" is Unsplash's rule: when a photo is picked for use, its download_location must be called.
//
// Deploy:  supabase secrets set UNSPLASH_ACCESS_KEY=<the app's Access Key from unsplash.com/oauth/applications>
//          supabase functions deploy unsplash
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

interface UnsplashPhoto {
  id: string;
  color: string | null;
  alt_description: string | null;
  urls: { raw: string };
  user: { name: string; links: { html: string } };
  links: { download_location?: string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  // only a signed-in user of this project (the anon key alone is not enough)
  const authorization = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authorization } } });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return json({ error: 'Sign in first' }, 401);

  const key = Deno.env.get('UNSPLASH_ACCESS_KEY');
  if (!key) return json({ error: 'UNSPLASH_ACCESS_KEY is not set' }, 500);
  const unsplash = { Authorization: 'Client-ID ' + key, 'Accept-Version': 'v1' };

  let body: { action?: string; query?: string; page?: number; download_location?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Send JSON' }, 400);
  }

  if (body.action === 'search') {
    const query = (body.query ?? '').trim().slice(0, 100);
    if (!query) return json({ photos: [], more: false });
    const page = Math.max(1, Math.floor(Number(body.page)) || 1);
    const url = new URL('https://api.unsplash.com/search/photos');
    url.searchParams.set('query', query);
    url.searchParams.set('page', String(page));
    url.searchParams.set('per_page', '24');
    url.searchParams.set('orientation', 'landscape');
    url.searchParams.set('content_filter', 'high');
    const res = await fetch(url, { headers: unsplash });
    if (!res.ok) return json({ error: 'Unsplash answered ' + res.status }, res.status === 403 || res.status === 429 ? 429 : 502);
    const found = (await res.json()) as { results?: UnsplashPhoto[]; total_pages?: number };
    const photos = (found.results ?? []).map((p) => ({
      id: p.id,
      raw: p.urls.raw,
      by: p.user.name,
      by_url: p.user.links.html,
      color: p.color ?? undefined,
      alt: p.alt_description ?? '',
      download_location: p.links.download_location ?? '',
    }));
    return json({ photos, more: page < (found.total_pages ?? 0) });
  }

  if (body.action === 'chosen') {
    // only ever Unsplash's own download address, as it came with the photo (its query string kept)
    let url: URL;
    try {
      url = new URL(body.download_location ?? '');
    } catch {
      return json({ error: 'No download_location' }, 400);
    }
    if (url.protocol !== 'https:' || url.hostname !== 'api.unsplash.com' || !/^\/photos\/[^/]+\/download$/.test(url.pathname)) return json({ error: 'Not an Unsplash download address' }, 400);
    const res = await fetch(url, { headers: unsplash });
    return json({ ok: res.ok });
  }

  return json({ error: 'Unknown action' }, 400);
});
