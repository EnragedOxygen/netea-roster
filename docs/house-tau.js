"use strict";

(() => {
  const {army,formation,option,picks,count,section,slots,cap,unique}=HouseLists;
  const key="viorla-tau", core="Vior’la Core Formations", support="Vior’la Support Formations", air="Air Caste Formations";
  const fw="Fire Warrior Breachers",crisis="Vior’la XV8 Crisis Battlesuit",shasel="Shas’el Commander",shaso="Shas’o Supreme Commander";
  const broad="XV88 Broadside Battlesuit", stealth="XV15 Stealth Battlesuit", ghost="XV95 Ghostkeel Battlesuit";
  const heavy=["XV104 Riptide Battlesuit","XV107 R‘varna Battlesuit","XV109 Y‘vahra Battlesuit"];
  const drones=()=>option("2 Gun Drones",25,4,{"Gun Drones":2},{upgrade:true});
  const up=(name,cost,parts,max=4,extra={})=>option(name,cost,max,parts,{upgrade:true,...extra});
  function form(name,base,cost,opts=[],extra={}) {
    return formation(key,name,base,cost,opts,{initiative:"2+",...extra,validate:e=>{
      const upgrades=e.form.options.reduce((n,o,i)=>n+(o.upgrade?(o.bundle?Number(e.counts[i]>0):e.counts[i]):0),0);
      return upgrades>4?["Up to four upgrades may be taken per formation."]:[];
    }});
  }
  const fire=form("Fire Warrior Breacher Cadre",{[fw]:8},225,[
    option("6 Fire Warriors and 3 Devilfish",0,1,{[fw]:-2,Devilfish:3}),
    up("Bonded Team",25,{"Bonded Team":1},1,{note:"Formation counts as having an additional leader and removes one additional blast marker when rallying or regrouping, this ability is not tied to any one unit in the formation"}),
    up("Fireblade",50,{Fireblade:1}),up(shaso,100,{[shaso]:1},1),up("Ethereal",50,{Ethereal:1},1),
    up("3 XV88 Broadsides",150,{[broad]:3}),drones(),up("2 Fire Warriors",50,{[fw]:2}),
    up("2 Fire Warriors and 1 Devilfish",75,{[fw]:2,Devilfish:1}),
    up("Skyray Missile Defence Gunship",100,{"Skyray Missile Defence Gunship":1}),
    up("2 Pathfinders",75,{Pathfinders:2}),up("2 Pathfinders and 1 Devilfish",100,{Pathfinders:2,Devilfish:1})]);
  const troopers=form("Pathfinders",{Pathfinders:4,Devilfish:2},200,[drones()]);
  const suits=form("Vior’la XV8 Crisis Suit Formation",{[crisis]:6,[shasel]:1},325,[
    up("1 XV8 Crisis Suit",50,{[crisis]:1}),up("2 XV8 Crisis Suits",75,{[crisis]:2}),drones()],{initiative:"1+"});
  const battlesuits=form("Heavy Battlesuit formation",{[shasel]:1},350,[
    ...picks("Heavy Battlesuits",heavy,3),...heavy.map(n=>up("Additional "+n,100,{[n]:1}))],{initiative:"1+",units:"1 Shas’el and any 3 XV104, XV107 or XV109 battlesuits"});
  const supremacy=form("KV139 Supremacy formation",{"KX139 Supremacy Suit":1},225,
    picks("Primary weapon",["Heavy Rail Cannon","Nexus Missile Array","Pulse Ordnance Multi Driver"],1).map(o=>({...o,equipment:true})));
  const caste=[["Razorshark Squadron","Razorshark Fighter",3,200],["Sunshark Squadron","Sunshark Bomber",2,200],
    ["Vior’la Assault Orca","Vior‘la Orca Dropship",1,150],["Spacecraft","Protector II Class Cruiser",1,225],["Manta Dropship","Manta",1,600]];
  army(key,[section(core,[fire,troopers,suits]),section(support,[battlesuits,form("KV128 Stormsurge formation",{"KX128 Stormsurge Battlesuit":2},250),
    supremacy,form("XV88 Broadside",{[broad]:6},300,[drones()]),form("Stealth Group",{[stealth]:6},225,[up("XV95 Ghostkeel",25,{[stealth]:-1,[ghost]:1},3,{bundle:true})])]),
    section(air,caste.map(([name,unit,q,cost])=>form(name,{[unit]:q},cost,[],{initiative:unit==="Manta"?"1+":"2+"})))],
    r=>[...slots(r,core,support,2),...cap(r,[air],3),...unique(r,[shaso]),...unique(r,["Ethereal"])]);
})();
