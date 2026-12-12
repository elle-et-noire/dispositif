// Shared setup for the browser tests: which site and browsers to use, and when
// an article is ready to be operated on.
import { chromium, firefox, webkit } from "playwright-core";

/** The site under test. CI serves the production build here with astro preview. */
export const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:4321/dispositif/";

/** The URL of an article. `suffix` follows the slug's slash, such as `?columns=multi` or `#id`. */
export const articleUrl = (slug = "symmetric-polynomial", suffix = "") => new URL(`${slug}/${suffix}`, BASE_URL).href;

/** The article most tests use: it has math, code, details and many headings. */
export const ARTICLE_URL = articleUrl();

// 通常の記事とスライド形式の記事に同じslugを使えるので、パス全体で選ぶ。
export const articleCard = (page, slug = "symmetric-polynomial") =>
  page.locator(`[data-article-index] a[href="${new URL(articleUrl(slug)).pathname}"]`);

const available = { chromium, firefox, webkit };
const names = Object.keys(available);
const selected = process.env.TEST_ENGINES?.split(",").map((name) => name.trim()) ?? ["chromium", "firefox"];
const unknown = selected.filter((name) => !names.includes(name));
if (unknown.length) {
  throw new Error(`Invalid TEST_ENGINES value: ${unknown.map((name) => JSON.stringify(name)).join(", ")}. Choose from: ${names.join(", ")}.`);
}

/** [name, engine] pairs for cross-browser tests. WebKit runs only when listed in TEST_ENGINES. */
export const engines = Object.entries(available).filter(([name]) => selected.includes(name));

/** Launches a browser. TEST_BROWSER_PATH replaces Playwright's Chromium with a local one. */
export function launch(engine, options = {}) {
  const executablePath = engine === chromium ? process.env.TEST_BROWSER_PATH || undefined : undefined;
  return engine.launch({ executablePath, ...options });
}

/** Stores the 1段 ("single") or n段 ("multi") choice before the scripts of a page, or of every page in a context, run. */
export function storeColumns(target, mode) {
  return target.addInitScript((mode) => localStorage.setItem("dispositif:columns", mode), mode);
}

/**
 * Waits until the column layout has started on an article. cl-ready is set
 * before the layout applies the column choice and the first position in its first
 * frame, which removes cl-pending; a scroll made before that frame is lost.
 * It also waits for the text left out of that frame (data-cl-defer), which
 * the layout shows over the following tasks; until then a scroll stops at
 * the end of the shown text.
 */
export function waitForColumnLayout(page) {
  return page.waitForFunction(() => {
    const root = document.documentElement;
    return root.dataset.pageKind === "article" && root.classList.contains("cl-ready")
      && !root.classList.contains("cl-pending") && !document.querySelector(".cl-source [data-cl-defer]");
  });
}
