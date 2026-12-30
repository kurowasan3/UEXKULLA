# UEXKULLA（大学生物）

UEXKULLA は，用語を覚えるのではなく，生命の仕組みを自分の頭で推理して解ける力をつける大学生物の演習アプリです（v0.4）．
大学物理の演習アプリ [SPINOZA（ぶつりば）](https://github.com/kurowasan3/SPINOZA) と同じエンジン・同じ仕組み（復習の時期の推定・自動採点・同期・オフライン）で動き，問題と画面の一部が生物用です．
高校生物アプリ [FLORA](https://github.com/kurowasan3/FLORA) の出題形式（一問一答・正誤・順序・因果・計算・実験考察・論述）も取り入れています．
iPhone・iPad・PC のブラウザで動き，ホーム画面に追加するとアプリとして使えます（PWA）．

名前は，生き物はそれぞれ自分の「環世界（Umwelt）」の中に生きていると考えた生物学者ユクスキュル（Jakob von Uexküll）から．

## 収録

15科目・60分野（`tools/bio_fields.py`）．**487問・60分野**（全15科目に問題あり．各分野6〜17問）．問題数の内訳は `python3 tools/audit_content.py` と `content/` で確かめられる．

生化学 → 分子生物学 → 細胞生物学 → 遺伝学 → 発生生物学 → 神経科学 → 動物生理学 → 植物生理学 → 免疫学 → 微生物学 → 進化学 → 生態学 → 生物統計とバイオインフォマティクス → 数理生物学 → 融合

| 科目 | 問題数 |
|---|---|
| 生化学 | 44 |
| 分子生物学 | 56 |
| 細胞生物学 | 52 |
| 遺伝学 | 67 |
| 発生生物学 | 35 |
| 神経科学 | 29 |
| 動物生理学 | 27 |
| 植物生理学 | 20 |
| 免疫学 | 27 |
| 微生物学 | 17 |
| 進化学 | 29 |
| 生態学 | 28 |
| 生物統計とバイオインフォマティクス | 23 |
| 数理生物学 | 18 |
| 融合 | 15 |

難易度：0=基礎（意欲的な高校生でも解ける）・1=標準・2=演習・3=院試・4=院試難関．
難易度とは別に **頻出度**（高・中・低）があり，演習ではまだ解いていない問題のうち頻出度の高いものを優先して出します．

## できること

- **学ぶ（v0.4）**：概念データベース（95 の概念・前提と関連）を中心に、教材と問題をつなぐ。下のタブ「学ぶ」から 6 つの領域へ
  - **概念・構造**：概念マップ（定義・詳細・前提・関連・教材・問題・出典・理解度）と、**インタラクティブな図** 13 枚・106 か所（部位の構造と機能・ラベル切替・拡大縮小・名前／機能／位置を答える・順に並べる・構造と機能の対応）
  - **生命現象**：アニメーション 34 本（複製・転写・スプライシング・翻訳・折りたたみ・細胞周期・減数分裂・アポトーシス・小胞輸送・酵素・ATP 合成酵素・解糖系・クエン酸回路・電子伝達系・静止膜電位・活動電位・シナプス・誘導・蒸散流・T 細胞・ウイルスの増殖・V(D)J 組換え・RNA 干渉・クロマチン・相補性検定・腎臓の対向流増幅・体節と Hox・幹細胞・光周性・染色体の変化・細菌の遺伝子の受け渡し・変異と修復・実験デザイン・細胞間結合）。活動電位はホジキン＝ハクスリー方程式を解いて動かす
  - **因果・システム**：14 のネットワーク（lac オペロン・血糖・甲状腺軸・cAMP・MAPK・p53・Wnt・伸張反射・負のフィードバック・炎症・インターフェロン・発酵・合成経路の順番・オーキシン）。予測・操作（増やす／減らす／ノックアウト）と理由。定量モデル（グッドウィン・バーグマン）は仮定と限界つきで別に
  - **数理・法則**：22 の法則（MM・LB・HH の式・ネルンスト・GHK・ホジキン＝ハクスリー・HW・地図関数・指数・ロジスティック・LV・モルフォゲンの勾配・ハミルトン則・クライバー・ウェーバー＝フェヒナー・育種家の方程式・拡散・水ポテンシャル・ヒルの式・クリアランス・SIR・選択と浮動）。式・変数と単位・導出・適用条件・スライダーで動くグラフ・計算例
  - **実験・解析**：実験シミュレーター 7 つ（目的→条件→予測→実行→結果→解析→考察。酵素の速度・pH・温度、電気泳動、qPCR、パッチクランプ、静止膜電位）とデータ解析（表の編集・系列・回帰とパラメータ推定・生存曲線・発現比較）
  - **配列・研究**：配列の表示と翻訳・ORF、アラインメント（NW・SW・BLOSUM62・DP 行列）、BLAST の考え方、系統樹（JC 補正・UPGMA・近隣結合法）、論文の図表を読む問題
  - **理解度と学習経路**：問題と学ぶの課題の結果から概念ごとの理解度を計算。間違えた問題の直後に「この問題の概念」と学習経路（前提の復習 → 図 → アニメ → 式 → 実験 → 類題）。定着度に弱点と前提の不足、今日に「学び直す」カード
  - 数理モデルは `js/learn/models.js` の純粋関数で、`tests/learn_models.test.mjs` が解析解・教科書と原著の例と照合する。設計は [docs/learning-platform.md](docs/learning-platform.md)
- **SPINOZA と同じ**：今日の演習・分野ごと・全分野ランダム・復習（忘れ方を問題ごとに推定）・段階ヒント・自信度・定着度（科目のレーダー図）・検索・問題セット・ブックマーク・アカウントと同期・オフライン・ライト／ダーク
- **出題形式（UEXKULLA で追加）**：1つの問題の中で小問ごとに形式を混ぜられる
  - **一問一答**：語句を入力（別名・表記ゆれを吸収）
  - **選択**：文章の選択肢から1つ（解答の形式が記述式でも選択肢で出す）
  - **正誤・すべて選ぶ**：当てはまるものを過不足なく選ぶ．判定後は「選び忘れ」も示す
  - **順序・過程**：タップした順に番号が付く．判定後は正しい位置を示す
  - **因果関係**：「○○を加えたら△△は増える・減る・変わらない」を量ごとに答える
  - **計算**：濃度・速度論・確率・物質収支など（有効数字に応じて ≈ で許容）
  - **実験考察・論述**：要点つきの自己採点
  - **化学式・反応式**（v0.3）：$\mathrm{C_6H_{12}O_6}$，$\mathrm{HCO_3^-}$ や反応式を入力して自動採点（組成と電荷で照合．書く順・係数の倍は問わない．入力は数式で表示）
  - **構造式を選ぶ**（v0.3）：選択肢が構造式の図
- **図**（v0.3）：構造式・家系図・電気泳動・グラフ・系統樹・模式図を問題文と選択肢に入れる．作図仕様（`figs/*.json`）から SVG を作り，明暗の設定に合わせて色が変わる．図は73枚で，53問に使用
- **問題セット**：基礎ひとまわり・実験考察あつめ・計算で解く生物学・院試の総まとめ
- **計算トレーニング**：濃度と希釈・遺伝の確率・集団遺伝（ハーディー＝ワインベルグ）・酵素速度論・増殖と減衰・膜の電気（ネルンスト式）・生体エネルギー（ΔG°'）
- **グラフの例**：ミカエリス＝メンテンと競合阻害・ヒル式・酸素解離曲線・ロジスティック成長・ロトカ＝ヴォルテラ・遺伝子トグルスイッチ・フィッツヒュー＝南雲・ハーディー＝ワインベルグ・固定確率・SIR モデル・モルフォゲン勾配 など
- マスコットはウニの **ウム**（環世界 Umwelt から．ユクスキュルはウニの反射の研究もした）

## 問題を足す

問題は `new/*.json`（検査済みの JSON）から問題管理表を作り，管理表から `content/`・`data/` を作ります．書き方は [tools/PROBLEM_GUIDE.md](tools/PROBLEM_GUIDE.md)．

```sh
pip3 install openpyxl jsonschema sympy antlr4-python3-runtime==4.11 rdkit==2026.9.3
python3 tools/make_figs.py                         # figs/*.json（作図仕様）→ content/figs/*.svg
python3 tools/validate_new.py new/〇〇.json        # 検査（「すべて OK」まで直す）
python3 tools/make_xlsx.py                        # new/*.json（id があれば同じ問題 ID を保つ） → UEXKULLA問題管理表.xlsx
python3 tools/import_xlsx.py UEXKULLA問題管理表.xlsx  # content/ と data/ を作り直す（選択肢も）
node tests/run.mjs                                # 検査（--e2e でブラウザの通し操作も）
```

- 分野ID（`BC-01` など）は `content/taxonomy.json` で固定．問題ID（`BC-01-001`）は変えない・消さない．出さない問題はタグに `非表示`
- 新しい分野は `tools/bio_fields.py` の `EXTRA_FIELDS` に足して `--new-fields` を付けて取り込む
- 問題セットは `content/collections/` に JSON を置いて `python3 tools/build_app_data.py`

## アカウントと同期（Supabase）

アカウントは Lemma・SPINOZA と共通の Supabase プロジェクトを使い，学習記録は表 `uexkulla_state` に保存します．

1. Supabase の SQL Editor で `supabase/schema.sql` を1回実行（表と RLS）
2. 続けて `supabase/guard.sql` を実行（サーバー側の検査）．Lemma 側で新しい版を適用済みなら末尾のトリガーの行だけ
3. 接続先は `js/config.js`

端末の記録は `uexkulla.v1` に保存します（SPINOZA の記録とは混ざりません）．

## 公開する

`main` に push すると GitHub Actions が検査（`node tests/run.mjs --e2e`）を行い，通ったら配信用の `dist/` を配置します．

- **GitHub Pages**（既定）：Settings → Pages → Source を「**GitHub Actions**」にする．`https://kurowasan3.github.io/UEXKULLA/` で開ける
- **Cloudflare Pages**：Variables `CF_PAGES_PROJECT`，Secrets `CLOUDFLARE_API_TOKEN`・`CLOUDFLARE_ACCOUNT_ID` を登録するとこちらに配置
- 更新したら `sw.js` の `VERSION` を上げる

ローカルで試すときは `python3 -m http.server` を実行して `http://localhost:8000` を開きます．

## 構成

SPINOZA と同じ（`js/`・`content/`・`data/`・`tools/`・`tests/`・`supabase/`・`docs/`）．UEXKULLA で足した・変えたもの：

```
tools/bio_fields.py      科目・分野・難易度の一覧（取り込みの入口）
tools/PROBLEM_GUIDE.md   問題の作り方（生物用の答えの書式を含む）
new/                     問題の元データ（検査済み JSON）
js/answer.js             選択{…}・語句{…}・複数選択{…}・順序{…}・化学式{…}・反応式{…} の採点
js/chem.js               化学式・反応式の読み取りと照合
js/learn/                学ぶ（core：理解度と学習経路、models：数理モデル、diagrams・anim・causal・laws・labs・analysis・bioinfo：各教材）
content/learn/           概念データベースと教材（concepts・diagrams（＋SVG）・anims・nets・laws・labs・datasets・seqs・sources）→ tools/build_learn.py → data/learn.json
figs/                    図の作図仕様 → tools/make_figs.py → content/figs/*.svg
js/app.js                文章の選択肢・すべて選ぶ・並べかえの画面，生物の用語集・グラフの例
js/drill.js・ui.js       生物の計算トレーニング・ウニのウム
content/collections/     問題セット
```

`docs/` は Lemma の設計書で，エンジンと共通です（例は受験数学のもの）．

## 設計の根拠

- 想起練習・分散学習：Dunlosky et al. (2013), *Psychological Science in the Public Interest*
- 交互練習：Rohrer et al. (2020), *Journal of Educational Psychology*
- 答えを出さないAI支援：Bastani et al. (2025), *PNAS*

大学生物（とくに院試レベル）での効果は未検証です．
