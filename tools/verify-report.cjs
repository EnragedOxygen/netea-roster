const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const {chromium} = require("playwright");
const url = process.argv[2] || "http://127.0.0.1:8000/";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE_PATH});
  try {
    const page=await browser.newPage({locale:"ru-RU",viewport:{width:390,height:844}});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    const action=name=>page.locator('[data-act="'+name+'"]').first();
    const select=(key,value)=>page.locator('[data-report="'+key+'"]').selectOption(value);
    async function file(actionName) {
      const event=page.waitForEvent("download");
      await action(actionName).click();
      return await event;
    }
    await page.goto(url);
    await page.getByRole("button",{name:"Добавить Tactical",exact:true}).click();
    await page.getByRole("button",{name:"Добавить Доп. Land Raider",exact:true}).click();
    await page.locator(".formation-notes summary").click();
    await page.locator('[data-entry-field="customName"]').fill("Первая рота");
    await page.locator('[data-entry-field="description"]').fill("Отряд <А> & резерв");
    await page.getByRole("button",{name:"Готово",exact:true}).click();
    await page.getByRole("button",{name:"Добавить Assault",exact:true}).click();
    await page.getByRole("button",{name:"Готово",exact:true}).click();
    await action("settings").click();
    await page.locator("#roster-title").fill("Тестовый ростер");
    await page.locator("#settings-form button").click();
    await action("export").click();
    await page.locator(".report-settings summary").click();
    await select("costs","all"); await select("rules","summary");
    const preview=page.locator("#report-preview");
    const bands=preview.locator("h3.formation-heading");
    assert.deepEqual(await bands.allTextContents(),["1. Первая рота (Tactical) — 350 очк.","2. Assault — 175 очк."]);
    assert.ok(await preview.locator("table.unit-stats caption").count()>1);
    assert.ok(await preview.locator("table").count()>0);
    assert.match(await preview.innerText(),/Первая рота \(Tactical\)/);
    assert.match(await preview.innerText(),/Отряд <А> & резерв/);
    const html=await file("report-download");
    const contents=await fs.readFile(await html.path(),"utf8");
    assert.match(contents,/<!doctype html>/i);
    assert.equal((contents.match(/<h3 class="formation-heading">/g)||[]).length,2);
    assert.match(contents,/Отряд &lt;А&gt; &amp; резерв/);
    assert.match(contents,/Land Raider/);
    assert.match(contents,/Space Marine Transports/i);
    const pdf=await file("pdf");
    assert.equal(pdf.suggestedFilename(),"Тестовый ростер.pdf");
    const bytes=await fs.readFile(await pdf.path());
    assert.ok(bytes.subarray(0,5).equals(Buffer.from("%PDF-")));
    if(process.argv[3]) await pdf.saveAs(process.argv[3]);
    await select("profiles","summary");
    assert.match(await preview.innerText(),/Профили юнитов/);
    await select("profiles","none"); await select("rules","none"); await select("costs","none");
    await select("detail","minimal"); await select("custom","none");
    await page.locator('[data-report="references"]').uncheck();
    assert.deepEqual(await bands.allTextContents(),["1. Tactical","2. Assault"]);
    assert.equal(await preview.locator("table,a").count(),0);
    assert.doesNotMatch(await preview.innerText(),/Отряд <А>|Первая рота|350|Space Marine Transports/);
    for (const [fmt,marker] of [["md","# Тестовый ростер"],["bbcode","[b]Тестовый ростер[/b]"],["txt","Тестовый ростер"]]) {
      await select("format",fmt);
      const exported=await page.locator("#export-text").inputValue();
      assert.ok(exported.startsWith(marker));
      const download=await file("report-download");
      assert.equal(await fs.readFile(await download.path(),"utf8"),exported);
    }
    const jsonFile=await file("json");
    const saved=JSON.parse(await fs.readFile(await jsonFile.path(),"utf8"));
    assert.equal(saved.entries[0].customName,"Первая рота");
    assert.equal(saved.entries[0].description,"Отряд <А> & резерв");
    await page.evaluate(()=>window.dispatchEvent(new Event("beforeprint")));
    assert.match(await page.locator("#printout").textContent(),/Tactical/);
    assert.deepEqual(errors,[]);
    console.log("Verified custom names, report options, offline HTML, PDF download, text, Markdown, BBCode and print.");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
