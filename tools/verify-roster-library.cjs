// Run with Playwright installed and the builder served at the supplied URL.
const assert = require("node:assert/strict");
const {chromium} = require("playwright");

const url = process.argv[2] || "http://127.0.0.1:8000/";
const oldPrefix = "netea.workshop.v1.roster.";
const starter = {
  version: 1, title: "Новый ростер", army: "space-marine-codex-astartes",
  revision: "2026-02-04", budget: 3000, entries: []
};

async function writeOld(page, records) {
  await page.evaluate(({prefix, records}) => {
    for (const record of records) localStorage.setItem(prefix + record.id, JSON.stringify(record));
  }, {prefix: oldPrefix, records});
}

async function openLibrary(page) {
  await page.locator(".score-number").waitFor();
  await page.locator('[data-act="library"]').click();
}

async function expectRows(page, ids) {
  await page.waitForFunction(expected => {
    const buttons = document.querySelectorAll('.library-open');
    return document.querySelector("dialog[open] #dialog-title")?.textContent === "Мои ростеры" &&
      buttons.length === expected.length && [...buttons].every(button => expected.includes(button.dataset.id));
  }, ids);
  if (!ids.length) assert.match(await page.locator("#dialog-body").innerText(), /Список пока пуст/);
}

async function remove(page, id) {
  await page.locator('[data-act="remove-roster"][data-id="' + id + '"]').click();
  await page.locator('[data-act="confirmed"]').click();
}

async function checkGroupedFormations(page) {
  const section = "Ork Formations";
  const brigade = {section, name:"Blitz Brigade", choices:[["Big",1],["Базовый Deth Kopta → Flakwagon",3],
    ["Базовый Deth Kopta → Gunwagon",5],["Oddboy · Supa-Zzap-Gun",2]]};
  const imported = {...starter, army:"ork-war-horde", entries:[
    {...brigade, id:"first"}, {section, name:"Warband", id:"middle", choices:[]},
    {...brigade, id:"last", choices:[...brigade.choices].reverse().concat([["Warbuggy",0]])}
  ]};
  await page.locator("#import-file").setInputFiles({name:"copies.json", mimeType:"application/json", buffer:Buffer.from(JSON.stringify(imported))});
  const rows = page.locator(".roster-row");
  const group = rows.filter({hasText:"Blitz Brigade ×2"});
  const summary = "3 × Flakwagon, 5 × Gunwagon, 2 × Oddboy · Supa-Zzap-Gun";
  await group.waitFor();
  assert.equal(await rows.count(), 2);
  assert.equal(await group.locator(".units").innerText(), summary);
  assert.equal(await group.locator(".form-points").innerText(), "700");
  await page.locator('[data-act="export"]').click();
  assert.ok((await page.locator("#export-text").inputValue()).includes("Blitz Brigade ×2 — 700 очк.\n   " + summary));
  await page.locator('dialog [data-act="close"]').first().click();
  await group.locator('.icon[data-act="edit"]').click();
  await page.getByRole("button",{name:"Убрать Oddboy · Supa-Zzap-Gun",exact:true}).click();
  assert.equal(await rows.count(), 3);
  await page.getByRole("button",{name:"Добавить Oddboy · Supa-Zzap-Gun",exact:true}).click();
  await page.getByRole("button",{name:"Готово",exact:true}).click();
  await group.locator('[data-act="remove"]').click();
  const single = rows.filter({hasText:"Blitz Brigade"});
  assert.equal(await single.locator(".form-name").innerText(), "Blitz Brigade");
  assert.equal(await single.locator(".form-points").innerText(), "350");
  await page.locator("#save-roster").click();
  await page.reload();
  await single.waitFor();
  assert.equal(await rows.count(), 2);
  assert.equal(await single.locator(".units").innerText(), summary);
  await single.locator('[data-act="remove"]').click();
  assert.equal(await rows.count(), 1);
  assert.equal(await rows.locator(".form-name").innerText(), "Warband");
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.BROWSER_EXECUTABLE_PATH});
  try {
    const context = await browser.newContext({locale:"ru-RU"});
    const legacy = await context.newPage();
    // Same origin, without starting the builder or running its migration yet.
    await legacy.goto(new URL("style.css", url).href);
    const ghosts = Array.from({length: 4}, (_, i) => ({...starter, id: "ghost-" + i}));
    await writeOld(legacy, [
      ...ghosts, {...starter, id: "named", title: "Учебный ростер"}, {...starter, id: "budget", army: "ork-speed-freeks", budget: 2000},
      {...starter, id: "filled", entries: [{id: "unit", section: "Space Marine Detachments", name: "Tactical", choices: []}]}
    ]);

    const tabs = await Promise.all(Array.from({length: 4}, () => context.newPage()));
    await Promise.all(tabs.map(async page => { await page.goto(url); await openLibrary(page); }));
    let remaining = ["named", "budget", "filled"];
    await Promise.all(tabs.map(page => expectRows(page, remaining)));
    const first = tabs[0];
    for (const [id, file] of [["named","battlefield.webp"],["budget","armies/ork-speed-freeks.webp"]]) {
      const cover = first.locator('.library-open[data-id="' + id + '"] img');
      await cover.evaluate(img => img.decode());
      assert.equal(await cover.getAttribute("src"), "assets/previews/" + file);
    }
    for (const id of [...remaining]) {
      await remove(first, id);
      remaining = remaining.filter(other => other !== id);
      await Promise.all(tabs.map(page => expectRows(page, remaining)));
    }

    await writeOld(legacy, [{...starter, id: "late-ghost"}, {...starter, id: "filled", title: "Из старой вкладки"}]);
    await Promise.all(tabs.map(async page => { await page.reload(); await openLibrary(page); await expectRows(page, []); }));

    // Saving an untouched starter in the new version is still an explicit choice.
    await first.locator('[data-act="close"]').first().click();
    await first.locator("#save-roster").click();
    await first.reload();
    await openLibrary(first);
    const savedId = await first.locator(".library-open").getAttribute("data-id");
    await Promise.all(tabs.map(page => expectRows(page, [savedId])));
    await remove(first, savedId);
    await Promise.all(tabs.map(page => expectRows(page, [])));
    const imported = {...starter, title: "Ghazghkull · Зелёная волна · 5000", army: "ork-war-horde", budget: 5000};
    await first.locator("#import-file").setInputFiles({name: "orks.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(imported))});
    await first.getByRole("heading", {name: imported.title, exact: true}).waitFor();
    await first.locator('[data-act="settings"]').click();
    const renamed = "Ghazghkull <&> Orks — " + "Waaagh".repeat(12);
    await first.locator("#roster-title").fill(renamed);
    await first.locator("#settings-form button").click();
    await first.getByRole("heading", {name: renamed, exact: true}).waitFor();
    await first.locator("#save-roster").click();
    await first.reload();
    await openLibrary(first);
    assert.equal(await first.locator(".library-open strong").innerText(), renamed);
    const cover = first.locator(".library-open img");
    assert.equal(await cover.getAttribute("src"), "assets/previews/armies/ork-war-horde.webp");
    for (const width of [1280, 320]) {
      await first.setViewportSize({width, height: 800});
      const title = await first.locator(".library-open strong").boundingBox();
      const image = await cover.boundingBox();
      assert.ok(title.x + title.width <= image.x);
      assert.ok(await first.locator("dialog").evaluate(node => node.scrollWidth <= node.clientWidth));
    }
    await cover.click();
    await first.getByRole("heading", {name: renamed, exact: true}).waitFor();
    await checkGroupedFormations(first);
    console.log("Passed: roster library, grouped copies, edit, merge, delete one, export and reload.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
