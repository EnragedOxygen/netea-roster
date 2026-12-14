import assert from "node:assert/strict";
import {examples,make,one,Roster} from "./playtest-fixtures.mjs";

let checked=0;
function test(question,ok) {
  assert.equal(question,++checked);
  assert.ok(ok,"Group ruling #"+question);
}
const options=m=>m.r.entries[0].form.options;
const has=(m,key)=>options(m).some(x=>x.name===key);
const comment=(m,key)=>m.card(key).notes.join(" ");
const initiative=(m,value,name)=>m.ref.initiative.get(value)?.has(name);

// Skaros and Iron Hands. Old illegal choices must remain visible for repair.
let m=one(1,"Devastator",{"Land Raider Terminus":1});
let card=m.card(/Terminus/);
test(1,card.armour==="4+"&&card.cc==="6+"&&card.ff==="4+"&&comment(m,/Terminus/).includes("borrowed"));
test(2,!m.issues&&one(1,"Devastator",{"Land Raider":1}).issues.includes("Land Raider"));
test(3,comment(one(3,"Warlord Titan"),/Warlord/).includes("DC8, 6 Void Shields")&&
  comment(one(3,"Reaver Titan"),/Reaver/).includes("DC6, 4 Void Shields"));
test(4,["Ironclad upgrade","Venerable Dreadnought"].every(key=>
  one(3,"Dreadnought Talon",{Dreadnought:0,"Siege Dreadnought":4,[key]:1}).issues.includes(key)&&
  !one(3,"Dreadnought Talon",{[key]:1}).issues.includes(key)));
m=one(3,"Warhound Pack",{"Tank Hunter":1});
test(5,!m.issues&&m.r.total===525&&m.ref.units.filter(p=>p.name.includes("Warhound")).length===2);
m=one(4,"Crusaders",{Dreadnought:9});
test(6,m.r.total===725&&!m.issues.includes("Dreadnought"));

// Prosperine and Imperial Guard
test(7,one(5,"Sky-hunter Squads").r.total===1500);
const cults={Athanaean:1,Corvidae:1,Pavoni:1,Pyrae:1,Raptora:1};
m=one(5,"Legion Tactical Squads",{...cults,"Numerologist Forge Lord":1,"Legion Land Raider":4});
test(8,!m.issues&&one(5,"Legion Tactical Squads",{Pavoni:2}).issues.includes("Pavoni"));
const pod=["Contemptor Dreadnought Talon",{"Legion Drop Pods":1}];
test(9,make(5,[pod]).issues.includes("Drop Pods require")&&[0,1].every(n=>
  !make(5,[pod,["Orbital Support",{"Legion Battle Barge":n}]]).issues.includes("Drop Pods require")));
m=make(6,[["Artillery Battery",{Basilisk:1,Bombard:1,Manticore:1}],["Tank Platoon",{"Leman Russ Demolisher":2}]]);
test(10,!/Composition|replacements/.test(m.issues)&&m.rows[0].includes("1 × Bombard")&&m.rows[1].includes("4 × Leman Russ"));
m=one(7,"Vulture Punishers",{"Vulture Tornado":2});
test(11,m.rows[0]==="4 × Vulture Punisher, 2 × Vulture Tornado"&&!m.issues.includes("replacements")&&
  one(7,"Vulture Punishers",{"Vulture Tornado":2,"2 Vulture":1,"Tornados replacing Punishers":1}).rows[0].includes("5 × Vulture Punisher")&&
  one(7,"Vulture Punishers",{"Vulture Tornado":3}).issues.includes("Tornado"));
const commander=["Dragoon Battalion",{"Regimental Commander":1}];
m=make(8,[commander,["Dragoon Battalion"],["Warhound Pack"],["Warlord Titan"]]);
test(12,m.ref.army.strategy==2&&initiative(m,"2+","Dragoon Battalion")&&initiative(m,"1+","Warhound Pack")&&initiative(m,"1+","Warlord Titan"));
test(13,m.card(/Regimental/).abilities.includes("Supreme Commander")&&make(8,[commander,commander]).issues.includes("Regimental Commander"));

// Eldar. Four ground units balance four aircraft, the Dracon and the portal do not count as units.
test(14,one(10,"Troupe",{"Harlequin Venom":2}).r.total===275&&
  one(10,"Troupe",{"Harlequin Venom":3}).issues.includes("Harlequin Venom"));
const grand=["Troupe",{"Great Harlequin":1}];
test(15,make(10,[grand,["Troupe"],["Kabal Coterie"],["Webway Portal"]]).ref.army.strategy==5&&
  make(10,[grand,["Laughing God"],["Kabal Coterie"]]).issues.includes("Great Harlequin")&&
  !make(10,[["Troupe"],["Kabal Coterie"],["Ravens",{},2]]).issues.includes("exceed allied ground")&&
  make(10,[["Troupe"],["Kabal Coterie"],["Ravens",{},3],["Webway Portal"]]).issues.includes("(6) exceed allied ground units (4)"));
test(16,!make(11,[["Warlock Titan",{"Fusion Lance":1,"Psychic Lance":1},2]]).issues&&
  ["Fusion Lance","Psychic Lance"].every(k=>one(11,"Warlock Titan",{[k]:2}).issues.includes(k)));
test(17,!make(13,[["Wraithgate",{},2]]).issues.includes("Wraithgate")&&make(13,[["Wraithgate",{},3]]).issues.includes("Wraithgate"));

// Chaos lists
m=one(14,"Hell-Strider");
test(18,m.raw.revision==="2.31b Beta"&&Roster.format(m.raw,m.r).includes("2.31b Beta"));
test(19,m.rows[0]==="6 × Hell-Strider"&&m.r.total===225&&!has(m,"Hell-Strider"));
const gifts=[["Possessed Retinue",{"Free Lesser Daemon · Bloodletter":1}],
  ["Berzerker Retinue",{"Daemonic Pact":1,"Free Lesser Daemon · Flesh Hound":1}]];
m=make(15,gifts);
test(20,!m.issues&&m.r.activations.length===2&&m.r.total===525&&m.card(/Bloodletter/)&&m.card(/Flesh Hound/)&&
  m.r.pool.includes("1 × Bloodletter, 1 × Flesh Hound")&&Roster.format(m.raw,m.r).includes(m.r.pool)&&
  make(15,[...gifts,["Bloodletter"]]).r.pool.includes("2 × Bloodletter")&&
  one(15,"Possessed Retinue").issues.includes("Free Lesser Daemon"));
m=one(16,"Heavy Assault",{"2 Tainted Robot":1,"Replace Praetorians":1,"Tech-Heretek":1,"2 Dark Servitor":1});
test(21,m.rows[0].includes("4 × Tainted Robot")&&m.r.total===350&&!m.issues.includes("Upgrades"));
m=one(16,"Engine Support");
test(22,!m.issues.includes("War Dog")&&m.card(/War Dog/).weapons.filter(([name])=>name.startsWith("0-1")).length===2&&
  one(16,"Engine Support",{"War Dog Autocannon + Thermal Spear":4}).card(/War Dog/).weapons.length===4&&
  one(16,"Knight Rampagers",{"2 War Dog":1,"Thermal Spear":2}).card(/War Dog/).weapons.length===3);
const overSlots=(b,n)=>make(17,[["Reaver Class Titan",{},b],["Warhound Class Titan",{},n],["Defiler Pack",{},n]],10000)
  .issues.split("complete pair").length-1;
test(23,overSlots(1,1)===2&&overSlots(2,3)===0&&overSlots(3,4)===2&&overSlots(4,6)===0);

// Mechanicum
const relic=(variant,host)=>one(18,"Questoris Reliquae",{"Relic Knight Magaera":1,Seneschal:1,
  "Acastus Knight":1,["Acastus variant · Acastus Knight "+variant]:1,["Seneschal host · Relic Knight "+host]:1});
m=relic("Mechanicus","Magaera");
test(24,m.r.total===500&&!m.issues&&!m.rows[0].includes("Magaera")&&m.card(/Acastus Knight Mechanicus/)&&
  relic("Porphyrion","Styrix").rows[0].includes("1 × Relic Knight Styrix")&&
  one(18,"Questoris Reliquae",{"Acastus Knight":1}).issues.includes("requires a Seneschal"));
const same={"Laser Burner":2,"Carapace · Laser Burner":1};
test(25,one(19,"Reaver",same).r.total===575&&one(19,"Reaver",{...same,"Carapace Multilasers":1}).r.total===600&&
  one(19,"Warmaster",{"Laser Burner":2,"Anvilus Defence Batteries":1}).r.total===975&&
  one(19,"Warhound Pack",{"Inferno Gun":2,"II · Inferno Gun":2}).r.total===525);
const allies=[["Skitarii"],["Warhound"]];
test(26,!make(20,allies,1500).issues.includes("1/3")&&make(20,allies,1499).issues.includes("1/3"));
test(27,!make(20,allies).issues.includes("allied formation")&&
  make(20,[...allies,["Sagitarii"],["Reaver"]]).issues.split("allied formation").length===3);
test(28,!has(one(20,"Tetrarch Heavy Lander"),"Skitarii Alpha")&&has(one(20,"Leman Russ Maniple"),"Skitarii Alpha"));

// Inquisition and Tau
const gm={"Grand Master":1,"Paladin Escort":1};
test(29,one(21,"Terminators",{"Paladin Escort":1}).issues.includes("requires Grand Master")&&
  make(21,[["Terminators",gm,2]]).issues.includes("Grand Master · 0–1")&&
  one(21,"Terminators",{...gm,"Storm Raven":5,"Grey Knight Dreadnought":1}).issues.includes("Upgrades"));
m=one(21,"Terminators",{"Storm Raven":4});
test(30,!m.issues.includes("Storm Raven")&&comment(m,/Stormraven/).includes("one Grey Knight Terminator")&&
  one(21,"Terminators",{"Storm Raven":2}).issues.includes("4 required")&&
  !one(21,"Terminators",{"Storm Raven":2,"Land Raider Crusader":1}).issues.includes("Storm Raven"));
m=one(22,"Redemptionist");
test(31,m.r.total===200&&m.rows[0].includes("10 × Redemptionist Squad")&&comment(m,/Redemptionist/).includes("No separate profile"));
test(32,make(22,[["Mission",{"Living Saint":1}],["Mission",{Canoness:1}]]).issues.includes("Living Saint requires")&&
  ["Palatine","Canoness"].every(k=>!one(22,"Mission",{[k]:1,"Living Saint":1,"4 Rhino":1}).issues));
m=make(23,[["Fire Support Cadre",{"XV107 R’Varna":1}],["Hunter Cadre",{"XV109 Y’Vahra":1}],["KX139 Supremacy",{"2 XV104 Riptide":1}],["R’Varna Cadre"]]);
test(33,m.ref.initiative.get("2+").size===3&&initiative(m,"1+","R’Varna Cadre"));
m=one(24,"Mechanised Cadre",{"Ion Hammerhead":1,"Missile Hammerhead":1,"2 Plasma Hammerhead":1});
test(34,m.r.total===425&&!m.issues&&options(m).filter(x=>x.group==="Hammerheads"&&x.cost===75).every(x=>/^2 (Ion|Missile|Plasma) Hammerhead$/.test(x.name)));

// Kroot, Keres and Maynarkh
m=make(26,[["Kroot Warsphere"],["Kroot Carnivore Kindred",{"Drop Pods":1}]]);
test(35,!m.issues&&m.r.total===625&&comment(m,/Drop Pod/).includes("Master Shaper"));
m=one(26,"Feral Kroot Kindred");
test(36,m.r.total===250&&m.rows[0]==="10 × Feral Kroot"&&
  !options(one(26,"Kroot Carnivore Kindred")).some(x=>x.name.includes("Feral")));
const base={"Tyranid Warrior · Venom Cannon":2};
m=make(27,[["Horde Swarm",{...base,Tyranocyte:3}],["Tyranid Cruiser"]]);
test(37,!m.issues&&options(m).find(x=>x.name==="Tyranocyte").group!=="Rare");
const subjugation=n=>make(27,[["Horde Swarm",{...base,"3 Carnifex":n},1,"Subjugation"]]);
test(38,!subjugation(0).issues&&!subjugation(1).issues.includes("Rare per")&&subjugation(2).issues.includes("Rare per"));
const king=["Venator Maniple",{"Flayer King":1}];
test(39,make(30,[king],1499).issues.includes("Nemesor")&&!make(30,[king],1500).issues.includes("Nemesor")&&
  make(30,[king,king],3000).issues.includes("Flayer King · 0–1")&&
  make(30,[king,["Venator Maniple",{"Destroyer Overlord":1}]],2999).issues.includes("Nemesor"));
assert.equal(checked,39);
console.log("Verified %d group rulings and %d roster link round trips.",checked,examples);
