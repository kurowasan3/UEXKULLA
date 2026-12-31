// 検算の式（content/quality/checks.json）を、アプリと同じ部品で評価・採点する（tools/audit_bio.py から呼ぶ）
//   式の解析：js/parser.js（アプリの入力欄と同じ、制限された文法。数値・四則・べき乗・決まった関数と定数・変数だけ）
//   採点：js/answer.js の parseSpec と checkField（学習者が答えを入力したときと同じ値・同じ許容誤差で比べる）
// 入力（標準入力）：[{ id, part, expr, vars: {名前: 値}, field, spec }]
// 出力（標準出力）：[{ status: 'pass'|'fail'|'error', code?, msg?, value?, spec? }]
import { parse, compile, freeVars } from '../js/parser.js';
import { parseSpec, checkField } from '../js/answer.js';

const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const jobs = JSON.parse(Buffer.concat(chunks).toString('utf8'));

const out = jobs.map((j) => {
  let ast;
  try { ast = parse(j.expr); } catch (e) { return { status: 'error', code: 'D.parse_error', msg: `式を解析できない：${j.expr}（${e.message}）` }; }
  const used = [...freeVars(ast)];
  const missing = used.filter((v) => !(v in j.vars));
  if (missing.length) return { status: 'error', code: 'D.undefined_variable', msg: `vars に無い名前を使っている：${missing.join(', ')}` };
  const value = compile(ast)(j.vars);
  if (!Number.isFinite(value)) return { status: 'error', code: 'D.not_finite', msg: `式の値が有限でない：${value}` };
  const n = String(j.part).replace(/[()（）]/g, '');
  const part = parseSpec(j.spec).parts.find((p) => p.n === n);
  if (!part) return { status: 'error', code: 'D.no_part', msg: `採点の指定に小問 ${j.part} が無い` };
  const field = part.fields[j.field || 0];
  if (!field || field.kind !== 'expr') return { status: 'error', code: 'D.not_numeric', msg: `小問 ${j.part} の採点の指定が数値でない` };
  const r = checkField(field, { mode: 'plain', text: String(value) });
  const spec = (field.tol ? '≈' : '') + field.src + (field.tol ? ` (${+(field.tol * 100).toPrecision(6)}%)` : '');
  return { status: r.ok ? 'pass' : 'fail', value, spec };
});
process.stdout.write(JSON.stringify(out));
