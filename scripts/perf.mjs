// Times the page in Safari's engine (WebKit): how long until something shows, how long the page is frozen while
// loading, and how smooth the nightfall is. Run by .github/workflows/perf.yml (by hand, from the Actions tab).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { webkit, chromium } from 'playwright';

const PUB = new URL('../public/', import.meta.url).pathname;
const garden = await (await fetch(process.env.GARDEN_URL)).text();
const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.json': 'application/json' };
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/garden.json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(garden); }
  const file = path === '/' ? 'index.html' : path;
  try { const b = await readFile(join(PUB, file)); res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); res.end(b) }
  catch { res.writeHead(404); res.end() }
}).listen(4321);

// every animation frame's time is logged, so a frozen page shows up as a long gap between frames
const probe = `window.__f=[];(function t(n){__f.push(n);requestAnimationFrame(t)})(performance.now());
  window.__m={};new MutationObserver(()=>{if(!__m.img&&document.querySelector('#sheet img.snap'))__m.img=performance.now();
  if(!__m.live&&document.querySelector('#sheet svg.main'))__m.live=performance.now()}).observe(document,{subtree:true,childList:true});`;
const gaps = (f, from, to) => { const g = []; for (let i = 1; i < f.length; i++) if (f[i] >= from && f[i] <= to) g.push(f[i] - f[i - 1]);
  g.sort((a, b) => a - b); const sum = g.reduce((a, b) => a + b, 0);
  return { frames: g.length, fps: +(g.length / (sum / 1000)).toFixed(1), worst: Math.round(g[g.length - 1] || 0), over100ms: g.filter(x => x > 100).length,
    frozenMs: Math.round(g.filter(x => x > 50).reduce((a, b) => a + b, 0)) } };

const VARIANTS = (process.env.VARIANTS || '?snap=1&nograin,?snap=1,?snap=1&sh1,?snap=1&dropsh').split(',');
for (const [label, type] of [['webkit (Safari engine)', webkit], ['chromium', chromium]]) {
  const b = await type.launch();
  for (const v of VARIANTS) { const vp = { width: 390, height: 760 };
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: 3, isMobile: type === webkit ? undefined : true, hasTouch: true });
    const p = await c.newPage(); await p.addInitScript(probe);
    const t0 = Date.now(); await p.goto('http://localhost:4321/' + v); await p.waitForFunction(() => window.DRAWN, null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(4000);
    const m = await p.evaluate(() => ({ ...window.__m, drawn: window.DRAWN }));
    const f = await p.evaluate(() => window.__f);
    console.log(`\n== ${label} ${v}`); console.log('steps (ms):', JSON.stringify(await p.evaluate(() => window.__T)));
    console.log('picture on screen at', Math.round(m.img || 0), 'ms; live drawing inserted at', Math.round(m.live || 0), 'ms');
    console.log('first 12 s of loading:', JSON.stringify(gaps(f, 0, 12000)));
    const n0 = await p.evaluate(() => performance.now());
    await p.evaluate(() => document.getElementById('mode').click()); await p.waitForTimeout(17500);
    const f2 = await p.evaluate(() => window.__f);
    console.log('nightfall (16 s):', JSON.stringify(gaps(f2, n0, n0 + 16500)));
    console.log('nightfall work (ms):', JSON.stringify(await p.evaluate(() => Object.fromEntries(Object.entries(window.__N || {}).map(([k, v]) => [k, Math.round(v)])))));
    for (const [a, z] of [[0, 1500], [1500, 4000], [4000, 8000], [8000, 12000], [12000, 16500]]) console.log(`   ${a / 1000}-${z / 1000}s:`, JSON.stringify(gaps(f2, n0 + a, n0 + z)));
    await c.close();
  }
  await b.close();
}
process.exit(0);
