import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {runInContext, createContext} from "node:vm";

const dist = new URL("../docs/", import.meta.url);
const context = createContext({navigator:{language:"ru-RU"},structuredClone,TextEncoder,TextDecoder,atob,btoa});
const html = readFileSync(new URL("index.html", dist), "utf8");
for (const [, file] of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
  const src = new URL(file, dist);
  if (!src.pathname.endsWith("/app.js")) runInContext(readFileSync(src, "utf8"), context, {filename:file});
}
const {ARMIES, ARMY_INDEX, Roster, RosterReference, REFERENCE_DATA, referenceResolvers} =
  runInContext("({ARMIES, ARMY_INDEX, Roster, RosterReference, REFERENCE_DATA, referenceResolvers})", context);
const {RosterShare,SHARE_NAMES_V1} = runInContext("({RosterShare,SHARE_NAMES_V1})",context);
// Reordering previously published codes would silently change the formations in old links.
assert.equal(createHash("sha256").update(JSON.stringify(SHARE_NAMES_V1.slice(0,1438))).digest("hex"),
  "5244d43581695fa8b1a66480fb2ff99d44949e3bf10d9cb840259beaee6f43dd");
function openLink(hash) {
  const raw=RosterShare.decode(hash);
  raw.entries.forEach(e=>{e.id=Roster.uuid();});
  return Roster.decode(raw);
}
const publishedLink="#r1=10c.3uw.MjAyNi0wMi0wNA.0KLQtdGB0YIg8J-Qv--4jw.1~mp.xd.72,rp!0.0KDQvtGC0LA7IOKEljE.0J7Qv9GG0LjQuDogLiB-ICwgISAj~mp.xd.rp!0~0";
const linked=RosterShare.decode(publishedLink);
assert.equal(linked.title,"Тест 🐿️");
assert.equal(linked.budget,5000);
assert.deepEqual([...linked.enabledStages],["Developmental"]);
assert.equal(linked.entries[0].customName,"Рота; №1");
assert.equal(linked.entries[0].description,"Опции: . ~ , ! #");
assert.deepEqual(linked.entries[0],linked.entries[2]);
assert.equal(linked.entries[1].customName,undefined);
assert.equal(openLink(publishedLink).total,900);
assert.equal(RosterShare.encode(linked,openLink(publishedLink)),publishedLink);
const oldLink="#roster="+Buffer.from(JSON.stringify(linked)).toString("base64url");
assert.equal(openLink(oldLink).total,900);
assert.throws(()=>openLink(publishedLink+"~z"));
assert.deepEqual([...ARMIES.keys()].sort(), Object.keys(ARMY_INDEX).sort());
assert.deepEqual([...referenceResolvers.keys()].sort(), Object.keys(ARMY_INDEX).sort());
assert.deepEqual(Object.keys(REFERENCE_DATA.armies).sort(), Object.keys(ARMY_INDEX).sort());
for (const rule of Object.values(REFERENCE_DATA.rules)) {
  assert.ok(rule.body.includes("<p>") || rule.body.includes("<dl>"), rule.name);
  assert.doesNotMatch(rule.body, /[А-Яа-яЁё]/u, rule.name);
}
for (const army of Object.values(REFERENCE_DATA.armies)) {
  assert.match(army.initiativeText, /initiative rating|initiative of|initiative value/i);
  assert.doesNotMatch(army.initiativeText + army.ruleIntro, /[А-Яа-яЁё]/u);
}
for (const profile of REFERENCE_DATA.profiles) {
  for (const note of profile.notes) {
    assert.match(note, /^<p>/);
    assert.doesNotMatch(note, /[А-Яа-яЁё]/u, profile.name);
  }
}

let positions = 0;
for (const [slug, army] of ARMIES) {
  for (const section of army.sections) {
    const names = section.forms.map(f => f.name);
    assert.equal(new Set(names).size, names.length, slug + "/" + section.name);
    for (const form of section.forms) {
      const base = Roster.create(slug);
      Roster.add(base, section.name, form);
      const roster = Roster.decode(base);
      const shared = openLink(RosterShare.encode(base,roster));
      assert.deepEqual(shared.entries[0].counts,roster.entries[0].counts,form.name);
      assert.equal(shared.total,roster.total);
      assert.deepEqual(shared.stages,roster.stages);
      assert.deepEqual(shared.enabledStages,roster.enabledStages);
      assert.deepEqual(Roster.decode(Roster.portable(base,roster)).stages,roster.stages);
      const imported = Roster.decode(JSON.parse(JSON.stringify(base)));
      assert.equal(imported.total, roster.total);
      assert.equal(Roster.startingCost(form, section.name, base.budget), roster.total);
      assert.ok(Number.isInteger(roster.total) && roster.total >= 0);
      assert.ok(Roster.format(base, roster).includes(form.name));
      const memo = RosterReference.collect(roster);
      assert.ok([...memo.initiative.values()].some(names => names.has(form.name)), form.name);
      for (const [i, option] of Roster.options(form).entries()) {
        assert.ok(Roster.maximum(option, roster.entries[0], roster) >= 0, form.name + "/" + option.name);
        const choices = base.entries[0].choices;
        const original = choices[i][1];
        choices[i][1] = original ? 0 : (option.step || 1);
        const changed = Roster.decode(base);
        RosterReference.collect(changed);
        const summary = Roster.composition(changed.entries[0], changed);
        assert.ok(summary && !/→| вместо |Не удалось загрузить/.test(summary), slug + "/" + form.name + ": " + summary);
        choices[i][1] = original;
      }
      positions++;
    }
  }
}

function build(slug, entries, budget = 3000) {
  const raw = Roster.create(slug, "Проверка", budget);
  for (const [name, choices = {}] of entries) {
    const section = ARMIES.get(slug).sections.find(s => s.forms.some(f => f.name === name));
    const form = section.forms.find(f => f.name === name);
    const entry = Roster.add(raw, section.name, form);
    for (const [label, qty] of Object.entries(choices)) {
      const choice = entry.choices.find(c => c[0] === label);
      assert.ok(choice, label + " / " + name);
      choice[1] = qty;
    }
  }
  const roster = Roster.decode(raw);
  return {total:roster.total, problems:Roster.problems(roster), text:Roster.format(raw, roster), memo:RosterReference.collect(roster)};
}

// The list sets a minimum stage. Expansions can add another stage but cannot remove it.
for (const stage of ["Developmental","Experimental"]) {
  const slugs = Object.keys(ARMY_INDEX).filter(slug=>ARMY_INDEX[slug].stage===stage);
  assert.equal(slugs.length,19);
  for (const slug of slugs) {
    const raw=Roster.create(slug);
    assert.deepEqual([...Roster.decode(raw).stages],[stage]);
    const source=REFERENCE_DATA.armies[slug];
    assert.ok(source.rules.length>0);
    assert.match(source.pdf,/^https:\/\//);
    assert.ok(Roster.format(raw,Roster.decode(raw)).includes(stage));
  }
}
assert.equal(build("netea-blood-angels",[["Death Company",{"Jump Packs":1}],["Tactical",{"Land Raider":2}]]).total,725);
assert.ok(build("netea-blood-angels",[["Tactical"]]).problems.some(s=>s.includes("Death Company")));
assert.equal(build("netea-black-templars",[["Crusaders",{"Emperor's Champion":1}],["Assault"],["Bike"]]).problems.length,0);
assert.ok(build("netea-black-templars",[["Crusaders"]]).problems.some(s=>s.includes("Emperor's Champion")));
const warlock=build("netea-fir-iolarion",[["Warlock Titan",{"Psychic Lance":1,"Titan Pulsar":1}]]);
assert.equal(warlock.total,850);
assert.equal(warlock.problems.length,0);
assert.ok(warlock.memo.units.some(p=>p.name==="Psychic Lance"));
assert.ok(build("netea-fir-iolarion",[["Warlock Titan"]]).problems.some(s=>s.includes("Battle Titan Weapons")));
const taghmata="netea-mechanicum-taghmata";
assert.equal(build(taghmata,[["Reaver"]]).total,550);
assert.equal(build(taghmata,[["Reaver",{"Laser Burner":2}]]).total,550);
assert.equal(build(taghmata,[["Reaver",{"Laser Burner":2,"Carapace · Laser Burner":1}]]).total,575);
assert.equal(build(taghmata,[["Reaver",{"Laser Burner":2,"Carapace · Apocalypse Missile Launcher":1}]]).total,575);
assert.equal(build("netea-gryphonne-iv",[["Reaver"]]).total,550);
assert.ok(build("netea-traitor-titan-legions",[["Carrion Lord · Chaos Emperor Titan"]]).memo.units[0].abilities.includes("Supreme Commander"));
assert.equal(build("netea-harlequin-grand-masque",[["Troupe",{"Great Harlequin":1}],["Wraithgate"]]).total,375);
assert.equal(build("netea-hive-fleet-keres",[["Horde Swarm",{"Tyranid Warrior · Venom Cannon":2}]]).problems.length,0);
assert.equal(build("netea-kroot-warsphere",[["Kroot Warsphere"],["Kroot Carnivore Kindred"]]).total,375);
assert.ok(build("netea-farsight",[["Manta Dropship"],["Orca Dropship"]]).problems.length);
assert.equal(build("netea-sautekh",[["Warrior Phalanx",{Overlord:1}],["Blade Maniple"],["Blade Maniple"],["Blade Maniple"]]).problems.length,0);
assert.ok(build("netea-dyrrachium",[["Warrior Phalanx"],["Blade Maniple"],["Blade Maniple"],["Blade Maniple"]]).problems.length);

const codex = "space-marine-codex-astartes";
for (const [qty, price] of [[0,275],[1,350],[2,400],[3,475],[4,525]]) {
  assert.equal(build(codex,[["Tactical",{"Доп. Land Raider":qty}]]).total,price);
}
assert.equal(build(codex,[["Tactical",{"Доп. Land Raider":2}]]).problems.length,0);
assert.match(build(codex,[["Tactical",{"Доп. Land Raider":2}]]).text,/1 Rhino/);
assert.equal(build(codex,[["Thunderhawk Gunship"]],600).problems.length,0);
assert.ok(build(codex,[["Thunderhawk Gunship"]],599).problems.length);
assert.ok(build(codex,[["Strike Cruiser"],["Strike Cruiser"]]).problems.length);
assert.ok(build("space-marine-space-wolves",[["Blood Claws"]]).problems.length);
assert.equal(build("space-marine-space-wolves",[["Great Company"],["Blood Claws"]]).problems.length,0);
assert.equal(build("space-marine-white-scars",[["Bike",{"White Scars Bike вместо Attack Bike":5,"Multi-melta Attack Bike вместо Attack Bike":3}]]).total,325);
assert.equal(build("imperial-guard-death-korps-of-krieg",[["Infantry Company",{"2 Gorgons":1,"Gorgon Mortars для обеих Gorgons":1}]]).total,525);
assert.equal(build("chaos-space-marine-black-legion",[["Armoured Company",{"Chaos Predator":2,"Chaos Land Raider":2}]]).total,250);
assert.ok(build("necron",[["Infantry Phalanx",{"Necron Overlord":1}],["C’tan"]]).problems.length);
assert.equal(build("eldar-iyanden",[["Ghost Warrior",{"4 Wraithguard вместо 4 Wraithblades":1,"+ Wraithblade":2,"Wave Serpents для всей пехоты":1}]]).total,675);
assert.equal(build("tau",[["Fire Warrior Cadre"],["Armour Support Group",{"Базовый · Railgun":4}]]).total,450);
const leg = "adeptus-mechanicus-titan-legion";
const skitarii = "adeptus-mechanicus-skitarii-legion";
for (const [name,base,carapace] of [["Reaver",550,1],["Warlord",675,2]]) {
  const raw = Roster.create(skitarii);
  const section = "Mechanicus Allies";
  const form = Roster.formFor(skitarii,section,name);
  const item = Roster.add(raw,section,form);
  const starter = Roster.decode(raw);
  assert.equal(Roster.startingCost(form,section,raw.budget),base);
  assert.equal(starter.total,base);
  assert.ok(starter.entries[0].messages.length);
  const free = {"Руки · Plasma Blastgun":2,"Карапас · Vulcan Mega-Bolter":carapace};
  assert.deepEqual(Object.fromEntries(item.choices.filter(([,qty])=>qty)),{});
  assert.equal(build(skitarii,[[name,free]]).problems.length,0);
  const rearmed = build(skitarii,[[name,{...free,"Руки · Plasma Blastgun":1,"Руки · Apocalypse Missile Launcher":1,"Veteran Princeps":1}]]);
  assert.equal(rearmed.total,base+50);
  assert.equal(rearmed.problems.length,0);
  // Pre-change links omit the default missile launchers. Explicit old JSON and those links must agree.
  const previous = base+(2+carapace)*25;
  item.choices=[];
  assert.equal(Roster.decode(raw).total,previous);
  item.choices=form.options.map((o,i)=>[o.name,o.initial ?? 0,i]);
  assert.equal(Roster.decode(JSON.parse(JSON.stringify(raw))).total,previous);
  assert.equal(build(skitarii,[[name,free]],base*3).problems.length,0);
  assert.ok(build(skitarii,[[name,free]],base*3-1).problems.length);
}
const dualHounds={"Warhound I · Inferno Gun":2,"Warhound II · Inferno Gun":2};
assert.equal(build(leg,[["Emperor"],["Warhound Pack"]]).total,1750);
assert.ok(build(leg,[["Emperor"],["Warhound Pack"]]).problems.length);
assert.equal(build(leg,[["Emperor"],["Warhound Pack",dualHounds]]).total,1775);
assert.equal(build(leg,[["Emperor"],["Warhound Pack",{...dualHounds,"Warhound II · Inferno Gun":1,"Warhound II · Plasma Blastgun":1}]]).total,1750);
const equippedReaver={"Руки · Apocalypse Missile Launcher":2,"Карапас · Apocalypse Missile Launcher":1};
assert.equal(build(leg,[["Reaver"]]).total,550);
assert.equal(build(leg,[["Reaver",{"Руки · Apocalypse Missile Launcher":1}]]).total,575);
assert.equal(build(leg,[["Reaver",equippedReaver]]).total,650);
assert.equal(build(skitarii,[["Reaver",equippedReaver]]).total,625);
assert.equal(build(leg,[["Reaver",{...equippedReaver,"Карапас · Apocalypse Missile Launcher":0,"Карапас · Laser Burner":1}]]).total,600);
for (const [slug,army] of ARMIES) for (const section of army.sections) for (const form of section.forms) {
  if (!Roster.options(form).some(o=>o.equipment && Number(o.groupMin)>0)) continue;
  const raw=Roster.create(slug);
  const item=Roster.add(raw,section.name,form);
  const fresh=Roster.decode(raw).entries[0];
  assert.ok(fresh.messages.length,slug+"/"+form.name);
  assert.ok(fresh.form.options.every((o,i)=>!o.equipment || !fresh.counts[i]));
  // Lists added after manual loadouts never shipped links with implied equipment.
  if (slug.startsWith("netea-")) {
    item.choices=[];
    assert.ok(Roster.decode(raw).entries[0].messages.length,slug+"/"+form.name);
    continue;
  }
  // Old compact links omitted the original first-choice loadout.
  item.choices=[];
  assert.equal(Roster.decode(raw).entries[0].messages.length,0,slug+"/"+form.name);
}
function loadout(slug,name,choices) {
  const section=ARMIES.get(slug).sections.find(s=>s.forms.some(f=>f.name===name));
  const raw=Roster.create(slug);
  const item=Roster.add(raw,section.name,Roster.formFor(slug,section.name,name));
  if (choices) item.choices=choices;
  return Roster.decode(raw).entries[0];
}
assert.ok(!loadout(codex,"Reaver").messages.length);
assert.ok(!loadout(leg,"Emperor").messages.length);
assert.ok(!loadout("eldar-biel-tan","Revenants").messages.length);
assert.equal(build(leg,[["Emperor",{"Imperator → Warmonger":1}]]).problems.length,1);
assert.equal(build(leg,[["Emperor",{"Imperator → Warmonger":1,"Barrage Missile":4,"Warmonger · Barrage Missile → Warp":4}]]).problems.length,0);
const oldMissiles=loadout(leg,"Emperor",[["Imperator → Warmonger",1],["Warmonger · Barrage Missile → Warp",3]]);
assert.equal(oldMissiles.counts[oldMissiles.form.options.findIndex(o=>o.name==="Barrage Missile")],5);
assert.ok(!oldMissiles.messages.length);
assert.ok(loadout("ork-feral-orks","Steam Gargant").messages.length);
const oldSteam=loadout("ork-feral-orks","Steam Gargant",[["Big",1],["Soopagun → Mega-Choppa",1]]);
assert.equal(oldSteam.counts[oldSteam.form.options.findIndex(o=>o.name==="Soopagun")],3);
assert.ok(!oldSteam.messages.length);
assert.ok(loadout("ork-war-horde","Mekboy Stompamob").messages.length);
assert.ok(!loadout("ork-war-horde","Warband").messages.length);
assert.ok(loadout("tyranid","Hierophant Bio-Titan").messages.length);
assert.equal(build("tyranid",[["Hierophant Bio-Titan",{Razorclaw:2}]]).problems.filter(m=>m.includes("Оружие")).length,0);
assert.match(build("eldar-biel-tan",[["Phantom",{"Power Fist вместо Titan Pulsar":1}]]).text,/1 × Titan Pulsar, 1 × Titan Power Fist/);
const warband = build("ork-war-horde",[["Warband",{Big:1,Warlord:1}]]);
assert.equal(warband.total,350);
assert.match(warband.text,/12 × Boyz/);
const blitz = {"Базовый Deth Kopta → Flakwagon":3, "Базовый Deth Kopta → Gunwagon":5, Big:1};
const zzap = {...blitz, "Oddboy · Supa-Zzap-Gun":2};
const brigades = build("ork-war-horde", [["Blitz Brigade",zzap], ["Blitz Brigade",{...blitz,"Oddboy · Soopagun":2}], ["Blitz Brigade",zzap]]);
assert.match(brigades.text,/1\. Blitz Brigade ×2 — 700 очк\.\n   3 × Flakwagon, 5 × Gunwagon, 2 × Oddboy · Supa-Zzap-Gun/);
assert.match(brigades.text,/2\. Blitz Brigade — 350 очк\.\n   3 × Flakwagon, 5 × Gunwagon, 2 × Oddboy · Soopagun/);
assert.match(build("ork-war-horde",[["Kill Kroozer",{"Kill Kroozer → Battlekroozer":1}]]).text,/\n   1 × Battlekroozer\n/);
assert.match(build("eldar-biel-tan",[["Swords of Vaul",{"Firestorm вместо Falcon":2}]]).text,/3 × Falcon, 2 × Firestorm/);
assert.match(build("imperial-guard-minervan-tank-legion",[["Tank Company",{"Leman Russ вместо Thunderer":5}]]).text,/1 × Thunderer, 5 × Leman Russ/);
const minerva = build("imperial-guard-minervan-tank-legion", [["Artillery Company", {Hydra:1}],["Reaver"],["Artillery Company"]]).memo;
assert.equal(minerva.initiative.get("2+").get("Artillery Company"), 2);
assert.equal(minerva.initiative.get("1+").get("Reaver"), 1);
assert.equal(minerva.units.filter(p => p.name === "Basilisk").length, 1);
const hydra = minerva.units.find(p => p.name === "Hydra");
assert.equal(hydra.type, "AV");
assert.ok(hydra.weapons.some(row => row[2].includes("AA")));
assert.ok(!minerva.units.some(p => p.name === "Manticore"));
const replaced = build("eldar-iyanden", [["Ghost Warrior", {"4 Wraithguard вместо 4 Wraithblades":1,"Wraithseer":1}]]).memo;
assert.ok(replaced.initiative.get("1+").has("Ghost Warrior"));
assert.ok(replaced.units.some(p => p.name === "Wraithguard"));
assert.ok(!replaced.units.some(p => p.name === "Wraithblade"));
const tactical = build(codex,[["Tactical"]]).memo;
assert.ok(tactical.optional.some(p => p.name === "Rhino"));
assert.ok(!tactical.units.some(p => p.name === "Rhino"));
const catalogueText = runInContext('I18n.select("en"); catalogueText', context);
const ttl = "Traitor Titan Legions · Allied Titans", black = "chaos-space-marine-black-legion";
const children = "chaos-space-marine-emperors-children", cult = "chaos-cultist-stigmatus-covenant";
const herald = "Herald · Chaos Reaver Titan", reviler = "Reviler · Chaos Reaver Titan";
const lord = "Carrion Lord · Chaos Emperor Titan", skull = "Skullhoarder · Chaos Emperor Titan";
const reaverK = "Ravager · Chaos Reaver Titan", pair = "Feral Warhound · Chaos Warhound Titan Pair";
const forgelord = "Forgelord · Chaos Warlord Titan", painlord = "Painlord · Chaos Warlord Titan";
const ttlSections = [...ARMIES].filter(([,army])=>army.sections.some(s=>s.name===ttl));
assert.equal(ttlSections.length,6);
assert.ok(ttlSections.every(([slug,army])=>slug.startsWith("chaos-") && army.sections.find(s=>s.name===ttl).expansion==="Developmental"));
const ecTitans = ARMIES.get(children).sections.find(s=>s.name===ttl).forms;
assert.ok(ecTitans.every(f=>["Chaos Undivided","Slaanesh"].includes(f.ttlMark)));
assert.equal(Roster.formFor(children,ttl,reaverK),undefined);
assert.equal(Roster.formFor(black,ttl,pair.replace(" Pair","")),undefined);
const allied = Roster.create(black);
Roster.add(allied,ttl,Roster.formFor(black,ttl,reaverK));
assert.deepEqual([...Roster.decode({...allied,houseRules:false}).stages],["Developmental"]);
assert.throws(()=>Roster.decode({...allied,army:children}));
// These cases test marks, upgrades and allied caps using explicitly equipped Titans.
function equipped(army,entries,budget) {
  return build(army,entries.map(([name,choices])=>{
    const f=Roster.formFor(army,ttl,name);
    const weapons={};
    for (const o of f?.options || []) {
      if (!o.equipment) continue;
      const expected=o.group.includes("Carapace") ? "Havoc Barrage Missiles" :
        f.ttlMark==="Khorne" && f.ttlClass==="Warhound" && o.group.includes("Right arm") ? "Death Storm" : "Chaos Reaper Mega Bolter";
      if (o.weapon.name===expected) weapons[o.name]=1;
    }
    return [name,{...weapons,...choices}];
  }),budget);
}
assert.deepEqual([...equipped(black,[[lord]],3000).problems],[]);
assert.ok(equipped(black,[[lord]],2999).problems.some(m=>m.includes("one third")));
assert.ok(equipped(black,[[lord],[skull]],9000).problems.some(m=>m.includes("maximum one Chaos Emperor")));
for (const [slug,allowed] of [["chaos-space-marine-red-corsairs",2250],[children,2250],["chaos-space-marine-iron-warriors",2250],[black,2250]]) {
  const entries = [[herald],["Hell Blades"]];
  assert.equal(equipped(slug,entries,allowed).problems.length,0);
  assert.ok(equipped(slug,entries,allowed-1).problems.some(m=>m.includes("Traitor Titan Legions") && m.includes("one third")));
}
const mixedCap = [[herald],["Hell Blades"],["Ravager"]];
assert.equal(equipped("chaos-space-marine-iron-warriors",mixedCap,4200).problems.length,0);
assert.ok(equipped("chaos-space-marine-iron-warriors",mixedCap,4199).problems.some(m=>m.includes("one third")));
const coven = ["Coven",{"Chaos Undivided":0,"Slaanesh":1,"Arch-Heretic":1}];
for(const slug of [cult,"chaos-cultist-slaves-to-darkness"]){
  assert.equal(equipped(slug,[coven,[reviler]],1650).problems.length,0);
  assert.ok(equipped(slug,[coven,[reviler]],1649).problems.some(m=>m.includes("1/3")));
  assert.ok(equipped(slug,[coven,[reaverK]]).problems.some(m=>m.includes("Khorne")));
}
assert.ok(equipped(cult,[coven,[herald],["Thunderbolt Squadron"]]).problems.some(m=>m.includes("Support Coven")));
assert.equal(equipped("chaos-cultist-slaves-to-darkness",[coven,[herald],[reviler]],3300).problems.length,0);
assert.ok(equipped(black,[[reaverK],[reviler]],5000).problems.some(m=>m.includes("Eternal Animosity")));
const scoutPair = equipped(black,[[pair,{"Titan 2 · Left arm · Chaos Reaper Mega Bolter":0,"Titan 2 · Left arm · Ursus Claw":1}]]);
assert.equal(scoutPair.total,500);
assert.equal(scoutPair.problems.length,0);
assert.equal(scoutPair.memo.units.length,2);
assert.ok(scoutPair.memo.units.some(p=>p.weapons.some(row=>row[0].includes("Ursus Claw"))));
assert.ok(equipped(black,[[pair,{"Titan 1 · Right arm · Death Storm":0,"Titan 1 · Right arm · Chaos Reaper Mega Bolter":1}]]).problems.length);
for(const [unit,cost] of [["Questor",500],["Subjugator",400]]){
  const name=unit+" Titan · Slaanesh";
  const result=equipped(children,[[name,{["+ "+unit+" Titan"]:1}]]);
  assert.equal(result.total,cost);
  assert.ok(result.memo.initiative.get("2+").has(name));
}
const supportGun = {"Left arm · Chaos Reaper Mega Bolter":0,"Left arm · Beam Blaster":1};
assert.ok(equipped(black,[[herald,supportGun]]).problems.length);
assert.equal(equipped(black,[[herald,{...supportGun,"Eye of the Gods":1}]]).total,575);
assert.equal(equipped(black,[[herald,{...supportGun,"Eye of the Gods":1}]]).problems.length,0);
const twoSupport={...supportGun,"Carapace 1 · Havoc Barrage Missiles":0,"Carapace 1 · Retlaxi Cyclone":1};
assert.ok(equipped(black,[[forgelord,twoSupport]]).problems.some(m=>m.includes("Support weapons")));
const noScout={"Left arm · Chaos Reaper Mega Bolter":0,"Left arm · Chaos Plasma Cremator":1,
  "Right arm · Chaos Reaper Mega Bolter":0,"Right arm · Chaos Plasma Cremator":1,"Tail 1 · Razor Tail":1};
assert.ok(equipped(black,[[herald,noScout]]).problems.some(m=>m.includes("non-tail")));
const crossMark={"Left arm · Chaos Reaper Mega Bolter":0,"Left arm · Doom Fist":1};
assert.ok(equipped(black,[[forgelord,crossMark]]).problems.length);
assert.equal(equipped(black,[[forgelord,{...crossMark,"Greater Daemon Possession":1}]]).problems.length,0);
assert.ok(equipped(black,[[forgelord,{...crossMark,"Greater Daemon Possession":1,"Head 1 · Plague Maw":1}]]).problems.length);
assert.equal(Roster.formFor(children,ttl,painlord).options.some(o=>o.name.includes("Doom Fist")),false);
const exclusive={"Left arm · Chaos Reaper Mega Bolter":0,"Left arm · Chaos Plasma Furnace":1,"Greater Daemon Possession":1};
assert.equal(equipped(children,[[painlord,exclusive]]).problems.length,0);
const emperorCard=equipped(black,[[lord,{"Head 1 · Void Head":1}]]).memo.units[0];
assert.ok(emperorCard.notes.some(s=>s.includes("Void Shields: 9")));
assert.ok(emperorCard.abilities.includes("Inspiring") && !emperorCard.abilities.includes("Supreme Commander"));
assert.equal(Object.values(ARMY_INDEX).filter(a=>!a.stage).length,34);
for (const key of ["house-raven","armoury-world","heavy-assault-company","relic-tank-company","vanguard-company","viorla-tau","relic-detachment"]) {
  const raw=Roster.create("house-"+key);
  const expected=key==="relic-detachment"?"Experimental":"Developmental";
  for (const houseRules of [true,false]) {
    const restored=Roster.decode({...raw,houseRules,stages:["spoof"]});
    assert.deepEqual([...restored.stages],[expected]);
    assert.deepEqual([...openLink(RosterShare.encode(raw,restored)).stages],[expected]);
  }
}
assert.deepEqual([...Roster.decode({...Roster.create(codex),houseRules:true,stages:["Experimental"]}).stages],[]);
// The two visibility switches survive JSON and short links independently of badges.
for (const enabledStages of [[],["Developmental"],["Experimental"],["Developmental","Experimental"]]) {
  const draft={...Roster.create(codex),enabledStages};
  const data=Roster.decode(draft);
  for (const restored of [data,openLink(RosterShare.encode(draft,data)),Roster.decode(Roster.portable(draft,data))]) {
    assert.deepEqual([...restored.enabledStages],enabledStages);
    assert.deepEqual([...restored.stages],[]);
    assert.equal(Roster.stageAllowed({expansion:"Developmental"},restored),enabledStages.includes("Developmental"));
    assert.equal(Roster.stageAllowed({sourceArmy:"house-relic-detachment"},restored),enabledStages.includes("Experimental"));
  }
}
assert.deepEqual([...Roster.decode({...Roster.create(codex),showExpansions:true}).enabledStages],["Developmental"]);
assert.deepEqual([...Roster.decode({...Roster.create(codex),houseRules:true}).enabledStages],["Developmental"]);
assert.deepEqual([...Roster.decode({...Roster.create(codex),showExpansions:true,enabledStages:[]}).enabledStages],[]);
const tauCore = build("house-viorla-tau",[["Fire Warrior Breacher Cadre",{"6 Fire Warriors and 3 Devilfish":1}],["Heavy Battlesuit formation"],["Manta Dropship"]]);
assert.equal(tauCore.total,1175);
assert.equal(tauCore.problems.length,0);
assert.match(tauCore.text,/6 × Fire Warrior Breachers, 3 × Devilfish/);
assert.ok(tauCore.memo.units.some(p=>p.name==="Manta" && p.armour==="5+"));
assert.deepEqual([...tauCore.memo.initiative.keys()].sort(),["1+","2+"]);
assert.ok(build("house-viorla-tau",[["KV128 Stormsurge formation"]]).problems.length);
assert.equal(build("house-house-raven",[["Questoris Knight Banner"],["Thallax Cohort"]]).total,450);
assert.ok(build("house-house-raven",[["Drop Keep"]]).problems.some(m=>m.includes("Orbital Support")));
assert.equal(build("house-vanguard-company",[["Tactical"]]).total,175);
const heavyTactical=build("house-heavy-assault-company",[["Tactical",{"Additional Land Speeder (Melta config)":1,"Additional Land Speeder (Plasma config)":1}]]);
assert.equal(heavyTactical.total,250);
assert.ok(heavyTactical.memo.units.some(p=>p.name==="Land Speeder (Plasma config)"));
const mixed=Roster.create("house-heavy-assault-company");
const marineSection="Space Marine Detachments";
const heavyEntry=Roster.add(mixed,marineSection,Roster.formFor(mixed.army,marineSection,"Tactical"));
const borrowed=heavyEntry.choices.find(c=>c[0]==="Additional Land Speeder (Melta config)");
assert.deepEqual([...Roster.decode(mixed).stages],["Developmental"]);
const speederOption=Roster.formFor(mixed.army,marineSection,"Tactical").options.find(x=>x.name===borrowed[0]);
assert.ok(!Roster.stageAllowed(speederOption,Roster.decode(mixed)));
assert.ok(Roster.stageAllowed(speederOption,Roster.decode({...mixed,enabledStages:["Experimental"]})));
borrowed[1]=2;
const withSpeeders=Roster.decode(mixed);
assert.deepEqual([...withSpeeders.stages],["Developmental","Experimental"]);
assert.deepEqual(Roster.decode({...mixed,enabledStages:[]}).enabledStages,withSpeeders.stages);
assert.deepEqual([...withSpeeders.entries[0].extraStages],["Experimental"]);
assert.deepEqual(openLink(RosterShare.encode(mixed,withSpeeders)).stages,withSpeeders.stages);
assert.deepEqual(Roster.portable(mixed,withSpeeders).stages,withSpeeders.stages);
assert.match(Roster.format(mixed,withSpeeders),/Developmental · Experimental/);
borrowed[1]=0;
assert.deepEqual([...Roster.decode(mixed).stages],["Developmental"]);
const relic=Roster.create("house-relic-detachment");
const titanExpansion=ARMIES.get(relic.army).sections.find(s=>s.expansion);
assert.deepEqual([...Roster.decode(relic).enabledStages],["Experimental"]);
assert.ok(!Roster.stageAllowed(titanExpansion,Roster.decode(relic)));
Roster.add(relic,titanExpansion.name,titanExpansion.forms[0]);
assert.deepEqual([...Roster.decode(relic).stages],["Developmental","Experimental"]);
assert.equal(build("house-armoury-world",[["Infantry Company",{"Arvus Lighter":1}]]).total,225);
const airForm=Roster.formFor(codex,"Imperial Navy expansion","Lightning Squadron");
const official=Roster.create(codex,"Navy",500);
const airEntry=Roster.add(official,"Imperial Navy expansion",airForm);
airEntry.choices.find(c=>c[0]==="Wing Bombs")[1]=1;
const airRoster=Roster.decode({...official,houseRules:false});
assert.ok(airRoster.usesExpansions && airRoster.enabledStages.includes("Developmental"));
assert.deepEqual([...airRoster.stages],["Developmental"]);
assert.equal(airRoster.total,200);
assert.ok(airRoster.messages.length); // The expansion spends points from the same allied allowance.
assert.match(Roster.format(official,airRoster),/Developmental/);
assert.doesNotMatch(Roster.format(official,airRoster),/House rules/);
const oldExpansion={...official,houseRules:true,stages:["Experimental"]};
const oldDecoded=Roster.decode(oldExpansion);
assert.deepEqual([...oldDecoded.enabledStages],["Developmental"]);
assert.deepEqual([...oldDecoded.stages],["Developmental"]);
assert.equal(Roster.portable(oldExpansion,oldDecoded).houseRules,undefined);
assert.deepEqual([...Roster.decode({...oldExpansion,entries:[]}).stages],[]);
assert.ok(RosterReference.collect(airRoster).units.some(p=>p.name==="Lightning Fighter"));
assert.equal(Roster.formFor("ork-war-horde","Imperial Navy expansion","Lightning Squadron"),undefined);
const legion=Roster.create("adeptus-mechanicus-titan-legion");
const titanSection=ARMIES.get(legion.army).sections[0];
const titan=Roster.add(legion,titanSection.name,titanSection.forms.find(f=>f.name==="Reaver"));
assert.deepEqual([...Roster.decode(legion).stages],[]);
titan.choices.find(c=>c[0]==="Руки · Graviton Ruinator")[1]=1;
assert.deepEqual([...Roster.decode(legion).stages],["Developmental"]);
titan.choices.find(c=>c[0]==="Руки · Graviton Ruinator")[1]=0;
assert.deepEqual([...Roster.decode(legion).stages],[]);
for (const [slug, army] of ARMIES) {
  for (const section of army.sections) {
    for (const form of section.forms) {
      const base = Roster.create(slug);
      const entry = Roster.add(base, section.name, form);
      const copy = JSON.stringify(base);
      const labels = [section.name, section.note, form.name, form.units, form.note,
        ...Roster.options(form).flatMap(option => [option.name, option.note, option.group])];
      for (const label of labels.filter(Boolean))
        assert.doesNotMatch(catalogueText(label), /[А-Яа-яЁё]/u, slug + " / " + label);
      assert.doesNotMatch(Roster.format(base, Roster.decode(base)), /[А-Яа-яЁё]/u);
      assert.equal(JSON.stringify(base), copy);
      for (const choice of entry.choices) {
        const qty = choice[1];
        choice[1] = qty ? 0 : 1;
        assert.doesNotMatch(Roster.format(base, Roster.decode(base)), /[А-Яа-яЁё]/u, slug + " / " + choice[0]);
        choice[1] = qty;
      }
    }
  }
}
console.log("Verified " + ARMIES.size + " armies, " + positions + " catalogue entries, roster references, English catalogue text, and boundary cases.");
