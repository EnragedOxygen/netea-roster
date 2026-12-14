"use strict";

(() => {
  const {army,formation,option,picks,count,partsOf,section,cap,unique,bulk}=HouseLists;
  const speeders=["Land Speeder (Melta config)","Land Speeder (Plasma config)"];
  const predators=["Predator Destructor","Predator Annihilator"];
  const dreadnames=["Dreadnought","Deredeo Dreadnought","Leviathan Dreadnought","Saturnine Dreadnought"];
  const variants={
    "Land Speeder":speeders, Predator:predators, Sicaran:["Sicaran","Sicaran Omega","Sicaran Arcus","Sicaran Punisher"],
    Kratos:["Kratos (Battlecannon config)","Kratos (Melta blastgun config)"],
    "Sabre Squadron":["Sabre (Autocannon variant)","Sabre (Neutron Blaster variant)"]
  };
  const names={"Land Raider":"Land Raider Explorator","Scimitar Jetbike":"Scimitar Jetbike","Araknae Battery":"Araknae Weapons Platform",
    Javelin:"Javelin Attack Speeder",Cerberus:"Cerberus Tank Destroyer",Typhon:"Typhon Siege Tank","Saturnine Terminators":"Saturnine Terminator",
    "Storm Eagle Gunship":"Storm Eagle","Fire Raptor Gunship":"Fire Raptor",Warhound:"Warhound Class Titan","Warhound Pack":"Warhound Class Titan",
    Reaver:"Reaver Class Titan",Warlord:"Warlord Class Titan"};
  const numbers={One:1,Two:2,Three:3,Four:4};
  function upgrades(key,label) {
    switch(label) {
      case "Commander": return picks("Commander",["Command squad","Supreme Commander"],0,1,[50,100]);
      case "Dreadnoughts": return [option("Additional Dreadnought",50,2,{Dreadnought:1})];
      case "Land Raiders": return [option("Additional Land Raider",50,4,{[raider(key)]:1})];
      case "Vindicators": return bulk("Vindicators",["Vindicator"],2,50,2,75);
      case "Land Speeders": return bulk("Land Speeders",speeders,key==="vanguard-company"?4:2,50,2,75).map(o=>
        key==="heavy-assault-company"?{...o,sourceArmy:"house-relic-detachment",note:"Relic Detachment 1.13 · 50 points each, 75 points per pair",sourceUrl:HouseLists.url("relic-detachment")}:o);
      case "Bikes": return bulk("Bikes",["Bike"],4,50,2,75);
      case "Predators": return picks("Predators",predators,0,3,[50,50],0,"Additional ");
      case "Tarantula Battery": return bulk(label,["Tarantula Platform","Hyperios Platform"],4,25,4,75);
      case "Support Battery": return bulk(label,["Rapier","Thudd Gun"],4,25,4,75);
      case "Veterans": case "Veteran": return [option("2 Veterans",75,1,{Veteran:2})];
      case "Devastators": case "Devastator": return [option("2 Devastators",75,1,{Devastator:2})];
      case "": case "None": return [];
      default: throw new Error("Unknown detachment upgrade: "+label);
    }
  }
  function raider(key) {
    return key==="relic-tank-company"?"Land Raider Proteus Explorator":"Land Raider Explorator";
  }
  function marine(key,row) {
    const [label,units,allowed,price]=row, name=label.replace(/^0[–-]1 /,"");
    const q=Number(units.split(" ")[0]) || numbers[units.split(" ")[0]] || 1;
    const base={}, options=[];
    // The group's ruling fills the empty Tactical cost cell in Vanguard Company 1.0.
    let cost=price ? parseInt(price,10) : 175;
    if (name==="Dreadnought talon") {
      const first=key==="relic-detachment"?1:0;
      options.push(...picks("Dreadnought talon",dreadnames.slice(first),4,4,[50,75,100,125].slice(first)));
      cost=0;
      base["Drop pod"]=1;
    } else if (variants[name]) options.push(...picks(name+" loadout",variants[name],q));
    else base[name==="Land Raider"?raider(key):names[name] || name]=q;
    if (name==="Strike Cruiser") options.push(option("Battle Barge",150,1,{"Strike Cruiser":-1,"Battle Barge":1}));
    else for (const up of allowed.split(",").map(x=>x.trim())) options.push(...upgrades(key,up));
    const transport=units.includes("plus transport") && name!=="Dreadnought talon";
    if (transport) for (const n of ["On foot","Drop pods","Termites"]) options.push(option(n,0,1,{}, {group:"Deployment"}));
    function passengers(bag) {
      const eligible=["Tactical","Devastator","Veteran","Rapier","Thudd Gun","Tarantula Platform","Hyperios Platform"];
      return Math.max(0,eligible.reduce((n,k)=>n+(bag[k]||0),0)-(bag[raider(key)]||0));
    }
    const form=formation(key,name,base,cost,options,{units,
      adjust:(bag,e)=>{
        if (!transport || count(e,"On foot")) return;
        if (count(e,"Drop pods")) bag["Drop pod"]=1;
        else bag[count(e,"Termites")?"Termite":"Rhino"]=Math.ceil(passengers(bag)/2);
      },
      validate:(e,r)=>{
        if (!(count(e,"Drop pods")||count(e,"Termites")||name==="Dreadnought talon")) return [];
        const messages=[];
        if (!r.entries.some(x=>x.name==="Strike Cruiser")) messages.push("Planetfall requires a Strike Cruiser or Battle Barge.");
        const bag=partsOf(e);
        if (count(e,"Drop pods") && [raider(key),"Vindicator",...predators,...speeders].some(n=>bag[n]>0)) messages.push("Every unit must be eligible to deploy in a Drop pod.");
        return messages;
      }});
    if (key==="vanguard-company" && name==="Tactical") form.note="Цена группы: 175 очков. В исходной таблице цена не указана.";
    if (label!==name) form.max=1;
    return form;
  }
  for(const key of ["heavy-assault-company","relic-detachment","relic-tank-company","vanguard-company"]) {
    const tables=HOUSE_SOURCES[key].tables;
    const sections=[];
    for (const table of tables) {
      const title=table[0][0];
      if (title.startsWith("Space Marine Upgrades")) continue;
      const allies=title==="Reaver" || title.startsWith("Titan Legion");
      const aircraft=title==="Space Marine Aircraft";
      const heading=allies?"Titan Legion Battlegroups":title.split(" (")[0];
      const rows=table.filter(row=>row[0]!==row[1] && row[0]!=="Formation");
      sections.push(section(heading,rows.map(row=>marine(key,allies||aircraft?[row[0],row[1],"",row[2]]:row))));
    }
    army(key,sections,r=>[...cap(r,["Space Marine Relic Detachments"],3),
      ...cap(r,["Titan Legion Battlegroups","Space Marine Aircraft"],3),...unique(r,["Command squad","Supreme Commander"])]);
  }
})();
