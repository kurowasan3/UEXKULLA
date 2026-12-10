import { parseSpec, checkField, fieldTeX } from '../js/answer.js';
// 自動採点（answer.js）の回帰テスト
let passed = 0;
const spec = parseSpec(`(1) 14/3
(2) 最大値：7/4 ; 最小値：-3-2sqrt(3)
(3) {1, 35, 251, 505}
(4) (30/11, 48/11)
(5) 9:4
(6) a<-3 または 3<a
(7) 場合分け{ m<=1/2 → 6-2m | m>=1/2 → (14m+8)/3 }
(8) 証明
(9) 18個
(10) -16<k<9
(11) {4+sqrt(5), 4-sqrt(5)}
(12) 120°
(13) $y$：9x-16
(14) 3*2^(n-1)-n-1
(15) なし
(16) 場合分け{ a<0 → a | 0<=a<=2 → -a^2+a | a>2 → 4-3a }`);
const P = (n) => spec.parts.find(p => p.n == n).fields;
const T = (n, i, inp, want) => { const r = checkField(P(n)[i], typeof inp === 'string' ? { mode: 'plain', text: inp } : inp); const pass = r.ok === want; if (!pass) console.log('FAIL', n, JSON.stringify(inp), r); else passed++; if(!pass) process.exitCode=1; };
T(1,0,'14/3',true); T(1,0,'4.6667',false); T(1,0,'28/6',true);
T(2,0,'7/4',true); T(2,1,'-3-2√3',true); T(2,1,'-3+2√3',false);
T(3,0,'505, 251, 35, 1',true); T(3,0,'1,35,251',false);
T(4,0,'(30/11, 48/11)',true); T(4,0,'(48/11, 30/11)',false);
T(5,0,'18:8',true); T(5,0,'4:9',false);
T(6,0,'a<-3, a>3',true); T(6,0,'a<-3 または a>=3',false); T(6,0,'-3<a<3',false); T(6,0,'a < -3 or 3 < a',true);
T(7,0,{mode:'cases',rows:[{cond:'m<1/2',val:'6-2m'},{cond:'m>=1/2',val:'(14m+8)/3'}]},true);
T(7,0,{mode:'cases',rows:[{cond:'m<1/2',val:'6-2m'}]},false);
T(7,0,{mode:'cases',rows:[{cond:'m<1',val:'6-2m'},{cond:'m>=1',val:'(14m+8)/3'}]},false);
T(7,0,'6-2m',false);
T(8,0,'',null);
T(9,0,'18',true); T(9,0,'18個',true);
T(10,0,'-16<k<9',true); T(10,0,'-16<=k<9',false); T(10,0,'k>-16 かつ k<9',true);
T(11,0,'4±√5',true); T(11,0,'4-√5, 4+√5',true);
T(12,0,'120',true);
T(13,0,'y=9x-16',true); T(13,0,'9x-16',true);
T(14,0,'3·2^(n-1)-n-1',true); T(14,0,'(3/2)2^n-n-1',true); T(14,0,'3·2^n-n-1',false);
T(15,0,'なし',true); T(15,0,'x>1',false);
T(16,0,{mode:'cases',rows:[{cond:'a<=0',val:'a'},{cond:'0<a<2',val:'a-a^2'},{cond:'a>=2',val:'4-3a'}]},true);
// v0.6：度の記号つきの範囲・3乗根
const one = (spec, inp, want) => { const f = parseSpec(spec).parts[0].fields[0]; const r = checkField(f, { mode: 'plain', text: inp }); if (r.ok !== want) { console.log('FAIL', spec, inp, r); process.exitCode = 1; } else passed++; };
one('(1) 30<=θ<=150', '30°<=θ<=150°', true);
one('(1) {60°, 180°}', '60, 180', true);
one('4^(1/3)-2', '2^(2/3)-2', true);
// UEXKULLA：化学式・反応式
one('(1) 化学式{ C6H12O6 }', 'C6H12O6', true);
one('(1) 化学式{ C6H12O6 }', 'H12C6O6', true);
one('(1) 化学式{ C6H12O6 }', 'C₆H₁₂O₆', true);
one('(1) 化学式{ C6H12O6 }', 'C6H12O5', false);
one('(1) 化学式{ C6H12O6 }', 'c6h12o6', false);
one('(1) 化学式{ HCO3^- }', 'HCO3-', true);
one('(1) 化学式{ HCO3^- }', 'HCO3', false);
one('(1) 化学式{ Ca^2+ }', 'Ca2+', true);
one('(1) 化学式{ Ca^2+ }', 'Ca++', true);
one('(1) 化学式{ Ca^2+ }', 'Ca+', false);
one('(1) 化学式{ SO4^2- }', 'SO42-', true);
one('(1) 化学式{ NH4^+ }', 'NH4+', true);
one('(1) 化学式{ Ca(OH)2 }', 'CaO2H2', true);
one('(1) 化学式{ NAD^+ }', 'NAD+', true);
one('(1) 化学式{ CO }', 'Co', false);
one('(1) 反応式{ C6H12O6 + 6O2 -> 6CO2 + 6H2O }', '6O2+C6H12O6→6H2O+6CO2', true);
one('(1) 反応式{ C6H12O6 + 6O2 -> 6CO2 + 6H2O }', '2C6H12O6 + 12O2 = 12CO2 + 12H2O', true);
one('(1) 反応式{ C6H12O6 + 6O2 -> 6CO2 + 6H2O }', 'C6H12O6 + O2 -> CO2 + H2O', false);
one('(1) 反応式{ C6H12O6 + 6O2 -> 6CO2 + 6H2O }', '6CO2 + 6H2O -> C6H12O6 + 6O2', false);
one('(1) 反応式{ NADH + H^+ + 1/2O2 -> NAD^+ + H2O }', 'NADH+H++1/2O2->NAD++H2O', true);
one('(1) 反応式{ ATP + H2O -> ADP + Pi }', 'ATP + H2O → ADP + Pi', true);
one('(1) 反応式{ CO2 + H2O <=> HCO3^- + H^+ }', 'CO2 + H2O ⇌ H+ + HCO3-', true);
one('(1) 反応式{ 6CO2 + 12H2O -> C6H12O6 + 6O2 + 6H2O / 6CO2 + 6H2O -> C6H12O6 + 6O2 }', '6CO2+6H2O->C6H12O6+6O2', true);
one('(1) 反応式{ 6CO2 + 12H2O -> C6H12O6 + 6O2 + 6H2O / 6CO2 + 6H2O -> C6H12O6 + 6O2 }', '6CO2+12H2O->C6H12O6+6O2+6H2O', true);
one('(1) 反応式{ N2 + 8H^+ + 8e^- + 16ATP -> 2NH3 + H2 + 16ADP + 16Pi }', 'N2 + 8H+ + 8e- + 16ATP → 2NH3 + H2 + 16ADP + 16Pi', true);
if (!fieldTeX(parseSpec('化学式{ Fe^3+ }').parts[0].fields[0]).includes('Fe^{3+}')) { console.log('FAIL formula TeX'); process.exitCode = 1; }
if (!fieldTeX(P(7)[0]).includes('cases')) { console.log('FAIL fieldTeX'); process.exitCode = 1; }
console.log(`answer.test: ${passed} 件 OK${process.exitCode ? '（失敗あり）' : ''}`);
