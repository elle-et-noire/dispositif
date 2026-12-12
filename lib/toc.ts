import type { Element, ElementContent, Root } from "hast";
import { visit } from "unist-util-visit";

export type Heading = {
  level: 2 | 3;
  id: string;
  // 目次の項目に入れる HTML。見出しの文字と、組版済みの数式だけを含む。
  html: string;
};

export type TocHeading = Heading | { level: Heading["level"]; id: string; text: string };

// 本文の h2・h3 から目次を作る rehype プラグイン。rehype-slug の後に置き、本文の
// 見出しと同じ木から id と文字を読む。
//
// 目次に載るのは、本文で id を持つ h2・h3 のすべてにする。n段の段組み
// （src/scripts/column-layout.ts）は本文の h2[id], h3[id] から現在の見出しを選んで
// 目次に伝えるので、id を持つのに目次にない見出しがあると、その節ではどの項目も
// 強調されない。
//
// 引用（blockquote）の中の見出しは、引用元の文章の見出しで、記事の節ではないので、
// 目次に入れず、id も外す。
//
// 脚注の欄（remark-rehype の section[data-footnotes]）の見出しは、画面に表示しない
// 読み上げ用の見出しなので、目次に入れない。id は脚注の参照の aria-describedby が
// 指すので残し、段組みも同じ見出しを除く（column-layout.ts の TOC_HEADINGS）。
export function rehypeToc({ headings, mathHtml }: { headings: Heading[]; mathHtml: string[] }) {
  return () => (tree: Root) => {
    // 後に現れる見出しや、見出し以外の明示IDも割り当て済みとして扱う。
    const usedIds = new Set<string>();
    visit(tree, "element", (node) => {
      if (typeof node.properties.id === "string") usedIds.add(node.properties.id);
    });
    let section = 0;

    const collect = (node: Root | Element, quoted: boolean) => {
      for (const child of node.children) {
        if (child.type !== "element") continue;
        if (child.properties.dataFootnotes !== undefined) continue;
        if (quoted && /^h[1-6]$/.test(child.tagName)) {
          delete child.properties.id;
        } else if ((child.tagName === "h2" || child.tagName === "h3") && typeof child.properties.id === "string") {
          if (child.properties.id === "") {
            let id: string;
            do {
              id = section === 0 ? "section" : `section-${section}`;
              section++;
            } while (usedIds.has(id));
            usedIds.add(id);
            child.properties.id = id;
          }
          headings.push({
            level: child.tagName === "h2" ? 2 : 3,
            id: child.properties.id,
            html: tocHtml(child.children, mathHtml),
          });
        }
        collect(child, quoted || child.tagName === "blockquote");
      }
    };
    collect(tree, false);
  };
}

// 目次の項目はそれ自体がリンクなので、見出しの中のリンクやコードの装飾は持ち込まず
// 文字だけにする。数式（preprocess.ts のプレースホルダー）は、見出しと同じ見た目に
// なるよう、組版済みの CHTML を入れる。ただし \eqref の数式は中にリンクを含むので、
// 見えている文字（「(1)」など）だけにする。
function tocHtml(nodes: ElementContent[], mathHtml: string[]): string {
  return nodes.map((node) => {
    if (node.type === "text") return escapeHtml(node.value);
    if (node.type !== "element") return "";
    const math = node.properties.dataIm ?? node.properties.dataDm;
    if (math !== undefined) {
      const html = mathHtml[Number(math)] ?? "";
      return html.includes("<a ") ? html.replace(/<[^>]*>/g, "") : html;
    }
    return tocHtml(node.children, mathHtml);
  }).join("");
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
