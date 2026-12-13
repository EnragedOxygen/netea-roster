"use strict";

(() => {
  const source = "Traitor Titan Legions v2.31b";
  const url = "https://www.tacticalwargames.net/taccmd/download/file.php?id=23144";
  const sectionName = "Traitor Titan Legions · Allied Titans";
  const marks = ["Chaos Undivided", "Khorne", "Nurgle", "Slaanesh", "Tzeentch"];
  const [undivided, khorne, nurgle, slaanesh, tzeentch] = marks;
  const possession = "Greater Daemon Possession", eye = "Eye of the Gods";
  const scoutDefault = "Chaos Reaper Mega Bolter";

  // PDF p. 3. Each row is a weapon, its legal mounts, allegiance and profile.
  // An asterisk distinguishes "Chaos Undivided only" from shared Undivided weapons.
  const weapons = [];
  function weaponList(category, rows) {
    for (const [name, mounts, mark, range, attack, special = ""] of rows) {
      weapons.push({category, name, mounts, mark:mark === "*" ? undivided : mark,
        exclusive:mark === "*", range, attack, special});
    }
  }
  weaponList("support", [
    ["Retlaxi Cyclone","AC",undivided,"75cm","5 × AP4+/AT4+"],
    ["Beam Blaster","AC",undivided,"60cm","5 × AP5+/AT3+"],
    ["Cannons of Chaos","A",undivided,"90cm","4BP","Macro Weapon, Slow Fire"],
    ["Havoc Vortex Missiles","C",undivided,"60cm","3 × 1BP","Titan Killer, Ignore Cover, Indirect, Single Shot"],
    ["Havoc Warp Missiles","C",undivided,"60cm","3 × MW4+","TK(D3), Single Shot, Shield Piercer"],
    ["Chaos Plasma Incinerator","A","*","75cm","5 × MW3+","Slow Fire"],
    ["Hellstrike Cannon","AC",khorne,"60cm","3BP","Macro Weapon, Ignore Cover"],
    ["Beam of Change","C",tzeentch,"60cm","3 × MW3+","TK(1)"],
    ["Heavy Plague Mortar","C",nurgle,"60cm","6BP","Disrupt"],
    ["Beam of Ecstasy","A",slaanesh,"75cm","MW2+","TK(D3+1)"]
  ]);
  weaponList("battle", [
    ["Retlaxi Trident","C","*","(15cm)","Small Arms","EA(+1), TK(D3+1), Shield Piercer"],
    ["Heretek Shrine","C",undivided,"45cm","2 × AT4+/AA5+","360° Arc, Transport (2), Augment Summoning (+2), Daemonic Focus"],
    ["Battle Titan CC Weapon","A",undivided,"(bc)","Assault Weapon","TK(D3+1), EA(+2)"],
    ["Havoc Barrage Missiles","C",undivided,"60cm","3 × 2BP","Indirect Fire, Single Shot"],
    ["Chaos Plasma Cremator","A","*","45cm","5 × MW3+","Slow Fire"],
    ["Doom Burner","AC",khorne,"45cm","MW2+","TK(D3), Ignore Cover"],
    ["Doom Fist","A",khorne,"30cm / (bc)","4 × AP4+/AT4+ / Assault Weapon","(bc): TK(D3), EA(+2)"],
    ["Mangler","C",khorne,"(bc)","Assault Weapon","TK(D3), EA(+3)"],
    ["Tzeentch Cannon","A",tzeentch,"60cm","3 × AP3+/AT4+"],
    ["Coruscant Hail","AC",tzeentch,"60cm","3BP","Ignore Cover"],
    ["Corruption Cannon","C",nurgle,"60cm","4 × MW4+"],
    ["Plague Flail","A",nurgle,"(bc)","Assault Weapon","TK(1), EA(+3)"],
    ["Rot Cannon","AC",nurgle,"45cm","4 × AP3+/AT5+","Disrupt"],
    ["Sonic Devastator","AC",slaanesh,"45cm","4 × AP3+/AT4+","Disrupt"],
    ["Musk Flail","A",slaanesh,"(bc)","Assault Weapon","Macro Weapon, First Strike, EA(+3)"]
  ]);
  weaponList("scout", [
    [scoutDefault,"AC",undivided,"45cm","4 × AP3+/AT5+"],
    ["Hellmouth","AC",undivided,"30cm","3BP","Ignore Cover"],
    ["Chaos Plasma Furnace","AC","*","30cm","4 × MW3+","Slow Fire"],
    ["Death Storm","AC",khorne,"45cm","4 × AP4+/AT4+"],
    ["Ursus Claw","A",khorne,"(15cm)","Small Arms","EA(+1), TK(D3), Shield Piercer"],
    ["Gaze of Tzeentch","AC",tzeentch,"30cm","3 × MW4+"],
    ["Arcane Cannons","AC",tzeentch,"45cm","3 × AP4+/AT4+"],
    ["Pus Cannon","AC",nurgle,"30cm","3BP","Disrupt, Ignore Cover"],
    ["Boil Cannon","AC",nurgle,"30cm","4 × AP3+/AT6+","Disrupt"]
  ]);
  weaponList("head", [
    ["Command Head","H","*","—","Commander, Leader"],
    ["Battle Head","H",undivided,"(15cm)","Small Arms","EA(+2)"],
    ["Void Head","H",undivided,"—","+1 Void Shield"],
    ["Daemon Maw","H",tzeentch,"(15cm)","Small Arms","EA(+2), Ignore Cover"],
    ["Plague Maw","H",nurgle,"(15cm)","Small Arms","EA(+2), Disrupt, Ignore Cover"]
  ]);
  weaponList("tail", [
    ["Gun Tail","T",undivided,"75cm / (15cm)","AP4+/AT4+ / Small Arms","(15cm): EA(+1)"],
    ["Razor Tail","T",undivided,"75cm / (bc)","AP4+/AT4+ / Assault Weapon","(bc): EA(+2)"],
    ["Barrage Tail","T","*","15cm","2BP"],
    ["Mace Tail","T",khorne,"(bc)","Assault Weapon","Macro Weapon, EA(+2)"],
    ["Lust Lash","T",slaanesh,"(bc)","Assault Weapon","First Strike, EA(+2)"]
  ]);

  // Names and head/tail capacity follow the mark order above (PDF pp. 4–5).
  const chassis = {
    Emperor:{cost:1000, speed:15, armour:4, cc:3, ff:4, dc:12, shields:8, carapace:2,
      variants:["Carrion Lord","Skullhoarder","Blightspreader","Vicekeeper","Giftgranter"], heads:[1,1,1,1,2], tails:[3,1,0,3,0]},
    Warlord:{cost:750, speed:15, armour:4, cc:2, ff:3, dc:8, shields:6, carapace:2,
      variants:["Forgelord","Banelord","Plaguelord","Painlord","Warplord"], heads:[1,1,1,1,1], tails:[1,1,0,1,0]},
    Reaver:{cost:550, speed:20, armour:4, cc:3, ff:3, dc:6, shields:4, carapace:1,
      variants:["Herald","Ravager","Repugnant","Reviler","Mutator"], heads:[1,1,1,1,1], tails:[1,1,0,1,0]},
    Warhound:{cost:300, speed:30, armour:5, cc:4, ff:5, dc:3, shields:2, carapace:0,
      variants:["Forgehound","Feral Warhound","Plaguehound",null,"Warphound"], heads:[1,1,0,0,1], tails:[1,0,0,0,0]}
  };
  const selected = (e, i) => e.form.options.filter((o,n) => o.weapon && o.model === i && e.counts[n]);
  function titanForm(type, index, size) {
    const spec = chassis[type], mark = marks[index], variant = spec.variants[index];
    const emperor = type === "Emperor", warlord = type === "Warlord", reaver = type === "Reaver", scout = type === "Warhound";
    const unit = variant + " of " + mark, chassisName = "Chaos " + type + " Titan";
    const cost = size === 2 ? 500 : spec.cost;
    const name = variant + " · " + chassisName + (size === 2 ? " Pair" : "");
    const options = [];
    if (warlord) options.push({name:possession, cost:50, max:1, note:"Inspiring, Daemonic Focus, Augment Summoning (+2)"});
    if (reaver) options.push({name:eye, cost:25, max:1, note:"Leader · 0–1 Support weapon"});
    const hasPossession = e => emperor || (warlord && !!e.counts[0]);
    function addMount(model, code, label, initial) {
      const group = (size === 2 ? "Titan " + (model + 1) + " · " : "") + label;
      const guns = code === "A" || code === "C";
      for (const w of weapons) {
        if (!w.mounts.includes(code) || (scout && guns && w.category !== "scout")) continue;
        if (w.name === "Ursus Claw" && !(scout && mark === khorne)) continue;
        const restricted = w.exclusive ? mark !== undivided : w.mark !== undivided && w.mark !== mark;
        if (restricted && ((!emperor && !warlord) || (mark !== undivided && !w.exclusive))) continue;
        options.push({name:group + " · " + w.name, cost:0, max:1, group, groupMin:guns ? 1 : 0, groupMax:1,
          initial:Number(w.name === initial), equipment:true, mountChoice:true, weapon:w, model, restricted,
          limit:e => (!restricted || hasPossession(e)) && (!reaver || w.category !== "support" || e.counts[0]) ? 1 : 0});
      }
    }
    for (let model=0; model<size; model++) {
      addMount(model,"A","Left arm",scoutDefault);
      addMount(model,"A","Right arm",scout && mark === khorne ? "Death Storm" : scoutDefault);
      for (let i=1; i<=spec.carapace; i++) addMount(model,"C","Carapace " + i,"Havoc Barrage Missiles");
      for (let i=1; i<=spec.heads[index]; i++) addMount(model,"H","Head " + i);
      for (let i=1; i<=spec.tails[index]; i++) addMount(model,"T","Tail " + i);
    }
    function validate(e) {
      const messages = [];
      for (let i=0; i<size; i++) {
        const chosen = selected(e,i);
        const allowance = emperor ? 3 : warlord || (reaver && e.counts[0]) ? 1 : 0;
        if (chosen.filter(o=>o.weapon.category === "support").length > allowance)
          messages.push("Орудия поддержки — максимум " + allowance + ".");
        if ((warlord || reaver) && !chosen.some(({weapon:w})=>w.category === "scout" || (w.category === "battle" && w.range.includes("(bc)"))))
          messages.push("Выберите хотя бы одно орудие Scout или оружие ближнего боя вне хвостового крепления.");
        if (chosen.filter(o=>o.restricted).length > 1)
          messages.push("Greater Daemon Possession разрешает исключение по метке только для одного орудия.");
        if (scout && mark === khorne) {
          const guns = chosen.filter(o=>o.weapon.category === "scout");
          if (new Set(guns.map(o=>o.weapon)).size < guns.length)
            messages.push("Titan " + (i+1) + " — Feral Warhound нужны два разных орудия Scout.");
        }
      }
      return messages;
    }
    function profile(e,i) {
      const chosen = selected(e,i);
      const dc = spec.dc + (mark === nurgle ? (emperor ? 2 : 1) : 0);
      const cc = mark === khorne && emperor ? 2 : mark === tzeentch ? {Emperor:5,Warlord:3,Reaver:4,Warhound:6}[type] : spec.cc;
      const ff = mark === tzeentch && (emperor || scout) ? spec.ff-1 : spec.ff;
      const shields = spec.shields + chosen.filter(o=>o.weapon.name === "Void Head").length;
      const abilities = ["Fearless","Reinforced Armour","Walker"];
      if (emperor) abilities.push("Transport (6)");
      if (warlord) abilities.push("Thick Rear Armour");
      if (mark === nurgle) abilities.push("May not March");
      if (hasPossession(e)) abilities.push("Inspiring","Daemonic Focus","Augment Summoning (+2)");
      if (reaver && e.counts[0]) abilities.push("Leader");
      const fixed = emperor ? [["Heretek Temple","45cm","3 × AT4+/AA5+, Augment Summoning (+3), Daemonic Focus, 360° Arc"],
        ["2 × Battle Cannon","75cm","AT4+/AP4+, 360° Arc"]] : [];
      const fitted = chosen.map(({weapon:w,group}) => {
        const mount = group.split(" · ").at(-1);
        const arc = w.name === "Heretek Shrine" ? "" : mount.startsWith("Tail") ? "360° Arc" :
          mount.includes("arm") ? "Forward Arc" : "Fixed Forward Arc";
        return [w.name + " (" + mount + ")", w.range, [w.attack,w.special,arc].filter(Boolean).join(", ")];
      });
      const notes = ["<p>Damage Capacity: "+dc+" · Void Shields: "+shields+"</p>"];
      if (hasPossession(e)) notes.push("<p>Allied Greater Daemon Possession: Supreme Commander is omitted.</p>");
      return {name:unit, type:"WE", speed:(scout && mark === nurgle ? 25 : spec.speed)+"cm", armour:spec.armour+"+",cc:cc+"+",ff:ff+"+",
        weapons:[...fixed,...fitted], abilities,notes,
        source, url:url+"#page="+(scout ? 5 : 4), variantKey:JSON.stringify([unit,fitted,abilities])};
    }
    return {name, units:size+" × "+unit, cost, options, ttlMark:mark, ttlClass:type, house:true, sourceUrl:url,
      validate, composition:e=>{
        const models = Array.from({length:size}, (_,i)=>{
          const bag = {};
          for (const o of selected(e,i)) bag[o.weapon.name] = (bag[o.weapon.name] || 0)+1;
          const fitted=Roster.counted(bag);
          return (size===2 ? "Titan "+(i+1)+" · " : "") + unit + (fitted ? " ("+fitted+")" : "");
        });
        if (hasPossession(e)) models.push(possession);
        if (reaver && e.counts[0]) models.push(eye);
        return models.join(" · ");
      }, reference:e=>({initiative:"1+", units:[], profiles:Array.from({length:size},(_,i)=>profile(e,i)),rules:["ttl-loadouts"]})};
  }

  function slaaneshScout(name, cost, pairCost, cc, ff, weaponRow) {
    const profile = {name:name+" Titan",type:"WE",speed:"35cm",armour:"5+",cc,ff,
      weapons:[["2 × Battle Cannon","75cm","AP4+/AT4+, 360° Arc"],weaponRow],abilities:["Fearless","Reinforced Armour","Walker"],
      notes:["<p>Damage Capacity: 3 · Void Shields: 2</p>"],source,url:url+"#page="+(name==="Questor"?6:5)};
    return {name:profile.name+" · Slaanesh",units:"1–2 × "+profile.name,cost, options:[{name:"+ "+profile.name,cost:pairCost-cost,max:1}],
      ttlMark:slaanesh,ttlClass:name,house:true,sourceUrl:url,composition:e=>(1+e.counts[0])+" × "+profile.name,
      reference:()=>({initiative:"2+",units:[],profiles:[profile],rules:["ttl-loadouts"]})};
  }
  REFERENCE_DATA.rules["ttl-loadouts"] = {name:source, url, body:"<p>Hell-forged Weaponry (pp. 1, 3) · Formations and upgrades (p. 2) · Titan data sheets and critical hit effects (pp. 4–6).</p>"};
  for (const [slug,army] of ARMIES) {
    if (!slug.startsWith("chaos-")) continue;
    const singleGod = slug === "chaos-space-marine-emperors-children" ? slaanesh : null;
    const forms = [];
    for (const [type,spec] of Object.entries(chassis)) {
      for (const [i,mark] of marks.entries()) {
        if (!spec.variants[i] || (singleGod && mark!==undivided && mark!==singleGod)) continue;
        if (type !== "Warhound" || mark !== khorne) forms.push(titanForm(type,i,1));
        if (type === "Warhound") forms.push(titanForm(type,i,2));
      }
    }
    forms.push(slaaneshScout("Subjugator",225,400,"3+","5+",["2 × Hellclaw","(bc)","Assault Weapon, TK(D3), EA(+1)"]),
      slaaneshScout("Questor",275,500,"5+","3+",["2 × Castigator Cannon","45cm","3 × AP3+/AT5+, 360° Arc"]));
    const cult = slug.startsWith("chaos-cultist-");
    const countsAs = cult ? "Daemon Engines" : slug.endsWith("red-corsairs") ? "Chaos Navy" : "Chaos War Engines";
    for (const f of forms) f.countsAs = countsAs;
    const allowance = cult ? "На союзных титанов доступно до 1/3 очков армии. Каждая формация занимает одно место поддержки ковена своей метки. Chaos Undivided подходит любому ковену." :
      "Союзные титаны входят в общую треть очков армии, выделенную на союзников.";
    army.sections.push({name:sectionName,house:true,sourceUrl:url,forms,note:source+" · "+allowance});
    const hostValidate = army.validate;
    army.validate = (roster,army) => {
      const messages = hostValidate(roster,army);
      const allies = roster.entries.filter(e=>e.form.ttlMark);
      if (allies.filter(e=>e.form.ttlClass==="Emperor").length>1)
        messages.push("Carrion Lord Class — максимум один Chaos Emperor Titan на армию.");
      const aligned = new Set(allies.map(e=>e.form.ttlMark));
      for (const [a,b] of [[khorne,slaanesh],[nurgle,tzeentch]])
        if (aligned.has(a) && aligned.has(b)) messages.push("Eternal Animosity — "+a+" / "+b+" (Traitor Titan Legions).");
      if (cult && allies.reduce((sum,e)=>sum+e.total,0)*3>roster.budget)
        messages.push("Traitor Titan Legions — максимум 1/3 лимита очков армии.");
      return messages;
    };
  }
})();
