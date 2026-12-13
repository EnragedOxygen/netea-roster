"use strict";

(() => {
  const {formation,option,picks,section,url,ruleSets,profileSets}=HouseLists;
  const navy="navy-expansion", titans="titan-expansion", legion="adeptus-mechanicus-titan-legion";
  REFERENCE_DATA.rules["house-titan-availability"]={name:"Titan availability",url:"https://drive.google.com/open?id=1OOo5MZ3fwBhy8X9N22kxdJ0fBZHSenmW",
    body:"<p>Any Imperium army is allowed to use any titans from the latest version of Legio Gryphonicus army list with any weapon options and upgrades.</p><p>Any Chaos army is allowed to use any titans from the latest version of Traitor Titan Legions army list with any weapon options and upgrades. Armies aligned to a single chaos god can only use titans with that god’s mark or chaos undivided mark.</p><p>A titan can never be a supreme commander of a non-titan army. Any titan taken this way counts towards the allies limit.</p>"};
  const arms=["Hellstrike Missiles","Skystrike Missiles","Wing Bombs"];
  const ordnance="house-imperial-navy-ordnance";
  REFERENCE_DATA.rules[ordnance]={name:"Imperial Navy aircraft upgrades", url:url(navy),
    body:"<p>Any formation can purchase one type of the upgrade. All planes in formation must purchase the upgrade.</p><p>Hellstrike Missiles (30cm) — AT4+, FxF — +25 points per plane</p><p>Skystrike Missiles (30cm) — AT5+/AA4+, FxF — +25 points per plane</p><p>Wing Bombs (15cm) — 1BP, FxF — +25 points per plane</p>"};
  function navalForms(countsAs) {
    return HOUSE_SOURCES[navy].tables[0].map(([name,units,price])=>{
      const [,number,plural]=units.match(/^(One|Two|Three) (.+)$/);
      const n={One:1,Two:2,Three:3}[number], member=n===1?plural:plural.replace(/s$/,"");
      const opts=arms.map(w=>option(w,25*n,1,{[w]:n},{group:"Aircraft upgrade"}));
      return formation(navy,name,{[member]:n},parseInt(price,10),opts,{countsAs,units,extraRules:[ordnance],initiative:"2+"});
    });
  }
  const fleet=ARMIES.get(legion), battle=fleet.sections[0], scouts=fleet.sections[1];
  const originals=[...battle.forms,...scouts.forms];
  const nativeResolve=referenceResolvers.get(legion);
  const nativeProfiles=new Map(REFERENCE_DATA.armies[legion].profiles.map(i=>{const p=REFERENCE_DATA.profiles[i];return [p.name,p];}));
  const scoutGuns=[["Graviton Eradicator",25],["Conversion Beam Dissolutor",25],["Ursus Claw",0],["Natrix Shock Lance",0],
    ["Incisor-pattern Melta Lance",25],["Volkite Eradicator",25],["Apocalypse Missile Launcher",25]];
  const battleGuns=[["Conversion Beam Extirpator",50],["Graviton Ruinator",50],["Volkite Destructor",50]];
  function nativeCards(e,sourceSection){
    const data=nativeResolve({...e,section:sourceSection,counts:e.counts.map((q,i)=>e.form.options[i].house?0:q)});
    const usesWeapons=e.form.options.some((o,i)=>o.house&&e.counts[i]);
    return {...data,units:[],profiles:data.units.map(n=>nativeProfiles.get(n)).filter(Boolean),
      rules:usesWeapons?ruleSets[titans]:[]};
  }
  for(const f of originals) {
    const groups=new Map(f.options.filter(o=>o.weapon).map(o=>[o.group,o.groupMax]));
    const isBattle=battle.forms.includes(f);
    for(const [mount,qty] of groups) {
      const additions=[...scoutGuns,...(isBattle?battleGuns:[]),...(f.name==="Warlord"?[["Arioch Power Claw",25]]:[])];
      for(const [name,cost] of additions) {
        if(f.options.some(o=>o.group===mount&&o.weapon===name))continue;
        f.options.push(option(mount+" · "+name,cost,qty,{}, {weapon:name,group:mount,groupMin:qty,groupMax:qty,house:true,sourceUrl:url(titans)}));
      }
    }
    f.reference=e=>nativeCards(e,isBattle?battle.name:scouts.name);
  }

  function mounts(group,names,qty) {
    return picks(group,names.map(x=>x[0]),qty,qty,names.map(x=>x[1]),0,group+" · ").map((o,i)=>({...o,weapon:names[i][0]}));
  }
  function newTitans(allied) {
    const regular=battle.forms.find(f=>f.name==="Reaver"),warhound=scouts.forms.find(f=>f.name==="Warhound");
    const weapons=(f,g)=>f.options.filter(o=>o.group===g).map(o=>[o.name.split(" · ").at(-1),o.cost]);
    const heavyArms=weapons(regular,"Руки"),carapace=weapons(regular,"Карапас"),lightArms=weapons(warhound,"Руки");
    return HOUSE_SOURCES[titans].tables[0].map(([title,units,price],index)=>{
      const name=title.replace(/^0-1 /,""), profile=[...profileSets[titans].keys()][index];
      const opts=[];
      if(index===0) opts.push(...mounts("Spine",[["Volcano Cannon",50],["Neutron Laser",50],["Conversion Beam Dissolutor",25]],1));
      if(index===1) opts.push(...mounts("Arms",heavyArms,2),...mounts("Spine",[["Quake Cannon",75],["Volcano Cannon",50]],1));
      if(index===2) opts.push(...mounts("Arms",[...heavyArms,["Arioch Power Claw",25]],1),...mounts("Carapace",carapace,2));
      if(index>=3) opts.push(...mounts("Arms",lightArms,2));
      if(index>0)opts.push(option("Carapace Multilasers",50),option("Sacred Icon",50));
      if(!allied&&index>0&&index!==2)opts.push(option("Legate",50));
      opts.push(option("Veteran Princeps",25));
      const f=formation(titans,name,{[profile]:1},Number(price),opts,{units:"1 "+profile+" · "+units,
        ...(index===2?{max:1}:{}),initiative:"1+",extraRules:ruleSets[titans]});
      const baseReference=f.reference;
      f.reference=(e,r)=>{
        const cards=baseReference(e,r);
        for(const [i,o] of opts.entries()){
          const card=nativeProfiles.get(o.weapon || o.name);
          if(e.counts[i] && card && !cards.profiles.includes(card))cards.profiles.push(card);
        }
        return cards;
      };
      // Legio Gryphonicus charges a single-weapon surcharge on its configurable mounts.
      f.costFn=e=>f.cost+opts.reduce((s,o,i)=>s+o.cost*e.counts[i],0)+
        (new Set(opts.filter((o,i)=>o.weapon&&e.counts[i]).map(o=>o.weapon)).size===1?25:0);
      return f;
    });
  }
  function alliedNative(original) {
    const opts=original.options.filter(o=>o.name!=="Legate");
    const sourceSection=battle.forms.includes(original)?battle.name:scouts.name;
    return {...original,options:opts,house:true,sourceUrl:ARMY_INDEX[legion].url,
      composition:e=>fleet.composition({...e,section:sourceSection}),
      reference:e=>nativeCards(e,sourceSection),costFn:(e,r)=>{
        const total=original.cost+opts.reduce((s,o,i)=>s+Roster.optionCost(o,e.counts[i],e,r),0);
        const types=new Set(opts.filter((o,i)=>o.weapon&&e.counts[i]).map(o=>o.weapon));
        return total+(types.size===1?25:0);
      }};
  }
  function addSection(a,name,forms,countsAs,source) {
    for(const f of forms)f.countsAs=countsAs;
    a.sections.push({...section(name,forms),house:true,sourceUrl:source});
  }
  for (const [slug,a] of ARMIES) {
    const title=ARMY_INDEX[slug].title;
    if(/^(Space Marine|Imperial Guard|Inquisition|Adeptus Mechanicus|Chaos Cultist|Chaos Space Marine) – /.test(title))
      REFERENCE_DATA.armies[slug].houseRules=["house-titan-availability"];
    if(!/^(Space Marine|Imperial Guard|Inquisition|Adeptus Mechanicus) – /.test(title))continue;
    const naval=a.sections.find(s=>s.name.includes("Imperial Navy"));
    const navyCounts=naval?.name || (slug===legion?"Support Formations":["house-house-raven","house-armoury-world"].includes(slug)?"Imperial Navy Aircraft":null);
    if(navyCounts)addSection(a,"Imperial Navy expansion",navalForms(navyCounts),navyCounts,url(navy));
    if(slug===legion) {
      const [scout,...heavy]=newTitans(false);
      addSection(a,"Titan Legion expansion · Battle Titans",heavy,battle.name,url(titans));
      addSection(a,"Titan Legion expansion · Scout Titans",[scout],scouts.name,url(titans));
    } else {
      const countsAs=a.sections.find(s=>s.name.includes("Titan Legion Battlegroups"))?.name ||
        (slug==="adeptus-mechanicus-skitarii-legion"?"Mechanicus Allies":slug==="adeptus-mechanicus-knight-world"?"Imperial Navy Aircraft":"Titan Legion Battlegroups");
      addSection(a,"Legio Gryphonicus · Allied Titans",originals.map(alliedNative),countsAs,ARMY_INDEX[legion].url);
      addSection(a,"Titan Legion expansion · Allied Titans",newTitans(true),countsAs,url(titans));
    }
  }
})();
