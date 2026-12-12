# [Dispositif](https://elle-et-noire.github.io/dispositif/)

Astroベースの記事サイトです。記事はビルド時にMarkdownからHTMLへ変換し、数式はMathJax v4のCHTMLとして出力します。ブラウザー側ではMathJaxを実行せず、数式フォントも同一オリジンから配信します。文中の数式と前後の文字の間は少し空けます。その位置で行を折り返したときは、空きを行末で消し、次の行の先頭には出しません。支援技術には、各数式をTeXのソースで読ませます（`role="img"` と `aria-label`。理由は `docs/math-accessibility.md`）。

## 構成

```text
/
├── docs/
│   ├── article-open.md                  # 記事を開くまでの処理、計測方法、採らなかった方式
│   ├── column-layout.md                 # 段組みの実装
│   └── math-accessibility.md            # 数式の読み上げの方式と理由
├── lib/                    # 記事取得、Markdown前処理、MathJax変換、数式フォントの抽出、数式の読み上げ名、目次、単体テスト（*.test.ts）
├── post/                   # Markdown記事
├── slides/                 # スライド形式の記事
├── public/
│   └── fonts/mjx/          # predev / prebuildで生成
├── scripts/
│   ├── copy-math-fonts.mjs
│   └── measure-article-open.mjs  # 記事を開くまでの時間の計測
├── src/
│   ├── components/
│   ├── icons/              # 段組み切り替えアイコン
│   ├── layouts/
│   ├── pages/
│   │   ├── index.astro
│   │   └── [slug].astro
│   ├── scripts/            # 段組み、読書位置の履歴、数式フォントの先読み、背景の一覧
│   └── styles/             # globals.css、column-layout.css
└── tests/                  # ビルド結果のリンク検査（links.test.mjs）、ブラウザーテスト（*.browser.test.mjs）と共通の準備処理（browser.mjs）・段組みの操作（column-controls.mjs）
```

今後の予定と残っている課題は `ROADMAP.md` にまとめています。

## コマンド

```sh
npm install
npm run dev -- --background
npm run build
npm run astro -- check
```

バックグラウンドの開発サーバーは次のコマンドで管理できます。

```sh
npx astro dev status
npx astro dev logs
npx astro dev stop
```

数式フォントは `predev` / `prebuild` の `scripts/copy-math-fonts.mjs` で用意します。開発サーバーの起動中に再実行しても、フォントの配信は途切れません（理由はスクリプトのコメント）。

記事の数式に誤りがあると、`npm run build` は失敗し、記事のファイル名と誤った数式のTeXを表示します。誤りとして扱うのは、TeXの文法の誤り、未定義のマクロ、記事内にないラベルを指す `\ref`・`\eqref`、閉じていない波括弧や区切り記号です。開発サーバーでは、その記事を開くとエラーを表示します。

## テスト

次の検査はプルリクエストごとにCIで実行し、すべて成功したときだけmainからGitHub Pagesへデプロイします（`.github/workflows/deploy.yml`）。文書（`README.md`、`ROADMAP.md`、`AGENTS.md`、`docs/`）だけの変更では実行しません。ローカルでも同じコマンドで実行できます。

```sh
npm run astro -- check
npm test               # lib/*.test.ts の単体テスト
npm run build
npm run test:links     # npm run build の後に
npm run test:browser   # astro preview などを起動した状態で
```

テストを追加する基準は `AGENTS.md` の「テストの追加」にあります。

`npm test` は、段組みの座標（Home／Endの対称性・縦操作専用の余白・片軸操作・到達経路によらない位置・本文の被覆・有限平面・位置復元・ネイティブ座標の読み戻し、小数のネイティブ座標で往復しても投影原点が揺れないこと）、段組みの選択、読書位置の履歴、数式フォント、数式の読み上げ名を確かめます。

`npm run test:links` は、`dist/` の全ページについて、サイト内へのリンクと読み込むファイル（`href`、`src`、`<style>` の `url()` など）の行き先が `dist/` にあり、ベースパス（`astro.config.mjs` の `base`）の下を指すこと、`#id` へのリンク（目次、式番号への参照、脚注など）の行き先と `aria-controls` などが指すidがそのページにあること、idが重複しないことを確かめます。外部サイトへのリンクはたどりません。

`npm run test:browser` は、開発サーバーまたはビルド済みサイトのプレビューを起動した状態で実行します。初回と、`playwright-core` を更新した後は、`npx playwright-core install chromium firefox` で検証用ブラウザーを用意します。既存のChromiumは `TEST_BROWSER_PATH`、別のサーバーは `TEST_BASE_URL` で指定できます。ChromiumとFirefoxの両方で実行するテストは、`TEST_ENGINES=chromium` のように実行するブラウザーを絞れます。対象サイトのURL、ブラウザーの起動、段組みの開始待ちなど、テストに共通の準備処理は `tests/browser.mjs` にまとめています。段組みが始まる前のスクロールは失われ、本文の後半が表示される前のスクロールは表示済みの本文の末尾で止まるので、記事を操作するテストは `waitForColumnLayout` で待ってから操作します。

各ブラウザーテストが確かめることは次のとおりです。「両方」はChromiumとFirefox、それ以外はChromiumだけで実行します。

| `tests/<名前>.browser.test.mjs` | ブラウザー | 確かめること |
| --- | --- | --- |
| `column-assembly` | 両方 | n段の本文が、一覧から開くときは差し替えの時点で、直接開く・再読み込みするときは最初のレイアウトから段の幅にあること。ハッシュ付きのURLでも、再読み込みでスクロールした位置に戻ること。表示した時点で見えている段が埋まること |
| `column-background` | Chromium | 一覧へ戻るときのフォーカス表示、背景の閉じるリンクがポインター専用であること、一覧のスクロール、紙面の角の形、誤って閉じないこと、印刷、上部目次の矢印 |
| `column-bounds` | Chromium | 複数のズーム倍率と異なる縦位置で、横操作だけで全文を読めること。縦操作で横位置が動かず、ホイールで端の部分段が高さ0まで縮み、上下端に余白が足されないこと。横操作では外側余白を作れず、縦操作で作った余白から横へ連続して戻れること。Home／Endの整数座標が毎回一致すること |
| `column-edges` | Chromium | 切り替えボタンが直接表示されること。ネイティブの横バーのドラッグとHome / Endで、先頭・末尾の基準配置へ到達できること |
| `column-fragments` | Chromium | 数式・コード・表・番号付きリスト・画像・SVGの断片が、元本文と同じ位置・組版を保つこと。表示外のブロックを削除し、表示中の断片を再利用すること。横にスクロールする数式・表の複製でTabが止まらないこと。表示外に折りたたみがあっても開閉・コードコピー・ハッシュ移動が動くこと。n段だけコードを段幅で折り返すこと |
| `column-initial-paint` | 両方 | 記事の最初の描画が、選んだ段組みになるまで待つこと |
| `column-layout` | Chromium | デスクトップ幅とモバイル幅で本文を縦横にスクロールし、段の下端まで正しい本文が描画されること（スクリーンショットの画素で判定）。高速入力の移動量が端で切り捨てられないこと。描画更新を止めてもネイティブには移動でき、再開後に見えている段が埋まること。スクロールの処理より前に描かれたフレームでも、小刻みにスクロールした後の複製した段が本文で埋まり、記事末尾の白い面が本文と一緒に動くこと。数式記事をCPUを遅くした状態で速く往復し、本文全体のスタイル再計算が再発しないこと |
| `column-margins` | Chromium | 本文の余白が横移動と一緒に画面外へ流れ、横バーの左右余白が固定されること |
| `column-motion` | Chromium | 左右キーのアニメーション・連打・中断・動きを減らす設定。中断したタップが紙面の外でも一覧へ戻らないこと。標準の横バーの矢印のクリック・長押しで本文だけが動き、端で止まること |
| `column-ordinary-navigation` | 両方 | 通常の遷移と履歴で、読書位置・一覧の位置・フォーカスを保つこと。背景の一覧が開く直前の位置に見え、`inert` と `aria-hidden` で外れ、段間のクリック・閉じるボタン・ブラウザーの戻るで一覧へ戻ると、1段・n段とも一覧の位置とフォーカスが戻ること。段組みの選択の保存と既定値。記事が別の段組みで先に描画されないこと。段組みの開始が失敗・遅延したときに1段へ戻ること。印刷後にn段の位置へ戻ること |
| `column-pixel-grid` | Chromium | n段の本文の translate × devicePixelRatio が整数になり、表示倍率が変わると動いていない段も丸め直すこと（ヘッドレスのChromiumではぼやけ自体は再現しない） |
| `column-review-fixes` | Chromium（1件は両方） | 本文内リンク・ハッシュ・再読み込み・段組みの切り替えで、読書位置と折りたたみの開閉状態を保つこと。目次・折りたたみのキーボードフォーカス。保存済みの履歴が壊れていても新しい位置を保存すること。本文の再計測を待つ間のスクロールも読書位置に反映すること（両方） |
| `column-scrollbars` | Chromium | 本文自身の縦バーを右端に表示し、上下矢印・長押し・ドラッグ・キーで操作できること |
| `column-scroll-performance` | Chromium | 縦横のネイティブスクロールの途中でJSが位置を書き戻さないこと。拡大表示で、段内の横移動が実際に進みながら本文・背景・レールのスタイルと本文DOMを更新しないこと |
| `column-url` | 両方 | `?columns=` で記事を開く段組みを指定できること |
| `math-font-prefetch` | 両方 | 記事リンクのホバーでその記事の数式フォントだけを読み込み、開いた後に読み直さないこと。読み込み中のフォントがあっても記事を表示すること |
| `math-fonts` | Chromium | フォントの準備処理を再実行しても全フォントを配信でき、1段・n段・記事遷移後も数式フォントを使えること。数式の記事が使うフォントだけをpreloadすること |
| `math-speech` | Chromium | 数式がTeXのソースを名前にした画像として読み上げの対象になり、字形の文字が外れること。はみ出したディスプレイ数式だけが名前を持つTabの停止位置になり、幅が変わると付け外しされること |
| `slides` | 両方 | 記事一覧との往復、スライド間の式参照・履歴、図のキー操作と状態保持、通読と印刷の段階表示 |
| `single-column` | Chromium | 1段の目次を右へ寄せ、操作ボタンと一緒に追従させること。標準バー越しに背景が透け、キー・矢印・段組みの切り替え・紙面外のホイールで記事自身がスクロールすること |
| `toc` | Chromium（閉じた節への移動は両方） | 1段のサイドバー目次とn段の上部目次を切り替えて使えること。閉じた節の見出しへの目次移動と、その後のキーボードフォーカス |

本文全体のスタイル再計算がFirefoxだけで再発しても、どのテストも検知できません。この検査は `column-layout` にあり、Chromiumでしか実行しません。

テストで確かめられない項目は、`ROADMAP.md` の「手作業での確認」の一覧で確認します。

### WebKitでの検証

PlaywrightのWebKitを指定して、主要な読書操作を確認できます。`npm run build` の後に `npx astro preview --background` を起動し、`TEST_BASE_URL` をベースパスまで含む配信先に合わせます。

```sh
npx playwright-core install webkit
TEST_BASE_URL=http://localhost:4321/dispositif/ TEST_ENGINES=webkit \
  node --test --test-name-pattern='^webkit:' \
  tests/column-assembly.browser.test.mjs \
  tests/column-ordinary-navigation.browser.test.mjs \
  tests/column-review-fixes.browser.test.mjs \
  tests/column-url.browser.test.mjs tests/toc.browser.test.mjs
```

結果に `webkit:` で始まる検査が出ます。CDPを使う検査はChromiumで実行します。Safari実機での確認項目は[ロードマップ](ROADMAP.md#webkitの検証)にあります。

## 対話型スライド

記事一覧には通常の記事とスライド形式の記事が投稿日順に並びます。タイトルに「スライド」と付いた記事を開くと、1枚ずつ読み進められます。[対称多項式への入門](https://elle-et-noire.github.io/dispositif/slides/symmetric-polynomial/)では、二つの変数を選んで値を交換し、Young図形の行末の箱を増減できます。

- 紙面の左右にある矢印、左右キー、PageUp・PageDown、横スワイプでページを送ります。次へ進むと説明が一段階ずつ現れます。
- 上部には横並びの目次とページ数が表示されます。目次は横にスクロールでき、現在のページを強調します。目次から途中のページに移動でき、アドレスを共有すると同じページを開けます。
- 通読でも発表でも、紙面の周囲にぼけた記事一覧が見えます。背景をクリックするか右上の×を押すと、記事一覧に戻ります。
- 発表画面の文書アイコンまたは URL の `?view=read` で、通常の記事と同じ紙面に全ページと全段階を続けて表示します。紙面右上のスクリーンのアイコンで発表に戻ります。ブラウザーの印刷でも全段階が出ます。JavaScriptを無効にしても本文、数式と初期状態の図を読めます。

### スライド形式の記事を書く

1. `slides/<slug>.md` または `slides/<slug>/index.md` を作り、冒頭のYAMLに `title` と `publish` を書きます。
2. 前後に空行を置いた独立行の `---` で改ページします。表紙と章扉に `#`、各ページの題に `##` を使います。見出し末尾に `{#young}` のように書くと、題を変更してもリンクを使えます。
3. 追加で表示する説明を独立行の `:::step` と `:::` で囲みます。数式、式番号、式参照は通常の記事と同じTeXの記法で書きます。
4. 図は `widget permutation` または `widget young-diagram` を指定したコードフェンスの中にYAMLで設定します。[対称多項式への入門の原稿](slides/symmetric-polynomial/index.md)に両方の例があります。

`npm run build` と `npx astro preview --background` を実行し、プレビューの `/dispositif/slides/<slug>/` で確認します。構文の処理と図の追加方法は[対話型スライドの実装](docs/interactive-slides.md)にあります。

## 記事の段組み

通常の記事は1段表示とn段表示のどちらでも読めます。n段表示では本文を画面の高さの段に分けて横に並べ、縦にも横にもスクロールして続きを読めます。JavaScript無効時と印刷時は通常のレイアウトです。

- 切り替え: 段組み切り替えアイコンで切り替えます。1段では記事右上、n段では上部目次の右側にあります。アイコンは切り替え先の段組みを示し、ツールチップと、読み上げ用の名前と押下状態を持ちます。切り替えても、読んでいた箇所の近くを表示します。
- 選択の保存: 選んだ段組みはブラウザーに保存します。選んでいないときは、画面幅にかかわらず1段です。
- URLでの指定: 記事のURLに `?columns=multi` または `?columns=single` を付けると、保存された選択より優先してその段組みで開きます（例: `/dispositif/symmetric-polynomial/?columns=multi#見出しid`）。この指定は保存せず、URLも書き換えません。指定付きで開いた後に切り替えた場合、再読み込みと戻る・進むでは切り替え後の段組みで開きます。
- 読書位置: 記事内リンクやハッシュの移動も含め、ブラウザー履歴の項目ごとに読書位置と折りたたみの開閉状態を覚え、戻る・進む・再読み込みで復元します。本文内のリンクは1段・n段とも履歴の項目を増やし、目次と式番号への参照は今の項目を書き換えます。
- キー操作（n段）: PageDown / Spaceで見えている段の分だけ進み、PageUp / Shift+Spaceで戻ります。左右キーで1段分横へ動き、Home / Endで先頭・末尾へ移ります。先頭・末尾へのボタンや段組みの設定パネルはありません。
- 目次: 本文のh2・h3を載せます。引用の中の見出しは引用元の文章の見出しなので載せません。脚注の欄の、画面に表示しない読み上げ用の見出しも載せません。見出しの数式は本文と同じ形で表示します。1段では本文の右側に縦に並べ、閉じるボタン・切り替えアイコンと一緒にスクロールに追従させます。狭い画面では記事右上の矢印で開閉し、見出しの選択・外側のクリック・Escで閉じます。n段では上部に横一列に並べ、閉じません。収まらない見出しはスクロールバー・タッチ・ホイール・左右の三角ボタンで送ります。どちらも読書中の見出しを強調して表示範囲に収め、目次の中を動かしても本文の位置は変わりません。JavaScript無効時も1段の目次とリンクを使えます。
- 一覧へ戻る: 右上の閉じるボタン（1段の広い画面ではヘッダーの「記事一覧」も）で戻ります。紙面の外の背景をクリックしても戻れますが、このリンクはポインター専用で、Tab移動と読み上げの対象から外しています。左右キーで動いている本文をクリック・タップで止めたときは、止めるだけで一覧へは戻りません。

アイコンの編集元は `src/icons/single-column.svg` と `src/icons/multi-column.svg` です。段幅・間隔・n段の紙面と文字の色・スクロールバーの太さは、`src/styles/column-layout.css` の `:root` のCSS変数で調整できます。紙面の色・影・丸角は `src/styles/globals.css` の `--note-*` で1段・n段に共通です。段の組み立て方、座標と移動範囲、スクロールの扱い、保存の仕組み、制約は `docs/column-layout.md` にあります。

## 記事を開くまでの処理

一覧から記事を開くときと記事を直接読み込むときの表示を速くする処理、計測の手順、採らなかった方式、残っている課題は `docs/article-open.md` にあります。
