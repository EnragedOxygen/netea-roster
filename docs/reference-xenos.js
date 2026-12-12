// NetEA profiles for Mechanicus, Orks, Squats, Tau and Tyranids.
// Counts are kept until the end so a partial replacement preserves both unit cards.
(() => {
  "use strict";

  function selections(entry) {
    return new Map((entry.form.options || []).map((option, i) => [option.name, entry.counts[i]]));
  }
  const qty = (choices, name) => choices.get(name) || 0;
  const size = choices => 1 + qty(choices, "M") + qty(choices, "Big") + 2 * (qty(choices, "L") + qty(choices, "’Uge"));
  function add(bag, name, n = 1) {
    bag[name] = (bag[name] || 0) + n;
  }
  function addOptions(bag, choices, names) {
    for (const name of names) add(bag, name, qty(choices, name));
  }
  function replace(bag, from, to, n, multiplier = 1) {
    add(bag, from, -n);
    add(bag, to, n * multiplier);
  }
  function cards(bag, initiative) {
    return {units: Object.keys(bag).filter(name => bag[name] > 0), optional: [], initiative, parts: bag};
  }
  function base(counts, scale = 1) {
    return Object.fromEntries(Object.entries(counts).map(([name, n]) => [name, scale * n]));
  }

  const knightBase = {
    "Knight Household": {"Knight Paladin": 3},
    "Custodian Household": {"Knight Castellan": 3}, "Lancer Household": {"Knight Lancer": 3}, "Warden Household": {Warden: 3},
    "AA Gun Battery": {"AA Gun": 3, "Gun Transporter": 3}, "Howitzer Battery": {Howitzer: 3, "Gun Transporter": 3},
    "Infantry Platoon": {"Levy Command": 1, "Infantry Levy": 8}, "Rough Rider Platoon": {"Rough Riders": 6},
    "Marauder Squadron": {"Marauder Bomber": 2}, "Thunderbolt Squadron": {"Thunderbolt Fighter": 2}
  };
  registerReferenceResolver("adeptus-mechanicus-knight-world", entry => {
    const choices = selections(entry), bag = base(knightBase[entry.name]);
    addOptions(bag, choices, ["Knight Paladin", "Knight Lancer", "Warden", "Baron", "Seneschal", "Aspirant", "Rapier", "Thudd Gun"]);
    add(bag, "Snipers", qty(choices, "Sniper"));
    add(bag, "Infantry Levy", 2 * qty(choices, "2 Infantry Levy"));
    add(bag, "Knight Castellan", qty(choices, "Доп. Knight Castellan"));
    add(bag, "Knight Crusader", qty(choices, "Доп. Knight Crusader"));
    replace(bag, "Knight Paladin", "Knight Errant", qty(choices, "Paladin → Errant"));
    replace(bag, "Knight Castellan", "Knight Crusader", qty(choices, "Базовый Castellan → Crusader"));
    add(bag, "Gun Transporter", -3 * qty(choices, "3 Gun Transporters → 3 Gun Emplacements"));
    const result = cards(bag, "2+");
    add(bag, "Gun Emplacement", 3 * qty(choices, "3 Gun Transporters → 3 Gun Emplacements"));
    return result;
  });

  const mechBase = {
    Emperor: {"Imperator Class Titan": 1}, Reaver: {"Reaver Class Titan": 1}, Warlord: {"Warlord Class Titan": 1},
    Warhound: {"Warhound Class Titan": 1}, "Warhound Pack": {"Warhound Class Titan": 2},
    "Crusader Scout Maniple": {"Crusader Robot": 4}, "Forge Knight Maniple": {"Forge Knight": 5},
    "Lysander Fighter": {"Lysander Fighter": 1}, "Orbital Support": {"Ark Mechanicus Battleship": 1},
    "Skitarii Demi-Century": {Hypaspist: 8, Secutor: 2},
    "Marauder Squadron": {"Marauder Bomber": 2}, "Thunderbolt Squadron": {"Thunderbolt Fighter": 2},
    Sagitarii: {Sagitarii: 5, "Gun Servitor": 5}, Skitarii: {Hypaspist: 8, Secutor: 2},
    Majoris: {"Ordinatus Majoris": 1}, Minorus: {"Ordinatus Minorus": 2},
    "Assault Maniple": {"Colossus Robot": 4}, Avengers: {"Avenger Strike Fighter": 2},
    "Praetorian Maniple": {"Praetorian Combat Servitor": 5}, "Scout Maniple": {"Crusader Robot": 4},
    Cataphractii: {"Macharius Command": 1, Macharius: 2}
  };
  function mechanicus(entry, skitarii) {
    const choices = selections(entry), bag = base(mechBase[entry.name]);
    replace(bag, "Imperator Class Titan", "Warmonger Class Titan", qty(choices, "Imperator → Warmonger"));
    add(bag, "Chimedon", 10 * qty(choices, "10 Chimedons"));
    addOptions(bag, choices, ["Magos", "Hydra", "Ordinatus Minorus", "Legate", "Carapace Multilasers", "Veteran Princeps", "Sacred Icon"]);
    replace(bag, "Hypaspist", "Secutor", 3 * qty(choices, "3 Hypaspist → 3 Secutor"));
    replace(bag, "Hypaspist", "Gun Servitor", qty(choices, "Hypaspist → Gun Servitor"));
    if (qty(choices, "5 Gun Servitors → 3 Rapier")) {
      add(bag, "Gun Servitor", -5);
      add(bag, "Rapier", 3);
    }
    for (const option of entry.form.options || []) {
      const n = qty(choices, option.name);
      if (!n) continue;
      if (option.weapon) add(bag, option.weapon, n);
      if (bag["Ordinatus Minorus"] > 0 && option.name.startsWith("Minorus · ")) {
        add(bag, option.name.split(" · ")[1], n);
      }
    }
    const isTitan = skitarii
      ? entry.section === "Mechanicus Allies" && entry.name !== "Cataphractii"
      : ["Battle Titan Formations", "Scout Titan Formations"].includes(entry.section);
    const result = cards(bag, isTitan ? "1+" : "2+");
    // Keep mount and missile variants in the roster. The reference uses their shared profile.
    for (const [i, option] of entry.form.options.entries()) {
      const n = entry.counts[i];
      if (!n) continue;
      if (option.weapon || option.name.startsWith("Minorus · ")) {
        add(bag, option.weapon || option.name.split(" · ")[1], -n);
        add(bag, option.name, n);
      }
    }
    addOptions(bag, choices, ["Linked Neural Network", "Self-Reliant"]);
    for (const missile of ["Deathstrike", "Vortex", "Warp"])
      add(bag, missile + " Missile", qty(choices, "Warmonger · Barrage Missile → " + missile));
    if (bag["Warmonger Class Titan"] > 0) add(bag, "Barrage Missile", 8 - ["Deathstrike", "Vortex", "Warp"].reduce((n, m) => n + (bag[m + " Missile"] || 0), 0));
    add(bag, "Pin-point Attacks", qty(choices, "Orbital Bombardment → Pin-point Attacks"));
    add(bag, "Vanquisher", 2 * qty(choices, "Macharius Command · Vulcan Mega-Bolter → 2 Vanquisher"));
    if (entry.name === "Majoris") {
      const variant = choices.get("Mars → Golgotha") ? "Golgotha" : choices.get("Mars → Armageddon") ? "Armageddon" : "Mars";
      delete bag["Ordinatus Majoris"];
      add(bag, "Ordinatus Majoris (" + variant + ")");
    }
    return result;
  }
  registerReferenceResolver("adeptus-mechanicus-titan-legion", entry => mechanicus(entry, false));
  registerReferenceResolver("adeptus-mechanicus-skitarii-legion", entry => mechanicus(entry, true));

  const tauBase = {
    "Crisis Battlesuit Cadre": {"Crisis Battlesuits": 4, "Shas'el": 1}, "Fire Warrior Cadre": {"Fire Warriors": 8},
    "Armour Support Group": {Hammerhead: 4}, "Broadside Group": {"Broadside Battlesuit": 6},
    "Kroot Kindred": {"Kroot Master Shapers": 1, "Kroot Warriors": 9}, "Pathfinder Group": {Pathfinders: 4, Devilfish: 2},
    "Recon Skimmer Group": {Piranha: 6}, "Skysweep Support Group": {Skyray: 3}, "Stealth Group": {"Stealth Battlesuits": 6},
    "Barracuda Squadron": {Barracuda: 2}, "Manta Dropship": {Manta: 1}, "Orca Dropship": {Orca: 1},
    Spacecraft: {"Protector Class Cruiser": 1}, "Tiger Shark Squadron": {"Tiger Shark": 2},
    "Tiger Shark AX-1-0 Squadron": {"Tiger Shark AX-1-0": 2}
  };
  const tauAdditions = {
    "Базовый состав: 6 Fire Warriors + 3 Devilfish": {"Fire Warriors": -2, Devilfish: 3},
    "4 Fire Warriors": {"Fire Warriors": 4}, "4 Fire Warriors + 2 Devilfish": {"Fire Warriors": 4, Devilfish: 2},
    "2 Pathfinders + Devilfish": {Pathfinders: 2, Devilfish: 1}, "3 Broadside Battlesuits": {"Broadside Battlesuit": 3},
    "2 Hammerheads · Ion Cannon": {Hammerhead: 2}, "Hammerhead · Railgun": {Hammerhead: 1}, "Hammerhead · Twin Fusion Cannon": {Hammerhead: 1},
    "2 Crisis Battlesuits": {"Crisis Battlesuits": 2}, "2 Gun Drones": {"Gun Drones": 2},
    "Отдельная формация: 6 Gun Drones": {"Gun Drones": 6}, "3 Piranhas": {Piranha: 3},
    "5 Kroot Warriors": {"Kroot Warriors": 5}, "3 Kroot Hounds": {"Kroot Hounds": 3}, "3 Krootox": {Krootox: 3}
  };
  registerReferenceResolver("tau", entry => {
    const choices = selections(entry), bag = base(tauBase[entry.name]);
    replace(bag, "Shas'el", "Shas'o", qty(choices, "Shas’o"));
    replace(bag, "Protector Class Cruiser", "Custodian Class Battleship", qty(choices, "Protector → Custodian Class Battleship"));
    replace(bag, "Piranha", "Tetra", qty(choices, "Базовая Piranha → Tetra"));
    addOptions(bag, choices, ["Ethereal", "Skyray"]);
    for (const [option, n] of choices) {
      for (const [unit, delta] of Object.entries(tauAdditions[option] || {})) add(bag, unit, delta * n);
    }
    const result = cards(bag, ["Crisis Battlesuit Cadre", "Manta Dropship"].includes(entry.name) ? "1+" : "2+");
    if (bag.Hammerhead > 0) {
      const rail = qty(choices, "Базовый · Railgun") + qty(choices, "Hammerhead · Railgun");
      const fusion = qty(choices, "Базовый · Twin Fusion Cannon") + qty(choices, "Hammerhead · Twin Fusion Cannon");
      add(bag, "Hammerhead (Ion Cannon)", bag.Hammerhead - rail - fusion);
      add(bag, "Hammerhead (Railgun)", rail);
      add(bag, "Hammerhead (Twin Fusion Cannon)", fusion);
      delete bag.Hammerhead;
    }
    add(bag, "Bonded Team", qty(choices, "Bonded Team"));
    if (entry.name === "Tiger Shark Squadron" && qty(choices, "Отдельная формация: 6 Gun Drones")) {
      result.additionalInitiative = [{name: "Gun Drones", initiative: "2+"}];
      bag["Gun Drones (отдельная формация)"] = bag["Gun Drones"];
      delete bag["Gun Drones"];
    }
    return result;
  });

  const squatBase = {
    Berserker: {Hearthguard: 1, Berserkers: 5}, Thunderer: {Thunderers: 5}, Warrior: {Hearthguard: 1, Warriors: 9},
    "Air Attack Corps": {Overlord: 1}, "Artillery Battery": {"Mole Mortar": 5}, "Guild Robot Squadron": {"Colossus Class Robot": 5},
    "Guild Squadron": {Guildmaster: 1, "Guild Bikers": 5}, "Gyrocopter Wing": {"Iron Eagle": 3},
    "Super-Heavy Artillery Battery": {Goliath: 1}, "Thunderfire Battery": {Thunderfire: 2},
    Colossus: {Colossus: 1, "Recon Iron Eagle": 1}, Cyclops: {Cyclops: 1}, "Land Train": {"Land Train": 1, "Berserker Battlecar": 1}, Leviathan: {Leviathan: 1}
  };
  const squadNames = {Berserker: "Berserkers", Thunderer: "Thunderers", Warrior: "Warriors", "Guild Biker": "Guild Bikers"};
  const carNames = {
    Dragon: "Dragon Battlecar", Skyhammer: "Skyhammer Battlecar", Mortar: "Motar Battlecar",
    "Iron Eagle + Recon Iron Eagle": "Iron Eagle Battlecar", "Fire Shield": "Fire Shield Battlecar", Bomb: "Bomb Battlecar"
  };
  registerReferenceResolver("squat", entry => {
    const choices = selections(entry), bag = base(squatBase[entry.name], size(choices));
    addOptions(bag, choices, ["Hearthguard", "Rapier", "Rhino", "Termite", "Mole", "Grand Warlord", "Living Ancestor", "Mole Mortar", "Tarantula", "Thudd Gun", "Iron Eagle", "Steel Hawk", "War Hawk", "Thunderfire", "Berserker Battlecar"]);
    for (const [option, unit] of Object.entries(squadNames)) add(bag, unit, qty(choices, option));
    replace(bag, "Hearthguard", "Warlord", qty(choices, "Hearthguard → Warlord"));
    replace(bag, "Guild Bikers", "Guild Trike", qty(choices, "Guild Biker → Guild Trike"));
    replace(bag, "Colossus Class Robot", "Conqueror Class Robot", qty(choices, "Colossus → Conqueror Class Robot"));
    for (const [name, n] of choices) {
      if (name.startsWith("Базовый ")) {
        const [from, to] = name.slice("Базовый ".length).split(" → ");
        replace(bag, from, to, n);
      } else if (name.startsWith("Berserker Battlecar → ")) {
        const car = carNames[name.slice("Berserker Battlecar → ".length)];
        replace(bag, "Berserker Battlecar", car, n);
        if (car === "Iron Eagle Battlecar") add(bag, "Recon Iron Eagle", n);
      }
    }
    return cards(bag, "2+");
  });

  const swarmBase = {
    "Tyranid Swarm": {"Hive Tyrant": 1, Hormagaunts: 6}, "Biovore Swarm": {Biovore: 5}, "Dactylis Swarm": {Dactylis: 3},
    "Exocrine Swarm": {Exocrine: 3}, "Genestealer Swarm": {Genestealers: 6}, "Lictor Swarm": {Lictor: 4},
    "Harridan Swarm": {Harridan: 1}, "Hierodule Bio-Titan": {"Hierodule Bio-Titan": 1},
    "Hierophant Bio-Titan": {"Hierophant Bio-Titan": 1}, "Trygon Swarm": {Trygon: 3}, "Brood Nest": {}
  };
  registerReferenceResolver("tyranid", entry => {
    const choices = selections(entry), bag = base(swarmBase[entry.name], size(choices));
    addOptions(bag, choices, ["Hormagaunts", "Termagants", "Gargoyles", "Biovore", "Zoanthrope", "Raveners", "Carnifex", "Exocrine",
      "Haruspex", "Malefactor", "Trygon", "Dactylis", "Tyranid Warriors", "Symbiote", "Genestealers", "Brood Lord", "Lictor"]);
    add(bag, "Gargoyles", 4 * qty(choices, "4 Gargoyles"));
    replace(bag, "Hormagaunts", "Termagants", qty(choices, "Базовый Hormagaunt → Termagant"));
    replace(bag, "Hive Tyrant", "Tyranid Warriors", qty(choices, "Hive Tyrant → 2 Tyranid Warriors"), 2);
    replace(bag, "Hive Tyrant", "Dominatrix", qty(choices, "Hive Tyrant → Dominatrix"));
    const result = cards(bag, entry.name === "Brood Nest" ? "—" : "1+");
    if (entry.name === "Brood Nest") add(bag, "Brood Nest");
    for (const [i, option] of entry.form.options.entries())
      if (option.group === "Оружие") add(bag, option.name, entry.counts[i]);
    return result;
  });

  // The Ork army data already describes its core and option-level unit deltas.
  // Armament on a unit's own card has no separate card unless supplied as a weapon mount.
  const gargantProfileNames = {
    "Big Gun Head": "Big Gun or Skorcha Head", "Skorcha Head": "Big Gun or Skorcha Head",
    "’Eavy Armour": "'Eavy Armour", "Loadz o’ Guns": "Loadz o' Guns"
  };
  function orks(entry) {
    const choices = selections(entry), bag = base(entry.form.core, size(choices));
    if (entry.name === "Mega Gargant") add(bag, "Gork or Mork Head");
    for (const option of entry.form.options || []) {
      const n = qty(choices, option.name);
      if (!n) continue;
      for (const [unit, change] of Object.entries(option.units || {})) add(bag, unit, n * change);
      if (option.oddLimit) add(bag, "Oddboy", n);
      if (["Руки", "Корпус", "Kustom Upgrades"].includes(option.group)) {
        const name = option.name.split(" · ").at(-1);
        add(bag, gargantProfileNames[name] || name, n);
      }
    }
    addOptions(bag, choices, ["Mekboy Bad Ork Bikerboy", "Mekboy Big Boss", "Warlord", "Wyrdboy"]);
    return cards(bag, "3+");
  }
  for (const army of ["ork-war-horde", "ork-gargant-mob", "ork-feral-orks", "ork-speed-freeks"]) registerReferenceResolver(army, orks);
})();
