// What the page asks for: the latest saved bouquet data. Before a sheet is connected, it serves a fake sample garden.
import sample from '../lib/sample-data.json' with { type: 'json' };
import { current } from './refresh.js';

export async function GET() {
  let data = null;
  try { if (process.env.BLOB_READ_WRITE_TOKEN) data = await current(); } catch {}
  return Response.json(data || sample, {
    // shared caches keep a copy for an hour, so even a burst of visitors costs almost nothing
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
