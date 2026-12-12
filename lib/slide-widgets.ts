import matter from "gray-matter";
import { widgetModules } from "../src/widgets/modules";
import type { WidgetDefinition } from "../src/widgets/widget";

const definitions = import.meta.glob<WidgetDefinition>([
  "/src/widgets/*.widget.ts",
  "/slides/*/widgets/*.widget.ts",
], { eager: true, import: "default" });

const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function renderWidget(slug: string, name: string, yaml: string): string {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error("widget の後に図の名前を一つ指定してください。");
  const paths = [`/src/widgets/${name}`, `/slides/${slug}/widgets/${name}`];
  const matches = paths.filter((path) => Object.hasOwn(definitions, `${path}.widget.ts`));
  if (matches.length !== 1) throw new Error(`図「${name}」が${matches.length ? "重複しています" : "未定義です"}。`);
  const [path] = matches;
  const client = `${path}.client.ts`;
  if (!Object.hasOwn(widgetModules, client)) throw new Error(`図「${name}」に対応する .client.ts がありません。`);

  // YAML エンジンを指定し、コードフェンスの先頭を frontmatter の言語指定として扱わせない。
  const delimiters: [string, string] = ["<<<widget", "widget>>>"];
  const { data, content } = matter(`<<<widget yaml\n${yaml}\nwidget>>>`, { delimiters, language: "yaml" });
  if (content.trim() || !data || Object.getPrototypeOf(data) !== Object.prototype) {
    throw new Error("図の設定は YAML のマッピングで指定してください。");
  }
  const { config, html } = definitions[`${path}.widget.ts`].build(data);
  return `<figure class="slide-widget not-prose widget-${name}" data-slide-widget="${attribute(client)}" data-widget-config="${attribute(JSON.stringify(config) ?? "null")}">${html}</figure>`;
}
