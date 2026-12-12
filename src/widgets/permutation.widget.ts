import { checkKeys, defineWidget } from "./widget";
import { combinations, product, type Permutation } from "./permutation";

function parse(config: Record<string, unknown>): Permutation {
  checkKeys(config, ["variables", "values", "degree", "polynomial"]);
  const { variables, values, degree, polynomial } = config;
  if (!Array.isArray(variables) || variables.length < 2 || variables.length > 6
    || variables.some((name) => typeof name !== "string" || !/^[a-zA-Z]$/.test(name))
    || new Set(variables).size !== variables.length) {
    throw new Error("variables は重複しない英字を2〜6個指定してください。");
  }
  if (!Array.isArray(values) || values.length !== variables.length
    || values.some((value) => !Number.isInteger(value) || Math.abs(value) > 99)) {
    throw new Error("values は variables と同数の整数（−99〜99）を指定してください。");
  }
  if (polynomial !== "elementary" || typeof degree !== "number" || !Number.isInteger(degree)
    || degree < 1 || degree > variables.length) {
    throw new Error("polynomial は elementary、degree は1から変数の個数までの整数を指定してください。");
  }
  return { variables, values, degree };
}

function render({ variables, values, degree }: Permutation) {
  const terms = combinations(variables.length, degree);
  const total = terms.reduce((sum, term) => sum + product(values, term), 0);
  return `
    <figcaption>変数の値を交換する</figcaption>
    <div class="permutation-values">
      ${variables.map((name, i) => `<span class="variable-static" data-static-value>${name} = ${values[i]}</span>
        <button type="button" hidden data-variable="${i}" data-widget-controls aria-pressed="false">${name} = ${values[i]}</button>`).join("")}
    </div>
    <div class="permutation-results">
      <ul class="permutation-terms" aria-label="各項の値">
        ${terms.map((term) => `<li><span>${term.map((i) => variables[i]).join("")}</span>
          <strong data-product>${product(values, term)}</strong><small data-changed hidden>変化</small></li>`).join("")}
      </ul>
      <p class="widget-total" role="status">合計 <strong data-total>${total}</strong><small data-invariant hidden>交換前と同じ</small></p>
    </div>
    <div class="widget-actions" data-widget-controls hidden>
      <p role="status" data-feedback>交換する変数を二つ選びます。</p>
      <button type="button" data-reset>初期値に戻す</button>
    </div>`;
}

export default defineWidget(parse, render);
