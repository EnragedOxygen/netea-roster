(() => {
  "use strict";

  function quantity(entry, name) {
    const index = entry.form.options.findIndex(option => option.name === name);
    return index < 0 ? 0 : entry.counts[index];
  }

  function selected(entry, mapping) {
    return Object.entries(mapping).flatMap(([name, profiles]) => quantity(entry, name) ? profiles : []);
  }

  function selectedNames(entry, names) {
    return names.filter(name => quantity(entry, name));
  }

  function result(units, initiative, optional = []) {
    const profiles = [...new Set(units.flat().filter(Boolean))];
    return {units: profiles, initiative, optional: [...new Set(optional)].filter(name => !profiles.includes(name))};
  }

  const aspectTypes = ["Dark Reapers", "Dire Avengers", "Fire Dragons", "Howling Banshees",
    "Shining Spears", "Striking Scorpions", "Swooping Hawks", "Warp Spiders"];

  function craftworld(craft, e) {
    const q = name => quantity(e, name);
    const saim = craft === "saim-hann";
    const biel = craft === "biel-tan";
    const standard = {
      "Night Spinner": "Night Spinner", Pathfinder: "Pathfinders", "Void Spinner": "Void Spinner",
      "War Walker": "War Walker", Hornets: "Hornet", "Shining Spears": "Shining Spears",
      Nightwings: "Nightwing Interceptor", Phantom: "Phantom Titan", Phoenix: "Phoenix Bomber",
      Revenants: "Revenant Titan", Warlock: "Warlock Titan", Vampire: saim ? "Vampire Hunter" : "Vampire Raider",
      Avatar: biel ? ["Avatar", "Court of the Young King"] : "Avatar", Wraithgate: []
    };
    let units = [standard[e.name]];
    switch (e.name) {
      case "Aspect Warrior":
        units = selectedNames(e, [...aspectTypes, "Wave Serpent", "Falcon", "Autarch"]);
        if (q("Exarch") > (biel ? q("Autarch") : 0)) units.push("Exarch");
        break;
      case "Guardian":
        units = ["Guardians", saim ? "Wave Serpent" : "Farseer", ...selectedNames(e, ["Farseer", "Wraithguard", "Wraithblade", "Wraithlord"]),
          ...selected(e, {"Heavy Weapon Platforms вместо Guardians": "Heavy Weapon Platform", "3 Support Weapon Platforms": "Support Weapon Platform",
            "3 Wraithlords": "Wraithlord", "4 Wave Serpents": "Wave Serpent", "2 Wraithguard и Wave Serpent вместо 2 Guardians": "Wraithguard"})];
        break;
      case "Ranger":
        units = ["Rangers", ...selected(e, {"3 War Walkers вместо 4 Rangers": "War Walker", "4 Falcons вместо 4 Rangers": "Falcon"})];
        break;
      case "Ghost Warrior":
        units = [q("4 Wraithguard вместо 4 Wraithblades") ? "Wraithguard" : "Wraithblade",
          q("Wraithseer") ? "Wraithseer" : "Spiritseer", ...selected(e, {
            "+ Wraithblade": "Wraithblade", "+ Wraithguard": "Wraithguard", Wraithlord: "Wraithlord", "Wave Serpents для всей пехоты": "Wave Serpent"})];
        break;
      case "Wraithlord":
        units = ["Wraithlord", q("Wraithseer") ? "Wraithseer" : "Spiritseer"];
        break;
      case "Wild Rider Clan":
      case "Scout Rider": {
        const vypers = q("Saim-Hann Vyper вместо Jetbike");
        units = [e.name === "Wild Rider Clan" && "Wild Riders", vypers > 0 && "Saim-Hann Vyper",
          6 + 3 * q("3 Saim-Hann Jetbikes") > vypers && "Saim-Hann Jetbikes",
          ...selectedNames(e, ["Farseer", "Wild Rider Chieftain"])];
        break;
      }
      case "Engine of Vaul":
        units = selectedNames(e, ["Cobra", "Scorpion", "Storm Serpent"]);
        break;
      case "Swords of Vaul": {
        const firestorms = q("Firestorm вместо Falcon"), prisms = q("Fire Prism вместо Falcon");
        units = [5 + q("+ Falcon") > firestorms + prisms && "Falcon", firestorms > 0 && "Firestorm", prisms > 0 && "Fire Prism"];
        break;
      }
      case "Windrider":
        units = [q("Vyper вместо Jetbike") < 6 && "Jetbikes", q("Vyper вместо Jetbike") > 0 && "Vyper"];
        break;
      case "Spacecraft":
        units = [q("Dragonship вместо Wraithship") ? "Dragonship" : "Wraithship"];
        break;
      case "Shining Spears":
        units.push(...selectedNames(e, ["Exarch"]));
        break;
    }
    const fast = ["Avatar", "Aspect Warrior", "Phantom", "Revenants", "Warlock", "Shining Spears"].includes(e.name) || q("Wraithseer");
    return result(units, e.name === "Wraithgate" ? "—" : fast ? "1+" : "2+");
  }

  for (const craft of ["alaitoc", "biel-tan", "iyanden", "saim-hann"]) {
    registerReferenceResolver("eldar-" + craft, e => craftworld(craft, e));
  }

  registerReferenceResolver("necron", e => {
    const q = name => quantity(e, name);
    const bases = {
      "Infantry Phalanx": ["Necron Warriors", "Necron Lord"], "Armoured Phalanx": "Obelisk",
      "Eques Maniple": [], "Monolith Maniple": ["Monolith", "Obelisk"], "Monolith Phalanx": "Monolith",
      "Venator Maniple": "Flayed Ones", "C’tan": q("The Nightbringer вместо The Deceiver") ? "The Nightbringer" : "The Deceiver",
      "Harvester Engine": q("Æonic Orb вместо Abattoir") ? "Aeonic Orb" : "Abattoir", Spacecraft: "Scythe Class Harvester",
      Pylon: "Pylon", Warbarque: "Warbarque", "Tomb Complex": []
    };
    return result([bases[e.name], ...selectedNames(e, ["Necron Lord", "Necron Overlord", "Immortals", "Pariahs", "Destroyers", "Heavy Destroyers", "Wraiths"]),
      ...selected(e, {"Tomb Spyders": "Tomb Spyder", "+ Destroyers": "Destroyers", "+ Heavy Destroyers": "Heavy Destroyers",
        "+ Wraiths": "Wraiths", "+ Obelisk": "Obelisk", "+ Monolith": "Monolith"})], e.name === "Tomb Complex" ? "—" : "1+");
  });

  registerReferenceResolver("dark-eldar", e => {
    const q = name => quantity(e, name);
    const bases = {
      "Kabal Coterie": "Incubi", "Kabal Flotilla": "Ravager", "Kabal Syndicate": "Warriors",
      "Haemonculi Coven": ["Haemonculi", "Grotesques"], "Heavy Barges": "Vessel of Pain", "Hellion Murder": "Hellions",
      "Mandrake Throng": "Mandrakes", "Reaver Gang": "Reavers", "Scourge Flight": "Scourges", "Talos Swarm": "Talos", "Wych Cult": "Wyches",
      Executor: "Executor Landing Module", Ravens: "Raven Fighter", Razorwings: "Razorwing", Spacecraft: [], Tormentor: "Tormentor Titan",
      Kashnarak: "Kashnarak", "Webway Portal": []
    };
    const attachments = selected(e, {"Haemonculi + Grotesques": ["Haemonculi", "Grotesques"], "2 Incubi": "Incubi",
      "2 Mandrakes": "Mandrakes", "2 Scourges": "Scourges", "2 Warriors": "Warriors", "2 Wyches": "Wyches",
      "2 Hellions": "Hellions", "2 Reavers": "Reavers", "2 Warp Beasts": "Warp Beasts", Slavebringer: "Slavebringer Assault Boat"});
    const direct = selectedNames(e, ["Archon", "Ravager", "Sybarite", "Talos", "Perditor", "Vessel of Pain",
      "Raider", "Barge of Pleasure", "Torture Class Cruiser", "Corsair Class Escort"]);
    if (!q("Archon") && (q("Dracon") || e.name === "Kabal Coterie")) direct.push("Dracon");
    const high = e.section === "Kabals" || ["Executor", "Tormentor"].includes(e.name);
    const profiles = result([bases[e.name], ...attachments, ...direct], e.name === "Webway Portal" ? "—" : high ? "1+" : "2+");
    if (q("Slavebringer")) profiles.additionalInitiative = [{name: "Slavebringer", initiative: "2+"}];
    return profiles;
  });


  const patrons = ["Khorne", "Nurgle", "Slaanesh", "Tzeentch"];
  const lesserByPatron = {Khorne: "Bloodletters", Nurgle: "Plaguebearers", Slaanesh: "Daemonettes", Tzeentch: "Flamers"};
  const greaterByPatron = {Khorne: "Bloodthirster", Nurgle: "Great Unclean One", Slaanesh: "Keeper of Secrets", Tzeentch: "Lord of Change"};

  function daemonProfiles(slug, entry, roster) {
    const slaves = slug === "chaos-cultist-slaves-to-darkness";
    const stigmatus = slug === "chaos-cultist-stigmatus-covenant";
    const red = slug === "chaos-space-marine-red-corsairs";
    const emperors = slug === "chaos-space-marine-emperors-children";
    const canSummon = e => (slaves && e.name === "Coven") || quantity(e, "Daemonic Pact");
    const isPool = entry.name === "Daemon Pool";
    if (!isPool && !canSummon(entry)) return [];

    const entries = roster?.entries || [entry];
    const pools = entries.filter(e => e.name === "Daemon Pool");
    const summoners = isPool ? entries.filter(canSummon) : [entry];
    const hasLesser = pools.some(e => quantity(e, red ? "Minor Daemon" : "Lesser Daemon")) || (!stigmatus && entries.some(canSummon));
    const hasGreater = pools.some(e => quantity(e, "Greater Daemon"));
    const profiles = new Set();
    for (const e of summoners) {
      // The standard greater daemons require 8 summoning points; 2D3 alone cannot generate them.
      const augmented = quantity(e, "Chaos Champion") || quantity(e, "Chaos Altar")
        || (e.name === "Coven" && !quantity(e, "Daemon Prince") && !quantity(e, "Aspiring Champion вместо Demagogue"));
      if (red) {
        if (hasLesser) profiles.add("Minor Daemons");
        if (hasGreater) profiles.add("Greater Daemon"); // The Red Corsair greater daemon needs 6.
      } else if (emperors) {
        if (hasLesser) for (const name of ["Daemonettes", "Fiends of Slaanesh", "Steeds of Slaanesh"]) profiles.add(name);
        if (hasGreater && augmented) profiles.add("Keeper of Secrets");
      } else {
        const eligible = quantity(e, "Chaos Undivided") ? patrons : selectedNames(e, patrons);
        if (hasLesser) {
          profiles.add("Daemonic Beasts");
          for (const god of eligible) profiles.add(lesserByPatron[god]);
        }
        if (hasGreater && augmented) for (const god of eligible) profiles.add(greaterByPatron[god]);
      }
    }
    return [...profiles];
  }

  const covenBases = {
    "Chaos Undivided Defilers": "Defiler", "Chaos Undivided Hellfire Cannons": "Hellfire Cannon",
    "Khorne Daemonic Assault Engines": "Daemon Assault Engine", "Khorne Lord of Battles": "Lord of Battles",
    "Nurgle Contagion Towers": "Contagion Tower", "Nurgle Plague Towers": "Plague Tower",
    "Slaanesh Daemon Knights": "Daemon Knight", "Slaanesh Daemon Scout Titans": [],
    "Tzeentch Doomwings": "Doomwing", "Tzeentch Firelords": "Firelord", "Tzeentch Silver Towers": "Silver Tower",
    "Marauder Squadron": "Marauder Bomber", "Thunderbolt Squadron": "Thunderbolt Fighter", "Armoured Company": "Leman Russ",
    "Artillery Battery": "Basilisk", "Rough Rider Platoon": "Rough Riders", "Sentinel Squadron": "Sentinel",
    "Plague Zombie Infestations": "Plague Zombies", "Daemon Pool": []
  };
  function coven(slug, e, roster) {
    const q = name => quantity(e, name);
    let units = [covenBases[e.name]];
    if (e.name === "Coven") {
      const mutants = q("Mutant вместо Cultist");
      const big = q("Big Mutant вместо Mutant");
      units = [11 - mutants + q("+ Cultist") > 0 && "Cultists", mutants + q("+ Mutant") > big && "Mutants", big > 0 && "Big Mutants",
        q("Daemon Prince") ? "Daemon Prince" : q("Aspiring Champion вместо Demagogue") ? "Chaos Marine Aspiring Champion" : "Demagogue",
        ...selectedNames(e, ["Arch-Heretic", "Chaos Altar", "Chaos Hounds", "Chaos Spawn", "Icon Bearer", "Technical",
          "Land Transporter", "Chimera", "Hydra", "Griffon", "Hellhound", "Leman Russ", "Leman Russ Demolisher"]),
        ...selected(e, {"Nurgle Plague Tower": "Plague Tower", "Traitor Support Squad": "Support Squad"})];
    } else if (e.name === "Slaanesh Daemon Scout Titans") {
      units = selected(e, {Questor: "Questor Titan", Subjugator: "Subjugator Titan"});
    }
    const initiative = slug.endsWith("stigmatus-covenant") ? "3+" : "2+";
    return result(units, e.name === "Daemon Pool" ? "—" : initiative, daemonProfiles(slug, e, roster));
  }

  for (const slug of ["chaos-cultist-slaves-to-darkness", "chaos-cultist-stigmatus-covenant"]) {
    registerReferenceResolver(slug, (e, roster) => coven(slug, e, roster));
  }

  const marineBases = {
    "Armoured Company": [], "Retinue": [], "Renegade Warband": [], "Cult Marines": [], "Knight Pack": [],
    "Chaos Terminators": "Chaos Space Marine Terminators", "Terminator Retinue": "Chaos Space Marine Terminators",
    "Emperor's Children Terminators": "Emperor's Children Terminators", Chosen: "Chaos Space Marine Chosen",
    "Bike Company": "Chaos Space Marine Bikes", "Hounds Squadron": "Chaos Space Marine Bikes",
    "Defiler Assault Pack": "Defiler", Havocs: "Havocs", "Raptor Cult": "Raptors", "Noise Marines": "Noise Marines",
    Harbinger: "Harbinger", "Hell Blades": "Hell Blade", "Hell Talons": "Hell Talon", Banelord: "Banelord Titan",
    Deathwheels: "Deathwheel", Decimators: "Decimator", Feral: "Feral Titan", Ravager: "Ravager Titan",
    Questor: "Questor Titan", Subjugator: "Subjugator Titan", Thunderhawk: "Chaos Thunderhawk",
    "Armoured Assault Company": "Chaos Vindicator", "Grand Battery": "Basilisk", "Artillery Battery": "Basilisk",
    "Daemonic Artillery": "Daemonic Artillery", "Super Heavy Company": "Decimator", "Dreadnought Assault Pack": "Chaos Dreadnought",
    "Obliterator Cult": "Obliterators", "Siege Hammer Company": "Chaos Assault Marines", Ordinatus: "Ordinatus Medrengard",
    "Siege Lord": "Siege Lord Titan", "Blight Drones": "Blight Drone", "Blood Slaughterers": "Blood Slaughterer",
    "Brass Scorpions": "Brass Scorpion", "Daemon Knights": "Daemon Knight", Defilers: "Defiler", "Silver Towers": "Silver Tower",
    "Daemon Pool": []
  };
  const marineLeaders = new Set(["Retinue", "Renegade Warband", "Cult Marines", "Chaos Terminators", "Terminator Retinue",
    "Emperor's Children Terminators", "Bike Company", "Hounds Squadron", "Havocs", "Raptor Cult", "Noise Marines", "Siege Hammer Company"]);
  const redTwoPlus = new Set(["Blight Drones", "Blood Slaughterers", "Brass Scorpions", "Daemon Knights", "Defilers", "Silver Towers"]);
  const emperorTwoPlus = new Set(["Questor", "Subjugator", "Knight Pack"]);
  const cultTypes = ["Berzerkers", "Noise Marines", "Plague Marines", "Thousand Sons"];

  function marine(slug, e, roster) {
    const q = name => quantity(e, name);
    const black = slug.endsWith("black-legion"), red = slug.endsWith("red-corsairs");
    const ec = slug.endsWith("emperors-children"), iron = slug.endsWith("iron-warriors");
    const prince = q("Daemon Prince"), warsmith = q("Warsmith");
    const units = [marineBases[e.name]];

    if (e.name === "Retinue" || e.name === "Renegade Warband") {
      let marines = black || red ? 8 : 6;
      if (red) {
        const cult = cultTypes.reduce((count, type) => count + q("4 " + type + " вместо 4 Chaos Space Marines"), 0);
        marines -= 4 * (q("4 Havocs вместо 4 Chaos Space Marines") + cult);
      } else if (ec) {
        marines += q("+ Chaos Space Marine") - 2 * (q("2 Havocs вместо 2 Chaos Space Marines") + q("2 Noise Marines вместо 2 Chaos Space Marines"));
      }
      if (marines > 0) units.push("Chaos Space Marines");
      if (iron) units.push("Havocs");
    }
    if (e.name === "Havocs") {
      units.push(iron || q("2 Chaos Land Raiders вместо 2 Chaos Rhinos") ? "Chaos Land Raider" : "Chaos Rhino");
    }
    if (iron && e.name === "Chaos Terminators") units[0] = "Iron Warriors Terminators";
    if (e.name === "Spacecraft") units.push(q("Despoiler Class Battleship вместо Cruiser") ? "Despoiler Class Battleship" : "Devastation Class Cruiser");
    if (e.name === "Strike Cruiser") units.push(q("Battle Barge вместо Strike Cruiser") ? "Battle Barge" : "Strike Cruiser");
    if (marineLeaders.has(e.name) && !prince && !warsmith) {
      units.push(iron ? "Iron Warriors Lord" : q("Sorcerer Lord вместо Chaos Lord") ? "Sorcerer Lord" : "Chaos Lord");
    }
    for (const type of cultTypes) {
      if (q("4 " + type) || q("4 " + type + " вместо 4 Chaos Space Marines") || q((type === "Berzerkers" ? "8 " : "6 ") + type)) units.push(type);
    }
    units.push(...selectedNames(e, ["Daemon Prince", "Warsmith", "Chaos Warlord", "Icon Bearer", "Obliterators", "Hunter",
      "Stalker", "Chaos Predator", "Chaos Land Raider", "Emperor's Children Predator", "Emperor's Children Land Raider", "Hell-Knight", "Hell-Scourge"]));
    units.push(...selected(e, {"Chaos Champion": "Champion of Chaos", "Hell-Strider": "Hell Strider", Rhinos: "Chaos Rhino",
      Defilers: "Defiler", Vindicators: "Chaos Vindicator", Dreadnoughts: ec ? "Emperor's Children Dreadnought" : "Chaos Dreadnought",
      "Siege Dreadnought": "Chaos Siege Dreadnought", "Land Raiders": ec ? "Emperor's Children Land Raider" : "Chaos Land Raider",
      "4 Havocs": "Havocs", "4 Havocs вместо 4 Chaos Space Marines": "Havocs", "2 Havocs вместо 2 Chaos Space Marines": "Havocs",
      "2 Noise Marines вместо 2 Chaos Space Marines": "Noise Marines", "4 Chaos Assault Marines": "Chaos Assault Marines",
      Dreadclaws: "Dreadclaw", "Drop Pods": "Chaos Drop Pod"}));

    const twoPlus = e.section === "Chaos Navy" || (red && redTwoPlus.has(e.name)) || (ec && emperorTwoPlus.has(e.name));
    return result(units, e.name === "Daemon Pool" ? "—" : twoPlus ? "2+" : "1+", daemonProfiles(slug, e, roster));
  }
  for (const legion of ["black-legion", "emperors-children", "iron-warriors", "red-corsairs"]) {
    const slug = "chaos-space-marine-" + legion;
    registerReferenceResolver(slug, (e, roster) => marine(slug, e, roster));
  }
})();
