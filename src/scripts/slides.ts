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
  const article = deck.querySelector<HTMLElement>(".deck-content")!;
  const pages = [...article.querySelectorAll<HTMLElement>(".post > [data-slide]")];
  if (!pages.length) return;
  const steps = pages.map((page) => [...page.querySelectorAll<HTMLElement>(":scope > [data-slide-step]")]);
  const scrollport = deck.querySelector<HTMLElement>(".cl-article-scrollport")!;
  const toolbar = deck.querySelector<HTMLElement>(".cl-toolbar")!;
  const readingToolbar = toolbar.parentElement!;
  const header = deck.querySelector<HTMLElement>("[data-slide-header]")!;
  const horizontalToc = header.querySelector<HTMLElement>(".toc-horizontal");
  const toc = deck.querySelector<HTMLDetailsElement>(".cl-mobile-toc")!;
  const tocLists = [...deck.querySelectorAll("[data-toc-variant]")].map((nav) => nav.querySelectorAll("a.toc-link"));
  const controls = deck.querySelector<HTMLElement>("[data-slide-controls]")!;
  const previous = controls.querySelector<HTMLButtonElement>("[data-slide-prev]")!;
  const next = controls.querySelector<HTMLButtonElement>("[data-slide-next]")!;
  const position = header.querySelector<HTMLOutputElement>("output")!;
  const view = deck.querySelector<HTMLButtonElement>("[data-slide-view-toggle]")!;
  let reading = false;
  let readingAnchor = 0;
  let index = 0;
  let step = 0;
  let tocIndex = -1;

  const heading = (page = index) => pages[page].querySelector<HTMLElement>("[data-slide-heading]") ?? pages[page];
  const hashFor = (page: number) => "#" + encodeURIComponent(pages[page].dataset.slide!);
  const scrollableMath = () => {
    for (const item of (reading ? article : pages[index]).querySelectorAll<HTMLElement>(".scrollable")) {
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

  function markTocPage(page: number) {
    if (page === tocIndex) return;
    for (const links of tocLists) {
      links[tocIndex]?.removeAttribute("aria-current");
      links[page]?.setAttribute("aria-current", "location");
    }
    tocIndex = page;
  }

  function apply(page: number, reveal: number) {
    index = page;
    step = reveal;
    for (const [i, section] of pages.entries()) {
      section.hidden = !reading && i !== index;
      section.dataset.slideProgress = String(reading ? steps[i].length : i === index ? step : 0);
      for (const [j, block] of steps[i].entries()) block.hidden = !reading && j >= step;
    }
    const viewName = reading ? "read" : "present";
    const viewChanged = deck.dataset.slideView !== viewName;
    const pageChanged = index !== tocIndex;
    if (viewChanged) {
      if (reading) readingToolbar.prepend(toolbar);
      else header.append(toolbar);
      header.hidden = reading;
      controls.hidden = reading;
      view.setAttribute("aria-label", reading ? "スライドに戻る" : "通読する");
      deck.dataset.slideView = viewName;
    }
    markTocPage(index);
    if (!reading && (viewChanged || pageChanged)) revealTocLink();
    previous.setAttribute("aria-disabled", String(index === 0 && step === 0));
    next.setAttribute("aria-disabled", String(index === pages.length - 1 && step === steps[index].length));
    position.value = `${index + 1} / ${pages.length}`
      + (steps[index].length ? ` · 段階 ${step} / ${steps[index].length}` : "");
    scrollableMath();
    deck.dispatchEvent(new Event("slides:change"));
  }

  function revealTocLink() {
    horizontalToc?.querySelector('[aria-current="location"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function writeHistory(hash: string, push = false) {
    const state = { ...history.state, slide: { hash, step } };
    if (push) history.pushState(state, "", hash);
    else history.replaceState(state, "", hash);
  }

  function showTarget(target: HTMLElement | null, focus: boolean) {
    const destination = target ?? heading();
    for (let parent: HTMLElement | null = destination; parent && parent !== article; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    if (reading) {
      if (destination === heading(0)) scrollport.scrollTo(0, 0);
      else destination.scrollIntoView({ block: "start", inline: "nearest" });
      readingAnchor = scrollport.scrollTop;
    } else if (destination === heading()) scrollport.scrollTo(0, 0);
    else destination.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (focus) {
      if (destination.tabIndex < 0) destination.tabIndex = -1;
      destination.focus({ preventScroll: true });
    }
  }

  function restore(hash: string, focus = false) {
    reading = new URLSearchParams(location.search).get("view") === "read";
    history.scrollRestoration = reading ? "auto" : "manual";
    const target = fragmentTarget(hash);
    const found = target ? pages.findIndex((page) => page.contains(target)) : -1;
    const page = found < 0 ? 0 : found;
    const targetStep = steps[page].findIndex((block) => target && block.contains(target)) + 1;
    const stored = history.state?.slide;
    const savedStep = stored?.hash === hash && Number.isInteger(stored.step) ? stored.step : 0;
    apply(page, Math.min(steps[page].length, Math.max(savedStep, targetStep)));
    if (reading && found < 0 && !focus) {
      scrollport.scrollTo(0, 0);
      readingAnchor = scrollport.scrollTop;
    }
    else showTarget(found < 0 ? null : target, focus);
  }

  function advance(direction: 1 | -1) {
    const prevPage = index;
    const prevStep = step;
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
    } else if (step > prevStep) {
      const block = steps[index][step - 1];
      if (block.getBoundingClientRect().bottom > scrollport.getBoundingClientRect().bottom) {
        block.scrollIntoView({ block: "end", inline: "nearest" });
      }
    }
  }

  function readingPage() {
    if (Math.abs(scrollport.scrollTop - readingAnchor) < 2) return index;
    if (scrollport.scrollTop + scrollport.clientHeight >= scrollport.scrollHeight - 2) {
      return pages.length - 1;
    }
    const line = Math.max(0, toolbar.getBoundingClientRect().bottom) + 24;
    const checked = pages.findLastIndex((page) => page.getBoundingClientRect().top <= line);
    return checked < 0 ? 0 : checked;
  }

  view.addEventListener("click", () => {
    const page = reading ? readingPage() : index;
    reading = !reading;
    toc.open = false;
    const url = new URL(location.href);
    if (reading) url.searchParams.set("view", "read");
    else url.searchParams.delete("view");
    url.hash = hashFor(page);
    apply(page, page === index ? step : 0);
    history.replaceState({ ...history.state, slide: { hash: url.hash, step } }, "", url);
    history.scrollRestoration = reading ? "auto" : "manual";
    showTarget(null, true);
  });
  function closeTocOutside(target: EventTarget | null) {
    if (toc.open && target instanceof Node && !toc.contains(target)) toc.open = false;
  }
  toc.addEventListener("focusout", (event) => closeTocOutside(event.relatedTarget));
  document.addEventListener("click", (event) => closeTocOutside(event.target), { capture: true });
  previous.addEventListener("click", () => advance(-1));
  next.addEventListener("click", () => advance(1));
  scrollport.addEventListener("scroll", () => {
    if (reading) markTocPage(readingPage());
  }, { passive: true });
  window.addEventListener("popstate", () => restore(location.hash, true));
  // Setting location.hash and browser fragment traversal also work for links outside the deck.
  window.addEventListener("hashchange", () => {
    const target = fragmentTarget(location.hash);
    if (!target?.closest("[hidden]")) return;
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
      event.preventDefault();
      toc.open = false;
      toc.querySelector("summary")?.focus({ preventScroll: true });
      return;
    }
    if (reading || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || guarded(event.target) || !window.getSelection()?.isCollapsed) return;
    const direction = ["ArrowRight", "PageDown"].includes(event.key) ? 1
      : ["ArrowLeft", "PageUp"].includes(event.key) ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    advance(direction);
  });

  let origin: Touch | undefined;
  article.addEventListener("touchstart", (event) => {
    origin = !reading && event.touches.length === 1 && !guarded(event.target) ? event.touches[0] : undefined;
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

  mountDeckWidgets(deck);
  view.hidden = false;
  restore(location.hash);
  new ResizeObserver(scrollableMath).observe(article);
  if (horizontalToc) new ResizeObserver(revealTocLink).observe(horizontalToc);
  void document.fonts.ready.then(scrollableMath);
}

const deck = document.querySelector<HTMLElement>(".deck");
if (deck) startDeck(deck);
