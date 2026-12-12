import { diagram, diagramLabel, diagramViewBox, maxColumns, maxRows, partitionLabel, type YoungDiagram } from "./young-diagram";
import type { MountWidget } from "./widget";

export const mount: MountWidget = (host, config) => {
  const { partition: initial, interactive } = config as YoungDiagram;
  if (!interactive) return;
  const partition = [...initial];
  const svg = host.querySelector("svg")!;
  const partitionText = host.querySelector<HTMLElement>("[data-partition]")!;
  const total = host.querySelector<HTMLElement>("[data-boxes]")!;
  const rows = host.querySelector("[data-young-rows]")!;
  const addRow = host.querySelector<HTMLButtonElement>("[data-add-row]")!;

  const controls = Array.from({ length: maxRows }, (_, i) => {
    const row = document.createElement("div");
    row.className = "young-row";
    const label = document.createElement("span");
    label.textContent = `${i + 1} 行目`;
    const count = document.createElement("strong");
    const buttons = [-1, 1].map((delta) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = delta < 0 ? "−" : "+";
      button.setAttribute("aria-label", `${i + 1}行目の箱を一つ${delta < 0 ? "除く" : "足す"}`);
      button.addEventListener("click", () => {
        if (button.getAttribute("aria-disabled") === "true") return;
        const next = partition[i] + delta;
        if (next === 0) partition.pop();
        else partition[i] = next;
        draw();
        if (next === 0) addRow.focus();
      });
      return button;
    });
    row.append(label, count, ...buttons);
    rows.append(row);
    return { row, count, buttons };
  });

  function draw() {
    svg.innerHTML = diagram(partition);
    svg.setAttribute("viewBox", diagramViewBox(partition));
    svg.setAttribute("aria-label", diagramLabel(partition));
    partitionText.textContent = partitionLabel(partition);
    total.textContent = String(partition.reduce((sum, value) => sum + value, 0));
    controls.forEach(({ row, count, buttons: [remove, add] }, i) => {
      row.hidden = i >= partition.length;
      if (row.hidden) return;
      const length = partition[i];
      count.textContent = String(length);
      remove.setAttribute("aria-disabled", String(length <= (partition[i + 1] ?? 0)));
      add.setAttribute("aria-disabled", String(length >= (partition[i - 1] ?? maxColumns)));
    });
    addRow.setAttribute("aria-disabled", String(partition.length >= maxRows));
  }

  addRow.addEventListener("click", () => {
    if (partition.length >= maxRows) return;
    partition.push(1);
    draw();
  });
  host.querySelector("[data-reset]")!.addEventListener("click", () => {
    partition.splice(0, partition.length, ...initial);
    draw();
  });
  draw();
  host.querySelector<HTMLElement>("[data-widget-controls]")!.hidden = false;
};
