// Takes the daily pictures of the arrangement, one per screen shape, so visitors don't have to draw it themselves.
// Run by .github/workflows/snapshot.yml. Locally: GARDEN_URL=https://<your-site>/garden.json node scripts/snapshot.mjs
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const PUB = new URL('../public/', import.meta.url).pathname;
const SIZES = { phone: [390, 760, 3], tablet: [820, 1000, 2], wide: [1440, 900, 2] };   // width, height, sharpness

const garden = await (await fetch(process.env.GARDEN_URL, { cache: 'no-store' })).text();
JSON.parse(garden);   // stop here if the saved list isn't valid
const html = await readFile(join(PUB, 'index.html'), 'utf8');
const stamp = createHash('sha256').update(JSON.stringify(JSON.parse(garden).applications)).update(html).digest('hex');
const old = await readFile(join(PUB, 'snap/stamp.txt'), 'utf8').catch(() => '');
if (old.trim() === stamp && !process.env.FORCE) { console.log('Nothing changed since the last pictures.'); process.exit(0); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/garden.json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(garden); }
  const file = path === '/' ? 'index.html' : path;
  try { const body = await readFile(join(PUB, file)); res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(4321);

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
await mkdir(join(PUB, 'snap'), { recursive: true });
for (const [name, [width, height, scale]] of Object.entries(SIZES)) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: 'light' });
  await page.goto('http://localhost:4321/?snap=1');
  await page.waitForFunction(() => window.DRAWN === true, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(PUB, `snap/${name}.jpg`), type: 'jpeg', quality: 84 });
  await page.close();
  console.log('Saved', name);
}
await browser.close(); server.close();
await writeFile(join(PUB, 'snap/stamp.txt'), stamp + '\n');
