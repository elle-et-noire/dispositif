import assert from "node:assert/strict";
import test from "node:test";
import { BASE_URL, engines, launch } from "./browser.mjs";

const deck = new URL("slides/symmetric-polynomial/", BASE_URL).href;

for (const [name, engine] of engines) {
  test(`${name}: 上部の目次と紙面の外の矢印で移動し、背景から一覧へ戻れる`, async (t) => {
    const browser = await launch(engine);
    t.after(() => browser.close());
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 600 }]) {
      const page = await browser.newPage({ viewport });
      await page.goto(BASE_URL);
      const card = page.locator(`[data-article-index] a[href="${new URL(deck).pathname}"]`);
      await card.press("Enter");
      const toc = page.getByRole("navigation", { name: "目次", exact: true });
      const position = page.getByRole("status", { name: "現在位置" });
      const previous = page.getByRole("button", { name: "前へ" });
      const next = page.getByRole("button", { name: "次へ" });
      const scroller = page.getByRole("region", { name: "記事本文" });
      await next.waitFor();
      assert.equal(await page.getByRole("link", { name: "記事一覧", exact: true }).isVisible(), false);
      const paper = await scroller.getByRole("article").boundingBox();
      const [left, right] = await Promise.all([previous.boundingBox(), next.boundingBox()]);
      assert.ok(paper && left && right);
      assert.ok(left.x + left.width <= paper.x && right.x >= paper.x + paper.width);
      assert.equal(left.y, right.y);

      const links = toc.getByRole("link");
      const tocY = (await toc.boundingBox())?.y;
      const [first, second, counter] = await Promise.all([
        links.nth(0).boundingBox(), links.nth(1).boundingBox(), position.boundingBox(),
      ]);
      assert.ok(first && second && counter);
      assert.equal(first.y, second.y);
      assert.ok(second.x >= first.x + first.width && first.y + first.height <= paper.y);
      assert.ok(counter.y + counter.height <= paper.y);
      await next.click();
      await page.getByRole("button", { name: "x = 1" }).waitFor();
      assert.match(await position.textContent(), /^2 \/ /);
      assert.equal(await links.nth(1).getAttribute("aria-current"), "location");

      const young = toc.getByRole("link", { name: "Young図形を育てる" });
      await young.click();
      assert.equal(new URL(page.url()).hash, "#young");
      assert.equal(await young.getAttribute("aria-current"), "location");
      await next.click();
      assert.match(await position.textContent(), /段階 1 \/ 1/);
      if (viewport.width < 768) {
        assert.ok(await scroller.evaluate((element) => element.scrollTop) > 0);
        assert.equal((await toc.boundingBox())?.y, tocY);
        assert.equal((await next.boundingBox())?.y, right.y);
      }

      await page.mouse.click(left.x + left.width / 2, paper.y);
      await page.waitForURL(BASE_URL);
      await card.waitFor();
      assert.equal(await page.getByRole("link", { name: "記事一覧", exact: true }).isVisible(), true);
      await page.close();
    }
  });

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

  test(`${name}: 通読と印刷で段階を表示し、スライドに戻ると元のページにいる`, async (t) => {
    const browser = await launch(engine);
    t.after(() => browser.close());
    const page = await browser.newPage();

    await page.goto(`${deck}#young`);
    const stages = page.locator("[data-slide-step]");
    const count = await stages.count();
    assert.ok(count > 1);

    await page.getByRole("button", { name: "通読する" }).click();
    await page.getByRole("region", { name: "記事本文" }).waitFor();
    assert.equal(await page.getByRole("link", { name: "記事一覧", exact: true }).isVisible(), true);
    assert.equal(await page.getByRole("link", { name: "記事を閉じて一覧へ戻る" }).isVisible(), true);
    assert.equal(await page.locator(".cl-backdrop").isVisible(), true);
    assert.equal(await page.locator("[data-slide-step]:visible").count(), count);
    assert.equal(new URL(page.url()).hash, "#young");
    await page.getByRole("button", { name: "スライドに戻る" }).click();
    assert.equal(await page.locator("[data-slide]:visible").getAttribute("data-slide"), "young");

    await page.emulateMedia({ media: "print" });
    assert.equal(await page.locator("[data-slide-step]:visible").count(), count);
    assert.equal(await page.locator("[data-slide-header]").isVisible(), false);
    assert.equal(await page.locator("[data-slide-controls]").isVisible(), false);
    await page.emulateMedia({ media: "screen" });
    assert.equal(await page.locator("[data-slide]:visible").getAttribute("data-slide"), "young");
    assert.equal(await page.locator("[data-slide-step]:visible").count(), 0);

    await page.goto(`${deck}#summary`);
    await page.getByRole("button", { name: "通読する" }).click();
    await page.getByRole("button", { name: "スライドに戻る" }).click();
    assert.equal(await page.locator("[data-slide]:visible").getAttribute("data-slide"), "summary");

    await page.goto(`${deck}?view=read`);
    const toc = page.getByRole("navigation", { name: "目次", exact: true });
    const definition = toc.getByRole("link", { name: "どの置換でも式が保たれる" });
    await definition.click();
    assert.equal(await definition.getAttribute("aria-current"), "location");
    assert.equal(await page.evaluate(() => document.activeElement.id), "definition");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByLabel("目次を開閉").click();
    const youngLink = toc.getByRole("link", { name: "Young図形を育てる" });
    await youngLink.click();
    assert.equal(await toc.isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), "young");
    const heading = await page.getByRole("heading", { name: "Young図形を育てる" }).boundingBox();
    const toggle = await page.getByRole("button", { name: "スライドに戻る" }).boundingBox();
    assert.ok(heading && toggle && heading.y >= toggle.y + toggle.height);

    await page.getByRole("link", { name: "記事を閉じて一覧へ戻る" }).press("Enter");
    await page.waitForURL(BASE_URL);
  });
}
