"use strict";

(() => {
  const {army,formation,option,picks,count,groupCount,partsOf,section,slots,cap,unique,bulk}=HouseLists;
  const key="house-raven", knight="Knight Banners", support="Support Banners", levy="Support Levy";
  const knights=HOUSE_SOURCES[key].tables[3].slice(2).filter(row=>["Armiger","Questoris","Cerastus","Acastus"].includes(row[1]))
    .map(([n,type,price])=>({name:(type==="Armiger"?"Armiger ":"Knight ")+(n==="Atropos"?"Atrapos":n),type,price:parseInt(price,10)}));
  const models=(group,list,min,max,prefix="")=>picks(group,list.map(k=>k.name),min,max,list.map(k=>k.price),0,prefix);
  function banner(name,type,n){
    const base=knights.filter(k=>k.type===type), armigers=knights.filter(k=>k.type==="Armiger");
    const opts=models("Banner",base,n,n);
    if(type==="Armiger") opts.push(...models("Additional Armigers",armigers,0,n,"Additional "),option("Noble",25));
    else opts.push(...models("Additional Knights",knights.filter(k=>k.type!=="Armiger"),0,n,"Additional "),
      ...models("Armigers",armigers,0,2*n),...picks("Commander",["Baron","Noble"],0,1,[75,25]));
    return formation(key,name,{},0,opts,{units:n+" "+type+" Knights",initiative:"2+",
      validate:e=>groupCount(e,"Armigers")>n+groupCount(e,"Additional Knights")?["Armigers cannot outnumber the Knights in this banner."]:[]});
  }
  const form=(name,base,cost,opts=[],extra={})=>formation(key,name,base,cost,opts,{initiative:"2+",...extra});
  const guns=["Rapier","Thudd Gun","Mole Mortar"], turrets=["Hyperios Platform","Tarantula Platform"];
  army(key,[section(knight,[banner("Questoris Knight Banner","Questoris",3),banner("Cerastus Knight Banner","Cerastus",2)]),
    section(support,[banner("Knight Armiger Banner","Armiger",3),banner("Acastus Knight Banner","Acastus",1)]),
    section(levy,[form("Gun platform battery",{},125,picks("Guns",guns,4),{units:"4 Rapier, Thudd Gun or Mole Mortar units"}),
      form("Turret Emplacement",{},75,picks("Turrets",turrets,4),{units:"4 Hyperios or Tarantula platforms"}),
      form("Tech-thrall Covenant",{"Tech-Priest Auxilia":1,"Tech Thralls":5},100,[...bulk("Guns",guns,4,25,4,75),option("Archmagos Prime",75),option("5 Tech-thralls",75,1,{"Tech Thralls":5})]),
      form("Thallax Cohort",{Thallax:4},150),form("Myrmidon Host",{},165,[...picks("Myrmidons",["Myrmidon Secutors","Myrmidon Destructors"],4),option("Archmagos Prime",75)],{units:"4 Myrmidon Secutor or Destructor units"}),
      form("Ursarax Cohort",{Ursarax:4},150),form("Orbital Support",{"Ark Mechanicus Battleship":1},200,[],{max:1})]),
    section("Fortifications",[form("Drop Keep",{"Drop Keep":1},75,[],{max:1,initiative:"—"})])],
    r=>[...slots(r,knight,support,1),...slots(r,knight,levy,1),...unique(r,["Baron"]),...cap(r,["Imperial Navy Aircraft","Titan Legion Battlegroups"],4),
      ...(r.entries.some(e=>e.name==="Drop Keep")&&!r.entries.some(e=>e.name==="Orbital Support")?["A Drop Keep requires Orbital Support."]:[])]);

  const guard="armoury-world", companies="Companies", supports="Support Formations";
  const tanks=["Leman Russ","Leman Russ Exterminator","Leman Russ Demolisher","Leman Russ Annihilator","Leman Russ Executioner","Leman Russ Vanquisher"];
  const tankCosts=[10,0,10,0,20,35], giants=["Baneblade","Hellhammer","Stormhammer","Shadowsword","Stormsword","Stormblade"];
  const crew=["Commander","Infantry","Storm Troopers","Infantry with Flamers","Rapier","Thudd Gun","Mole Mortar","Tarantula Platform","Hyperios Platform","Charonite Ogryns","Cyclops"];
  const transports={"Termite":[2,15],"Arvus Lighter":[2,20],"Dracosan (Demolisher)":[2,75],"Dracosan (Twin Lascannon)":[4,75]};
  function seats(e) {
    const bag={...e.form.base};
    e.form.options.forEach((o,i)=>{for(const [n,q] of Object.entries(o.parts)) bag[n]=(bag[n]||0)+q*e.counts[i];});
    return crew.reduce((s,n)=>s+(bag[n]||0)*(["Charonite Ogryns","Cyclops"].includes(n)?2:1),0);
  }
  function guardForm(name,base,cost,opts=[],extra={}) {
    return formation(guard,name,base,cost,[...opts,option("Commissar",0)],{initiative:"2+",...extra});
  }
  function company(name,base,cost,opts=[],units) {
    const more=picks("Tank Squadron",tanks,0,2,tankCosts,0,"Squadron · ").map(o=>({...o,upgrade:"Tank Squadron",
      note:"90 points for two tanks, plus variant costs."}));
    for (const [n,[capacity,price]] of Object.entries(transports)) {
      more.push(option(n,price,1,{}, {group:"Transport",upgrade:"Transport",price:(q,e)=>q*Math.ceil(seats(e)/capacity)*price}));
    }
    for (const n of ["Rapier","Thudd Gun","Mole Mortar","Tarantula Platform","Hyperios Platform","Cyclops","Charonite Ogryns"])
      more.push(option(n,25,4,{[n]:1},{upgrade:n,price:q=>q===4?75:q*25}));
    more.push(option("2 Infantry with Flamers",25,2,{"Infantry with Flamers":2},{upgrade:"Infantry with Flamers"}),
      option("Supreme Commander",75,1,{"Supreme Commander":1},{upgrade:"Supreme Commander"}));
    return guardForm(name,base,cost,[...opts,...more],{...(units?{units}:{}),
      adjust:(bag,e)=>{for(const [n,[capacity]] of Object.entries(transports)) if(count(e,n)){
        bag[n.startsWith("Dracosan")?"Dracosan":n]=Math.ceil(seats(e)/capacity);
        if(n.startsWith("Dracosan"))bag[n.slice(10,-1)]=bag.Dracosan;
      }},
      costFn:(e,r)=>cost+e.form.options.reduce((s,o,i)=>s+Roster.optionCost(o,e.counts[i],e,r),0)+(groupCount(e,"Tank Squadron")?90:0),
      validate:e=>{
        const messages=[];
        const selected=new Set(e.form.options.filter((o,i)=>o.upgrade&&e.counts[i]).map(o=>o.upgrade));
        if(selected.size>3)messages.push("Up to three different company upgrades may be taken.");
        if(groupCount(e,"Tank Squadron")===1) messages.push("A Tank Squadron upgrade must include exactly two Leman Russ variants.");
        if(selected.has("Transport") && (!seats(e) || Object.entries(partsOf(e)).some(([n,q])=>q>0 && (tanks.includes(n)||giants.includes(n)||n==="Basilisk"))))
          messages.push("Transport must be able to carry the entire formation.");
        return messages;
      }});
  }
  const tankPicks=n=>picks("Leman Russ variants",tanks,n,n,tankCosts,1);
  const variants=["Malcador","Malcador Vanquisher","Malcador Annihilator","Malcador Infernus","Valdor"];
  army(guard,[section(companies,[company("Artillery Company",{Basilisk:8},530),company("Super-heavy Tank Company",{},500,picks("Super-heavy tanks",giants,3),"Any 3 super-heavy tanks"),
    company("Tank Company",{},340,tankPicks(8),"Any 8 Leman Russ variants"),company("Infantry Company",{Commander:1,Infantry:8},125),
    company("Storm Troopers Company",{"Storm Troopers":8},180)]),
    section(supports,[guardForm("Tank Platoon",{},180,tankPicks(4),{units:"Any 4 Leman Russ variants"}),guardForm("Basilisk Battery",{Basilisk:4},310),
      guardForm("Assault Gun Battery",{Medusa:4},230),guardForm("Super-heavy Tank Platoon",{},200,picks("Super-heavy tank",giants,1),{units:"Any 1 super-heavy tank"}),
      guardForm("Heavy Sentinel Patrol",{"Aethon Heavy Sentinel":4},150),guardForm("Charonite Ogryn Platoon",{"Charonite Ogryns":4,Dracosan:2,"Twin Lascannon":2},225),
      guardForm("Malcador Tank Platoon",{},340,picks("Malcador variants",variants,4,4,[40,40,10,0,10],3),{units:"Any 4 Malcador / Valdor units"}),
      guardForm("Storm Troopers Platoon",{"Storm Troopers":4,"Arvus Lighter":2},120)]),
    section("Titan Legion Battlegroups",HOUSE_SOURCES[guard].tables.at(-1).filter(row=>row[0]!==row[1]).map(([n,u,c])=>
      formation(guard,n,{[(n==="Warhound Pack"?"Warhound":n)+" Class Titan"]:n==="Warhound Pack"?2:1},parseInt(c,10),[],{units:u})))],
    r=>{
      const messages=[...slots(r,companies,supports,2),...unique(r,["Supreme Commander"]),...cap(r,["Titan Legion Battlegroups","Imperial Navy Aircraft"],3)];
      const commissars=r.entries.filter(e=>count(e,"Commissar"));
      if(commissars.length>Math.ceil(r.budget/500))messages.push("One Commissar is allowed per 500 points or part thereof.");
      if(commissars.length&&r.entries.some(e=>count(e,"Supreme Commander")&&!count(e,"Commissar")))messages.push("The first Commissar must join the Supreme Commander.");
      for(const e of r.entries.filter(e=>[companies,supports].includes(e.section))){
        const bag=partsOf(e),total=tanks.reduce((s,n)=>s+(bag[n]||0),0),rare=(bag[tanks[4]]||0)+(bag[tanks[5]]||0);
        if(rare>Math.floor(total/4))messages.push(e.name+" — one in four Leman Russ variants may be rare.");
      }
      return messages;
    });
})();
