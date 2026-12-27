// 図のある問題をすべてスマートフォンの幅で開き、図が枠に収まり、代替テキストがあり、文字が読める大きさかを確かめる
//   node tests/e2e_figs.mjs      SHOTS=フォルダ を付けるとスクリーンショット（明・暗）を保存
import { fileURLToPath } from 'url';
import http from 'http'; import fs from 'fs'; import path from 'path';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.SHOTS || null;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, r));
const U = `http://localhost:${srv.address().port}/`;
const FIG = /\[\[図:[a-z0-9-]+\]\]/;
const all = fs.readdirSync(path.join(root, 'content/problems')).flatMap(f => JSON.parse(fs.readFileSync(path.join(root, 'content/problems', f), 'utf8')));
const has = p => ({ id: p.id, q: FIG.test(p.statement.tex), s: p.solutions.some(s => FIG.test(s.tex)) });
const list = all.map(has).filter(p => p.q || p.s);
let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log('✗', m); } };
const b = await chromium.launch();
// 実際の操作と同じ順（全部の欄に答える → 自信度 → 判定 → まちがいなら「答えを見る」）で解説を開く
async function openSolution(page) {
  // 「順序」の欄は全部の選択肢を押さないと埋まらないので、どの欄も全部押す
  for (let i = 0, n = await page.locator('#inputs .choice').count(); i < n; i++) await page.locator('#inputs .choice').nth(i).click();
  for (const x of await page.locator('#inputs input').all()) await x.fill('1');
  await page.evaluate(() => document.activeElement?.blur());
  await page.locator('#conf button').nth(1).click();
  await page.locator('#judge, #reveal').first().click();
  await page.waitForTimeout(300);
  if (await page.locator('#giveup').count()) await page.locator('#giveup').click();
  await page.waitForTimeout(700);
}
async function run(scheme, items) {
  const page = await b.newPage({ colorScheme: scheme, viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => ok(false, `${scheme} ${e.message}`));
  page.setDefaultTimeout(8000);
  await page.goto(U + '#settings'); await page.waitForTimeout(800);
  for (const p of items) {
    await page.goto(U + '#ids=' + p.id);
    await page.locator('.question').first().waitFor();
    if (p.q) await page.locator('.question .pfig svg').first().waitFor({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(700); // 画面切り替えの効果が終わるまで
    if (p.s) await openSolution(page);
    const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, figs: [...document.querySelectorAll('.pfig')].map(f => {
      const s = f.querySelector('svg'), a = s.getBoundingClientRect(), k = a.width / s.viewBox.baseVal.width;
      const t = [...s.querySelectorAll('text')].map(x => ({ s: x.textContent, px: parseFloat(getComputedStyle(x).fontSize) * k, b: x.getBoundingClientRect() }));
      const hit = []; for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const w = Math.min(t[i].b.right, t[j].b.right) - Math.max(t[i].b.left, t[j].b.left), h = Math.min(t[i].b.bottom, t[j].b.bottom) - Math.max(t[i].b.top, t[j].b.top); if (w > 2 && h > 2) hit.push(t[i].s + '×' + t[j].s); }
      return { alt: f.querySelector('.fig-body')?.getAttribute('aria-label') || '', out: t.filter(x => x.b.left < -1 || x.b.right > innerWidth + 1).map(x => x.s), min: Math.min(99, ...t.map(x => x.px)), hit }; }) }));
    ok(r.figs.length >= (p.q ? 1 : 0) + (p.s ? 1 : 0), `${p.id}：図が表示される（${r.figs.length}）`);
    ok(r.over <= 1, `${p.id}：横にはみ出さない（${r.over}px）`);
    for (const f of r.figs) { ok(f.alt, `${p.id}：代替テキスト`); ok(!f.out.length, `${p.id}：文字が画面の外 ${f.out}`); ok(f.min >= 8, `${p.id}：文字が小さい ${f.min.toFixed(1)}px`); ok(!f.hit.length, `${p.id}：文字の重なり ${f.hit}`); }
    if (out) await page.screenshot({ path: path.join(out, `fig-${p.id}-${scheme}.png`), fullPage: true });
  }
  await page.close();
}
const N = 3, part = k => list.filter((_, i) => i % N === k), jobs = [];
for (const scheme of out ? ['light', 'dark'] : ['light']) for (let k = 0; k < N; k++) jobs.push(run(scheme, part(k)));
await Promise.all(jobs);
await b.close(); srv.close();
console.log(failed ? `図の表示：${failed} 件失敗` : `図の表示：OK（${list.length}問）`);
process.exit(failed ? 1 : 0);
