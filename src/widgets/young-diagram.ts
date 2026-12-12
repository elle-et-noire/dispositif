export const maxRows = 6;
export const maxColumns = 12;
export type YoungDiagram = { partition: number[]; interactive: boolean };

export function diagram(partition: number[]) {
  return partition.map((length, row) => Array.from({ length }, (_, column) =>
    `<rect x="${column * 26 + 3}" y="${row * 26 + 3}" width="24" height="24" rx="2"/>`).join("")).join("");
}

export function diagramLabel(partition: number[]) {
  return partition.length ? `Young図形。各行の箱の数は上から ${partition.join("、")}。` : "空のYoung図形。";
}

export function partitionLabel(partition: number[]) {
  return `(${partition.join(", ")})`;
}
