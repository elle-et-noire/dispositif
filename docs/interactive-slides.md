# 記事と対話型スライドの処理

## 記事一覧

[記事一覧](../src/components/ArticleIndex.astro)は、[`lib/post.ts`](../lib/post.ts) が読む通常の記事と [`lib/slides.ts`](../lib/slides.ts) が読むスライド形式の記事を、同じ[記事カード](../src/components/PostCard.astro)で表示します。両形式で同じslugを使えるため、リンク先は形式とslugから決めます。

通常の記事は同じ文書内で開くため、一覧で数式フォントを先読みします。スライド形式の記事はページ遷移で開き、段階の表示と通読の履歴をスライド側で扱います。一覧ではスライドの本文を変換せず、記事用のフォント先読みからも外します。

## 記事本文と段組み

[`lib/preprocess.ts`](../lib/preprocess.ts) はコードを退避し、数式を出現順に集めます。[`lib/mathjax.ts`](../lib/mathjax.ts) の `renderArticleMath` は式番号とラベルを初期化し、渡された数式を一つの文書として組版します。節ごとに呼ぶと、別の節で定義したラベルを参照できません。

n段では画面に見える本文が複製されます。元の要素に直接登録したイベントリスナーは [`column-fragments.ts`](../src/scripts/column-fragments.ts) の `cloneNode` では複製されません。記事が操作を扱う方法は[段組みの実装](column-layout.md#コード操作要素制約)にあります。

## 参考スライドの公開HTML

[interactive-slide](https://github.com/hora-algebra/interactive-slide) は講演の準備とHTMLスライドの制作を支援するエージェント用スキルを配布しています。以下の公開例では、一つのHTML内で表示する `section` を切り替え、URLのフラグメントで各スライドを指定できます。入力欄や回転できる立体図の上で始めたスワイプはページ送りから除外しています。

- [Kan拡張入門の formal concept analysis](https://ryuyahora.jp/assets/web-apps/kan-extension-intro/index.html#2-1/18) は、表で選んだ性質をすべて満たす人物を強調します。表のデータはHTMLにあり、条件に合う列の判定と強調を図のスクリプトが担当します。
- [数学カフェの文字列の回転](https://hora-algebra.github.io/interactive-slide/examples/math-cafe-2026/#C111) では、文字列を回転してできる軌道を計算します。ページの切り替えを図に通知する仕組みがあり、非表示の図のアニメーションを停止できます。

## スライドの静的生成

前処理でコードと数式を退避します。改ページはremarkの構文木にある最上位の区切り線と、原稿上の前後の空行がそろう箇所で行います。段階の開始と終了は最上位の段落中の独立行で、図は最上位のコードフェンスで判定します。変換済みHTMLの見出しにIDを与え、ページと段階の要素にまとめます。数式だけの題にはページ番号を基準にIDを付けます。

[`renderMarkdown`](../lib/convert.ts) はスライド形式でも記事全体のTeXを出現順にまとめて組版します。ページと段階を処理するので、通常の記事とは変換結果のキャッシュを共有しません。MathJaxの出力で使うCSSとローカルフォントは、同じ配信物に含まれます。

## 図の追加

共通の図は `src/widgets/<名前>.widget.ts` と `src/widgets/<名前>.client.ts`、個別の記事専用の図は `slides/<slug>/widgets/` に同じ組を置きます。名前の解決は [`lib/slide-widgets.ts`](../lib/slide-widgets.ts) で行い、共通の図と個別の記事専用の図に同名があればビルドで知らせます。原稿のYAMLはデータとして読み込みます。

- `*.widget.ts` の既定エクスポートは [`defineWidget`](../src/widgets/widget.ts) で宣言します。設定値を検証する関数と、初期状態と読み上げ用の説明をHTMLで返す関数を渡します。[置換の図](../src/widgets/permutation.widget.ts)が実例です。HTMLへ値を含める場合は、検証またはエスケープを行います。
- `*.client.ts` の `mount` は図のHTML要素と検証済みの設定を受け取ります。タイマーや描画を使う図は更新関数を返し、`active` が偽の間はそれらを止めます。`step` は同じページで表示済みの段階数です。通読時はそのページの全段階を数えます。

[`slide-widgets.ts`](../src/scripts/slide-widgets.ts) は各図が初めて表示領域に入ったときに、その図のクライアントモジュールを読み込みます。ページを隠す際も元の要素と状態を保持します。読込に失敗したときは静止状態と説明を残し、状態欄で知らせます。図を含むHTMLはビルドで生成しているため、クライアント側の組版を待たずに読めます。

## ページ送り、通読、印刷

通読は通常の記事と同じ[レイアウト](../src/layouts/Layout.astro)、[紙面と目次](../src/components/ArticlePaper.astro)を使います。背景の一覧に透かしを重ね、紙面とその周囲をスクロール領域にします。発表の配置とアイコンの表示は[スライドの表示規則](../src/styles/slides.css)で切り替えます。

[`slides.ts`](../src/scripts/slides.ts) は現在の見出しIDと表示済みの段階数をブラウザー履歴に持ちます。前後移動は現在の履歴項目を書き換え、目次や式番号のリンクは新しい項目を作ります。深いリンクでは、目的の要素を含むページと段階を開いてからフォーカスを移します。横にあふれた数式にはTabで入ってスクロールできます。図の操作や文字選択中はページ送りキーを横取りしません。

初期HTMLは全ページと全段階を表示します。ページ送りのJSが利用できる場合にだけ `hidden` で表示を切り替えます。通読は同じ要素を縦に並べるため、図の状態を引き継げます。[`slides.css`](../src/styles/slides.css) の印刷規則はページと段階を表示し、操作部を外してページの先頭で改ページします。印刷から戻るとCSSが切り替わり、印刷前の位置と図の状態が残ります。
