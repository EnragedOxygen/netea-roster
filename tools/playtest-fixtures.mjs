import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInContext, createContext} from "node:vm";

const dist = new URL("../docs/", import.meta.url);
const context = createContext({navigator:{language:"ru-RU"},TextEncoder,TextDecoder,atob,btoa});
const html = readFileSync(new URL("index.html", dist), "utf8");
for (const [, file] of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
  const src = new URL(file, dist);
  if (!src.pathname.endsWith("/app.js")) runInContext(readFileSync(src, "utf8"), context, {filename:file});
}
const {ARMIES,Roster,RosterShare,RosterReference,DEVELOPMENT_SOURCES}=
  runInContext("({ARMIES,Roster,RosterShare,RosterReference,DEVELOPMENT_SOURCES})",context);
let examples=0;
function make(i,specs,budget=5000) {
  const slug="netea-"+DEVELOPMENT_SOURCES[i].id;
  const raw=Roster.create(slug,"Audit "+i,budget);
  for(const [name,opts={},count=1,section] of specs) for(let j=0;j<count;j++){
    const s=ARMIES.get(slug).sections.find(s=>(!section||s.name.startsWith(section))&&s.forms.some(f=>f.name===name));
    if(!s) throw Error(slug+" / "+name);
    const item=Roster.add(raw,s.name,s.forms.find(f=>f.name===name));
    for(const [k,q] of Object.entries(opts)){
      const opt=item.choices.find(x=>x[0]===k);
      if(!opt)throw Error(slug+" / "+name+" / "+k);
      opt[1]=q;
    }
  }
  const r=Roster.decode(raw),ref=RosterReference.collect(r);
  const rows=r.activations.map(e=>Roster.composition(e,r));
  const issues=Roster.problems(r).join(" / ");
  const copy=RosterShare.decode(RosterShare.encode(raw,r));
  for (const e of copy.entries) e.id=Roster.uuid();
  const linked=Roster.decode(copy);
  assert.equal(linked.total,r.total);
  assert.equal(linked.pool,r.pool);
  assert.deepEqual(linked.activations.map(e=>Roster.composition(e,linked)),rows);
  assert.deepEqual(Roster.problems(linked),Roster.problems(r));
  assert.equal(r.activations.reduce((s,e)=>s+e.total,0),r.total);
  examples++;
  return {raw,r,ref,rows,issues,card:pattern=>ref.units.find(p=>pattern.test(p.name))};
}
const one=(i,name,opts={})=>make(i,[[name,opts]]);
const profile=(i,name)=>DEVELOPMENT_SOURCES[i].profiles.find(p=>p.name===name);

export {examples,make,one,profile,Roster};
