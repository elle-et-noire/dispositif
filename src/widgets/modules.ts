import type { MountWidget } from "./widget";

export const widgetModules = import.meta.glob<MountWidget>([
  "/src/widgets/*.client.ts",
  "/slides/*/widgets/*.client.ts",
], { import: "mount" });
