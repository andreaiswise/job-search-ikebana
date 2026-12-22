// Runs once a day (see vercel.json). Asks the small script inside your sheet for the stripped-down
// list (scrambled codes, dates, rejected flags) and saves it. Visitors are served the saved file.
import { put, list } from '@vercel/blob';

export async function GET(request) {
  // if you set CRON_SECRET, only Vercel's scheduler can trigger a refresh
  if (process.env.CRON_SECRET && request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Not allowed', { status: 401 });
  }
  try {
    const url = process.env.SHEET_SCRIPT_URL;
    if (!url) throw new Error('SHEET_SCRIPT_URL is missing: add it in your Vercel project settings.');
    const res = await fetch(url, { redirect: 'follow', cache: 'no-store' });
    if (!res.ok) throw new Error(`The sheet script answered ${res.status}.`);
    const raw = await res.json();
    if (raw.error) throw new Error(raw.error);
    // keep only the three expected fields, whatever else might arrive
    const applications = (raw.applications || [])
      .filter(a => /^[0-9a-f]{8}$/.test(a.f) && /^\d{4}-\d{2}-\d{2}$/.test(a.d))
      .map(a => ({ f: a.f, d: a.d, ...(a.r ? { r: 1 } : {}) }));
    const garden = { applications };

    // only save when something actually changed, so the bouquet stays exactly as it is until then
    const prev = await current();
    if (prev && JSON.stringify(prev.applications) === JSON.stringify(applications)) {
      return Response.json({ changed: false, stems: applications.length });
    }
    await put('garden.json', JSON.stringify({ ...garden, updated: new Date().toISOString() }), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60,
    });
    return Response.json({ changed: true, stems: applications.length });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function current() {
  const { blobs } = await list({ prefix: 'garden.json', limit: 1 });
  if (!blobs.length) return null;
  const res = await fetch(blobs[0].url, { cache: 'no-store' });
  return res.ok ? res.json() : null;
}
