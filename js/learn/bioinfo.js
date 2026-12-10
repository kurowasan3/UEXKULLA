// 配列解析と系統：配列の表示（相補鎖・転写・3 つの読み枠の翻訳・ORF・GC 含量）／アラインメント（大域・局所、DP 行列、BLOSUM62）／
//   BLAST の考え方（単語の種 → 伸長 → E 値）／系統樹の構築（p 距離・JC 補正 → UPGMA・近隣結合法）／NCBI からの取得（任意。失敗したら手元の配列）
import { learnData } from './core.js';
import { C, $, $$, e, head, tabs, bindTabs, footer, bindProblems, record } from './kit.js';
import * as M from './models.js';
export const FILE_VERSION = '0.4.0';

const TABS = [['seq', '配列'], ['align', 'アラインメント'], ['blast', 'BLAST の考え方'], ['tree', '系統樹'], ['expr', '発現データ']];
// NCBI E-utilities（任意）：API キーなしは毎秒 3 回まで。tool・email を付ける。8 秒で打ち切り、失敗したら手元の配列を使う
export async function fetchNCBI(acc, db = 'nuccore') {
  if (!/^[A-Za-z]{1,6}_?\d+(\.\d+)?$/.test(acc)) throw new Error('アクセッション番号の形ではありません（例：NM_000518.5、P68871）');
  const u = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=${db}&id=${encodeURIComponent(acc)}&rettype=fasta&retmode=text&tool=uexkulla&email=`;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(u, { signal: ctl.signal });
    if (!r.ok) throw new Error(`NCBI が ${r.status} を返しました`);
    const text = await r.text();
    if (!text.startsWith('>')) throw new Error('FASTA ではない応答でした');
    const [h, ...rest] = text.trim().split('\n');
    return { name: h.slice(1), seq: rest.join('').replace(/\s/g, '') };
  } finally { clearTimeout(timer); }
}

export function render(view, key) {
  const L = learnData();
  const S = Object.fromEntries(L.seqs.map(s => [s.id, s]));
  let tab = TABS.some(([k]) => k === key) ? key : 'seq';
  view.innerHTML = `<div class="fade-in">${head('配列解析と系統', '学ぶ · 配列・研究', '大学の生物学から研究への橋渡し。手元の教材配列で動きます（NCBI からの取得は任意）。')}
    ${tabs('btab', TABS, tab)}<div id="bbody"></div><div id="bfoot"></div></div>`;
  const body = $('#bbody', view);
  const foot = (item) => { $('#bfoot', view).innerHTML = item ? footer(item) : ''; bindProblems(view); };
  const pages = {
    seq() {
      const it = S.seq; let cur = it.dna[0].seq, name = it.dna[0].name;
      const draw = () => {
        const s = cur.toUpperCase().replace(/[^ACGTU]/g, ''), rc = M.revcomp(s), rna = s.replace(/T/g, 'U');
        const frames = [0, 1, 2].map(f => M.translate(s, f));
        const orf = M.orfs(s, 10);
        const codons = s.match(/.{1,3}/g) || [];
        $('#sout', body).innerHTML = `<p class="small">${e(name)}　長さ ${s.length} 塩基・GC 含量 ${(M.gc(s) * 100).toFixed(1)}%</p>
          <table class="lr-table seqt"><tr><th>5′→3′</th><td class="lr-mono">${codons.map((c, i) => `<span class="cod ${['GAG', 'GTG'].includes(c) && i === 6 ? 'hl' : ''}" title="${i + 1}">${c}</span>`).join(' ')}</td></tr>
          <tr><th>相補鎖（5′→3′）</th><td class="lr-mono">${rc}</td></tr><tr><th>mRNA</th><td class="lr-mono">${rna}</td></tr>
          ${frames.map((p, f) => `<tr><th>読み枠 +${f + 1}</th><td class="lr-mono">${p.split('').map(a => `<span class="${a === 'M' ? 'met' : a === '*' ? 'stp' : ''}">${a}</span>`).join('')}</td></tr>`).join('')}</table>
          <p class="small">ORF（10 アミノ酸以上・両鎖）：${orf.length ? orf.slice(0, 4).map(o => `${o.strand}${o.frame} の ${o.start}〜${o.end}（${o.aa.length} aa）`).join('、') : 'なし（停止コドンまで読めない＝配列が CDS の途中で切れている）'}</p>
          <p class="small muted">M は開始コドン（ATG）、* は終止コドン。鎌状赤血球症では β グロビンの 6 番目の Glu（開始の Met を除いて数える。色の付いたコドン）の GAG が GTG（Val）に置き換わる。</p>`;
      };
      body.innerHTML = `<div class="lr-card"><div class="lr-row">${it.dna.map((d, i) => `<button class="chipbtn ${i ? '' : 'on'}" data-d="${i}">${e(d.name.split('（')[0].slice(0, 22))}</button>`).join('')}</div>
        <textarea id="sin" class="explain lr-mono" rows="3" aria-label="DNA 配列">${cur}</textarea>
        <div class="lr-row"><input id="acc" class="search-input dshort" placeholder="NM_000518.5" aria-label="アクセッション番号"><button class="btn small" id="ncbi">NCBI から取得（任意）</button></div><p class="small muted" id="nmsg">通信できないとき・NCBI が応答しないときは、手元の配列のまま使えます。</p></div><div id="sout"></div>`;
      $$('[data-d]', body).forEach(b => b.addEventListener('click', () => { const d = it.dna[+b.dataset.d]; cur = d.seq; name = d.name; $('#sin', body).value = cur; $$('[data-d]', body).forEach(x => x.classList.toggle('on', x === b)); draw(); }));
      $('#sin', body).addEventListener('input', (ev) => { cur = ev.target.value; name = '入力した配列'; draw(); });
      $('#ncbi', body).addEventListener('click', async () => {
        const msg = $('#nmsg', body); msg.textContent = '取得しています…';
        try { const r = await fetchNCBI($('#acc', body).value.trim()); cur = r.seq.slice(0, 3000); name = r.name; $('#sin', body).value = cur; msg.textContent = `取得しました（先頭 3000 塩基まで表示）：${r.name}`; draw(); }
        catch (err) { msg.textContent = `取得できませんでした（${err.name === 'AbortError' ? '8 秒以内に応答がない' : err.message}）。手元の配列で続けられます。`; }
      });
      draw(); foot(it);
    },
    align() {
      const it = S.align; const P = { a: 0, b: 1, local: false, mode: 'protein', s1: '', s2: '' };
      const draw = () => {
        const prot = P.mode === 'protein';
        const s1 = prot ? it.protein[P.a].seq : P.s1 || 'GATTACA', s2 = prot ? it.protein[P.b].seq : P.s2 || 'GCATGCU';
        const r = M.align(s1, s2, prot ? { gap: -8, local: P.local, sub: M.blosum62 } : { match: 1, mismatch: -1, gap: -1, local: P.local });
        const mid = r.a.split('').map((c, i) => (c === r.b[i] ? '|' : c !== '-' && r.b[i] !== '-' && prot && M.blosum62(c, r.b[i]) > 0 ? ':' : ' ')).join('');
        const rows = []; for (let i = 0; i < r.a.length; i += 60) rows.push(`${r.a.slice(i, i + 60)}\n${mid.slice(i, i + 60)}\n${r.b.slice(i, i + 60)}`);
        const small = !prot && s1.length <= 12 && s2.length <= 12;
        const onPath = new Set(r.path.map(([i, j]) => `${i},${j}`));
        $('#aout', body).innerHTML = `<p class="small">得点 <b>${r.score}</b>・一致率 ${(M.identity(r.a, r.b) * 100).toFixed(1)}%・長さ ${r.a.length}</p><pre class="lr-mono alnpre">${rows.join('\n\n')}</pre>
          <p class="small muted">| 一致、: 似た性質のアミノ酸（BLOSUM62 が正）、- ギャップ。</p>
          ${small ? `<h3>動的計画法の行列</h3><div class="lr-scroll"><table class="lr-table dp"><tr><th></th><th>−</th>${[...s2].map(c => `<th>${c}</th>`).join('')}</tr>${r.H.map((row, i) => `<tr><th>${i ? s1[i - 1] : '−'}</th>${row.map((v, j) => `<td class="${onPath.has(`${i},${j}`) ? 'on' : ''}">${v}</td>`).join('')}</tr>`).join('')}</table></div><p class="small muted">H(i,j) = max(斜め＋一致/不一致の点、上＋ギャップ、左＋ギャップ${P.local ? '、0' : ''})。色の付いたマスが最適な経路。</p>` : ''}`;
        record('seqs/align/use', 1);
      };
      body.innerHTML = `<div class="lr-card"><div class="lr-row"><button class="chipbtn on" data-m="protein">タンパク質（グロビン）</button><button class="chipbtn" data-m="dna">短い DNA（行列を見る）</button></div>
        <div id="apick"></div><label class="dg-lbl"><input type="checkbox" id="loc"> 局所（スミス＝ウォーターマン）</label></div><div id="aout"></div>
        <div class="panel small"><b>相同性</b>：共通の祖先に由来すること。「何 % 相同」ではなく「何 % 一致（同一）」と言う。β グロビンとミオグロビンは配列の一致は 25% 程度でも、立体構造が同じで相同とされる。</div>`;
      const pick = () => {
        $('#apick', body).innerHTML = P.mode === 'protein'
          ? `<div class="lr-row"><select id="sa">${it.protein.map((p, i) => `<option value="${i}" ${i === P.a ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select><span>と</span><select id="sb">${it.protein.map((p, i) => `<option value="${i}" ${i === P.b ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select></div><p class="small muted">BLOSUM62、ギャップ −8（線形）</p>`
          : `<div class="lr-row"><input id="d1" class="search-input dshort lr-mono" value="${P.s1 || 'GATTACA'}" aria-label="配列 1"><input id="d2" class="search-input dshort lr-mono" value="${P.s2 || 'GCATGCU'}" aria-label="配列 2"></div><p class="small muted">一致 +1、不一致 −1、ギャップ −1</p>`;
        $('#sa', body)?.addEventListener('change', (ev) => { P.a = +ev.target.value; draw(); });
        $('#sb', body)?.addEventListener('change', (ev) => { P.b = +ev.target.value; draw(); });
        $('#d1', body)?.addEventListener('input', (ev) => { P.s1 = ev.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 30); draw(); });
        $('#d2', body)?.addEventListener('input', (ev) => { P.s2 = ev.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 30); draw(); });
      };
      $$('[data-m]', body).forEach(b => b.addEventListener('click', () => { P.mode = b.dataset.m; $$('[data-m]', body).forEach(x => x.classList.toggle('on', x === b)); pick(); draw(); }));
      $('#loc', body).addEventListener('change', (ev) => { P.local = ev.target.checked; draw(); });
      pick(); draw(); foot(it);
    },
    blast() {
      const it = S.seq;
      const db = [...it.dna.map(d => ({ name: d.name, seq: d.seq })), ...S.phylo.aligned.map(a => ({ name: `仮想配列 ${a.name}`, seq: a.seq }))];
      const P = { q: it.dna[1].seq.slice(9, 45), w: 4 };
      const draw = () => {
        const q = P.q.toUpperCase().replace(/[^ACGT]/g, '');
        const res = db.map(d => { const h = M.blastLike(q, d.seq, { w: P.w })[0]; return { d, h, E: h ? M.evalue(h.score, q.length, db.reduce((s, x) => s + x.seq.length, 0)) : null }; }).sort((a, b) => (b.h?.score || 0) - (a.h?.score || 0));
        $('#bout', body).innerHTML = `<table class="lr-table"><thead><tr><th>データベースの配列</th><th>HSP の長さ</th><th>得点</th><th>E 値</th></tr></thead><tbody>${res.map(r => `<tr><td style="text-align:left">${e(r.d.name)}</td><td>${r.h ? r.h.len : '—'}</td><td>${r.h ? r.h.score : '—'}</td><td>${r.E == null ? '—' : r.E.toExponential(1)}</td></tr>`).join('')}</tbody></table>
          ${res[0].h ? `<pre class="lr-mono alnpre">${q.slice(res[0].h.qs, res[0].h.qs + res[0].h.len)}\n${res[0].d.seq.slice(res[0].h.ss, res[0].h.ss + res[0].h.len)}</pre>` : ''}`;
      };
      body.innerHTML = `<div class="lr-card"><h3>BLAST の手順</h3><ol class="small"><li>問い合わせ配列を長さ w の「単語」に切る</li><li>データベースで単語が完全に一致する所（種）を探す</li><li>種から両側へ伸ばし、得点が最高から X 以上下がったら止める（HSP）</li><li>得点 S から E 値 E = K·m·n·e^(−λS) を計算する（偶然この得点以上の一致が見つかる期待数）</li></ol>
        <textarea id="bq" class="explain lr-mono" rows="2" aria-label="問い合わせ配列">${P.q}</textarea>
        <label class="lr-slider"><span>単語の長さ w</span><input type="range" id="bw" min="3" max="11" step="1" value="${P.w}"><output id="bwo">${P.w}</output></label>
        <p class="small muted">w を大きくすると速いが、短い一致を見落としやすい（感度と速さの兼ね合い）。ここでは塩基の +1/−1 の採点で λ ≈ 1.37、K ≈ 0.71 の目安を使う。</p></div><div id="bout"></div>`;
      $('#bq', body).addEventListener('input', (ev) => { P.q = ev.target.value; draw(); });
      $('#bw', body).addEventListener('input', (ev) => { P.w = +ev.target.value; $('#bwo', body).textContent = P.w; draw(); });
      draw(); foot({ concepts: ['blast', 'alignment'], sources: ['blast1990', 'karlin-altschul'] });
    },
    tree() {
      const it = S.phylo; const names = it.aligned.map(a => a.name);
      const P = { method: 'nj', jc: true };
      const draw = () => {
        const D = it.aligned.map(a => it.aligned.map(b => { const p = M.pdist(a.seq, b.seq); return P.jc ? M.jc(p) : p; }));
        const r = P.method === 'nj' ? M.nj(names, D) : M.upgma(names, D);
        $('#tout', body).innerHTML = `<h3>距離行列（${P.jc ? 'ジュークス＝カンター補正' : 'p 距離'}）</h3><div class="lr-scroll"><table class="lr-table"><tr><th></th>${names.map(n => `<th>${n}</th>`).join('')}</tr>${D.map((row, i) => `<tr><th>${names[i]}</th>${row.map(v => `<td>${v.toFixed(3)}</td>`).join('')}</tr>`).join('')}</table></div>
          <h3>結合の順</h3><ol class="small">${r.steps.map(s => `<li>${e(s.join.join(' と '))}${s.d != null ? `（距離 ${s.d.toFixed(3)}）` : ` （枝 ${s.li.toFixed(3)}・${s.lj.toFixed(3)}）`}</li>`).join('')}</ol>
          <div class="lr-plot">${treeSVG(r.tree, P.method)}</div>
          <p class="small">この仮想配列を作った木：${e(it.truth)}　${sameTopo(r.tree, it.truth) ? '<span class="lr-ok">推定した木の分かれ方と一致</span>' : '<span class="lr-ng">一部が違う</span>'}</p>`;
      };
      body.innerHTML = `<div class="lr-card"><p class="small">教材用の仮想配列（60 塩基、5 種）。実在の生物ではありません。</p><pre class="lr-mono alnpre">${it.aligned.map(a => `${a.name}  ${a.seq}`).join('\n')}</pre>
        <div class="lr-row"><button class="chipbtn on" data-t="nj">近隣結合法</button><button class="chipbtn" data-t="upgma">UPGMA（分子時計を仮定）</button></div>
        <label class="dg-lbl"><input type="checkbox" id="jc" checked> 多重置換を補正する（JC）</label></div><div id="tout"></div>`;
      $$('[data-t]', body).forEach(b => b.addEventListener('click', () => { P.method = b.dataset.t; $$('[data-t]', body).forEach(x => x.classList.toggle('on', x === b)); draw(); record('seqs/phylo/build', 1); }));
      $('#jc', body).addEventListener('change', (ev) => { P.jc = ev.target.checked; draw(); });
      draw(); foot(it);
    },
    expr() {
      body.innerHTML = `<div class="lr-card"><p>遺伝子発現データの基本的な解析（正規化した値の 2 群比較・log₂ 倍率・多重検定の補正・ボルケーノプロット）は、データ解析の画面で行います。</p><a class="btn primary block" href="#learn=data/expression">発現データの解析を開く</a></div>`;
      foot({ concepts: ['omics', 'stats'], sources: ['bh1995'] });
    },
  };
  bindTabs(view, 'btab', (t) => { tab = t; pages[t](); C.math(view); });
  pages[tab]();
}
// 木の描画（根を左、葉を右）。NJ は枝の長さ、UPGMA は高さで横位置を決める
function treeSVG(t, method) {
  const leaves = []; const walk = (x) => (x.name ? leaves.push(x.name) : x.children.forEach(walk)); walk(t);
  const W = 340, H = 30 + leaves.length * 28;
  const depth = (x, d = 0) => (x.name ? d + (x.len || 0) : Math.max(...x.children.map(c => depth(c, d + (x.len || 0)))));
  const maxD = method === 'nj' ? depth(t) : t.h;
  const sx = (d) => 20 + d / (maxD || 1) * (W - 110);
  let out = '';
  const draw = (x, d) => {
    if (x.name) { const y = 20 + leaves.indexOf(x.name) * 28; out += `<text x="${sx(d) + 6}" y="${y + 4}" class="lab">${x.name}</text>`; return y; }
    const ys = x.children.map(c => { const dc = method === 'nj' ? d + (c.len || 0) : (c.name ? maxD : maxD - c.h); const y = draw(c, dc); out += `<line x1="${sx(d)}" y1="${y}" x2="${sx(dc)}" y2="${y}" class="ax"/>`; return y; });
    out += `<line x1="${sx(d)}" y1="${Math.min(...ys)}" x2="${sx(d)}" y2="${Math.max(...ys)}" class="ax"/>`;
    return (Math.min(...ys) + Math.max(...ys)) / 2;
  };
  draw(t, method === 'nj' ? 0 : 0);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="推定した系統樹">${out}</svg>`;
}
function sameTopo(t, truth) {
  // 無根の木として比べる：2〜3 葉のまとまり（分割）の集合
  const all = []; const w = (x) => (x.name ? all.push(x.name) : x.children.forEach(w)); w(t);
  const splits = (cl) => new Set(cl.map(c => c.split(',')).filter(s => s.length >= 2 && s.length <= all.length - 2).map(s => { const o = all.filter(n => !s.includes(n)).sort(); return [s.sort().join(','), o.join(',')].sort()[0]; }));
  const want = splits(['種A,種B', '種C,種D']), got = splits(M.clades(t));
  return [...want].every(s => got.has(s));
}
