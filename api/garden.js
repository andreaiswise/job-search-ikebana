// What the page asks for: the latest saved bouquet data. Before a sheet is connected, it serves a made-up sample garden.
// It runs at the edge (no slow start-up), and Vercel's network keeps a copy, so most visitors never wait on it at all.
import { head } from '@vercel/blob';
import sample from '../lib/sample-data.js';

export const config = { runtime: 'edge' };

export default async function handler() {
  let data = null;
  try {
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await head('garden.json');
      const res = await fetch(blob.url, { cache: 'no-store' });
      if (res.ok) data = await res.json();
    }
  } catch {}
  return Response.json(data || sample, {
    headers: {
      // browsers always ask again (so a new day's growth shows up), but Vercel's network answers from its copy:
      // fresh for an hour, and for a week after that it serves the copy instantly while fetching a new one behind the scenes
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'CDN-Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=604800',
    },
  });
}
export const GET = handler;
