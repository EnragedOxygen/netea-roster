// Run with Playwright installed and a URL for the online or unpacked builder.
const assert = require("node:assert/strict");
const {chromium} = require("playwright");

const url = process.argv[2] || "http://127.0.0.1:8000/";
const families = [
  "adeptus-mechanicus", "chaos-cultist", "chaos-space-marine", "dark-eldar", "eldar",
  "imperial-guard", "inquisition", "necron", "ork", "space-marine", "squat", "tau", "tyranid"
];

async function checkBanner(page, family) {
  const file = family === "space-marine" ? "battlefield.webp" : "factions/" + family + ".webp";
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
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.BROWSER_EXECUTABLE_PATH});
  try {
    const page = await browser.newPage();
    await page.goto(url);
    await checkBanner(page, "space-marine");
    const chooser = page.locator('[data-act="armies"]');
    await chooser.click();
    const slugs = await page.locator("#army-options [data-army]").evaluateAll(
      buttons => buttons.map(button => button.dataset.army)
    );
    const covered = new Set();
    for (const slug of slugs) {
      const family = families.find(name => slug === name || slug.startsWith(name + "-"));
      assert.ok(family, "Missing a faction for " + slug);
      await page.locator('[data-act="choose"][data-army="' + slug + '"]').click();
      await checkBanner(page, family);
      covered.add(family);
      await chooser.click();
    }
    assert.deepEqual(covered, new Set(families));
    await page.locator('[data-act="close"]').click();

    await page.setViewportSize({width: 360, height: 780});
    const roster = {version: 1, title: "Test", army: slugs.find(slug => slug.startsWith("ork-")),
      budget: 3000, entries: []};
    const shared = new URL(url);
    shared.hash = "roster=" + Buffer.from(JSON.stringify(roster)).toString("base64url");
    await page.goto(shared.href);
    await checkBanner(page, "ork");
    assert.ok(await chooser.isVisible());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator("#save-roster").click();
    await page.goto(url);
    await page.reload();
    await checkBanner(page, "ork");

    await page.locator("#import-file").setInputFiles({name: "eldar.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({...roster, army: "dark-eldar"}))});
    await checkBanner(page, "dark-eldar");
    await page.locator('[data-act="library"]').click();
    await page.locator('[data-act="load"]').click();
    await checkBanner(page, "ork");
    console.log("Passed faction banners for %d lists, %d factions, mobile, shared, saved and imported rosters.", slugs.length, covered.size);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
