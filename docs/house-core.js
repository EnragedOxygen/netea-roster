"use strict";

const HouseLists = (() => {
  const sources = {
    "house-raven":["Adeptus Mechanicus – House Raven","1.23","1VO4owY5yMAFlpmdtRlGU0gYgHcTPuIc9"],
    "armoury-world":["Imperial Guard – Armoury World Regiment","1.11","1lHTZfjIu4xtes47EzG-GTTt2BCrTvh8m"],
    "heavy-assault-company":["Space Marine – Heavy Assault Company","1.04","1XbKlWPoM60RQpfxTJGvhXSd9FDYgDpRi"],
    "relic-detachment":["Space Marine – Relic Detachment","1.13","1Y9smAS49-s1ZqL3qxmLMMvaD4xCwQ851"],
    "relic-tank-company":["Space Marine – Relic Tank Company","1.0","15fq80LuMM6qK9aB4UZw5_NH6qWPF6rri"],
    "vanguard-company":["Space Marine – Vanguard Company","1.0","1baJbHxp19QOgDCD8iJ5Mbxy-pBhOGdCS"],
    "viorla-tau":["Tau – Vior’la","2.5.1 (PDF: V.5.1)","https://www.tacticalwargames.net/taccmd/viewtopic.php?f=23&t=33834"],
    "navy-expansion":["Imperial Navy expansion","1.03","1n_nrprXX7gXKEU4FUPIZZOvXE8OqVFTC"],
    "titan-expansion":["Titan Legion expansion","1.09","1K72WYyfwecd6dRPF_fMWEq7O_vFQAfs8"]
  };
  const url = key => sources[key][2].startsWith("https:") ? sources[key][2] : "https://drive.google.com/open?id="+sources[key][2];
  const escape = s => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const paragraphs = lines => lines.map(line=>"<p>"+escape(line)+"</p>").join("");
  const profileSets = {}, ruleSets = {};
  for (const [key, source] of Object.entries(HOUSE_SOURCES)) {
    const profiles = profileSets[key] = new Map();
    for (const [name,[type,speed,armour,cc,ff,lines]] of Object.entries(source.profiles)) {
      profiles.set(name,{name,type,speed,armour,cc,ff,weapons:[],abilities:[],notes:[paragraphs(lines)],source:sources[key][0],url:url(key)});
    }
    ruleSets[key] = Object.entries(source.rules).map(([name,lines],i) => {
      const id = "house-"+key+"-"+i;
      REFERENCE_DATA.rules[id] = {name,body:paragraphs(lines),url:url(key)};
      return id;
    });
  }
  // Heavy Assault allows these speeders but omits their profiles. The group uses Relic Detachment for this upgrade.
  for (const name of ["Land Speeder (Melta config)","Land Speeder (Plasma config)"])
    profileSets["heavy-assault-company"].set(name,profileSets["relic-detachment"].get(name));
  const option = (name,cost=0,max=1,parts={[name]:1},extra={}) => ({name,cost,max,parts,...extra});
  // A fixed-size group starts with a playable loadout. Points for its models can be included in the formation or priced individually.
  function picks(group, names, min, max=min, prices=[], initial=0, prefix="") {
    return names.map((name,i)=>option(prefix+name,prices[i] || 0,max,{[name]:1},{group,groupMin:min,groupMax:max,initial:i===initial?min:0}));
  }
  const count = (e,name) => e.counts[Roster.options(e.form).findIndex(o=>o.name===name)] || 0;
  const groupCount = (e,name) => e.form.options.reduce((n,o,i)=>n+(o.group===name?e.counts[i]:0),0);
  const numberOf = (r,section) => r.entries.filter(e=>e.section===section).length;
  function partsOf(e) {
    const bag = {...e.form.base};
    for (const [i,o] of e.form.options.entries()) {
      if (!e.counts[i]) continue;
      for (const [n,q] of Object.entries(o.parts || {})) bag[n]=(bag[n] || 0)+q*e.counts[i];
    }
    if (e.form.adjust) e.form.adjust(bag,e);
    return bag;
  }
  function formation(key,name,base,cost,options=[],extra={}) {
    const f={name,base,cost,options,units:Roster.counted(base),sourceUrl:url(key),...extra};
    f.composition = e=>Roster.counted(partsOf(e)) || I18n.t("Состав не выбран");
    f.reference = (e,r)=>{
      const bag=partsOf(e), profiles=profileSets[key];
      const selected=Object.keys(bag).filter(n=>bag[n]>0 && profiles.has(n)).map(n=>profiles.get(n));
      const initiative=typeof f.initiative==="function"?f.initiative(e,r):f.initiative || "1+";
      return {initiative,units:[],profiles:selected,rules:f.extraRules || []};
    };
    return f;
  }
  function army(key,sections,validate) {
    const slug="house-"+key, [title,date]=sources[key], source=HOUSE_SOURCES[key];
    // Retain the original slugs so saved rosters and published links still resolve.
    const stage = key==="relic-detachment" ? "Experimental" : "Developmental";
    ARMY_INDEX[slug]={title,date,url:url(key),stage};
    registerArmy(slug,{sections,validate});
    registerReferenceResolver(slug,(e,r)=>e.form.reference(e,r),e=>e.form.composition(e));
    REFERENCE_DATA.armies[slug]={strategy:Number(source.initiative.match(/strategy rating of (\d+)/i)[1]),
      initiativeText:paragraphs([source.initiative]),profiles:[],rules:ruleSets[key],ruleIntro:"",pdf:url(key)};
  }
  const section=(name,forms,note="")=>({name,forms,note});
  function cap(r,names,divisor) {
    return r.entries.filter(e=>names.includes(e.section)).reduce((n,e)=>n+e.total,0)*divisor>r.budget
      ? [names.join(" / ")+" — maximum 1/"+divisor+" of the army points limit."] : [];
  }
  function unique(r,names) {
    return r.entries.reduce((n,e)=>n+names.reduce((s,name)=>s+count(e,name),0),0)>1 ? [names.join(" / ")+" — maximum one per army."] : [];
  }
  function slots(r,core,support,n) {
    return numberOf(r,support)>numberOf(r,core)*n ? [support+" — up to "+n+" per "+core+" formation."] : [];
  }
  // Apply the shared discount once, including purchases split between eligible unit variants.
  function bulk(group,names,max,each,bundle,bundleCost) {
    return picks(group,names,0,max,names.map(()=>each),0,"Additional ").map((o,index)=>({...o,price:(q,e)=>{
      const before=e.form.options.filter(x=>x.group===group).slice(0,index).reduce((s,x)=>s+count(e,x.name),0);
      return q*each-(Math.floor((before+q)/bundle)-Math.floor(before/bundle))*(bundle*each-bundleCost);
    }}));
  }
  return {army,formation,option,picks,count,groupCount,numberOf,partsOf,section,cap,unique,slots,bulk,url,ruleSets,profileSets};
})();
