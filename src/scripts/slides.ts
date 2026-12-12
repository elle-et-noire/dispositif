import { mountDeckWidgets } from "./slide-widgets";

const interactive = [
  "a[href]", "button", "input", "select", "textarea", "summary", "label",
  "[contenteditable]", "[data-slide-widget]", "[data-no-slide-nav]", ".scrollable[tabindex]",
].join(",");

function fragmentTarget(hash: string): HTMLElement | null {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

function startDeck(deck: HTMLElement) {
  const article = deck.querySelector("article")!;
  const pages = [...article.querySelectorAll<HTMLElement>(":scope > [data-slide]")];
  const steps = pages.map((page) => [...page.querySelectorAll<HTMLElement>(":scope > [data-slide-step]")]);
  const toc = deck.querySelector<HTMLDetailsElement>(".deck-toc")!;
  const tocLinks = [...toc.querySelectorAll("a")];
  const controls = deck.querySelector<HTMLElement>("[data-slide-controls]")!;
  const previous = controls.querySelector<HTMLButtonElement>("[data-slide-prev]")!;
  const next = controls.querySelector<HTMLButtonElement>("[data-slide-next]")!;
  const position = controls.querySelector<HTMLOutputElement>("output")!;
  let index = 0;
  let step = 0;

  const heading = () => pages[index].querySelector<HTMLElement>("[data-slide-heading]") ?? pages[index];
  const hashFor = (page: number) => "#" + encodeURIComponent(pages[page].dataset.slide!);
  const scrollableMath = () => {
    for (const item of pages[index].querySelectorAll<HTMLElement>(".scrollable")) {
      if (item.scrollWidth > item.clientWidth + 1 && item.clientWidth > 0) {
        item.tabIndex = 0;
        item.setAttribute("role", "region");
        item.setAttribute("aria-label", "横にスクロールできる数式");
      } else {
        item.removeAttribute("tabindex");
        item.removeAttribute("role");
        item.removeAttribute("aria-label");
      }
    }
  };

  function apply(page: number, reveal: number) {
    index = page;
    step = reveal;
    for (const [i, section] of pages.entries()) {
      section.hidden = i !== index;
      for (const [j, block] of steps[i].entries()) block.hidden = i === index && j >= step;
      if (i === index) tocLinks[i].setAttribute("aria-current", "location");
      else tocLinks[i].removeAttribute("aria-current");
    }
    previous.setAttribute("aria-disabled", String(index === 0 && step === 0));
    next.setAttribute("aria-disabled", String(index === pages.length - 1 && step === steps[index].length));
    position.value = `${index + 1} / ${pages.length}`
      + (steps[index].length ? ` · 段階 ${step} / ${steps[index].length}` : "");
    scrollableMath();
    deck.dispatchEvent(new CustomEvent("slides:change", { detail: { step } }));
  }

  function writeHistory(hash: string, push = false) {
    const state = { ...history.state, slide: { hash, step } };
    if (push) history.pushState(state, "", hash);
    else history.replaceState(state, "", hash);
  }

  function showTarget(target: HTMLElement | null, focus: boolean) {
    if (!target || target === heading()) {
      window.scrollTo(0, 0);
      if (focus) heading().focus({ preventScroll: true });
      return;
    }
    for (let parent: HTMLElement | null = target; parent && parent !== article; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (focus) {
      if (target.tabIndex < 0) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }

  function restore(hash: string, focus = false) {
    const target = fragmentTarget(hash);
    const found = target ? pages.findIndex((page) => page.contains(target)) : -1;
    const page = found < 0 ? 0 : found;
    const targetStep = steps[page].findIndex((block) => target && block.contains(target)) + 1;
    const stored = history.state?.slide;
    const savedStep = stored?.hash === hash && Number.isInteger(stored.step) ? stored.step : 0;
    apply(page, Math.min(steps[page].length, Math.max(savedStep, targetStep)));
    showTarget(found < 0 ? null : target, focus);
  }

  function advance(direction: 1 | -1) {
    const prevPage = index;
    const active = document.activeElement;
    if (direction === 1 && step < steps[index].length) apply(index, step + 1);
    else if (direction === -1 && step > 0) apply(index, step - 1);
    else {
      const page = index + direction;
      if (!pages[page]) return;
      apply(page, direction === 1 ? 0 : steps[page].length);
    }
    writeHistory(hashFor(index));
    if (prevPage !== index || active?.closest("[hidden]")) {
      showTarget(null, Boolean(active && article.contains(active)));
    }
  }

  previous.addEventListener("click", () => advance(-1));
  next.addEventListener("click", () => advance(1));
  window.addEventListener("popstate", () => restore(location.hash, true));
  // Setting location.hash and browser fragment traversal also work for links outside the deck.
  window.addEventListener("hashchange", () => {
    const target = fragmentTarget(location.hash);
    if (!target?.closest("[data-slide]")?.hasAttribute("hidden")) return;
    restore(location.hash, true);
  });
  deck.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href^='#']");
    if (!link || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const target = fragmentTarget(link.hash);
    if (!target || !article.contains(target)) return;
    event.preventDefault();
    toc.open = false;
    // The native jump needs the destination and its enclosing step to be visible first.
    const page = pages.findIndex((section) => section.contains(target));
    if (page < 0) return;
    const targetStep = steps[page].findIndex((block) => block.contains(target)) + 1;
    apply(page, Math.max(targetStep, page === index ? step : 0));
    writeHistory(link.hash, true);
    showTarget(target, true);
  });

  function guarded(target: EventTarget | null) {
    return target instanceof Element && Boolean(target.closest(interactive));
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && toc.open) {
      toc.open = false;
      heading().focus();
      return;
    }
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || guarded(event.target) || !window.getSelection()?.isCollapsed) return;
    const direction = ["ArrowRight", "PageDown"].includes(event.key) ? 1
      : ["ArrowLeft", "PageUp"].includes(event.key) ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    advance(direction);
  });

  let origin: Touch | undefined;
  article.addEventListener("touchstart", (event) => {
    origin = event.touches.length === 1 && !guarded(event.target) ? event.touches[0] : undefined;
  }, { passive: true });
  article.addEventListener("touchcancel", () => { origin = undefined; });
  article.addEventListener("touchend", (event) => {
    const start = origin;
    origin = undefined;
    if (!start || event.touches.length || !window.getSelection()?.isCollapsed
      || (window.visualViewport?.scale ?? 1) > 1) return;
    const end = Array.from(event.changedTouches).find((touch) => touch.identifier === start.identifier);
    if (!end) return;
    const x = end.clientX - start.clientX;
    const y = end.clientY - start.clientY;
    if (Math.abs(x) > 55 && Math.abs(x) > Math.abs(y) * 1.7) advance(x < 0 ? 1 : -1);
  }, { passive: true });

  if (!pages.length) return;
  mountDeckWidgets(deck);
  restore(location.hash);
  controls.hidden = false;
  history.scrollRestoration = "manual";
  new ResizeObserver(scrollableMath).observe(article);
  void document.fonts.ready.then(scrollableMath);
}

const deck = document.querySelector<HTMLElement>(".deck");
if (deck) startDeck(deck);
