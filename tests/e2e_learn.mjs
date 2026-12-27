// 学ぶ（概念・図・アニメーション・因果・法則・実験・データ・配列・学習経路・記録の保存）の通し操作（Playwright・Chromium）
//   node tests/e2e_learn.mjs      SHOTS=フォルダ でスクリーンショット（主要画面・スマホと PC）
import { fileURLToPath } from 'url';
import http from 'http'; import fs from 'fs'; import path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.SHOTS || null;
const SHOT = !!out;
let failed = 0;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest':'application/manifest+json', '.png':'image/png' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, r));
const U = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch(); const scheme = process.env.SCHEME || "light"; const W = +(process.env.W || 390); const page = await b.newPage({ colorScheme: scheme, viewport: { width: W, height: W > 600 ? 900 : 844 }, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
const ok = (c, m) => { if (!c) { failed++; console.log('✗', m); } };
const shot = async (name) => { if (SHOT) await page.screenshot({ path: `${out}/learn-${name}-${W}-${scheme}.png`, fullPage: true }); };
const go = async (h, wait = 900) => { await page.goto(U + '#' + h); await page.waitForTimeout(wait); };
await go('today', 1500);
// 下のタブ：学ぶ
ok(await page.locator('.tabbar a[data-tab="learn"]').count() === 1, '下のタブに「学ぶ」');
await page.click('.tabbar a[data-tab="learn"]'); await page.waitForTimeout(1200);
ok(await page.locator('.zk-card').count() >= 10, `学ぶの入口に教材のカード（${await page.locator('.zk-card').count()}）`);
ok((await page.locator('.lr-area').allTextContents()).length === 6, '6つの領域');
await shot('hub');
// 概念ページ
await go('learn=concept/action-potential');
ok(await page.locator('.lr-def').count() === 1 && await page.locator('.lr-path li').count() >= 3, '概念のページに定義と学習経路');
await shot('concept');
// 図：見る → 部位の詳細、ラベル表示、名前を入力して答える
await go('learn=dg/neuron');
await page.click('#dgmode button[data-t="view"]'); await page.waitForTimeout(200);
await page.locator('#dgv .pin').nth(3).click(); await page.waitForTimeout(200);
ok((await page.locator('#side h3').textContent()).includes('軸索'), '図：ピンで部位の詳細（軸索）');
await page.check('#lbl'); await page.waitForTimeout(150);
ok(await page.locator('#dgv .plab').count() === 8, '図：ラベルを表示');
await page.click('#zin'); const vb = await page.locator('#dgv svg').getAttribute('viewBox');
ok(!vb.startsWith('0 0 400 300'), `図：拡大で viewBox が変わる（${vb}）`);
await page.click('#zfit');
await page.click('#dgmode button[data-t="name"]'); await page.waitForTimeout(200);
const labels = { 1: '樹状突起', 2: '細胞体', 3: '核', 4: '軸索', 5: '髄鞘', 6: 'ランヴィエ絞輪', 7: '軸索終末', 8: 'シュワン細胞' };
for (let k = 0; k < 8; k++) {
  const n = await page.locator('#dgv .pin.sel').getAttribute('data-i');
  await page.fill('#nin', labels[+n + 1]); await page.click('#nf button'); await page.waitForTimeout(80);
}
ok((await page.locator('#side .result').textContent()).includes('8 / 8'), '図：名前を入力して全問正解');
await shot('diagram');
// アニメーション：コマ送り・段階の説明
await go('learn=anim/action');
await page.click('#anext'); await page.click('#anext'); await page.waitForTimeout(200);
ok((await page.locator('#acap').textContent()).includes('3 / 5'), 'アニメーション：コマ送りで 3 段階目');
ok(await page.locator('#asvg .gline').count() === 1, 'アニメーション：HH のグラフ');
await page.click('#aplay'); await page.waitForTimeout(600); await page.click('#aplay');
await shot('anim');
// 因果：ノックアウトで下流の理由
await go('learn=net/lac');
await page.click('#cmode button[data-t="operate"]'); await page.waitForTimeout(150);
await page.click('[data-a="ko"]'); await page.locator('.cnode[data-n="laci"]').click(); await page.waitForTimeout(200);
ok((await page.locator('#cbody .panel').textContent()).includes('lacZYA の転写：増える'), '因果：LacI のノックアウトで転写が増える（理由つき）');
await page.click('#cmode button[data-t="predict"]'); await page.waitForTimeout(150);
for (const id of ['allo', 'laci', 'lacz', 'bgal']) { const want = { allo: 1, laci: 2, lacz: 1, bgal: 1 }[id]; for (let i = 0; i < want; i++) await page.locator(`.cnode[data-n="${id}"]`).click(); }
await page.click('#ccheck'); await page.waitForTimeout(3200);
ok((await page.locator('#cres').textContent()).includes('4 / 4'), '因果：予測を答え合わせ（4 / 4）');
await shot('causal');
// 法則：スライダーで計算とグラフが変わる
await go('learn=law/nernst');
const before = await page.locator('#lout').textContent();
await page.locator('[data-p="out"]').fill('40'); await page.waitForTimeout(150);
ok(before !== await page.locator('#lout').textContent() && (await page.locator('#lout').textContent()).includes('-33'), `法則：外の K⁺ を 40 mM で E が約 −33 mV（${(await page.locator('#lout').textContent()).slice(0, 30)}）`);
ok(await page.locator('#lplot svg path.ser').count() >= 1, '法則：グラフ');
ok(await page.locator('.law-eq .katex').count() >= 1, '法則：式を KaTeX で表示');
await shot('law');
// 実験：目的 → 条件 → 予測 → 実行 → 結果 → 解析 → 考察
await go('learn=lab/qpcr');
await page.click('[data-go="1"]'); await page.click('[data-go="2"]'); await page.click('[data-pr="0"]'); await page.click('[data-go="3"]'); await page.waitForTimeout(300);
ok((await page.locator('#lbody').textContent()).includes('予測どおり'), '実験：予測と結果の照合');
await page.click('[data-go="5"]'); await page.waitForTimeout(200);
ok((await page.locator('#lbody').textContent()).includes('増幅効率'), '実験：解析（増幅効率）');
await page.click('[data-go="6"]'); await page.click('[data-q="0"][data-a="0"]'); await page.click('[data-q="1"][data-a="0"]'); await page.waitForTimeout(200);
ok((await page.locator('#lbody .result').textContent()).includes('2 / 2'), '実験：考察');
await shot('lab');
// データ解析：セルを書き換えると推定値が変わる
await go('learn=data/enzyme');
const f0 = await page.locator('#dfit').textContent();
await page.locator('#dtable input[data-r="6"][data-c="1"]').fill('12'); await page.waitForTimeout(150);
ok(f0 !== await page.locator('#dfit').textContent(), 'データ解析：値を変えると推定値が変わる');
await page.click('#addser'); ok(await page.locator('#dtabs .chipbtn').count() === 3, 'データ解析：系列を追加');
await shot('data');
// 配列：アラインメント
await go('learn=seq/align');
ok((await page.locator('#aout').textContent()).includes('得点'), '配列：アラインメントの得点');
await page.click('[data-m="dna"]'); await page.waitForTimeout(150);
ok(await page.locator('.dp td.on').count() >= 7, '配列：動的計画法の行列と経路');
await go('learn=seq/tree');
ok((await page.locator('#tout').textContent()).includes('一致'), '配列：近隣結合法の木が仮想配列の木と一致');
await shot('seq');
// 学ぶの記録が保存され、再読み込み後も残る
await page.reload(); await page.waitForTimeout(1200);
const lrec = await page.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); try { const v = JSON.parse(localStorage.getItem(k)); if (v && v.lrec) return Object.keys(v.lrec); } catch { /* 無視 */ } } return []; });
ok(lrec.some(k => k.startsWith('dg/neuron/name')) && lrec.some(k => k.startsWith('nets/lac/')) && lrec.some(k => k.startsWith('labs/qpcr/')), `学ぶの記録が保存される（${lrec.join(', ')}）`);
// 問題を間違えると学習経路が出る
await go('ids=BC-01-006', 1500);
await page.click('#inputs .choice[data-k="0"][data-i="1"]');
const inp = page.locator('#inputs input.answer-input');
await inp.nth(0).fill('C2H5NO2 -> C4H8N2O3'); await inp.nth(1).fill('7');
await page.locator('#conf button').nth(1).click(); await page.click('#judge'); await page.waitForTimeout(1200);
ok(await page.locator('#lpath .lr-chip').count() >= 1, '解いた直後：この問題の概念');
ok(await page.locator('#lpath .lr-path li').count() >= 3, '解いた直後：学習経路');
await shot('path');
if (await page.locator('#next').count()) { await page.click('#next'); await page.waitForTimeout(500); }
// 定着度：概念の理解度
await go('map', 1500);
ok(await page.locator('#cmastery .lr-levels').count() === 1, '定着度：概念の理解度');
await shot('map');
ok(!errs.length, 'エラーなし ' + errs.join(' / '));
await b.close(); srv.close();
console.log(failed ? `学ぶ：${failed} 件失敗` : '学ぶ：OK');
process.exit(failed ? 1 : 0);
