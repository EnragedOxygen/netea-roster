const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const url = process.argv[2] || "http://127.0.0.1:8000/";
(async () => {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE_PATH});
  try {
    const page = await browser.newPage({locale:"en-US", viewport:{width:390,height:844}});
    const errors = [];
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(url);
    await page.locator('[data-act="armies"]').click();
    const menu=page.locator("#army-options");
    await menu.locator(".category-heading").first().waitFor();
    const headings=await menu.locator(".category-heading").allTextContents();
    assert.deepEqual(headings.slice(0,3),["NetEA Tournament Pack","Developmental","Experimental"]);
    assert.equal(headings.length,4);
    const counts=await menu.evaluate(node=>{
      const bins=[];
      for (const child of node.children) {
        if(child.classList.contains("category-heading")) bins.push(0);
        if(child.dataset.army) bins[bins.length-1]++;
      }
      return bins;
    });
    assert.deepEqual(counts,[34,13,18,7]);
    await page.fill("#army-search","Experimental");
    assert.equal(await menu.locator("[data-army]").count(),18);
    await page.fill("#army-search","Fir Iolarion");
    await menu.locator("[data-army]").click();
    assert.match(await page.locator("#faction").innerText(),/experimental/i);
    assert.ok(await page.locator("#house-label").isHidden());
    await page.locator('[data-act="add"][data-section="1"][data-form="0"]').click();
    await page.locator('[data-act="close"].primary').click();
    assert.match(await page.locator("#checks").textContent(),/Battle Titan Weapons/);
    assert.match(await page.locator("#reference-body").textContent(),/Warlock Titan/);
    const tested = await page.evaluate(()=>{
      let reports=0;
      for(const [slug,info] of Object.entries(ARMY_INDEX)) {
        if (!info.stage) continue;
        const raw=Roster.create(slug,"Print check",5000);
        for (const s of ARMIES.get(slug).sections) {
          const form=s.forms.find(f=>f.initiative!=="—")||s.forms[0];
          Roster.add(raw,s.name,form);
        }
        const data=Roster.decode(raw);
        if(data.houseRules)throw new Error(slug+" should not enable house rules");
        const memo=RosterReference.collect(data);
        if(!memo.units.length||!memo.ruleIds.length) throw new Error(slug+" memo");
        const report=RosterReport.html(RosterReport.build(raw,data,RosterReport.defaults),RosterReport.defaults);
        if(!report.includes(info.stage)||!report.includes("unit-stats")||report.includes("[object Object]"))throw new Error(slug+" export");
        reports++;
      }
      return reports;
    });
    assert.equal(tested,31);
    await page.locator('[data-act="export"]').click();
    const download=page.waitForEvent("download");
    await page.locator('[data-act="pdf"]').click();
    const file=await download;
    assert.equal(await file.failure(),null);
    if(process.argv[3])await file.saveAs(process.argv[3]);
    assert.deepEqual(errors,[]);
    console.log("Verified category order, previews, roster checks and reports for %d playtest lists, plus Fir Iolarion PDF.",tested);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
