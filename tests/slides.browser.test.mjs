import assert from "node:assert/strict";
import test from "node:test";
import { BASE_URL, engines, launch } from "./browser.mjs";

const deck = new URL("slides/symmetric-polynomial/", BASE_URL).href;

for (const [name, engine] of engines) {
  test(`${name}: 式参照で非表示の段階が開き、ブラウザー履歴で元のページへ戻る`, async (t) => {
    const browser = await launch(engine);
    t.after(() => browser.close());
    const page = await browser.newPage();

    await page.goto(`${deck}#young`);
    await page.locator("[data-slide-controls]").waitFor();
    const young = page.locator('[data-slide="young"]');
    const equation = young.locator('a[href^="#mjx-eqn"]');
    const hash = await equation.getAttribute("href");
    assert.ok(hash);
    await equation.focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(`**/${hash}`);
    const target = page.locator(`[id="${decodeURIComponent(hash.slice(1))}"]`);
    await target.waitFor();
    assert.equal(await young.isVisible(), false);

    await page.reload();
    await page.locator("[data-slide-controls]").waitFor();
    assert.equal(await target.isVisible(), true);
    await page.goBack();
    await young.waitFor();
    assert.equal(new URL(page.url()).hash, "#young");
    await page.goForward();
    await target.waitFor();
  });

  test(`${name}: キーで図を操作でき、ページを往復しても交換結果が残る`, async (t) => {
    const browser = await launch(engine);
    t.after(() => browser.close());
    const page = await browser.newPage();

    await page.goto(`${deck}#permutation`);
    const x = page.getByRole("button", { name: "x = 1" });
    await x.waitFor();
    await x.press("Enter");
    await x.press("ArrowRight");
    assert.equal(new URL(page.url()).hash, "#permutation");
    assert.equal(await x.getAttribute("aria-pressed"), "true");
    await page.getByRole("button", { name: "y = 2" }).press("Enter");
    assert.equal(await page.locator("[data-total]").textContent(), "11");

    const next = page.getByRole("button", { name: "次へ" });
    await next.press("Enter");
    await next.press("Enter");
    await page.locator('[data-slide="definition"]').waitFor();
    await page.getByRole("button", { name: "前へ" }).press("Enter");
    assert.equal(await page.getByRole("button", { name: "x = 2" }).isVisible(), true);
    assert.equal(await page.locator("[data-changed]:visible").count(), 2);

    await page.goto(`${deck}#young`);
    await page.getByRole("button", { name: "1行目の箱を一つ除く" }).press("Enter");
    assert.equal(await page.locator("[data-partition]").textContent(), "(1, 1)");
    await page.getByRole("button", { name: "1行目の箱を一つ足す" }).press("Enter");
    assert.equal(await page.locator("[data-partition]").textContent(), "(2, 1)");
    assert.equal(await page.locator("[data-boxes]").textContent(), "3");
    assert.equal(await page.locator(".young-figure rect").count(), 3);
  });

  test(`${name}: 通読と印刷で段階を表示し、発表に戻ると元のページにいる`, async (t) => {
    const browser = await launch(engine);
    t.after(() => browser.close());
    const page = await browser.newPage();

    await page.goto(`${deck}#young`);
    const stages = page.locator("[data-slide-step]");
    const count = await stages.count();
    assert.ok(count > 1);

    await page.getByRole("button", { name: "通読する" }).click();
    assert.equal(await page.locator("[data-slide-step]:visible").count(), count);
    assert.equal(new URL(page.url()).hash, "#young");
    await page.getByRole("button", { name: "発表表示に戻る" }).click();
    assert.equal(await page.locator("[data-slide]:visible").getAttribute("data-slide"), "young");

    await page.emulateMedia({ media: "print" });
    assert.equal(await page.locator("[data-slide-step]:visible").count(), count);
    assert.equal(await page.locator("[data-slide-controls]").isVisible(), false);
    await page.emulateMedia({ media: "screen" });
    assert.equal(await page.locator("[data-slide]:visible").getAttribute("data-slide"), "young");
    assert.equal(await page.locator("[data-slide-step]:visible").count(), 0);

    await page.goto(`${deck}#summary`);
    await page.getByRole("button", { name: "通読する" }).click();
    await page.getByRole("button", { name: "発表表示に戻る" }).click();
    assert.equal(await page.locator("[data-slide]:visible").getAttribute("data-slide"), "summary");
  });
}
