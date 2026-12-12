(() => {
  "use strict";

  // Counts determine whether the last copy disappears after a replacement.
  // Empty compositions get their entire complement from the selected options.
  const fixed = {
    "Marauder Squadron": {"Marauder Bomber": 2},
    "Thunderbolt Squadron": {"Thunderbolt Fighter": 2},
    "Reaver": {"Reaver Class Titan": 1},
    "Warhound": {"Warhound Class Titan": 1},
    "Warhound Pack": {"Warhound Class Titan": 2},
    "Warlord": {"Warlord Class Titan": 1},
    "Artillery Battery": {}, "Orbital Support": {}, "Fortified Positions": {}, "Trenchworks": {},
    "Bombard Battery": {Bombard: 3}, "Deathstrike Battery": {Deathstrike: 2},
    "Flak Battery": {Hydra: 3}, "Rough Rider Platoon": {"Rough Riders": 6},
    "Basilisk Battery": {Basilisk: 3}, "Griffon Battery": {Griffon: 6},
    "Hellhound Platoon": {Hellhound: 6}, "Storm Trooper Platoon": {"Storm Troopers": 8},
    "Vulture Squadron": {Vulture: 4}, "Sentinel Squadron": {Sentinel: 4},
    "Destroyer Squadron": {"Destroyer Tank Hunter": 3}, "Assault Gun Battery": {Medusa: 3},
    "Mechanised Platoon": {Infantry: 10, Chimera: 5}, "Salamander Scout Platoon": {"Salamander Scout": 3},
    "Death Rider Company": {"Death Riders": 12}, "Death Rider Scout Platoon": {"Death Riders": 6},
    "Engineers Platoon": {Engineers: 8, "Hades Breaching Drill": 1},
    "Grenadiers Platoon": {Grenadiers: 8}, "Heavy Support Battery": {}, "Light Support Battery": {},
    "Self-Propelled Heavy Support": {Bombard: 3}, "Tank Platoon": {Thunderer: 6},
    "Heavy Marauder": {"Marauder Heavy Bomber": 1}, "Deathstrike Silo": {"Deathstrike Silo": 1},
    "Sapper Platoon": {Sappers: 8}, "Light Tank Platoon": {"Siegfried Light Tank": 6},
    "Mechanized Infantry Company": {Commander: 1, Infantry: 12, Chimera: 7},
    "Assault": {Assault: 4}, "Bike": {"Attack Bike": 5}, "Devastator": {Devastator: 4},
    "Land Raider": {"Land Raider": 4}, "Landing Craft": {"Landing Craft": 1},
    "Strike Cruiser": {"Strike Cruiser": 1}, "Scout": {Scout: 4}, "Tactical": {Tactical: 6},
    "Terminator": {Terminator: 4}, "Vindicator": {Vindicator: 4}, "Whirlwind": {Whirlwind: 4},
    "Thunderhawk Gunship": {"Thunderhawk Gunship": 1}, "Fellblade": {Fellblade: 1},
    "Bastion": {Bastion: 1}, "Thunderfire": {"Thunderfire Cannon": 4},
    "Storm Talon Squadron": {"Storm Talon Gunship": 2}, "Thunderhawk SB": {"Thunderhawk Saturation Bomber": 1},
    "Hyperios": {"Hyperios Platform": 3}, "Tarantulas": {"Tarantula Platform": 4},
    "Sternguard Veteran": {"Sternguard Veteran": 4}, "Vanguard Assault Veteran": {"Vanguard Assault Veteran": 4},
    "Vanguard Veteran": {"Vanguard Veteran": 4}, "Storm Eagle": {"Storm Eagle": 1},
    "Thunderhawk Transporter": {"Thunderhawk Transporter": 2}, "Thunderhawk CAS": {"Thunderhawk Close Air Support": 1},
    "Helios": {"Land Raider Helios": 4}, "Great Company": {"Grey Hunters": 6},
    "Blood Claws": {"Blood Claws": 6}, "Fenrisian Wolves": {"Fenrisian Wolves": 6},
    "Long Fangs": {"Long Fangs": 4}, "Skyclaws": {Skyclaws: 6},
    "Wolf Guard Terminators": {"Wolf Guard Terminators": 4}, "Wolf Scouts": {"Wolf Scouts": 4}
  };
  const perArmy = {
    "imperial-guard-baran-siegemasters": {
      "Infantry Company": {Commander: 1, "Siege Infantry": 9}, "Regimental HQ": {"Supreme Commander": 1, "Siege Infantry": 9},
      "Artillery Battery": {"Götterdämmerung Howitzer": 3, Bruenhilde: 3}, "Artillery Company": {"Götterdämmerung Howitzer": 9},
      "Heavy Tank Platoon": {"Ragnarok Heavy Tank": 6}, "Flak Battery": {"Blitzen AA Gun": 3}
    },
    "imperial-guard-death-korps-of-krieg": {
      "Infantry Company": {Commander: 1, Infantry: 19}, "Regimental HQ": {"Supreme Commander": 1, Infantry: 19},
      "Heavy Tank Platoon": {"Macharius Command": 1, Macharius: 2}, "Artillery Support Company": {"Earthshaker Platform": 9}
    },
    "imperial-guard-minervan-tank-legion": {"Tank Company": {Thunderer: 6}},
    "imperial-guard-steel-legion": {
      "Infantry Company": {Commander: 1, Infantry: 12}, "Regimental HQ": {"Supreme Commander": 1, Infantry: 12, Chimera: 7},
      "Tank Company": {"Leman Russ": 10}
    },
    "inquisition-ordo-xenos": {
      "Assault": {"Deathwatch Assault": 4}, "Bike": {"Deathwatch Bike": 4}, "Land Speeder": {"Land Speeder Tornado": 5},
      "Scout": {"Deathwatch Scout": 4}, "Terminator": {"Deathwatch Terminator": 4}, "Veterans": {"Deathwatch Veteran": 4},
      "Infantry": {"Ordo Xenos Inquisitor": 1, Infantry: 12}, "Rough Rider": {"Rough Riders": 6}, "Sentinel": {Sentinel: 4},
      "Storm Trooper": {"Ordo Xenos Inquisitor": 1, "Inquisitorial Storm Troopers": 7, Rhino: 4}, "Leman Russ": {"Leman Russ": 6}
    },
    "space-marine-codex-astartes": {}, "space-marine-imperial-fists": {},
    "space-marine-raven-guard": {"Tactical": {Tactical: 4}},
    "space-marine-salamanders": {"Terminator": {"Salamander Terminator": 4}},
    "space-marine-scions-of-iron": {"Tactical": {Tactical: 4}, "Heavy Tactical": {Tactical: 4}, "Bike": {"Attack Bike": 4}},
    "space-marine-space-wolves": {},
    "space-marine-white-scars": {"Bike": {"Attack Bike": 8}, "Vindicator": {"White Scar Vindicator": 4}}
  };

  // A positive number adds models and a negative number removes them.
  // Options bearing an exact profile name add one copy by default.
  const effects = {
    "10 Infantry": {Infantry: 10}, "2 Blood Claws": {"Blood Claws": 2}, "2 Gorgons": {Gorgon: 2},
    "2 Grey Hunters": {"Grey Hunters": 2}, "2 Long Fangs": {"Long Fangs": 2},
    "2 Salamander Devastators": {"Salamander Devastator": 2}, "2 Salamander Tacticals": {"Salamander Tactical": 2},
    "2 Skyclaws": {Skyclaws: 2}, "2 Whirlwinds": {Whirlwind: 2}, "3 Bombards": {Bombard: 3},
    "3 Bruenhilde": {Bruenhilde: 3}, "3 Earthshaker Platforms": {"Earthshaker Platform": 3},
    "3 Griffons": {Griffon: 3}, "3 Heavy AA Platforms": {"Heavy AA Platform": 3},
    "3 Hellhounds": {Hellhound: 3}, "3 Leman Russ": {"Leman Russ": 3}, "3 Leman Russ Demolishers": {"Leman Russ Demolisher": 3},
    "3 Manticores": {Manticore: 3}, "3 Medusa Platforms": {"Medusa Platform": 3},
    "3 Rapier Laser Destroyers": {"Rapier Laser Destroyer": 3}, "3 Thudd Guns": {"Thudd Gun": 3},
    "3 Trojans вместо Gun Emplacements": {Trojan: 3}, "3 дополнительных Medusas": {Medusa: 3},
    "4 Centaurs": {Centaur: 4}, "4 Chimera": {Chimera: 4}, "4 Chimera вместо Rhino": {Chimera: 4, Rhino: -4},
    "4 Fire Support": {"Fire Support": 4}, "4 Heavy Mortars": {"Heavy Mortar": 4},
    "4 Land Raiders · Transport": {"Land Raider": 4}, "4 Land Speeder Storms": {"Land Speeder Storm": 4},
    "4 Quad Launchers": {"Quad Launcher": 4}, "4 Support Squads": {"Support Squad": 4},
    "4 Valkyries": {Valkyrie: 4}, "4 Valkyries вместо Rhino": {Valkyrie: 4, Rhino: -4},
    "6 Infantry": {Infantry: 6}, "6 Siege Infantry": {"Siege Infantry": 6}, "7 Chimera": {Chimera: 7}, "8 Centaurs": {Centaur: 8},
    "Gorgon Mortars для обеих Gorgons": {"Gorgon Mortars": 2}, "Gorgon · без Scout": {Gorgon: 1},
    "Inquisitor Lord": {"Ordo Xenos Inquisitor Lord": 1}, Ogryn: {Ogryns: 1}, Sniper: {Snipers: 1},
    Swiftclaws: {"Swiftclaw Bikes": 1}, "Доп. Wolf Guard Terminator": {"Wolf Guard Terminators": 1},
    "Tank Squadron · 3 Thunderers": {Thunderer: 3}, "Расширение Tank Company · 4 Thunderers": {Thunderer: 4},
    "Tarantula Platform + Gun Emplacement": {"Tarantula Platform": 1},
    "Typhoon вместо Land Speeder": {"Land Speeder Typhoon": 1, "Land Speeder": -1},
    "Typhoon вместо Land Speeder Tornado": {"Land Speeder Typhoon": 1, "Land Speeder Tornado": -1},
    "Tempest вместо Land Speeder": {"Land Speeder Tempest": 1, "Land Speeder": -1},
    "Achilles вместо Land Raider": {"Land Raider Achilles": 1, "Land Raider": -1},
    "Helios вместо Land Raider": {"Land Raider Helios": 1, "Land Raider": -1},
    "Redeemer вместо Land Raider": {"Land Raider Redeemer": 1, "Land Raider": -1},
    "Vanquisher вместо Leman Russ": {"Leman Russ Vanquisher": 1, "Leman Russ": -1},
    "Wolf Lord вместо Captain": {"Supreme Commander": 1, Captain: -1},
    // These are vehicle abilities in the Scions list, rather than character profiles.
    "Supreme Commander · Land Raider": {},
    "Supreme Commander · Prometheus вместо Land Raider": {"Land Raider Prometheus": 1, "Land Raider": -1},
    "Supreme Commander · Prometheus вместо Predator Destructor / Vindicator": {"Land Raider Prometheus": 1},
    // Terrain, pre-battle positioning, and abilities on an existing unit have no separate datasheet.
    "20 cm Trenches": {}, "3 Gun Emplacements": {}, "52 cm Minefields": {}, "52 cm Trenches": {},
    "Траншеи, см": {}, "Razor wire, см": {}, Bunker: {}, "Gun Emplacement": {},
    Planetfall: {}, "Self Planetfall для пехоты": {}, "Sniper для Scout": {}
  };

  function optionEffect(name) {
    if (Object.hasOwn(effects, name)) return effects[name];
    const replacement = name.split(" вместо ");
    if (replacement.length === 2) return {[replacement[0]]: 1, [replacement[1]]: -1};
    const profile = name.replace(/^Доп\. /, "").replace(/ · Close Support$/, "");
    return {[profile]: 1};
  }

  function composition(slug, entry, forSheet = false) {
    const coreSelected = entry.form.options.some(o => o.group === "Основной состав");
    const base = perArmy[slug][entry.name] ?? (coreSelected ? {} : fixed[entry.name]);
    if (base === undefined) throw new Error("Не задан состав формации " + entry.name);
    const models = new Map(Object.entries(base));
    const optional = new Set();
    let ambiguousChassis = 0;
    for (const [i, opt] of entry.form.options.entries()) {
      const q = entry.counts[i];
      if (!q) continue;
      for (const [profile, delta] of Object.entries(optionEffect(opt.name))) {
        models.set(profile, (models.get(profile) || 0) + q * delta);
      }
      if (opt.name === "Supreme Commander · Prometheus вместо Predator Destructor / Vindicator") ambiguousChassis += q;
    }
    if (ambiguousChassis) {
      const chassis = ["Predator Destructor", "Vindicator"].filter(n => models.get(n) > 0);
      if (chassis.length === 1) models.set(chassis[0], models.get(chassis[0]) - ambiguousChassis);
      else if (forSheet && chassis.length === 2) {
        for (const name of chassis) models.set(name, models.get(name) - ambiguousChassis);
        models.set("Predator Destructor / Vindicator", ambiguousChassis);
      } else for (const n of chassis) {
        if (models.get(n) <= ambiguousChassis) {
          models.delete(n);
          optional.add(n);
        }
      }
    }
    for (const [n, qty] of models) if (qty < 1) models.delete(n);
    return {models, optional};
  }

  function describe(slug, entry) {
    const parts = Object.fromEntries(composition(slug, entry, true).models);
    const add = (name, n) => { parts[name] = (parts[name] || 0) + n; };
    if (slug === "imperial-guard-baran-siegemasters" && entry.name === "Artillery Company") add("Gun Emplacement", 9);
    if (entry.name === "Heavy Support Battery") add("Gun Emplacement", 3);
    if (entry.name === "Tarantulas") add("Gun Emplacement", 4);
    if (entry.name === "Fortified Positions" && slug === "space-marine-imperial-fists") add("Bunker", 2);
    if (entry.name === "Trenchworks") return entry.form.units;
    for (const [i, opt] of entry.form.options.entries()) {
      const n = entry.counts[i];
      if (!n) continue;
      if (opt.name.startsWith("Supreme Commander · ")) add("Supreme Commander", n);
      else if (opt.name === "3 Trojans вместо Gun Emplacements") add("Gun Emplacement", -3 * n);
      else if (opt.name === "Tarantula Platform + Gun Emplacement") add("Gun Emplacement", n);
      else if (opt.name === "3 Gun Emplacements") add("Gun Emplacement", 3 * n);
      else if (opt.name === "Gorgon · без Scout") { add("Gorgon", -n); add(opt.name, n); }
      else if (Object.hasOwn(effects, opt.name) && !Object.keys(effects[opt.name]).length) add(opt.name, n);
    }
    const transport = entry.form.units.includes("plus transport") ? entry.form.details(entry) : "";
    return [Roster.counted(parts), transport].filter(Boolean).join(" · ") || "Состав не выбран";
  }


  const characters = new Set(["Captain", "Chaplain", "Librarian", "Supreme Commander"]);
  const oneSeat = new Set([
    "Devastator", "Tactical", "Scout", "Salamander Devastator", "Salamander Tactical",
    "Sternguard Veteran", "Vanguard Veteran", "Grey Hunters", "Long Fangs", "Blood Claws",
    "Deathwatch Scout", "Deathwatch Veteran"
  ]);

  function needsRhino(models) {
    const n = name => models.get(name) || 0;
    const light = [...oneSeat].reduce((count, name) => count + n(name), 0);
    const heavy = n("Rapier") + n("Thudd Gun");
    const regular = n("Land Raider") + n("Land Raider Achilles") + n("Land Raider Redeemer") + n("Land Raider Prometheus");
    const crusaders = n("Land Raider Crusader");
    const terminators = n("Wolf Guard Terminators");
    const inCrusaders = Math.min(terminators, 2 * crusaders);
    const freeCrusaders = crusaders - Math.ceil(inCrusaders / 2);
    const freeRegular = regular - Math.min(regular, terminators - inCrusaders);
    const heavySlots = freeCrusaders + freeRegular;
    const seats = 3 * freeCrusaders + inCrusaders % 2 + 2 * freeRegular + n("Land Raider Helios") +
      n("Razorback") + 4 * n("Land Speeder Storm") + 2 * n("Corvus Blackstar");
    return heavy > heavySlots || 2 * heavy + light > seats;
  }

  const podPassengers = {
    "space-marine-codex-astartes": ["Tactical", "Devastator", "Dreadnought"],
    "space-marine-salamanders": ["Tactical", "Devastator", "Salamander Tactical", "Salamander Devastator", "Salamander Dreadnought"],
    "space-marine-raven-guard": ["Tactical", "Devastator", "Vanguard Veteran", "Land Speeder", "Land Speeder Tornado", "Land Speeder Typhoon"],
    "space-marine-space-wolves": ["Blood Claws", "Grey Hunters", "Long Fangs", "Dreadnought", "Venerable Dreadnought", "Wolf Guard Terminators"],
    "space-marine-white-scars": ["Tactical"],
    "inquisition-ordo-xenos": ["Deathwatch Scout", "Deathwatch Terminator", "Deathwatch Veteran", "Venerable Dreadnought", "Corvus Blackstar"]
  };
  function podEligible(slug, models) {
    const allowed = podPassengers[slug];
    return Boolean(allowed) && [...models.keys()].every(model => characters.has(model) || allowed.includes(model));
  }
  function canUseAircraft(slug, models, entries) {
    const regular = new Set(["Tactical", "Scout", "Devastator", "Vanguard Veteran", "Sternguard Veteran"]);
    let seats = 0, canUseStormEagle = true;
    for (const [name, count] of models) {
      if (characters.has(name)) continue;
      if (regular.has(name)) seats += count;
      else if (name === "Terminator") { seats += 2 * count; canUseStormEagle = false; }
      else return false;
    }
    return entries.some(e => (e.name === "Thunderhawk Gunship" && seats <= 8) ||
      (slug === "space-marine-raven-guard" && e.name === "Storm Eagle" && canUseStormEagle && seats <= 4));
  }

  function transports(slug, entry, roster, models, optional) {
    if (!entry.form.units.includes("plus transport")) return;
    const entries = roster.entries;
    const wolves = slug === "space-marine-space-wolves";
    const ordo = slug === "inquisition-ordo-xenos";
    const scars = slug === "space-marine-white-scars";
    const raven = slug === "space-marine-raven-guard";
    const fists = slug === "space-marine-imperial-fists";
    const spacecraft = entries.some(e => e.name === "Strike Cruiser"); // Also covers its Battle Barge replacement.
    const allPodCompatible = !scars || entries.every(e => !e.form.units.includes("plus transport") ||
      podEligible(slug, composition(slug, e).models));
    const pods = spacecraft && allPodCompatible && podEligible(slug, models);
    if (pods) optional.add(wolves ? "Space Wolf Drop Pod" : ordo ? "Deathwatch Drop Pod" : "Drop Pod");
    const terminatorRaiders = scars && entry.name === "Terminator";
    if (!terminatorRaiders && !needsRhino(models)) return;

    const footAllowed = wolves || ordo || ["space-marine-codex-astartes", "space-marine-salamanders"].includes(slug);
    const fortified = fists && ["Tactical", "Devastator"].includes(entry.name);
    const ambush = raven && entry.form.options.some((o, i) => o.name === "Self Planetfall для пехоты" && entry.counts[i]) &&
      [...models.keys()].every(model => characters.has(model) || model === "Sternguard Veteran" ||
        ["Land Speeder", "Land Speeder Tornado", "Land Speeder Typhoon"].includes(model));
    const plane = (raven || scars) && canUseAircraft(slug, models, entries);
    const transport = terminatorRaiders ? "Land Raider" : "Rhino";
    if (footAllowed || fortified || ambush || plane || pods) optional.add(transport);
    else models.set(transport, 1);
  }

  function initiative(slug, entry) {
    if (["Fortified Positions", "Trenchworks"].includes(entry.name)) return "—";
    if (slug.startsWith("imperial-guard-")) return entry.section.includes("Titan Legion") ? "1+" : "2+";
    if (entry.section.includes("Imperial Navy") || entry.section.includes("Static Defences") ||
        entry.section.startsWith("Inducted Imperial Guard")) return "2+";
    if (slug === "space-marine-space-wolves" && ["Blood Claws", "Fenrisian Wolves", "Skyclaws", "Swiftclaws"].includes(entry.name)) return "2+";
    return "1+";
  }

  for (const slug of Object.keys(perArmy)) {
    registerReferenceResolver(slug, (entry, roster) => {
      const {models, optional} = composition(slug, entry);
      transports(slug, entry, roster, models, optional);
      return {
        units: [...models.keys()],
        optional: [...optional].filter(name => !models.has(name)),
        initiative: initiative(slug, entry)
      };
    }, entry => describe(slug, entry));
  }
})();
