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
  assert.deepEqual(linked.activations.map(e=>Roster.composition(e,linked)),rows);
  assert.deepEqual(Roster.problems(linked),Roster.problems(r));
  assert.equal(r.activations.reduce((s,e)=>s+e.total,0),r.total);
  examples++;
  return {raw,r,ref,rows,issues,card:pattern=>ref.units.find(p=>pattern.test(p.name))};
}
const one=(i,name,opts={})=>make(i,[[name,opts]]);
const profile=(i,name)=>DEVELOPMENT_SOURCES[i].profiles.find(p=>p.name===name);
const checked=new Set();
function test(id,ok) {
  assert.ok(ok,"Audit "+id);
  assert.ok(!checked.has(id));
  checked.add(id);
}

test("01.01",!one(0,"Death Company",{"No transport":1}).rows[0].includes("Rhino"));
let m=one(0,"Tactical",{"Storm Raven":1,Razorback:2,"Razorback · Twin Lascannon":1,"Razorback · Twin Heavy Bolter":1});
test("01.02",/1 × Rhino/.test(m.rows[0])&&m.ref.units.filter(p=>p.name.includes("Razorback")).length===2);
m=one(0,"Predator",{"Baal Predator":0,"Infernus Predator":4,"Infernus Predator · Flamestorm Cannon":1});
test("01.05",m.card(/Infernus/).ff==="3+"&&!JSON.stringify(m.card(/Infernus/).weapons).includes("Magna"));
test("02.01",one(1,"Devastator",{"Drop Pods":1,Rhinos:0}).issues.includes("no spacecraft"));
test("03.01",one(2,"Breacher",{"2 Caestus Assault Ram":1}).issues.includes("Caestus")&&
  one(2,"Breacher",{"4 Caestus Assault Ram":1}).r.total===550&&one(2,"Breacher",{Spartan:1,Mastodon:1}).issues.includes("one type"));
test("03.02",one(2,"Legion Tactical",{"3 Rapier":1}).rows[0].includes("6 × Rhino")&&
  one(2,"Legion Tactical",{"3 Rapier":1,Rhinos:0,"No transport":1}).r.total===350&&
  one(2,"Legion Tactical",{"3 Rapier":1,Rhinos:0,"Deploy on foot":1}).r.total===375);
test("03.03",one(2,"Breacher").r.entries[0].form.options.find(x=>x.name==="Praetor").note.includes("original"));
m=one(3,"Mechanized Clan",{Razorback:3,"Razorback · Twin Lascannon":4});
test("04.02",m.r.total===400&&!m.issues&&!m.rows[0].includes("Rhino")&&one(3,"Mechanized Clan",{Razorback:4}).issues.includes("0–3"));
m=one(3,"Mechanized Clan",{"Predator Annihilator":0,Vindicator:2,Veterans:1,"Dozer Blades":1,"Razorback · Twin Heavy Bolter":1});
test("04.04",m.card(/Veterans/).armour==="3+"&&m.card(/Dozer/).speed==="25cm"&&m.card(/Veterans/).notes.join().includes("Bionics"));
test("04.06",m.card(/Razorback/).ff==="4+"&&one(3,"Mechanized Clan",{"Razorback · Heavy Graviton Gun":1}).issues.includes("Tech Marine"));
test("05.02",!one(4,"Crusaders",{"2 Neophyte":1,Rhinos:0,"No transport":1}).rows[0].includes("Rhino")&&
  one(4,"Crusaders",{Razorback:8}).issues.includes("0–6"));
m=one(5,"Legion Tactical Squads",{"Numerologist Forge Lord":1,Pavoni:1,"Legion Land Raider":4});
test("06.04",m.rows[0].includes("7 × Legion Tactical Squad (Cult Arcana (Pavoni))")&&m.card(/Numerology/));
test("06.06",!m.rows[0].includes("Rhino")&&one(5,"Contemptor Dreadnought Talon",{"Legion Drop Pods":1}).r.total===225);
test("06.07",one(5,"Warlord").issues.includes("selection")&&one(5,"Reaver").issues.includes("selection")&&
  one(5,"Reaver",{"Reaver Titan · Gatling Blaster + Close Combat Weapon":1}).card(/Reaver/).weapons.length===3);
test("06.08",one(5,"Osiraean Saturnine Terminators",{"Osiraean Saturnine Terminator Squad · 2 Plasma Bombards":4}).card(/Saturnine/).weapons[0][2].includes("AP4+")&&
  one(5,"Javelin Squadron",{"Legion Javelin · Twin Lascannon":4}).card(/Javelin/).weapons.length===2);
test("08.01",one(7,"Sentinel Patrol",{"Sky Talon":1}).issues.includes("Sky Talon")&&
  !one(7,"Sentinel Patrol",{"+ Drop Sentinel":2,"Sky Talon":3}).issues.includes("Sky Talon"));
m=make(8,[["Dragoon Battalion",{},2],["Recon Company",{Commissar:1}]]);
test("09.03",m.issues.includes("assign")&&m.r.reminders.length===1);
test("09.05",m.rows[0].includes("Battle Honours")&&m.card(/Lancers/).notes.join().includes("Scout")&&
  one(8,"Tachanka Company",{"Tachanka · Autocannon":4,"Tachanka · Swivel-mount Twin Stubbers":2}).ref.units.length===2);
test("10.01",one(9,"Black Guardian Warhost",{"3 Wraithlord":1,"Wave Serpent":1}).issues&&
  !one(9,"Black Guardian Warhost",{"Wave Serpent":4}).issues);
test("10.04",one(9,"Phantom",{"Phantom Titan · 2 Titan Pulsars":1}).card(/Phantom/).weapons.length===2&&one(9,"Warlock").issues.includes("selection"));
test("11.01",one(10,"Tormentor").r.entries[0].form.hidden&&one(10,"Tormentor").issues.includes("Titans"));
test("11.02",one(10,"Troupe",{"Harlequin Venom":4,Raider:1}).issues&&!one(10,"Troupe",{"Wave Serpent":2,Falcon:2}).issues);
test("11.05",make(10,[["Troupe"],["Kabal Coterie"]]).ref.army.strategy==3&&
  make(10,[["Troupe",{"Great Harlequin":1}],["Kabal Coterie",{Archon:1}]]).issues.includes("Supreme Commander"));
test("12.04",one(11,"Spacecraft",{Dragonship:1,"Dragonship · Pin-Point Attack":1}).card(/Dragonship/).weapons.length===1);
test("13.02",one(12,"Aspect Warrior Troupe").issues.includes("Portal")&&
  !make(12,[["Engine of Vaul Warhost",{Cobra:0,"Storm Serpent":1}],["Aspect Warrior Troupe"]]).issues.includes("Portal"));
test("13.04",one(12,"Warlock").issues.includes("selection")&&one(12,"Phantom").issues.includes("selection"));
test("15.03",["Renegade Knight","Mauler Knight","Decay Knight","Change Knight"].every(k=>profile(14,k).weapons.length>=3));
m=make(15,[["Berzerker Retinue",{"2 World Eaters Dreadnought":1,Dreadclaws:1}],["Spacecraft",{"World Eaters Battle Barge":1}]]);
test("16.01",!m.issues&&m.r.entries[0].total===425);
test("16.02",one(15,"Berzerker Retinue",{Dreadclaws:1}).issues.includes("Spacecraft")&&one(15,"Berzerker Retinue",{Defiler:1,Dreadclaws:1}).issues.includes("Dreadclaws"));
test("16.03",m.card(/Battle Barge/).notes.join().includes("Transport (80)")&&m.card(/Dreadclaw/).url.includes("16795"));
test("16.04",!one(15,"Terminator Retinue",{"World Eaters Terminator":4,"Daemonic Pact":1,"Keeper of Chains":1,"Keeper of Skulls":1,"Favoured of Khorne":1}).issues.includes("Upgrades"));
m=one(15,"Berzerker Retinue",{"Daemon Prince":1,"Skull Lord host · Khorne Berzerker":1,Wings:1,"Favoured of Khorne":1});
test("16.05",!m.issues&&m.rows[0].includes("3 × Khorne Berzerker")&&!m.rows[0].includes("Skull Lord"));
test("16.07",one(15,"Khorne Assault Engines",{"Khorne Assault Engine · Cannons":1,"Khorne Assault Engine · Guns":3}).ref.units.length===2);
test("16.08",m.card(/Prince/).armour==="4+"&&m.card(/Prince/).speed==="30cm");
test("17.01",one(16,"Dark Rangers",{"4 Triaros":1}).issues.includes("maximum 2")&&
  one(16,"Warp Speartip",{"4 Mechanicum Termite":1}).issues.includes("Termite"));
test("17.02",!make(16,[["Dark Rangers"],["Warp Speartip",{"Mechanicum Princeps":1,"Tech-Heretek":1,"Warp Stalker":1,"Dark Infiltrator":1}]]).issues);
test("17.05",profile(16,"Mechanicum Termite").notes.join().includes("objectives")&&!profile(16,"War Dog Thrall").notes.join().includes("objectives"));
test("17.09",one(16,"Decimators",{"Decimator · Double Butcher Cannons":1}).r.total===325&&
  one(16,"Dark Vanguard",{"2 Decimator":1,"Decimator · Double Butcher Cannons":1}).r.total===375);
test("17.10",one(16,"Hellforge Dreadblades",{"Dreadblade · 2 Thunder Gauntlets":2}).card(/Dreadblade/).weapons.length===3&&
  one(16,"Knight Tyrant",{"Knight Tyrant · Vulcano Lance":1}).card(/Tyrant/).weapons.length===5&&
  one(16,"Mechanicum Fiends",{"Forgefiend · Ectoplasma Cannon":4}).card(/Forgefiend/).weapons.length===1);
const feral=mark=>one(17,"Reaver Class Titan",{[mark]:1,"Energy Flail":3}).card(/Reaver/);
test("18.02",feral("Khorne").notes.join().includes("DC7")&&feral("Nurgle").notes.join().includes("DC8")&&
  feral("Tzeentch").notes.join().includes("5 Void Shields")&&feral("Slaanesh").speed==="25cm");
m=one(18,"Vanguard Maniple",{"Secutarii Hoplite":1,"Secutarii Peltast":1,"Explorator Magos":1,"Commander replaces · Secutarii Hoplite":1});
test("19.01",!m.issues&&m.rows[0].includes("3 × Secutarii Hoplite")&&m.rows[0].includes("4 × Secutarii Peltast"));
test("19.04",one(18,"Ark Mechanicus Battleship",{"Ark Mechanicus Battleship · Orbital Bombardment":1}).card(/Ark/).weapons[0][2].includes("5BP")&&
  one(18,"Ironstrider Cavaliers",{"Ironstrider Ballistarius · Twin Cognis Lascannon":4}).card(/Ballistarius/).weapons.length===1);
m=one(19,"Thallax Cohort",{"Arlatax Battle-Automata":2});
test("20.01",m.r.activations.length===2&&m.r.entries.length===1&&m.r.activations[0].total===175&&m.r.total===275&&
  !m.rows[0].includes("Arlatax")&&Roster.format(m.raw,m.r).includes("2. Arlatax"));
test("20.02",one(19,"Thallax Cohort",{"Arlatax Battle-Automata":4,"Triaros Armoured Conveyor":3}).issues.includes("0–2"));
m=one(19,"Warhound Pack",{"Inferno Gun":2,"II · Plasma Blastgun":2});
test("20.03",m.card(/Titan 1/).weapons.every(w=>w[0]==="Inferno Gun")&&m.card(/Titan 2/).weapons.every(w=>w[0]==="Plasma Blastgun")&&
  one(19,"Warbringer Nemesis",{"Belicosa Volcano Cannon":1}).card(/Warbringer/).weapons.length===4&&
  one(19,"Warmaster",{"Defensor Bombard Turrets":1}).card(/Warmaster/).weapons.length===6&&
  one(19,"Armiger Knight Talon",{"Volkite Veuglaire & Siege Claw":3}).card(/Moirax/).cc==="4+");
m=one(19,"Reaver",{"Carapace · Support Missile":1,"Support Missile · Vortex Missile":1,"Laser Burner":2});
test("20.06",!m.issues&&m.r.total===625&&m.card(/Support Missile/).weapons.length===1&&one(19,"Orbital Support").issues.includes("selection"));
test("21.01",one(20,"Tetrarch Heavy Lander").card(/Tetrarch/).notes.join().includes("up to 6x AV"));
test("21.05",one(20,"Orbital Support",{"Ark Mechanicus · Pinpoint Attack":1}).card(/Ark/).weapons.length===1);
m=make(21,[["Strike Squad",{"Drop Pods":1}],["Strike Cruisers"]]);
test("22.01",!m.issues&&m.card(/Grey Knights Drop Pod/)&&one(21,"Strike Squad",{"Drop Pods":1,Hunter:1}).issues.includes("ineligible"));
test("22.02",one(21,"Strike Squad",{"3 Rhino":1,"Land Raider Redeemer":1}).rows[0].includes("2 × Rhino")&&
  one(21,"Interceptor Squad",{"Storm Raven":1}).issues.includes("2 required"));
test("22.08",one(21,"Strike Squad",{"Grey Knight Dreadnought":1,"Grey Knight Dreadnought · 2 TL Auto Cannon":1}).card(/Dreadnought/).weapons[0][2]==="AP4+/AT5+"&&
  profile(21,"Nemesis Dreadknight").weapons[0][0]==="Nemesis Daemon Weapon");
test("23.02",profile(22,"Seraphim Sister").ff==="4+");
test("23.03",one(22,"Mission",{"4 Rhino":1}).card(/Sororitas Rhino/).notes.join().includes("Faithful")&&
  !one(22,"Mission",{Repressor:3,Immolator:2}).issues&&one(22,"Mission",{"4 Rhino":1,Immolator:1}).issues);
test("23.07",one(22,"Redemptionist").issues.includes("5 Chimera")&&one(22,"Redemptionist",{"5 Chimera":1}).r.total===325&&one(22,"Crusaders").issues.includes("Transport"));
test("24.02",profile(23,"Etheral").notes.join().includes("D3 blast")&&!profile(23,"Shas'el").notes.join().includes("D3")&&profile(23,"XV9 Hazard").notes.join().includes("deflector"));
test("24.03",profile(23,"Marker Drone").notes.join().includes("Scout")&&!profile(23,"Gun Drone").notes.join().includes("Scout")&&
  ["XV15 Stealth","Ke'lshan XV25"].every(k=>/First strike/i.test(profile(23,k).notes.join())));
test("24.07",profile(23,"Supremacy").weapons[0][0].includes("Tri-axis")&&profile(23,"XV104 Riptide").weapons.length===3);
m=one(24,"Armoured Cadre",{"Command Node":1,"Command Node · Ion Hammerhead":1});
test("25.02",m.ref.units.some(p=>p.notes.join().includes("Leader")&&p.weapons.length===3)&&!m.rows[0].includes("× Command Node")&&
  one(24,"Sentry Drone Network",{"Sentry Drone Turret · Twin Plasma Rifles":4}).card(/Turret/).weapons.length===1);
test("26.01",one(25,"Armour Support Group",{"2 Hammerhead":1,"Hammerhead · Railgun":4,"Hammerhead · Ion Cannon":2}).ref.units.length===2);
m=one(25,"Fire Warrior Cadre",{"Blood Brothers · Fire Warrior":1});
test("26.02",!m.issues&&m.card(/Leader/).notes.join().includes("directly involved")&&m.rows[0].includes("7 × Fire Warrior"));
test("27.01",make(26,[["Kroot Warsphere"],["Kroot Carnivore Kindred",{"Drop Pods":1}]]).r.total===625&&
  one(26,"Kroot Carnivore Kindred",{"Drop Pods":1,"Kroot Shaman":1,"5 Kroot Carnivore":1}).r.total===650);
test("27.04",make(26,[["Kroot Carnivore Kindred",{"Drop Pods":1},9]]).issues.includes("80 embarked")&&
  !make(26,[["Kroot Carnivore Kindred",{},9]]).issues.includes("80 embarked")&&
  make(26,[["Troopship",{"Aboard Warsphere":1},7]]).issues.includes("6 embarked"));
const swarm={"Tyranid Warrior · Venom Cannon":2,Tyranocyte:3};
test("28.01",!make(27,[["Horde Swarm",swarm],["Tyranid Cruiser"]]).issues&&
  make(27,[["Horde Swarm",swarm,7],["Tyranid Cruiser"]]).issues.includes("60 transport")&&
  one(27,"Horde Swarm",{...swarm,Tervigon:1}).issues.includes("War Engines"));
test("28.04",!make(27,[["Horde Swarm",{"4 Termagant":0,"12 Termagant":41,Hormagaunt:492,"Tyranid Warrior · Venom Cannon":2}]],8000).issues);
m=one(27,"Horde Swarm",{"3 Carnifex":1,"Individual kits · Carnifex":1,"Tyranid Warrior · Venom Cannon":2,
  "Carnifex kit · Monstrous Scything Talons + Monstrous Scything Talons":2,"Carnifex kit · Heavy Venom Cannon + Strangelthorn Cannon":1});
test("28.07",!m.issues&&m.ref.units.filter(p=>p.name.startsWith("Carnifex")).length===2);
test("29.01",one(28,"Triarch Phalanx",{Overlord:1}).issues.includes("Requires Lord")&&one(28,"Triarch Phalanx",{Lord:1,Overlord:1}).r.total===375);
test("31.02",one(30,"Warrior Phalanx",{"Flayer King":1}).issues.includes("+125")&&one(30,"Letum Maniple",{"Flayer King":1}).issues.includes("+100")&&
  one(30,"Venator Maniple",{"Flayer King":1}).r.total===275&&one(30,"Warrior Phalanx",{"Command Barge":1,"Flayer King":1}).card(/Barge/).name==="Catacomb Command Barge");
assert.equal(checked.size,67);
console.log("Verified %d audit items and %d roster link round trips.",checked.size,examples);
