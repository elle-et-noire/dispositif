import { checkKeys, defineWidget } from "./widget";
import { diagram, diagramLabel, diagramViewBox, maxColumns, maxRows, partitionLabel, type YoungDiagram } from "./young-diagram";

function parse(config: Record<string, unknown>): YoungDiagram {
  checkKeys(config, ["partition", "interactive"]);
  const { partition, interactive = false } = config;
  if (!Array.isArray(partition) || partition.length > maxRows
    || partition.some((part, i) => !Number.isInteger(part) || part < 1 || part > maxColumns
      || (i > 0 && part > partition[i - 1]))) {
    throw new Error(`partition は非増加順の正整数列（${maxRows}行、各行${maxColumns}箱まで）か空の列を指定してください。`);
  }
  if (typeof interactive !== "boolean") throw new Error("interactive は true または false を指定してください。");
  return { partition, interactive };
}

function render({ partition }: YoungDiagram) {
  return `
    <figcaption>分割を箱で描く</figcaption>
    <div class="young-body">
      <div class="young-figure">
        <svg preserveAspectRatio="xMinYMin meet" viewBox="${diagramViewBox(partition)}" role="img" aria-label="${diagramLabel(partition)}">
          ${diagram(partition)}
        </svg>
        <p class="widget-total young-total" role="status">分割 <strong data-partition>${partitionLabel(partition)}</strong>
          <span>箱 <strong data-boxes>${partition.reduce((a, b) => a + b, 0)}</strong> 個</span>
        </p>
      </div>
      <div class="young-controls" data-widget-controls hidden>
        <div data-young-rows></div>
        <div class="widget-actions">
          <button type="button" data-add-row>行を追加</button>
          <button type="button" data-reset>初期値に戻す</button>
        </div>
      </div>
    </div>`;
}

export default defineWidget(parse, render);
