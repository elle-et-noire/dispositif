import { combinations, product, type Permutation } from "./permutation";
import type { MountWidget } from "./widget";

export const mount: MountWidget = (host, config) => {
  const { variables, values: initial, degree } = config as Permutation;
  const terms = combinations(variables.length, degree);
  const buttons = [...host.querySelectorAll<HTMLButtonElement>("[data-variable]")];
  const staticValues = host.querySelectorAll<HTMLElement>("[data-static-value]");
  const products = [...host.querySelectorAll<HTMLElement>("[data-product]")];
  const changed = [...host.querySelectorAll<HTMLElement>("[data-changed]")];
  const total = host.querySelector<HTMLElement>("[data-total]")!;
  const invariant = host.querySelector<HTMLElement>("[data-invariant]")!;
  const feedback = host.querySelector<HTMLElement>("[data-feedback]")!;
  const instruction = feedback.textContent!;
  const values = [...initial];
  let selected: number | undefined;
  let previous: number[] | undefined;
  let exchanged: [number, number] | undefined;
  let reveal = false;

  function draw() {
    buttons.forEach((button, i) => {
      const label = `${variables[i]} = ${values[i]}`;
      button.textContent = label;
      staticValues[i].textContent = label;
      button.setAttribute("aria-pressed", String(i === selected));
      button.toggleAttribute("data-exchanged", exchanged?.includes(i) ?? false);
    });
    const results = terms.map((term) => product(values, term));
    results.forEach((value, i) => {
      products[i].textContent = String(value);
      changed[i].hidden = !reveal || previous?.[i] === undefined || previous[i] === value;
    });
    total.textContent = String(results.reduce((sum, value) => sum + value, 0));
    invariant.hidden = exchanged === undefined;
  }

  buttons.forEach((button, i) => button.addEventListener("click", () => {
    if (selected === undefined) {
      selected = i;
      feedback.textContent = `${variables[i]} を選択中。もう一つの変数を選びます。`;
    } else if (selected === i) {
      selected = undefined;
      feedback.textContent = instruction;
    } else {
      previous = terms.map((term) => product(values, term));
      exchanged = [selected, i];
      [values[selected], values[i]] = [values[i], values[selected]];
      feedback.textContent = `${variables[selected]} と ${variables[i]} を交換しました。`;
      selected = undefined;
    }
    draw();
  }));
  host.querySelector("[data-reset]")!.addEventListener("click", () => {
    values.splice(0, values.length, ...initial);
    selected = previous = exchanged = undefined;
    feedback.textContent = instruction;
    draw();
  });
  for (const item of host.querySelectorAll<HTMLElement>("[data-widget-controls]")) item.hidden = false;
  for (const item of staticValues) item.classList.add("variable-enhanced");
  return ({ active, step }) => {
    if (!active || reveal === (step > 0)) return;
    reveal = step > 0;
    draw();
  };
};
