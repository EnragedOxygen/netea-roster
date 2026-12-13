// Run with Playwright installed and a URL for the online or unpacked builder.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {readFile} = require("node:fs/promises");
const {chromium} = require("playwright");

const url = process.argv[2] || "http://127.0.0.1:8000/";
const retained = {
  "space-marine-codex-astartes": "battlefield.webp",
  "chaos-cultist-slaves-to-darkness": "factions/chaos-cultist.webp",
  "chaos-space-marine-black-legion": "factions/chaos-space-marine.webp",
  "inquisition-ordo-xenos": "factions/inquisition.webp",
  ...Object.fromEntries(["dark-eldar","necron","squat","tau","tyranid"].map(slug => [slug, "factions/" + slug + ".webp"]))
};

async function checkBanner(page, slug) {
  const file = retained[slug] || "armies/" + slug + ".webp";
  const expected = new URL("assets/" + file, url).href;
  await page.waitForFunction(src => {
    const background = getComputedStyle(document.querySelector(".banner"), "::before").backgroundImage;
    return background.includes('url("' + src + '")');
  }, expected);
  const dimensions = await page.evaluate(async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, expected);
  assert.equal(dimensions[0], dimensions[1] * 3, file);
  return expected;
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.BROWSER_EXECUTABLE_PATH});
  try {
    const page = await browser.newPage({locale:"ru-RU"});
    await page.goto(url);
    await checkBanner(page, "space-marine-codex-astartes");
    const chooser = page.locator('[data-act="armies"]');
    await chooser.click();
    const slugs = await page.locator("#army-options [data-army]").evaluateAll(
      buttons => buttons.map(button => button.dataset.army)
    );
    const covered = new Set();
    for (const slug of slugs) {
      const preview = page.locator('[data-army="' + slug + '"] .army-preview');
      await preview.scrollIntoViewIfNeeded();
      const previewSrc = await preview.evaluate(async img => {
        await img.decode();
        return img.src;
      });
      await preview.click();
      const src = await checkBanner(page, slug);
      assert.equal(previewSrc, src.replace("/assets/", "/assets/previews/"));
      const bytes = src.startsWith("file:") ? await readFile(new URL(src)) : await (await page.request.get(src)).body();
      const hash = createHash("sha256").update(bytes).digest("hex");
      assert.ok(!covered.has(hash), "Shared banner for " + slug);
      covered.add(hash);
      await chooser.click();
    }
    assert.equal(covered.size, slugs.length);
    await page.locator('[data-act="close"]').click();

    await page.setViewportSize({width: 360, height: 780});
    const roster = {version: 1, title: "Test", army: "ork-feral-orks",
      budget: 3000, entries: []};
    const shared = new URL(url);
    shared.hash = "roster=" + Buffer.from(JSON.stringify(roster)).toString("base64url");
    await page.goto(shared.href);
    await checkBanner(page, roster.army);
    assert.ok(await chooser.isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await chooser.click();
    await page.locator("#army-search").fill("Feral Orks");
    const match = page.locator("#army-options .army-choice");
    assert.equal(await match.count(), 1);
    assert.equal(await match.getAttribute("aria-current"), "true");
    await match.locator("img").evaluate(img => img.decode());
    assert.ok(await page.locator("dialog").evaluate(node => node.scrollWidth <= node.clientWidth));
    await page.locator("#army-search").fill("no-such-list");
    assert.equal(await match.count(), 0);
    await page.locator('[data-act="close"]').click();
    await page.locator("#save-roster").click();
    await page.goto(url);
    await page.reload();
    await checkBanner(page, roster.army);

    await page.locator("#import-file").setInputFiles({name: "gargants.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({...roster, army: "ork-gargant-mob"}))});
    await checkBanner(page, "ork-gargant-mob");
    await page.locator('[data-act="library"]').click();
    await page.locator('[data-act="load"]').click();
    await checkBanner(page, roster.army);
    console.log("Verified %d distinct army banners, mobile, shared, saved and imported rosters.", covered.size);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
