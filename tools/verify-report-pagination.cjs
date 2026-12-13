const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const {resolve} = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

// Run with Playwright and pdfjs-dist. Inspect the pages of the actual exported files.
async function readPages(bytes) {
  const {getDocument} = await import(pathToFileURL(require.resolve("pdfjs-dist/legacy/build/pdf.mjs")).href);
  const pdf = await getDocument({data:new Uint8Array(bytes),verbosity:0}).promise;
  try {
    const pages = [];
    for (let i=1;i<=pdf.numPages;i++) {
      const content = await (await pdf.getPage(i)).getTextContent();
      pages.push(content.items.map(item=>item.str.trim()).filter(Boolean));
    }
    return pages;
  } finally { await pdf.destroy(); }
}

function checkPages(pages, formations) {
  const all = pages.flat();
  const pageOf = line => pages.findIndex(page=>page.includes(line));
  const compact = text => text.replace(/\s+/g,"");
  const starts = formations.map(f=>all.indexOf(f.title));
  for (const [i,f] of formations.entries()) {
    assert.ok(starts[i]>=0 && (!i || starts[i]>starts[i-1]), f.title);
    const lines = all.slice(starts[i],starts[i+1]);
    // Every selected unit must retain its profile, including the last unit in the oversized formation.
    const captions = lines.filter((_,index)=>lines[index+1]==="Type");
    assert.deepEqual(captions,f.units,f.title);
    assert.ok(compact(lines.join(" ")).includes(compact(f.last)),f.last);
    if (i===2) {
      assert.ok(pageOf("Gunfortress")>pageOf(f.title));
    } else {
      const startPage = pages[pageOf(f.title)];
      assert.ok(compact(startPage.slice(startPage.indexOf(f.title)).join(" ")).includes(compact(f.last)),f.title);
    }
  }
  assert.ok(pageOf(formations[1].title)>pageOf(formations[0].title));
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE_PATH});
  try {
    const page = await browser.newPage({locale:"en-US"});
    await page.goto(process.argv[2] || pathToFileURL(resolve(__dirname,"../docs/index.html")).href);
    const raw = await page.evaluate(()=>{
      const raw = Roster.create("ork-war-horde","Warband page test",5000);
      const section = ARMIES.get(raw.army).sections[0];
      const form = section.forms.find(f=>f.name==="Warband");
      function add(name,options) {
        const entry = Roster.add(raw,section.name,form);
        entry.customName=name;
        for (const option of options) entry.choices.find(([label])=>label===option)[1]=1;
      }
      add("Command",["Big","Warlord"]);
      for (let i=0;i<3;i++) add("Green tide",["Big"]);
      add("Mixed mob",["Battlewagon","Big Gunz","Killa Kan","Kommandos","Skorcha","Stormboyz","Warbikes",
        "Warbuggy","Deth Kopta","Dreadnought","Flakwagon","Gunwagon","Stompa","Stompa · Big Gun","Battlefortress","Gunfortress"]);
      add("Reserve",[]);
      return raw;
    });
    await page.locator("#import-file").setInputFiles({name:"warband.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(raw))});
    await page.getByText(raw.title,{exact:true}).first().waitFor();
    await page.locator('[data-act="export"]').click();
    const formations = await page.locator("#report-preview .report-formation").evaluateAll(groups=>groups.map(group=>({
      title:group.querySelector("h3").textContent,units:[...group.querySelectorAll("caption")].map(c=>c.textContent),
      last:group.lastElementChild.textContent
    })));
    assert.equal(formations.length,4);
    assert.match(formations[1].title,/×3/);
    assert.equal(formations[2].units.length,18);
    async function downloadPdf() {
      const [file] = await Promise.all([page.waitForEvent("download"),page.locator('[data-act="pdf"]').click()]);
      return readPages(await fs.readFile(await file.path()));
    }
    checkPages(await downloadPdf(),formations);
    checkPages(await readPages(await page.pdf({format:"A4",preferCSSPageSize:true})),formations);
    await page.locator(".report-settings summary").click();
    await page.locator('[data-report="profiles"]').selectOption("none");
    const compactPages = await downloadPdf();
    assert.ok(compactPages[0].includes(formations[0].title) && compactPages[0].includes(formations[1].title));
    console.log("Verified whole Warbands, oversized equipment lists and compact formations in the exported report.");
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
