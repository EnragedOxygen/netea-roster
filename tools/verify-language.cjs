const assert = require("node:assert/strict");
const {chromium} = require("playwright");

const url = process.argv[2] || "http://127.0.0.1:8000/";

(async () => {
  const browser = await chromium.launch({executablePath: process.env.BROWSER_EXECUTABLE_PATH});
  try {
    const directoryUrl = new URL(url);
    directoryUrl.pathname = new URL("./", directoryUrl).pathname;
    directoryUrl.hash = "workspace";
    const entryUrl = new URL(directoryUrl);
    entryUrl.pathname += "index.html";
    entryUrl.searchParams.set("preview","squirrel");
    const crawler = await browser.newPage({javaScriptEnabled:false, locale:"ru-RU", userAgent:"TelegramBot (like TwitterBot)"});
    const response = await crawler.goto(entryUrl.href);
    assert.equal(response.status(), 200);
    assert.equal(crawler.url(), entryUrl.href);
    const previewTitle = await crawler.title();
    const description = await crawler.locator('meta[name="description"]').getAttribute("content");
    assert.match(previewTitle, /Epic Armageddon Roster Builder/);
    assert.match(description, /^Build Epic Armageddon rosters/);
    for (const [field, expected] of [["title", previewTitle], ["description", description]]) {
      assert.equal(await crawler.locator('meta[property="og:'+field+'"]').getAttribute("content"), expected);
      assert.equal(await crawler.locator('meta[name="twitter:'+field+'"]').getAttribute("content"), expected);
    }
    const imageUrl = await crawler.locator('meta[property="og:image"]').getAttribute("content");
    assert.equal(imageUrl, "https://enragedoxygen.github.io/netea-roster/assets/squirrel-logo.png");
    assert.equal(await crawler.locator('meta[name="twitter:image"]').getAttribute("content"), imageUrl);
    const logo = new URL("assets/squirrel-logo.png", entryUrl);
    for (const agent of ["TelegramBot (like TwitterBot)", "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"]) {
      const image = await crawler.request.get(logo.href, {headers:{"User-Agent":agent}});
      assert.equal(image.status(), 200);
      assert.equal(image.headers()["content-type"].split(";")[0], "image/png");
      const bytes = await image.body();
      assert.equal(bytes.subarray(0,8).toString("hex"), "89504e470d0a1a0a");
      for (const [dimension, offset] of [["width",16],["height",20]]) {
        const declared = await crawler.locator('meta[property="og:image:'+dimension+'"]').getAttribute("content");
        assert.equal(bytes.readUInt32BE(offset), Number(declared));
      }
    }
    await crawler.close();
    for (const [locale, expected] of [["ru-KZ", "ru"], ["en-GB", "en"], ["de-DE", "en"]]) {
      const page = await browser.newPage({locale});
      await page.goto(directoryUrl.href);
      await page.locator(".score-number").waitFor();
      assert.equal(page.url(), entryUrl.href);
      assert.equal(await page.locator("html").getAttribute("lang"), expected);
      assert.equal(await page.title(), (expected === "ru" ? "Конструктор ростеров" : "Roster builder") + " · Wargames Siberia");
      assert.equal(await page.locator('meta[property="og:title"]').getAttribute("content"), previewTitle);
      assert.equal(await page.locator('[data-language][aria-pressed="true"]').getAttribute("data-language"), expected);
      assert.equal(await page.locator("#save-roster").innerText(), expected === "ru" ? "Сохранить" : "Save");
      await page.close();
    }

    const page = await browser.newPage({locale:"en-US"});
    await page.goto(url);
    await page.getByRole("button", {name:"Add Tactical", exact:true}).click();
    await page.getByRole("button", {name:"Add Additional Land Raider", exact:true}).click();
    await page.getByRole("button", {name:"Done", exact:true}).click();
    await page.getByRole("button", {name:"Settings", exact:true}).click();
    const title = "Зелёная волна <&>";
    await page.getByLabel("Roster name").fill(title);
    await page.getByLabel("Points limit").fill("200");
    await page.getByRole("button", {name:"Apply", exact:true}).click();
    assert.match(await page.locator("#checks").textContent(), /Roster exceeds the limit by \d+ pts/);
    await page.locator("#form-search").fill("Tactical");
    await page.getByRole("button", {name:"Collapse", exact:true}).click();
    const originals = () => page.locator(".ref-original").allTextContents();
    const rules = await originals();
    assert.ok(rules.length);
    for (const width of [1280, 320]) {
      await page.setViewportSize({width, height:800});
      const switcher = await page.locator(".language-switch").boundingBox();
      assert.ok(switcher.x > width / 2 && switcher.x + switcher.width <= width && switcher.y < 35);
    }
    await page.getByRole("button", {name:"Русский", exact:true}).click();
    assert.equal(await page.locator("html").getAttribute("lang"), "ru");
    assert.equal(await page.locator(".sheet-top h2").innerText(), title);
    assert.equal(await page.locator("#form-search").inputValue(), "Tactical");
    assert.equal(await page.locator("#roster-content").isHidden(), true);
    assert.equal(await page.locator('[data-act="toggle-roster"]').innerText(), "Развернуть");
    assert.match(await page.locator("#checks").textContent(), /Ростер превышает лимит на \d+ очк/);
    assert.deepEqual(await originals(), rules);
    await page.getByRole("button", {name:"Мои ростеры", exact:true}).click();
    assert.equal(await page.locator(".library-open").count(), 0);
    await page.getByRole("button", {name:"Закрыть", exact:true}).click();
    await page.locator("#save-roster").click();
    await page.reload();
    await page.locator(".score-number").waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), "ru");
    await page.getByRole("button", {name:"English", exact:true}).click();
    assert.ok(await page.locator("#save-roster").isDisabled());
    await page.getByRole("button", {name:"Export", exact:true}).click();
    const exported = await page.getByLabel("Roster text").inputValue();
    assert.ok(exported.startsWith(title + "\n") && exported.includes("350 / 200 pts"));
    console.log("Verified English link previews, localized tabs, automatic and manual languages, persistence, original rules, draft, export and mobile switcher.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
