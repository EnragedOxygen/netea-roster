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
    assert.deepEqual(headings,["NetEA Tournament Pack","Developmental","Experimental"]);
    const counts=await menu.evaluate(node=>{
      const bins=[];
      for (const child of node.children) {
        if(child.classList.contains("category-heading")) bins.push(0);
        if(child.dataset.army) bins[bins.length-1]++;
      }
      return bins;
    });
    assert.deepEqual(counts,[34,19,19]);
    await page.fill("#army-search","Experimental");
    assert.equal(await menu.locator("[data-army]").count(),19);
    assert.equal(await menu.locator('[data-army="house-relic-detachment"]').count(),1);
    assert.equal(await menu.locator('[data-army="house-relic-tank-company"]').count(),0);
    await page.fill("#army-search","Developmental");
    assert.equal(await menu.locator('[data-army^="house-"]').count(),6);
    assert.equal(await menu.locator('[data-army="house-relic-tank-company"]').count(),1);
    await page.fill("#army-search","2.31b");
    assert.match(await menu.locator("[data-army]").innerText(),/2\.31b Beta/);
    await page.fill("#army-search","Fir Iolarion");
    await menu.locator("[data-army]").click();
    assert.match(await page.locator("#faction").innerText(),/experimental/i);
    assert.equal(await page.locator("#house-label").innerText(),"Experimental");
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
        if(!data.stages.includes(info.stage))throw new Error(slug+" missing stage");
        const memo=RosterReference.collect(data);
        if(!memo.units.length||!memo.ruleIds.length) throw new Error(slug+" memo");
        const report=RosterReport.html(RosterReport.build(raw,data,RosterReport.defaults),RosterReport.defaults);
        if(!report.includes(info.stage)||!report.includes("unit-stats")||/\[object Object\]|undefined|House rules/.test(report))throw new Error(slug+" export");
        reports++;
      }
      return reports;
    });
    assert.equal(tested,38);
    await page.locator('[data-act="export"]').click();
    const download=page.waitForEvent("download");
    await page.locator('[data-act="pdf"]').click();
    const file=await download;
    assert.equal(await file.failure(),null);
    if(process.argv[3])await file.saveAs(process.argv[3]);
    const shared = async (i,name,choices={}) => {
      const hash=await page.evaluate(([i,name,choices])=>{
        const slug="netea-"+DEVELOPMENT_SOURCES[i].id;
        const s=ARMIES.get(slug).sections.find(s=>s.forms.some(f=>f.name===name));
        const raw=Roster.create(slug,"Audit",5000);
        const e=Roster.add(raw,s.name,s.forms.find(f=>f.name===name));
        e.choices.forEach(x=>{ if(x[0] in choices)x[1]=choices[x[0]]; });
        return RosterShare.encode(raw,Roster.decode(raw));
      },[i,name,choices]);
      await page.evaluate(hash=>{location.hash=hash;},hash);
      await page.locator("#roster-list .form-name").filter({hasText:name}).first().waitFor();
    };
    await shared(19,"Thallax Cohort",{"Arlatax Battle-Automata":2});
    const rows=page.locator("#roster-list .roster-row");
    assert.equal(await rows.count(),2);
    await page.evaluate(()=>window.dispatchEvent(new Event("beforeprint")));
    assert.match(await page.locator("#printout").textContent(),/Arlatax Battle-Automata Maniple/);
    await rows.last().locator('[data-act="remove"]').click();
    assert.equal(await rows.count(),1);
    assert.match(await rows.innerText(),/Thallax Cohort/);
    assert.match(await rows.innerText(),/175/);
    await shared(16,"Decimators");
    await rows.locator(".entry-main").click();
    const select=page.locator('select[data-act="mount"]').first();
    const double=await select.locator("option").filter({hasText:"Double Butcher Cannons"}).getAttribute("value");
    await select.selectOption(double);
    await page.locator('[data-act="close"].primary').click();
    assert.match(await rows.innerText(),/325/);
    assert.match(await rows.innerText(),/Double Butcher Cannons/);
    assert.doesNotMatch(await page.locator("#checks").textContent(),/Decimator · selection/);
    await shared(18,"Vanguard Maniple",{"Secutarii Hoplite":1,"Secutarii Peltast":1,"Explorator Magos":1});
    await rows.locator(".entry-main").click();
    assert.equal(await select.locator("option").count(),3);
    await select.selectOption({label:"Secutarii Hoplite"});
    await page.locator('[data-act="close"].primary').click();
    assert.match(await rows.innerText(),/3 × Secutarii Hoplite/);
    await shared(15,"Possessed Retinue");
    assert.match(await page.locator("#checks").textContent(),/Free Lesser Daemon/);
    await rows.locator(".entry-main").click();
    await select.selectOption({label:"Flesh Hound"});
    await page.locator('[data-act="close"].primary').click();
    assert.match(await page.locator("#roster-list").innerText(),/Daemon Pool · 1 × Flesh Hound/);
    assert.doesNotMatch(await page.locator("#checks").textContent(),/Free Lesser Daemon/);
    assert.match(await page.locator("#reference-body").textContent(),/Flesh Hound/);
    await page.evaluate(()=>window.dispatchEvent(new Event("beforeprint")));
    assert.match(await page.locator("#printout").textContent(),/Daemon Pool · 1 × Flesh Hound/);
    await shared(18,"Questoris Reliquae",{"Relic Knight Magaera":1,Seneschal:1,"Acastus Knight":1});
    await rows.locator(".entry-main").click();
    await select.selectOption({label:"Relic Knight Magaera"});
    await page.locator('select[data-act="mount"]').nth(1).selectOption({label:"Acastus Knight Porphyrion"});
    await page.locator('[data-act="close"].primary').click();
    assert.match(await rows.innerText(),/2 × Relic Knight Styrix/);
    assert.match(await rows.innerText(),/1 × Acastus Knight Porphyrion/);
    assert.doesNotMatch(await rows.innerText(),/Magaera/);
    await shared(14,"Hell-Strider");
    await page.evaluate(()=>window.dispatchEvent(new Event("beforeprint")));
    assert.match(await page.locator("#printout").textContent(),/2\.31b Beta/);
    assert.deepEqual(errors,[]);
    console.log("Verified category order, previews, roster checks and reports for %d playtest lists, plus Fir Iolarion PDF.",tested);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
