import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import GithubSlugger from "github-slugger";
import matter from "gray-matter";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import type { Element, ElementContent, Root } from "hast";
import { parseFrontmatter } from "./post";
import { preprocessMarkdown } from "./preprocess";
import { renderMarkdown } from "./convert";
import { renderWidget } from "./slide-widgets";

const directory = "slides";
const parser = unified().use(remarkParse).use(remarkGfm);

export function getAllDecks() {
  const files = readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isFile() && entry.name.endsWith(".md")) return [[entry.name.slice(0, -3), entry.name]];
    if (entry.isDirectory() && readdirSync(join(directory, entry.name)).includes("index.md")) {
      return [[entry.name, join(entry.name, "index.md")]];
    }
    return [];
  });
  const seen = new Map<string, string>();
  return files.map(([slug, name]) => {
    const file = join(directory, name);
    const previous = seen.get(slug);
    if (previous) throw new Error(`${previous} と ${file} の slug が重複しています。`);
    seen.set(slug, file);
    const raw = readFileSync(file, "utf8");
    if (!/^\uFEFF?---[ \t]*\r?\n/.test(raw)) throw new Error(`${file}: YAML の frontmatter を指定してください。`);
    const { content, data } = matter(raw);
    return { slug, file, content, data: parseFrontmatter(file, data) };
  });
}

export type Deck = ReturnType<typeof getAllDecks>[number];
export type SlideHeading = { id: string; title: string; chapter: boolean };

const element = (tagName: string, properties: Element["properties"], children: ElementContent[] = []): Element =>
  ({ type: "element", tagName, properties, children });

export async function renderDeck(deck: Deck) {
  const headings: SlideHeading[] = [];
  try {
    const source = deck.content.replace(/\r\n/g, "\n");
    const prepared = preprocessMarkdown(source, true);
    prepared.processible = markStructure(prepared.processible, source.split("\n"), deck.slug);
    const { html, css } = await renderMarkdown(prepared, (tree, math) => {
      assemblePages(tree, headings, prepared.mathexprs, math);
    });
    return { html, css, headings };
  } catch (cause) {
    throw new Error(`${deck.file}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
  }
}

// 数式を退避した本文を Markdown として読む。引用・リスト・コードの内部は境界にしない。
function markStructure(source: string, original: string[], slug: string): string {
  const lines = source.split("\n");
  const edits = new Map<number, string>();
  const removed = new Set<number>();
  const tree = parser.parse(source);
  let step: number | undefined;
  const mark = (line: number, name: string) => edits.set(line, `<div data-deck-marker="${name}"></div>`);

  for (const node of tree.children) {
    if (!node.position) continue;
    const { start, end } = node.position;
    const line = start.line - 1;
    if (node.type === "thematicBreak" && /^ {0,3}---[ \t]*$/.test(lines[line])
      && !original[line - 1]?.trim() && !original[line + 1]?.trim()) {
      if (step !== undefined) throw new Error(`本文 ${step} 行目の step が改ページまでに閉じていません。`);
      mark(line, "deck-break");
    }
    if (node.type === "paragraph") {
      for (const child of node.children) {
        if (child.type !== "text" || !child.position) continue;
        for (let i = child.position.start.line - 1; i < child.position.end.line; i++) {
          const marker = /^ {0,3}(:::step|:::)[ \t]*$/.exec(lines[i])?.[1];
          if (!marker) continue;
          if (marker === ":::step") {
            if (step !== undefined) throw new Error(`本文 ${i + 1} 行目で step が入れ子になっています。`);
            step = i + 1;
            mark(i, "deck-step-open");
          } else {
            if (step === undefined) throw new Error(`本文 ${i + 1} 行目に対応する :::step がありません。`);
            step = undefined;
            mark(i, "deck-step-close");
          }
        }
      }
    }
    if (node.type === "code" && node.lang === "widget") {
      const fence = /^ {0,3}(`{3,}|~{3,})/.exec(lines[line])?.[1];
      const closing = fence ? new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \t]*$`) : undefined;
      if (line === end.line - 1 || !closing?.test(lines[end.line - 1])) {
        throw new Error(`本文 ${start.line} 行目の widget フェンスが閉じていません。`);
      }
      try {
        edits.set(line, renderWidget(slug, node.meta ?? "", node.value));
        for (let i = line + 1; i < end.line; i++) removed.add(i);
      } catch (cause) {
        throw new Error(`本文 ${start.line} 行目の widget: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
      }
    }
  }
  if (step !== undefined) throw new Error(`本文 ${step} 行目の step が閉じていません。`);
  return lines.flatMap((line, i) => {
    const edit = edits.get(i);
    return edit ? ["", edit, ""] : removed.has(i) ? [] : line;
  }).join("\n");
}

function headingText(node: ElementContent, tex: string[]): string {
  if (node.type === "text") return node.value;
  if (node.type !== "element") return "";
  const formula = node.properties.dataIm ?? node.properties.dataDm;
  if (formula !== undefined) return tex[Number(formula)].replace(/\\hspace\{0\.2em\}/g, "");
  return node.children.map((child) => headingText(child, tex)).join("");
}

function assemblePages(tree: Root, headings: SlideHeading[], tex: string[], math: string[]) {
  const pages: ElementContent[][] = [[]];
  let step: Element | undefined;
  for (const node of tree.children) {
    if (node.type === "doctype") continue;
    const page = pages[pages.length - 1];
    const tag = node.type === "element" ? node.properties.dataDeckMarker : undefined;
    if (tag === "deck-break") pages.push([]);
    else if (tag === "deck-step-open") {
      step = element("div", { dataSlideStep: "" });
      page.push(step);
    } else if (tag === "deck-step-close") step = undefined;
    else (step?.children ?? page).push(node);
  }

  const headingsByPage = pages.map((page) => page.find((node): node is Element =>
    node.type === "element" && /^h[12]$/.test(node.tagName)));
  const explicit = new Map<Element, string>();
  const used = new Set<string>(math.flatMap((html) => Array.from(html.matchAll(/\bid="([^"]+)"/g), ([, id]) => id)));
  visit(tree, "element", (node) => {
    if (typeof node.properties.id === "string") used.add(node.properties.id);
  });
  visit(tree, "element", (heading) => {
    if (!/^h[1-6]$/.test(heading.tagName)) return;
    const tail = heading.children.at(-1);
    if (tail?.type !== "text") return;
    const match = /\s*\{#([\p{L}\p{N}_][\p{L}\p{N}_.:-]*)\}\s*$/u.exec(tail.value);
    if (!match) return;
    const id = match[1];
    if (used.has(id)) throw new Error(`見出し「${headingText(heading, tex)}」の ID「${id}」が重複しています。`);
    used.add(id);
    tail.value = tail.value.slice(0, match.index);
    heading.properties.id = id;
    explicit.set(heading, id);
  });

  const slugger = new GithubSlugger();
  tree.children = pages.map((nodes, index) => {
    const heading = headingsByPage[index];
    const title = (heading && headingText(heading, tex).trim()) || `スライド ${index + 1}`;
    // 数式だけの題は TeX を共有 URL に埋め込まず、ページ番号を基準にする。
    const plain = heading && headingText(heading, tex.map(() => "")).trim();
    const stem = plain || `slide-${index + 1}`;
    let id = heading && explicit.get(heading);
    if (!id) {
      do id = slugger.slug(stem) || slugger.slug(`slide-${index + 1}`); while (used.has(id));
      used.add(id);
    }
    const chapter = heading?.tagName === "h1";
    headings.push({ id, title, chapter });
    if (heading) {
      Object.assign(heading.properties, { id, tabIndex: -1, dataSlideHeading: "" });
      if (index === 0 && chapter) {
        const classes = heading.properties.className;
        heading.properties.className = Array.isArray(classes) ? [...classes, "article-title"] : ["article-title"];
      }
    }
    return element("section", {
      dataSlide: id,
      className: ["slide", ...(chapter ? ["slide-chapter"] : [])],
      ...(heading ? { ariaLabelledBy: [id] } : { id, ariaLabel: title, tabIndex: -1 }),
    }, nodes);
  });
}
