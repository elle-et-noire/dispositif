import { widgetModules } from "../widgets/modules";
import type { WidgetState } from "../widgets/widget";

export function mountDeckWidgets(deck: HTMLElement) {
  const hosts = deck.querySelectorAll<HTMLElement>("[data-slide-widget]");
  if (!hosts.length) return;

  const visible = new Set<HTMLElement>();
  const pending = new Set<HTMLElement>();
  const updates = new Map<HTMLElement, (state: WidgetState) => void>();

  function sync(host: HTMLElement) {
    const active = visible.has(host) && !host.closest("[hidden]") && !document.hidden;
    const update = updates.get(host);
    if (update) {
      const step = Number(host.closest<HTMLElement>("[data-slide]")?.dataset.slideProgress ?? 0);
      update({ active, step });
    } else if (active && !pending.has(host)) {
      pending.add(host);
      const load = widgetModules[host.dataset.slideWidget ?? ""];
      void Promise.resolve().then(async () => {
        const mount = await load();
        const refresh = mount(host, JSON.parse(host.dataset.widgetConfig ?? "null"));
        if (refresh) {
          updates.set(host, refresh);
          sync(host);
        }
      }).catch(() => {
        host.querySelectorAll("[data-widget-controls]").forEach((controls) => controls.setAttribute("hidden", ""));
        const message = document.createElement("p");
        message.setAttribute("role", "status");
        message.textContent = "図の操作を読み込めませんでした。図と説明は引き続き読めます。";
        host.append(message);
      });
    }
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const host = entry.target as HTMLElement;
      if (entry.isIntersecting) visible.add(host);
      else visible.delete(host);
      sync(host);
    }
  });
  for (const host of hosts) observer.observe(host);
  deck.addEventListener("slides:change", () => hosts.forEach(sync));
  document.addEventListener("visibilitychange", () => hosts.forEach(sync));
}
