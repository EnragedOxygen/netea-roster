"use strict";

// Each block follows the formation, upgrade and support tables of one dated source.
// Unit deltas are applied before composition, validation and reference lookup.
(() => {
  let army, section, rating, source, amend;
  const parts = spec => {
    const out = {};
    for (const token of spec.split(",").filter(Boolean)) {
      const [,n,name] = token.trim().match(/^(?:(-?\d+) )?(.+)$/);
      out[name]=(out[name]||0)+Number(n||1);
    }
    return out;
  };
  function units(e) {
    const result = {...e.form.base};
    e.form.options.forEach((op,i)=>{
      if (e.counts[i]) for (const [k,v] of Object.entries(op.delta)) result[k]=(result[k]||0)+v*e.counts[i];
    });
    if (e.form.adjust) e.form.adjust(result,e);
    return result;
  }
  const qty=(e,name)=>e.form.options.reduce((n,o,i)=>n+(o.name===name || o.group===name?e.counts[i]:0),0);
  const sum=(arr,key)=>arr.reduce((s,e)=>s+(key?qty(e,key):e.total),0);
  const selected=(r,name)=>r.entries.filter(e=>e.section===name||e.name===name);
  const rules=(...checks)=>army.checks.push(...checks);
  const unique=(...names)=>rules(...names.map(name=>r=>sum(r.entries,name)>1 && name+" · 0–1"));
  const one=(name)=>rules(r=>sum(r.entries,name)+selected(r,name).length!==1 && name+" · 1 required");
  const cap=(d=3,...sections)=>rules(r=>sum(r.entries.filter(e=>sections.includes(e.section)||sections.includes(e.name)))*d>r.budget && sections.join(" / ")+" · ≤ "+(d===1.5?"2/3":"1/"+d));
  const ratio=(n,a,b)=>rules(r=>selected(r,b).length>selected(r,a).length*n&&b+" · ≤ "+n+" × "+a);
  const pair=(single,both)=>q=>Math.floor(q/2)*both+(q%2)*single;
  const o=(name,cost=0,max=1,change=name,extra={})=>({name,...(typeof cost==="function"?{price:cost}:{cost}),max,delta:parts(change),...extra});
  // Pipe-separated options: label : points : optional count limit : optional unit delta.
  function g(group,max,list,min=0) {
    return list.split("|").map(item=>{
      const [name,cost,limit,change]=item.split(":");
      return o(name,Number(cost||0),Number(limit||max),change,{group,groupMax:max,groupMin:min});
    });
  }
  const swap=(from,to,n=1,cost=0,label=to)=>o(label,cost,n,"-1 "+from+","+to);
  const replaces=(from,n,list)=>g(from+" variants",n,list).map(x=>({...x,delta:{...x.delta,[from]:-1}}));
  const mix=(n,list,group="Composition")=>g(group,n,list,n).map((x,i)=>({...x,initial:i?0:n}));
  const gear=(group,n,list)=>g(group,n,list,n).map(x=>({...x,equipment:true}));
  // Keep the PDF data intact. Local decisions appear separately in the memo and reports.
  function ruling(text) {
    REFERENCE_DATA.armies["netea-"+source.id].ruleIntro+="<p><strong>Wargames Siberia · Group ruling</strong></p><p>"+text+"</p>";
  }
  function start(index,strategy,initiative) {
    source=DEVELOPMENT_SOURCES[index];
    const {id,title,stage,url,version,pdf,profiles,special,initiativeText}=source;
    rating=initiative;
    const slug="netea-"+id;
    ARMY_INDEX[slug]={title,stage,url,date:version,document:source.document};
    const checks=[];
    army={sections:[],checks,validate:r=>checks.map(check=>check(r)).filter(Boolean)};
    registerArmy(slug,army);
    const ruleIds=special.map(([name,body,link],i)=>{
      const key=slug+"-"+i;
      REFERENCE_DATA.rules[key]={name,body,url:link||pdf};
      return key;
    });
    REFERENCE_DATA.armies[slug]={strategy,initiativeText:initiativeText||"<p>Initiative rating · "+(initiative==="—"?"not specified in this list":initiative)+"</p>",profiles:[],rules:ruleIds,ruleIntro:"",pdf};
    const sourceForArmy=source;
    const cards=new Map(profiles.map(p=>[p.name,p]));
    amend=(name,change)=>{
      const original=cards.get(name);
      if (!original) throw Error(slug+" / "+name);
      cards.set(name,{...original,...change(original,cards)});
    };
    const resolve=e=>{
      const raw=units(e), names={}, selected=new Set();
      for (const [key,count] of Object.entries(raw)) {
        if (count<=0) continue;
        const variants=e.form.views?.[key]?.(e,count,raw) || [[count]];
        for (const [n,label,modify,alias=key] of variants) {
          if (!(n>0)) continue;
          const name=label ? alias+" ("+label+")" : alias;
          names[name]=(names[name]||0)+n;
          for (const id of sourceForArmy.matches[alias]||[]) {
            const card=typeof id==="number"?REFERENCE_DATA.profiles[id]:cards.get(id);
            if (!card) continue;
            if (!modify && !label) selected.add(card);
            else {
              const profile={...card,name:card.name+(label?" · "+label:""),...modify?.(card)};
              profile.variantKey=JSON.stringify([profile.name,profile.weapons,profile.notes,profile.ff,profile.armour,profile.speed]);
              selected.add(profile);
            }
          }
        }
      }
      const bonus=e.form.poolUnit?.(e);
      if (bonus) for (const id of sourceForArmy.matches[bonus]) selected.add(cards.get(id));
      return {initiative:typeof e.form.initiative==="function"?e.form.initiative(e):e.form.initiative,
        units:[],profiles:[...selected],parts:names};
    };
    registerReferenceResolver(slug,resolve);
  }
  function S(name,note="") {
    section={name,note,forms:[]};
    army.sections.push(section);
    return name;
  }
  function F(name,cost,spec=name,options=[],max,initiative=rating) {
    const base=parts(spec);
    const form={name,cost,base,options:options.flat(Infinity),initiative,max,
      validate:e=>Object.entries(units(e)).filter(([,n])=>n<0).map(([k])=>k+" · too many replacements")};
    const e={form,counts:form.options.map(x=>x.initial||x.min||0)};
    form.units=Roster.counted(units(e)) || form.options.filter(x=>x.groupMin).map(x=>x.name).join(" / ");
    section.forms.push(form);
    return form;
  }
  function rows(lines,options=[],ini=rating) {
    return lines.split("|").map(row=>{
      const [name,price,spec,max]=row.split(":");
      return F(name,+price,spec,options,max?+max:undefined,ini);
    });
  }
  function check(f,cb) {
    const old=f.validate;
    f.validate=(e,r)=>[...old(e,r),cb(e,r)].filter(Boolean);
    return f;
  }
  const air=(name="Air Support",n=3)=>{S(name,"≤ 1/"+n);cap(n,name);};
  const ship=(name="Spacecraft",price=200,delta=150)=>F(name,price,"Strike Cruiser",[swap("Strike Cruiser","Battle Barge",1,delta)],1);
  const rhino=(n)=>g("Transport",1,"Rhinos:0:1:"+n+" Rhino|Drop Pods:0:1:Drop Pod|No transport:0:1:").map((x,i)=>({...x,initial:+!i}));
  function transport(f) {
    f.adjust=u=>{
      if (u.Rhino) u.Rhino=Math.max(0,u.Rhino-Math.floor(((u.Razorback||0)+2*(u["Land Raider"]||0)+2*(u["Land Raider Crusader"]||0))/2));
    };
    return f;
  }

  // A configuration belongs to a model (or explicitly to the whole formation).
  // Keep the underlying unit keys intact for validation, capacities and prices.
  const forms=()=>army.sections.flatMap(s=>s.forms);
  const has=(f,key)=>f.options.some(x=>x.name===key);
  const possible=(f,key)=>f.base?.[key]>0 || f.options.some(x=>x.delta?.[key]>0);
  const numberOf=(e,key)=>Math.max(0,units(e)[key]||0);
  const beforeAdjust=(f,e,key)=>(f.base[key]||0)+f.options.reduce((n,x,j)=>n+(x.delta[key]||0)*e.counts[j],0);
  const countOf=(u,...keys)=>keys.reduce((total,k)=>total+(u[k]||0),0);
  const view=(f,key,fn)=>{ (f.views??={})[key]=fn; };
  const notes=(p,s)=>[...(p.notes||[]),"<p>"+s+"</p>"];
  const alter=(f,key,values)=>{ f.options=f.options.map(x=>x.name===key?{...x,...values}:x); };
  const enough=(total,needed,seats=1)=>total===Math.ceil(needed/seats);
  const rhinos=seats=>Math.max(0,Math.ceil(seats/2));
  function pick(f,group,choices,required,single=false) {
    const list=choices.map(([label,price=0])=>o(group+" · "+label,price,1,"",{
      group:group+" · selection",groupMin:required,groupMax:single?1:required,limit:required,conditional:true,
      configuration:true,mountChoice:single,label:single?label:group+' · '+label
    }));
    f.options.push(...list);
    return e=>list.map(x=>qty(e,x.name));
  }
  function fitted(p,indices,extra={}) {
    const weapons=indices.map(i=>p.weapons[i]).filter(Boolean).map(([name,...rest])=>
      [name.replace(/^0[-–]1×\s*/,"").replace(/\s+OR$/i,"").replace(/^(?:0[-–][12]|1[-–]2)\s+/,"").replace(/^OR\s+/i,"").replace(/^0[-–]1x\s*/,"").replace(/^0[-–]2x\s*/,"2x "),...rest]);
    return {weapons,...extra};
  }
  function kits(f,key,choices,whole=false) {
    if (!possible(f,key)) return;
    const required=e=>whole?+!!numberOf(e,key):numberOf(e,key);
    const chosen=pick(f,key,choices.map(([label,,,price])=>[label,price]),required,whole);
    view(f,key,(e,n)=>{
      const counts=chosen(e), result=[];
      choices.forEach(([label,indices,extra],i)=>{
        if (!counts[i]) return;
        const q=whole?n:Math.min(counts[i],n);
        result.push([q,label,p=>fitted(p,indices,typeof extra==="function"?extra(p):extra)]);
        n-=q;
      });
      if (n>0) result.push([n]);
      return result;
    });
  }
  const pairs=(options,repeat=true)=>options.flatMap(([label,rows],i)=>options.slice(i+(repeat?0:1)).map(([other,more])=>
    [label+" + "+other,[...rows,...more]]));
  function podCheck(f,carrier,allowed) {
    check(f,(e,r)=>{
      const u=units(e);
      if (!(u["Drop Pod"]>0)) return "";
      const bad=Object.keys(u).filter(k=>u[k]>0 && k!=="Drop Pod" && !allowed.includes(k));
      if (bad.length) return "Drop Pod · ineligible passengers · "+bad.join(", ");
      return !selected(r,carrier).length && "Drop Pod · "+carrier+" required";
    });
  }
  const cmd=g("Character",1,"Chaplain:50|Captain:50|Librarian:50|Supreme Commander:100");
  const hunter=o("Hunter",75), vin=o("Vindicator",pair(50,75),2);
  const pred="Predator Annihilator|Predator Destructor";
  const speeders=price=>replaces("Land Speeder",5,"Land Speeder Tornado|Land Speeder Typhoon:"+price);
  const razor=n=>o("Razorback",25,n);
  const lr=n=>o("Land Raider",pair(75,125),n);
  {
    start(0,5,"1+");
    S("Blood Angels Formations");
    one("Death Company"); unique("Supreme Commander");
    const dread=g("Dreadnought",2,"Furioso Dreadnought:50|Furioso Dreadnought (Frag Cannon):50");
    const raven=o("Storm Raven",75,4);
    const raiders=g("Land Raiders",4,"Land Raider:75|Land Raider Redeemer:75");
    const add=(...args)=>{
      const f=transport(F(...args));
      f.costFn=(e,r)=>f.cost+f.options.reduce((n,x,i)=>n+Roster.optionCost(x,e.counts[i],e,r),0)-25*Math.floor(qty(e,"Land Raiders")/2);
    };
    F("Death Company",300,"Chaplain,4 Death Company,2 Rhino",[o("Jump Packs",25,1,"-2 Rhino,Jump Packs"),o("Death Company Dreadnought",75,2)],1);
    add("Tactical",275,"6 Tactical",[rhino(3),cmd,hunter,razor(6),raiders,raven,dread,vin]);
    add("Devastator",250,"4 Devastator",[rhino(2),cmd,hunter,razor(4),raiders,dread]);
    F("Assault",200,"4 Assault",[o("2 Assault",50),cmd,dread,vin,raven]);
    add("Terminator",350,"4 Terminator",[cmd,raiders,raven,dread,vin]);
    add("Scout",150,"4 Scout",[rhino(2),cmd,o("Sniper",50),razor(4)]);
    F("Predator",275,"",[mix(4,"Baal Predator|Infernus Predator"),cmd,hunter,vin]);
    F("Bike",200,"5 Bike",[cmd,swap("Bike","Attack Bike",5)]);
    F("Land Speeder",200,"5 Land Speeder",[cmd,speeders(10)]);
    rows("Storm Raven:300:4 Storm Raven|Landing Craft:350"); ship();
    air(); rows("Storm Talon:200:2 Storm Talon|Thunderhawk Gunship:200");
    for (const f of forms()) {
      if (f.name==="Death Company") {
        alter(f,"Jump Packs",{group:"Deployment"});
        f.options.push(o("No transport",0,1,"-2 Rhino",{group:"Deployment"}));
        f.adjust=(u,e)=>{ u.Rhino=qty(e,"Jump Packs")||qty(e,"No transport")?0:2; };
      }
      if (has(f,"Rhinos")) {
        f.adjust=(u,e)=>{ u.Rhino=qty(e,"Rhinos")?rhinos(countOf(u,"Tactical","Devastator","Scout")-
          countOf(u,"Razorback")-2*countOf(u,"Storm Raven","Land Raider","Land Raider Redeemer")):0; };
        podCheck(f,"Spacecraft",["Tactical","Devastator","Chaplain","Librarian","Captain","Supreme Commander","Furioso Dreadnought","Furioso Dreadnought (Frag Cannon)"]);
      }
      kits(f,"Razorback",[["Twin Heavy Bolter",[0]],["Twin Lascannon",[1]]]);
      kits(f,"Infernus Predator",[["Magna Melta",[0,1,4],{ff:"4+"}],["Flamestorm Cannon",[2,3,4],{ff:"3+"}]],true);
    }
  }
  {
    start(1,5,"1+");
    ruling("Land Raider Terminus uses the standard Land Raider’s Armour, CC and FF pending clarification. Devastators may take the Terminus only, following the author’s forum post 420511.");
    amend("Land Raider Terminus",(p,cards)=>{
      const {armour,cc,ff}=cards.get("Land Raider");
      return {armour,cc,ff,notes:notes(p,"Group ruling · Armour, CC and FF borrowed from the standard Land Raider. These fields are missing from the Terminus reference sheet.")};
    });
    S("Apocrypha of Skaros Detachments"); unique("Supreme Commander");
    const as=g("Armoured Support",2,pred.split("|").map(x=>x+":50").join("|")+"|Vindicator:50");
    const dr=g("Dreadnoughts",2,"Hellfire Dreadnought:50|Tactical Dreadnought:50");
    const sw=g("Support Weapons",2,"Anti-Personnel Support Weapon:25|Anti-Tank Support Weapon:25");
    const c=[cmd,o("Damocles Rhino",50)], h=o("Hunter",50), l=o("Land Raider",75,2), t=o("Land Raider Terminus",100);
    const rz=o("Razorback",q=>[0,25,50,100][q]||0,3);
    F("Armoury",175,"3 Anti-Personnel Support Weapon,3 Anti-Tank Support Weapon",[c,dr,l,sw]);
    F("Bike",200,"5 Bike",[as,c,swap("Bike","Attack Bike",5)]);
    transport(F("Devastator",250,"4 Devastator",[rhino(2),c,dr,h,
      {...l,max:0,conditional:true,note:"Legacy choice. Remove this Land Raider. Only the Terminus is available to Devastators."},t,rz,sw]));
    F("Land Raider",325,"4 Land Raider",[as,c,o("Terminator",75,4),h,t]);
    F("Land Speeder",200,"5 Land Speeder",[c,speeders(25)]);
    F("Predator",250,"",[mix(4,pred),as.map(x=>({...x,name:"+ "+x.name})),c,l,t,h]);
    transport(F("Tactical",275,"6 Tactical",[rhino(3),as,c,o("2 Devastator",100,1,"2 Devastator,Rhino"),o("2 Assault",50),dr,h,rz]));
    F("Whirlwind",300,"4 Whirlwind",[c,h]);
    for (const f of section.forms) check(f,e=>qty(e,"Damocles Rhino")&&!qty(e,"Captain")&&!qty(e,"Supreme Commander")?"Damocles Rhino requires a Captain or Supreme Commander.":qty(e,"Support Weapons")===1?"Support Weapons · 2 required":"");
    air("Allies",4); rows("Thunderhawk Gunship:225|Thunderhawk Interdictor:250|Thunderhawk Bomber:250|Warlord Titan:825|Reaver Titan:650|Warhound Pack:500:2 Warhound Titan");
    for (const f of forms()) if (has(f,"Drop Pods"))
      check(f,e=>qty(e,"Drop Pods") && "Drop Pods · no spacecraft in this list. Scenario support required. Only eligible infantry and Dreadnoughts may deploy this way.");
  }
  {
    start(2,5,"1+"); unique("Praetor");
    const c=g("Commander",1,"Centurion:50|Chaplain:50|Librarian:50|Praetor:100");
    const dr=g("Dreadnoughts",2,"Contemptor Dreadnought:50|Deredeo Dreadnought:75|Leviathan Siege Dreadnought:100");
    const tanks=g("Tank Support",1,"2 Legion Predator:75|2 Sicaran:125|2 Vindicator:75");
    const ht=[lr(8),o("Spartan",100,4),o("Mastodon",225,2)];
    const ram=g("Assault Ram",1,"2 Caestus Assault Ram:150|4 Caestus Assault Ram:200");
    const bat=g("Support Battery",1,"3 Rapier:75|3 Thudd Gun:75").map(x=>({...x,price:(q,e)=>q*(qty(e,"No transport")?50:75)}));
    const a=S("Line Detachments");
    transport(F("Legion Tactical",300,"8 Tactical",[rhino(4),c,dr,ht,bat,hunter,g("Tactical Support",1,"2 Tactical Support:75|2 Heavy Support:100"),tanks]));
    F("Assault",325,"8 Assault",[c]); F("Breacher",350,"8 Breacher",[ram,c,dr,ht,hunter,tanks]);
    rows("Jetbike:275:6 Jetbike|Predator:275:5 Legion Predator",[c]);
    const b=S("Support Detachments","≤ 2 per Line Detachment"); ratio(2,a,b);
    F("Legion Artillery Battery",275,"3 Legion Basilisk",[hunter,o("4 Whirlwind",25,1,"-3 Legion Basilisk,4 Whirlwind")]);
    rules(r=>selected(r,"Legion Artillery Battery").length>Math.floor(r.budget/2000)&&"Legion Artillery Battery · 0–1 per full 2,000 points");
    check(F("Terminator",375,"4 Terminator",[ram,c,dr,ht,hunter]),e=>[qty(e,"Assault Ram"),qty(e,"Dreadnoughts"),ht.some(x=>qty(e,x.name))].filter(Boolean).length>1&&"Assault Ram OR Dreadnoughts OR Heavy Transport");
    F("Dreadnought",300,"5 Contemptor Dreadnought",[c,o("3 Leviathan Siege Dreadnought",0,1,"-5 Contemptor Dreadnought,3 Leviathan Siege Dreadnought")]);
    transport(F("Heavy Support",300,"4 Heavy Support",[rhino(2),c,dr,ht,bat,tanks]));
    rows("Kratos:350:4 Kratos|Land Raider:325:4 Land Raider|Sicaran:300:4 Sicaran|Vindicator:250:5 Vindicator",[c,hunter]);
    rows("Land Speeder:200:5 Legion Land Speeder|Outrider:225:5 Outrider Bike",[c]); F("Recon",200,"4 Recon",[c,rhino(2)]);ship();
    air("Lords of War, Aircraft and Allies");
    rows("Cerberus:375:3 Cerberus|Typhon:375:3 Typhon|Falchion:375|Fellblade:325|Glaive:300|Xiphon Interceptors:250:2 Xiphon Interceptor|Fire Raptor Gunships:300:2 Fire Raptor|Storm Eagle Gunships:200:2 Storm Eagle|Stormbird:400|Thunderhawk Gunship:225|Thunderhawk Transporters:275:2 Thunderhawk Transporter|Warhound Pack:500:2 Warhound Titan|Reaver Titan:650|Warlord Titan:850");
    for (const f of forms()) {
      for (const x of c) alter(f,x.name,{note:"Attach to a unit from the original detachment only, before upgrades."});
      if (has(f,"Rhinos")) {
        alter(f,"No transport",{label:"Forfeit free transport",note:"Support Battery costs 50 instead of 75 when transport is forfeited."});
        f.options.push(o("Deploy on foot",0,1,"",{group:"Transport"}));
        f.adjust=(u,e)=>{ u.Rhino=qty(e,"Rhinos")?rhinos(countOf(u,"Tactical","Heavy Support","Recon","Rapier","Thudd Gun","Tactical Support")
          -2*countOf(u,"Land Raider")-5*countOf(u,"Spartan")-8*countOf(u,"Mastodon")):0; };
      }
      if (!has(f,"Spartan")) continue;
      check(f,e=>{
        const u=units(e), term=u.Terminator||0, inf=countOf(u,"Breacher","Heavy Support","Tactical","Rapier","Thudd Gun","Tactical Support");
        const vehicles=ht.filter(x=>qty(e,x.name));
        if (vehicles.length>1) return "Heavy Transport · choose one type";
        if (qty(e,"Assault Ram") && (2*u["Caestus Assault Ram"]<term+inf || vehicles.length || qty(e,"Dreadnoughts") || qty(e,"Hunter") || qty(e,"Tank Support")))
          return "Caestus Assault Ram · two Breachers or two Terminators per transport, entire formation required";
        if (!vehicles.length) return "";
        const key=vehicles[0].name, dreads=qty(e,"Dreadnoughts");
        const need=key==="Spartan"?Math.ceil(term/3)+Math.ceil(inf/5):key==="Mastodon"?
          Math.ceil((term*2+inf+2*countOf(u,"Contemptor Dreadnought"))/8):term+Math.ceil(inf/2);
        if (dreads>(key==="Mastodon"?countOf(u,"Contemptor Dreadnought"):0) || qty(e,"Hunter") || qty(e,"Tank Support") || qty(e,"Drop Pods"))
          return "Heavy Transport · all passengers must be eligible";
        return u[key]!==need && key+" · "+need+" required";
      });
    }
  }
  {
    start(3,5,"1+"); unique("Venerable Supreme Commander");
    ruling("Reaver Titans use DC6 and 4 Void Shields. Warlord Titans use DC8 and 6 Void Shields. Only standard Dreadnoughts may be replaced by an Ironclad or Venerable Dreadnought. Warhound Packs may mix variants at +25 points per Tank Hunter.");
    for (const [name,dc,shields] of [["Reaver Titan",6,4],["Warlord Titan",8,6]]) {
      amend(name,p=>({notes:notes({...p,notes:p.notes.map(body=>body.replace(/DC\d+, \d+ Void Shields/,"DC"+dc+", "+shields+" Void Shields"))},
        "Group ruling · The Reaver and Warlord durability values in the Iron Hands PDF have been swapped.")}));
    }
    const a=S("Clan Detachments"),d="Dreadnought|Hellfire Dreadnought|Siege Dreadnought";
    const dr=g("Dreadnoughts",2,"Ironclad upgrade:25:2:-1 Dreadnought,Ironclad Dreadnought|+ Dreadnought:50:2:Dreadnought|+ Hellfire:50:2:Hellfire Dreadnought|+ Siege:50:2:Siege Dreadnought|Ironclad Dreadnought:75");
    const v=swap("Dreadnought","Venerable Dreadnought",1,50);
    const rz=o("Razorback",q=>q===4?75:25*q,4);
    for(const mech of [false,true]) {
      const cc=g("Clan Commander",1,"Iron Hands Captain:25:1:-1 Veteran Sergeant,Iron Hands Captain|Tech Marine:25:1:-1 Veteran Sergeant,Tech Marine|+ Venerable:100:1:Venerable Dreadnought|Venerable Supreme Commander:125:1:-1 Veteran Sergeant,Venerable Dreadnought,Supreme Commander");
      const f=transport(F(mech?"Mechanized Clan":"Dreadnought Clan",mech?325:275,"4 Tactical,Veteran Sergeant,2 Rhino"+(mech?",Razorback":""),[
        mix(2,mech?pred+"|Vindicator":d),cc,mech?o("Dozer Blades"):[dr,{...v,group:"Clan Commander"}],o("Devastators",50,1,"-4 Tactical,4 Devastator"),hunter,lr(2),o("Land Raider Anvilarum",50,4),rz,o("Veterans",25),{...vin,name:"+ Vindicator"}]));
      check(f,e=>qty(e,"Devastators")&&!qty(e,"Tech Marine")?"Devastators require a Tech Marine.":qty(e,"Dozer Blades")&&qty(e,"Vindicator")!==2?"Dozer Blades require two Vindicators.":"");
    }
    const b=S("Support Detachments","≤ 2 per Clan");ratio(2,a,b);
    F("Dreadnought Talon",225,"",[mix(4,d),dr,o("Drop Pod"),v]);
    const ps=g("Predators",4,"Predator Annihilator:50|Predator Destructor:50");
    rows("Land Raider:325:4 Land Raider|Vindicator:225:4 Vindicator",[hunter,vin,ps]);
    F("Land Speeder",200,"5 Land Speeder",[speeders(10)]); F("Predator",250,"",[mix(4,pred),hunter]);
    transport(F("Scouts",150,"4 Scout,2 Rhino",[{...rz,min:1}]));
    ship("Strike Cruiser",175,125);F("Whirlwind",275,"4 Whirlwind",[hunter]); F("Glaive",325);
    air("Titan Legion and Iron Hand Air Forces"); F("Storm Talon",200,"2 Storm Talon");
    for (const [name,n,cost,variant] of [["Reaver",1,650,"Close Assault:25"],["Warhound",2,500,"Tank Hunter:25"],["Warhound",1,275,"Tank Hunter:25"],["Warlord",1,825,"Deathstrike"]]) {
      const spec=name+" Titan";
      const f=F(name+(n>1?" Pack":" Titan"),cost,n+" "+spec,[replaces(spec,n,(name==="Warlord"?"":"Fire Support:0:"+n+":"+spec+" (Fire Support)|")+variant.split(":")[0]+":"+(variant.split(":")[1]||0)+":"+n+":"+spec+" ("+variant.split(":")[0]+")")]);
      // The reference combines multiple variants on one card, separated by headings.
      for (const label of ["Standard",...f.options.map(x=>x.name)]) {
        const key=label==="Standard"?spec:spec+" ("+label+")";
        view(f,key,(e,q)=>[[q,label,p=>{
          const heading=label==="Fire Support"?"Support":label;
          let active=false;
          return {weapons:p.weapons.filter(([row])=>{
            if (/^\(.+\)$/.test(row)) {
              active=row==="("+heading+")";
              return false;
            }
            return active;
          })};
        },spec]]);
      }
    }
    for (const f of forms()) {
      for (const key of ["Ironclad upgrade","Venerable Dreadnought"]) if (has(f,key)) {
        const other=key==="Ironclad upgrade"?"Venerable Dreadnought":"Ironclad upgrade";
        alter(f,key,{note:"Replaces a standard Dreadnought only. Hellfire and Siege are ineligible.",
          limit:e=>Math.max(0,Math.min(key==="Ironclad upgrade"?2:1,qty(e,"Dreadnought")+qty(e,"+ Dreadnought")-qty(e,other)))});
      }
      if (has(f,"Razorback")) {
        alter(f,"Razorback",{limit:e=>Math.max(0,4-(f.base.Razorback||0)-2*qty(e,"Land Raider"))});
        f.adjust=u=>{
          const walkers=Object.keys(u).filter(k=>k.endsWith("Dreadnought")).reduce((n,k)=>n+u[k],0);
          const spare=Math.max(0,countOf(u,"Land Raider Anvilarum")-walkers);
          u.Rhino=rhinos(4-countOf(u,"Razorback")-2*(spare+countOf(u,"Land Raider")));
        };
        check(f,e=>{
          const u=units(e), walkers=Object.keys(u).filter(k=>k.endsWith("Dreadnought")).reduce((n,k)=>n+u[k],0);
          return qty(e,"Land Raider Anvilarum")>walkers+rhinos(4-countOf(u,"Razorback")-2*countOf(u,"Land Raider")) && "Land Raider Anvilarum · excess transports";
        });
      }
      if (has(f,"Veterans")) {
        for (const key of ["Tactical","Devastator"]) view(f,key,(e,n)=>qty(e,"Veterans")?
          [[n,"Veterans",p=>({armour:"3+",notes:notes(p,"Bionics")})]]:null);
        view(f,"Veterans",()=>[]);
      }
      if (has(f,"Dozer Blades")) {
        alter(f,"Dozer Blades",{delta:{},limit:e=>qty(e,"Vindicator")===2?numberOf(e,"Rhino"):0});
        view(f,"Rhino",(e,n)=>[[n-qty(e,"Dozer Blades")],[qty(e,"Dozer Blades"),"Dozer Blades",p=>({speed:"25cm",notes:notes(p,"Walker")})]]);
      }
      kits(f,"Hellfire Dreadnought",[["Missile Launcher",[0,3]],["Heavy Graviton Gun",[2,3]]]);
      kits(f,"Predator Destructor",[["Autocannon",[0,3]],["Graviton Cannon",[2,3]]]);
      kits(f,"Razorback",[["Twin Lascannon",[0]],["Heavy Graviton Gun",[2]],["Twin Heavy Bolter",[4],{ff:"4+"}]]);
      check(f,e=>!qty(e,"Tech Marine")&&f.options.some((x,i)=>e.counts[i]&&x.configuration&&/Graviton/.test(x.name))&&"Graviton · Tech Marine required in this detachment");
    }
  }
  {
    start(4,5,"1+");one("Emperor's Champion"); unique("Marshall");
    const c=g("Commander",1,"Emperor's Champion:50|Castellan:50|Chaplain:50|Marshall:100");
    const v=o("Vindicator",50,2), l=g("Land Raiders",4,"Land Raider:75|Land Raider Crusader:75");
    S("Black Templars Detachments");
    transport(F("Crusaders",275,"6 Tactical",[rhino(3),c,o("Dreadnought",50,Infinity,"Dreadnought",{note:"50 points each. No upper limit is specified in this list."}),hunter,l,o("2 Neophyte",50,1,"2 Neophyte,Rhino"),razor(8)]));
    ruling("Crusaders may add Dreadnoughts at 50 points each. No upper limit is specified in this list.");
    ratio(2,"Crusaders",S("Support Detachments","≤ 2 per Crusaders Detachment"));
    F("Assault",175,"4 Assault",[c,v]);F("Bike",200,"5 Bike",[c,swap("Bike","Attack Bike"),o("Neophyte Biker",35,3)]);
    F("Land Raider",325,"4 Land Raider",[swap("Land Raider","Land Raider Crusader",4),c,hunter,v]);
    F("Land Speeder",200,"5 Land Speeder",[c,replaces("Land Speeder",5,"Land Speeder Tornado|Land Speeder Typhoon:15:1")]);
    F("Predator",250,"",[mix(4,pred),c,hunter,v]);
    transport(F("Sword Brethren",300,"6 Sword Brethren",[rhino(3),c,hunter,l,razor(6)]));
    F("Sword Brethren Assault Terminator",350,"4 Assault Terminator",[c,l]);F("Thunderhawk",200,"Thunderhawk Gunship");F("Vindicator",225,"4 Vindicator",[c,hunter]);
    air("Crusade Fleet Support");ship("Crusade Spacecraft");
    rows("Landing Craft:375|Stormtalon:200:2 Stormtalon|Close Air Support:250:Thunderhawk Interdictor|Saturation Bomber:250:Thunderhawk Bomber");
    F("Thunderhawk Transporter",250,"2 Thunderhawk Transporter",[o("Thunderhawk Transporter",100)]);
    for (const f of forms()) if (has(f,"Razorback")) {
      alter(f,"2 Neophyte",{delta:{Neophyte:2}});
      const remaining=e=>6+2*qty(e,"2 Neophyte")-2*qty(e,"Land Raider")-3*qty(e,"Land Raider Crusader");
      alter(f,"Razorback",{limit:e=>Math.max(0,remaining(e))});
      f.adjust=(u,e)=>{ u.Rhino=qty(e,"Rhinos")?rhinos(remaining(e)-qty(e,"Razorback")):0; };
      podCheck(f,"Crusade Spacecraft",["Tactical","Sword Brethren","Neophyte","Dreadnought","Emperor's Champion","Castellan","Chaplain","Marshall"]);
    }
  }
  {
    start(5,5,"1+");unique("Thousand Sons Praetor","Sekhmet Terminator Cabal");
    ruling("Sky-hunter Squads cost 250 points per unit, 1,500 for six. Each distinct Cult Arcana upgrade may be purchased once for an eligible formation, outside the two Legion Upgrades. For Legion Drop Pods, treat the Tetsujin reference as the listed Devastation Class Cruiser. A Legion Battle Barge may also launch them.");
    const arc=g("Cult Arcana",5,"Athanaean:75:1|Corvidae:75:1|Pavoni:25:1|Pyrae:25:1|Raptora:50:1");
    const c=g("Commander",1,"Thousand Sons Centurion:50|Numerologist Forge Lord:75|Prosperine Sorcerer:75|Thousand Sons Praetor:100");
    const eagle=o("Legion Storm Eagle Gunship",150,4), l=o("Legion Land Raider",75,8), sp=o("Legion Spartan",125,4);
    const a=S("Line Formations");
    F("Legion Tactical Squads",300,"8 Legion Tactical Squad",[rhino(4),o("Despoilers",0,1,"-8 Legion Tactical Squad,8 Legion Despoiler Squad"),arc,c,l,eagle]);
    F("Legion Assault Squads",325,"8 Legion Assault Squad",[arc,c,eagle]);
    F("Legion Breacher Squads",350,"8 Legion Breacher Squad",[arc,c,l,sp,eagle]);
    F("Legion Recon Squads",200,"4 Legion Recon Squad",[arc,eagle]);
    ratio(2,a,S("Elite Formations","≤ 2 per Line Formation"));
    F("Khenetai Occult Blade Cabal",275,"4 Khenetai Occult Blade Squad",[rhino(2),c,l,eagle]);
    F("Numerologist Cabal",225,"Thousand Sons Numerologist,3 Legion Despoiler Squad",[rhino(2),l,sp,eagle]);
    F("Ammitara Occult Intercession Cabal",275,"4 Ammitara Occult Intercession Squad",[eagle]);
    F("Legion Terminators",325,"4 Legion Terminator Squad",[arc,c,l,sp,eagle,o("Sekhmet Terminator Cabal",75,1,"-4 Legion Terminator Squad,4 Sekhmet Terminator Cabal")]);
    F("Osiraean Saturnine Terminators",425,"4 Osiraean Saturnine Terminator Squad",[c,l,sp]);
    F("Contemptor Dreadnought Talon",200,"4 Legion Contemptor Dreadnought",[arc,o("Legion Drop Pods",25,1,"Drop Pod"),swap("Legion Contemptor Dreadnought","Contemptor-Osiron Dreadnought",1,75)]);
    F("Osiraean Saturnine Dreadnought Talon",350,"2 Osiraean Saturnine-Chiron Dreadnought",[o("2 Osiraean Saturnine-Chiron Dreadnought",350)]);
    ratio(2,a,S("Support Formations","≤ 2 per Line Formation · ≤ 1 non-Walker AV"));
    F("Sky-hunter Squads",6*250,"6 Legion Sky-hunter Squad",[arc,c]).note="6 × 250 points. The price in the list is per unit.";
    rows("Land Speeder Squadron:200:4 Legion Land Speeder|Javelin Squadron:200:4 Legion Javelin",[arc]);
    F("Castellax-Achea Automata Maniple",275,"6 Castellax-Achea Automata");
    F("Whirlwind Squadron",300,"4 Legion Hyperios Missile Tank",[o("Scorpius",0,1,"-4 Legion Hyperios Missile Tank,4 Legion Scorpius Missile Tank")]);
    F("Sicaran Battle Tank Squadron",200,"2 Legion Sicaran Battle Tank",[o("2 Legion Sicaran Battle Tank",200),swap("Legion Sicaran Battle Tank","Legion Sicaran Omega",4)]);
    F("Orbital Support",150,"Legion Devastation Class Cruiser",[swap("Legion Devastation Class Cruiser","Legion Battle Barge",1,200)],1);
    for (const f of forms()) if (possible(f,"Drop Pod")) {
      check(f,(e,r)=>numberOf(e,"Drop Pod")&&!selected(r,"Orbital Support").length&&
        "Legion Drop Pods require a Legion Devastation Class Cruiser or Legion Battle Barge.");
    }
    rules(r=>r.entries.filter(e=>/^(Whirlwind|Sicaran)/.test(e.name)).length>selected(r,a).length&&"Non-Walker AV · ≤ 1 per Line Formation");
    for (const s of army.sections) for (const f of s.forms) check(f,e=>["Commander",l.name,sp.name,eagle.name].filter(k=>qty(e,k)).length>2?"Legion Upgrades · ≤ 2":f.options.some(x=>x.group==="Cult Arcana")&&!qty(e,"Cult Arcana")&&["Commander","Sekhmet Terminator Cabal","Contemptor-Osiron Dreadnought"].some(x=>qty(e,x))?"Cult Arcana required":"");
    const b=S("Lords of War","0–1 per full 1,000 points");rows("Fellblade:325:Legion Fellblade|Falchion:350:Legion Falchion|Glaive:350:Legion Glaive|Ascalon:325:Legion Ascalon");
    const ac=S("Aircraft");rows("Xiphon Interceptor Squadron:250:2 Legion Xiphon Interceptor|Thunderhawk Gunship:225:Legion Thunderhawk Gunship");
    cap(3,b,ac,S("Collegia Titanica Battlegroups"));rows("Reaver:625:Reaver Titan|Warlord:825:Warlord Titan",[],"2+");
    rules(r=>selected(r,b).length>Math.floor(r.budget/1000)&&"Lords of War · 0–1 per full 1,000 points");
    for (const f of forms()) {
      if (has(f,"Rhinos")) f.adjust=(u,e)=>{
        u.Rhino=qty(e,"Rhinos")?rhinos((f.name==="Legion Tactical Squads"?8:4)-2*qty(e,l.name)-4*(qty(e,sp.name)+qty(e,eagle.name))):0;
      };
      kits(f,"Legion Javelin",[["2 Cyclone Missile Launchers",[0,2]],["Twin Lascannon",[1,2]]]);
      const arms=[["Gatling Blaster",[1]],["Turbo-Laser Destructor",[2]],["Close Combat Weapon",[3]]];
      kits(f,"Reaver Titan",pairs(arms,false).map(([label,ids])=>[label,[0,...ids]]),true);
      kits(f,"Warlord Titan",pairs([["Volcano Cannon",[0]],["Gatling Blaster",[2]],["Close Combat Weapon",[4]]],false)
        .flatMap(([label,ids])=>[[label+" + 2 Apocalypse Missile Launchers",[...ids,1]],[label+" + 2 Turbo-Laser Destructors",[...ids,3]]]),true);
      const sat="Osiraean Saturnine Terminator Squad";
      kits(f,sat,[["2 Plasma Bombards",[1,2]],["2 Twin Heavy Disintegrators",[4,5]],
        ["Plasma Bombard + Twin Heavy Disintegrator",[0,2,3,5]],["Plasma Bombard + Disruption Fists",[0,2,6,7],{cc:"3+",ff:"3+"}],
        ["Twin Heavy Disintegrator + Disruption Fists",[3,5,6,7],{cc:"3+",ff:"3+"}]]);
      if (possible(f,sat)) {
        const original=f.views[sat];
        view(f,sat,(e,n)=>original(e,n).map(([q,label,modify])=>[q,label,modify && (p=>{
          const result=modify(p);
          result.weapons=result.weapons.map(([name,...rest])=>[name==="(or)"?label:name.replace(/^2x /,""),...rest]);
          return result;
        })]));
      }
      if (!has(f,"Numerologist Forge Lord")) continue;
      const hosts=Object.keys(source.matches).filter(k=>possible(f,k)&&/Squad$|Terminator Cabal$/.test(k));
      const available=f.options.filter(x=>x.configuration);
      const target=possible(f,sat)?pick(f,"Forge Lord host",available.map(x=>[x.label]),e=>qty(e,"Numerologist Forge Lord"),true):null;
      if (target) available.forEach((opt,i)=>{
        f.options[f.options.length-available.length+i].limit=e=>qty(e,"Numerologist Forge Lord")&&qty(e,opt.name)?1:0;
      });
      for (const key of hosts) {
        const previous=f.views?.[key];
        view(f,key,(e,n)=>{
          const rows=previous?previous(e,n):[[n]];
          const school=arc.filter(x=>qty(e,x.name)).map(x=>x.name).join(", ");
          if (!qty(e,"Numerologist Forge Lord")) return rows;
          const chosen=target?available[target(e).indexOf(1)]?.label:null;
          return rows.flatMap(([count,label,mod])=>{
            if (target && (!chosen||chosen!==sat+" · "+label)) return [[count,label,mod]];
            return [[count-1,school?"Cult Arcana ("+school+")":label,school?p=>({notes:notes(p,"Cult Arcana ("+school+")")}):mod],[1,[label,"Forge Lord · Cult Arcana (Numerology)"].filter(Boolean).join(" · "),p=>({
              ...mod?.(p),notes:notes({...p,notes:p.notes.map(t=>t.replace(/Cult Arcana \([^)]+\)\.?/g,""))},"Cult Arcana (Numerology)")})]];
          });
        });
      }
      if (target) check(f,e=>target(e).some((q,i)=>q&&!qty(e,available[i].name))&&"Forge Lord · choose a Saturnine configuration present in this formation");
    }
  }
  const navy=()=>rows("Marauder Squadron:250:2 Marauder Bomber|Thunderbolt Squadron:150:2 Thunderbolt Fighter");
  const comm=o("Commissar");
  const upgrades=(fs,n)=>fs.forEach(f=>check(f,e=>new Set(f.options.filter((x,i)=>!x.configuration&&x.name!=="Commissar"&&e.counts[i]).map(x=>x.upgrade||x.group||x.name)).size>n&&"Upgrades · ≤ "+n));
  const guard=(lost=0)=>rules(r=>sum(r.entries,"Commissar")>Math.ceil(r.budget/500)-lost&&"Commissar · ≤ "+(Math.ceil(r.budget/500)-lost));
  {
    start(6,2,"2+"); guard();
    ruling("Artillery Batteries and Tank Platoons may mix the listed unit types within their formation size.");
    rules(r=>sum(r.entries,"Commissar")&&selected(r,"Cadian Regimental HQ").some(e=>!qty(e,"Commissar"))&&"The first Commissar must join the Supreme Commander.");
    const a=S("Cadian Shock Troops Companies","≤ 3 upgrades per company");
    const u=[comm,o("4 Support Squad",100),o("6 Infantry",100),o("4 Kasrkin",100),o("Battle Psyker",25,2),o("3 Sabre Platform",50),o("Sniper",25,2),o("Stormlord",150,2)];
    rows("Cadian Regimental HQ:550:Supreme Commander,7 Kasrkin,Leviathan Mobile Command Center:1|Kasrkin Infantry Company:175:Commander,7 Kasrkin|Cadian Infantry Company:250:Commander,12 Infantry",u);
    F("Whiteshield Company",200,"Commander,12 Infantry",u,1,"3+");upgrades(section.forms,3);
    ratio(2,a,S("Support Formations","≤ 2 per Company"));
    F("Artillery Battery",250,"",[mix(3,"Basilisk|Bombard|Manticore"),comm]);
    rows("Flak Battery:150:3 Hydra|Griffon Platoon:200:6 Griffon|Hellhound Platoon:250:6 Hellhound|Sentinel Squadron:125:6 Cadian Sentinel|Vulture Squadron:300:4 Vulture|Deathstrike Battery:200:2 Deathstrike:1",[comm]);
    F("Mechanized Kasrkin",250,"Commander,7 Kasrkin,4 Chimera",[comm,o("4 Valkyrie",50,1,"-4 Chimera,4 Valkyrie")]);
    F("Super-heavy Tank Platoon",200,"",[mix(1,"Baneblade|Shadowsword|Stormsword"),comm]);
    F("Tank Platoon",400,"6 Leman Russ",[swap("Leman Russ","Leman Russ Demolisher",6),comm]);
    air("Imperial Ally Formations");navy();rows("Marauder Colossus:250|Ordinatus:550:Ordinatus Cadia:1");
    rows("Reaver:650:Reaver Titan|Warlord:825:Warlord Titan",[],"1+");
  }
  {
    start(7,2,"2+");guard(1);
    rules(r=>sum(r.entries,"Commissar")&&selected(r,"Airborne Regimental HQ").some(e=>!qty(e,"Commissar"))&&"The first Commissar must join the Supreme Commander.",
      r=>r.entries.some(e=>!["Airborne Regimental HQ","Airborne Ogryn Company"].includes(e.name)&&qty(e,"Commissar"))&&selected(r,"Airborne Ogryn Company").some(e=>!qty(e,"Commissar"))&&"Proper Guidance · assign Commissars to Airborne Ogryn Companies first.");
    const s="Catachan Sentinel|Drop Sentinel|Support Sentinel";
    const sent=g("Sentinels",2,s).map(x=>({...x,cost:25})),sky=o("Sky Talon",25,12);
    const v=g("Vultures",1,"2 Vulture Punisher:75|2 Vulture:100"),tor=swap("Vulture","Vulture Tornado",2);
    const og=o("Ogryn",50,2,"Ogryn,Valkyrie"), support=[comm,o("Infantry Platoon",150,1,"6 Infantry,3 Valkyrie"),sent,og,g("Snipers",1,"Sniper:50:1:Sniper,Valkyrie|2 Snipers:75:1:2 Sniper,Valkyrie"),sky,v];
    const a=S("Mobile Forces of Catachan Companies","≤ 3 upgrades per company");
    upgrades(rows("Airborne Regimental HQ:400:7 Infantry,Supreme Commander,4 Valkyrie:1|Airborne Infantry Company:300:7 Infantry,Commander,4 Valkyrie",[support,o("Fire Support",75,1,"2 Fire Support Squad,Valkyrie"),o("Mortar Support",75,1,"2 Mortar,Valkyrie"),swap("Valkyrie","Vendetta",2),tor]),3);
    ratio(2,a,S("Support Formations","≤ 2 per Company"));
    F("Sentinel Patrol",125,"",[mix(4,s),sent.map(x=>({...x,name:"+ "+x.name})),sky,comm]);
    F("Airborne Support Platoon",250,"4 Fire Support Squad,Infantry,Commander,3 Valkyrie",[support,o("Mortars",0,1,"-4 Fire Support Squad,4 Mortar")]);
    rows("Veterans:200:8 Veteran:1|Airborne Stormtroopers:350:8 Stormtrooper,4 Valkyrie",[comm]);
    rows("Vulture Punishers:300:6 Vulture Punisher|Vultures:300:4 Vulture",[comm,v,tor]);
    ruling("In Vulture Punishers, up to two Vultures or Vulture Punishers in total may be replaced by Tornados.");
    // Old saves only replaced regular Vultures. Allow either type when both are present.
    const punisher=forms().find(f=>f.name==="Vulture Punishers");
    alter(punisher,tor.name,{delta:{"Vulture Tornado":1},note:"Replace up to two Vultures or Vulture Punishers in total."});
    const fromBase="Tornados replacing Punishers";
    punisher.options.push(o(fromBase,0,2,"",{conditional:true,configuration:true,
      limit:e=>qty(e,"2 Vulture")?qty(e,tor.name):0,
      note:"Remaining Tornados replace regular Vultures."}));
    punisher.adjust=(u,e)=>{
      const n=qty(e,tor.name), regular=Math.min(u.Vulture||0,Math.max(0,n-qty(e,fromBase)));
      u.Vulture=(u.Vulture||0)-regular;
      u["Vulture Punisher"]-=n-regular;
    };
    F("Airborne Ogryn Company",275,"4 Ogryn,Bone’ead,4 Valkyrie",[comm,og,v]);
    for (const sect of army.sections) for (const f of sect.forms) check(f,e=>qty(e,"Sentinels")===1&&"Sentinels · 2 required");
    for (const f of forms()) if (has(f,"Sky Talon")) {
      const need=e=>countOf(units(e),...s.split("|"))/2;
      alter(f,"Sky Talon",{limit:e=>Math.floor(need(e))});
      check(f,e=>qty(e,"Sky Talon")&&qty(e,"Sky Talon")!==need(e)&&"Sky Talon · one per two Sentinels");
    }
    air("Imperial Ally Formations");rows("Lightning Squadron:150:2 Lightning Strike Fighter|Marauder Squadron:250:2 Marauder Bomber");
    F("Thunderbolt Squadron",150,"2 Thunderbolt Fighter",[o("Thunderbolt Fighter",75)]);
    F("Orbital Support",150,"Lunar Class Cruiser",[swap("Lunar Class Cruiser","Emperor Class Battleship",1,50)],1);
  }
  {
    start(8,2,"2+"); unique("Regimental Commander");
    const cavalry="Group ruling · Strategy rating 2. Initiative rating 2+ for all formations except Titans, which have an initiative rating of 1+.";
    REFERENCE_DATA.armies["netea-"+source.id].initiativeText="<p>"+cavalry+"</p>";
    // The source is silent on ratings. Put the agreed values alongside that caveat.
    const caveat=REFERENCE_DATA.armies["netea-"+source.id].rules.map(key=>REFERENCE_DATA.rules[key]).find(rule=>rule.name==="Initiative & strategy");
    if (caveat) caveat.body+="<p>"+cavalry+"</p>";
    ruling("The Regimental Commander uses the Dragoon Commander profile with Supreme Commander. Only one per army.");
    amend("Regimental Commander",(p,cards)=>{
      const base=cards.get("Dragoon Commander");
      return {...base,name:p.name,abilities:[...base.abilities,"Supreme Commander"],
        notes:[...base.notes.map(s=>s.replace(/\bCommander\b/,"Supreme Commander")),"<p>Group ruling · Dragoon Commander profile with Supreme Commander, 0–1 per army. Supreme Commander follows the author’s forum post 621303.</p>"]};
    });
    rules(r=>sum(r.entries,"Commissar")>Math.floor(r.budget/500)&&"Mounted Commissars · 1 per 500 points");
    const a=S("Mounted Battalions","2+ Dragoon Battalions");
    const dr=o("4 Dragoon",50);
    F("Dragoon Battalion",200,"Dragoon Commander,8 Dragoon",[comm,swap("Dragoon Commander","Regimental Commander",1,50),dr,o("2 Cuirassiers",25,3,"-2 Dragoon,2 Cuirassier"),g("Support Weapons",1,"4 Dragoon Fire Support:100|4 Dragoon Mortar:100")]);
    rules(r=>selected(r,"Dragoon Battalion").length<2&&"Dragoon Battalion · ≥ 2");
    F("Lancer Battalion",300,"Lancer Commander,8 Lancer",[comm,o("4 Lancer",75)],2);
    F("Super Heavy Tank Battalion",500,"",[mix(3,"Baneblade|Shadowsword|Stormhammer|Stormsword"),dr,comm]);
    ratio(2,a,S("Independent Companies","≤ 2 per Mounted Battalion"));
    rows("Recon Company:150:6 Lancer|Tachanka Company:125:6 Tachanka|Tank Company:300:6 Ragnarok|Assault Gun Battery:400:6 Volos",[comm]);
    F("Regimental Artillery Battery",150,"3 Horse Limber,3 Heavy AA Gun",[comm,o("Howitzers",0,1,"-3 Heavy AA Gun,3 Howitzer")]);
    F("Heavy Tank Company",200,"Baneblade",[comm,swap("Baneblade","Shadowsword")]);
    air("Imperial Navy & Titan Legions");navy();rows("Warhound Pack:500:2 Warhound Titan|Warlord Titan:825",[],"1+");
    const priority=e=>["Dragoon Battalion","Lancer Battalion"].includes(e.name);
    rules(r=>r.entries.some(e=>priority(e)&&!qty(e,"Commissar")) && r.entries.some(e=>!priority(e)&&qty(e,"Commissar")) &&
      "Mounted Commissars · assign to Dragoon and Lancer Battalions first");
    army.reminders=r=>{
      const n=Math.floor(r.budget/500)-sum(r.entries,"Commissar");
      return n>0?["Unassigned Mounted Commissars · "+n]:[];
    };
    for (const f of forms()) {
      if (f.name==="Recon Company") view(f,"Lancer",(e,n)=>[[n,"Scout",p=>({notes:notes(p,"Scout")})]]);
      kits(f,"Tachanka",[["Autocannon",[0,1]],["Swivel-mount Twin Stubbers",[0,2]]]);
      if (army.sections[0].forms.includes(f)) { f.base["Battle Honours · Leader"]=1; f.units=Roster.counted(f.base); }
    }
  }
  const aspects="Dire Avengers|Striking Scorpions|Howling Banshees|Fire Dragons|Warp Spiders|Dark Reapers|Swooping Hawks|Shining Spears";
  const gate=(max=1,spirit=false)=>F("Wraithgate",50,"Wraithgate",spirit?[swap("Wraithgate","Spiritgate",1,50)]:[],max,"—");
  const bones=o("Bonesinger",50);
  function eldarShip() {
    const f=F("Spacecraft",150,"Wraithship",[swap("Wraithship","Dragonship",1,150)],1);
    for (const key of ["Wraithship","Dragonship"]) kits(f,key,[["Orbital Bombardment",[0]],["Pin-Point Attack",[1]]],true);
  }
  const waves=n=>[o("Wave Serpent",50,Math.ceil(n/2)),o("Falcon",50,n)];
  const walkers=()=>F("War Walkers",150,"4 War Walker",[o("War Walker",25,2)]);
  for (const y of [false,true]) {
    start(y?12:9,y?4:5,"2+");unique("Bonesinger","Seer Council");
    S("Individuals");gate(1,y); F("Avatar",0,y?"Avatar":"Avatar,Spear of Khaine",[],1,y?"2+":"1+");
    const a=S("Warhosts");
    const engines=()=>F(y?"Engine of Vaul Warhost":"Engines of Vaul",250,"",[mix(1,"Cobra|Scorpion|Storm Serpent"),g("Additional engines",2,"Cobra|Scorpion|Storm Serpent").map(x=>({...x,name:"+ "+x.name,cost:y?200:250})),y?[bones,o("Farseer",25)]:[]]);
    const titans=()=>{F("Phantom",750,"Phantom Titan",y?[bones]:[],undefined,"1+");F("Warlock",850,"Warlock Titan",y?[bones]:[],1,"1+");};

    if (y) {engines();titans();}
    else check(F("Black Guardian Warhost",175,"2 Farseer,6 Guardian",[o("2 Guardian",25,2),swap("Guardian","Heavy Weapon Platform",4),o("Jetbike",0,2,"-2 Guardian,Jetbike",{group:"Jetbikes",groupMax:2}),o("Vyper",0,2,"-2 Guardian,Vyper",{group:"Jetbikes",groupMax:2}),o("Wraithguard",50,3),o("3 Wraithlord",175),waves(10),o("3 Support Weapon Platform",50),swap("Farseer","Seer Council",1,100)],undefined,e=>qty(e,"Seer Council")?"1+":"2+"),e=>qty(e,"Wraithguard")===1?"Wraithguard · 2–3":qty(e,"Heavy Weapon Platform")>3&&qty(e,"2 Guardian")!==2?"4 Heavy Weapon Platforms require 4 additional Guardians.":"");
    ratio(2,a,S("Troupes","≤ 2 per Warhost"));
    if(y) {
      rows("Eldar Hornet:250:5 Eldar Hornet|Wraith Knight:375:3 Wraith Knight");
      F("Void Spinner",275,"Void Spinner",[o("Void Spinner",275,2)]);
      ratio(0.5,"Engine of Vaul Warhost","Void Spinner");
    } else {engines();walkers();F("Ranger",100,"4 Ranger",[o("Ranger",25,4)]);}
    F("Night Spinner",175,"3 Night Spinner");
    F("Swords of Vaul",250,"5 Falcon",[o("Falcon",50),swap("Falcon","Fire Prism",6,15),swap("Falcon","Firestorm",2)]);
    const n=y?6:4;
    check(F("Aspect Warrior Troupe",y?225:175,"",[mix(n,aspects),waves(n),o("Exarch",25)],undefined,"1+"),e=>{
      const spaces=2*qty(e,"Wave Serpent")+qty(e,"Falcon");
      return spaces&&spaces!==n-qty(e,"Shining Spears")-qty(e,"Warp Spiders")-qty(e,"Swooping Hawks")?"Take exactly enough transport.":"";
    });
    F("Windrider",200,"",[mix(6,"Jetbike|Vyper")]);
    air("Spacecraft, Aircraft & Titans");eldarShip();
    rows("Nightwings:300:3 Nightwing Interceptor|Vampire:200:Vampire Raider");
    F("Revenants",650,"2 Revenant Titan",[],undefined,"1+");
    if (y) F("Vampire Hunter",275);
    else {
      titans();F("Phoenix",325,"3 Phoenix Bomber"); F("Revenant",350,"Revenant Titan",[],undefined,"1+");
      rules(r=>selected(r,"Revenant").length===1&&!selected(r,"Revenants").length&&"Revenant requires another Revenant or Revenants formation.");
    }
    for (const f of forms()) {
      const pulsars=n=>p=>({weapons:fitted(p,n===2?[0,4]:[0,1,2,3,4]).weapons.map(([name,...rest])=>[name.replace("1–2×",n+"×"),...rest])});
      kits(f,"Phantom Titan",[["2 Titan Pulsars",[0,4],pulsars(2)],["Titan Pulsar + Titan Power Fist",[0,1,2,3,4],pulsars(1)]],true);
      kits(f,"Warlock Titan",[["Psychic Lance + Titan Pulsar",[0,1,2,6]],["Psychic Lance + Titan Power Fist",[0,1,3,4,5,6]]],true);
      if (f.name==="Black Guardian Warhost") check(f,e=>{
        const u=units(e), waves=u["Wave Serpent"]||0, falcons=u.Falcon||0, wg=u.Wraithguard||0;
        if (!(waves+falcons)) return "";
        if (u.Wraithlord||u["Support Weapon Platform"]) return "Black Guardian · Wraithlords and Support Weapon Platforms cannot join this transport option";
        return (waves<wg || waves!==wg+rhinos(countOf(u,"Farseer","Guardian","Heavy Weapon Platform","Seer Council")-falcons) ||
          falcons>countOf(u,"Farseer","Guardian","Heavy Weapon Platform","Seer Council")) && "Black Guardian · transport the entire formation. Each Wraithguard requires a Wave Serpent.";
      });
      if (y&&f.name==="Aspect Warrior Troupe") check(f,(e,r)=>!qty(e,"Wave Serpent")&&!qty(e,"Falcon") &&
        n>qty(e,"Shining Spears")+qty(e,"Warp Spiders")+qty(e,"Swooping Hawks") &&
        !r.entries.some(x=>x.name==="Vampire"||x.name==="Wraithgate"||numberOf(x,"Storm Serpent")) &&
        "Aspect Warriors · transport, Vampire Raider or Webway Portal required");
    }
  }
  {
    start(10,"4 / 5","1+");
    ruling("A formation may take one or two Harlequin Venoms for 25 points. They cannot carry a full Troupe or Mimic. The Grand Masque majority counts formations on both sides, excluding Individuals. Compare allied aircraft and spacecraft with allied ground units, excluding characters and Individuals.");
    const formation=e=>(e.form.originalSection||e.section)!=="Individuals";
    const grand=r=>r.entries.filter(e=>formation(e)&&!e.form.ally).length>r.entries.filter(e=>formation(e)&&e.form.ally).length;
    army.strategy=r=>grand(r)?(sum(r.entries,"Great Harlequin")?5:4):
      REFERENCE_DATA.armies[r.entries.find(e=>e.form.ally)?.form.ally]?.strategy??4;
    unique("Great Harlequin","Solitaire");
    S("Individuals");
    F("Laughing God",0,"Cegorach",[],1,"—");
    gate().costFn=(e,r)=>sum(r.entries,"Great Harlequin")?0:50;
    rules(r=>selected(r,"Laughing God").length&&!sum(r.entries,"Great Harlequin")&&"Laughing God requires a Great Harlequin.");
    const l=o("Troupe Leader",50),t=[o("Shadowseer",50),o("Solitaire",125),o("Harlequin Venom",q=>25*Math.ceil(q/2),2,"Harlequin Venom",{
      note:"One or two for 25 points. Two cannot carry a full Troupe or Mimic. Choose another transport or deploy on foot."}),waves(10),o("Raider",50,5),o("Barge of Pleasure",125,2)];
    const a=S("Harlequin Warhosts");
    F("Troupe",250,"6 Player",[l,t,o("Death Jester",50,2),o("Great Harlequin",125)]);
    ratio(2,a,S("Harlequin Troupes","≤ 2 per Warhost"));
    F("Promenade",200,"5 Harlequin Jet Bike",[l]);F("Mimic",250,"6 Mime",[o("Master Mime",50),t]);F("Animation",250,"3 Harlequin Wraithlord");
    for (const slug of ["eldar-biel-tan","dark-eldar"]) {
      const host=ARMIES.get(slug);
      for(const s of host.sections.filter(s=>!s.expansion)) {
        S(ARMY_INDEX[slug].title+" · "+s.name);
        allied(slug,s,f=>!["Phantom","Revenants","Warlock"].includes(f.name));
      }
      rules(r=>{
        const entries=r.entries.filter(e=>e.form.ally===slug).map(e=>({...e,section:e.form.originalSection,form:e.form.originalForm}));
        if(!entries.length)return "";
        const local={...r,army:slug,entries};
        const characters=new Set(REFERENCE_DATA.armies[slug].profiles.map(i=>REFERENCE_DATA.profiles[i]).filter(p=>p.type==="CH").map(p=>p.name));
        let ground=0,air=0;
        for (const e of entries.filter(formation)) {
          // Count the actual complement after additions and replacements, before localization.
          for (const [unit,n] of Object.entries(e.form.unitCounts(e,local))) {
            if (n<=0||characters.has(unit)||unit==="Pin-Point") continue;
            if (e.section.includes("Aircraft")||unit==="Slavebringer") air+=n;
            else ground+=n;
          }
        }
        if (air>ground) return "Allied aircraft and spacecraft ("+air+") exceed allied ground units ("+ground+").";
        return host.validate(local,host).join(" ");
      });
    }
    rules(r=>new Set(r.entries.map(e=>e.form.ally).filter(Boolean)).size>1&&"Choose either Biel-Tan or Dark Eldar.",
      r=>sum(r.entries,"Great Harlequin")&&!grand(r)&&"Great Harlequin requires more Harlequin formations than allies, excluding Individuals.");
    for (const f of forms()) {
      if (f.ally) {
        if (f.name==="Tormentor") {
          f.hidden=true;
          rules(r=>r.entries.some(e=>e.form===f)&&"Harlequins · allied Titans are not permitted");
        }
        continue;
      }
      if (!has(f,"Harlequin Venom")) continue;
      check(f,(e,r)=>{
        const u=units(e), craft=2*qty(e,"Wave Serpent")+qty(e,"Falcon"), dark=2*qty(e,"Raider")+4*qty(e,"Barge of Pleasure"), venom=qty(e,"Harlequin Venom");
        if (!craft&&!dark&&!venom) return "";
        if ([craft,dark,venom].filter(Boolean).length>1 || r.entries.some(x=>x.form.ally===(craft?"dark-eldar":dark?"eldar-biel-tan":"none")))
          return "Transport · choose only Venoms, Biel-Tan or Dark Eldar. Match allied vehicles to the allied list.";
        return craft+dark+venom!==countOf(u,"Player","Mime","Death Jester","Solitaire") && "Transport · exactly one place per infantry unit";
      });
    }
    rules(r=>sum(r.entries,"Great Harlequin")+sum(r.entries,"Archon")+sum(r.entries,"Autarch")>1&&"Only one Supreme Commander across both contingents");
  }
  {
    start(11,4,"2+");unique("Bonesinger");
    ruling("Fusion Lance and Psychic Lance are each limited to one per Titan. Only Warlock Titans can take a Psychic Lance.");
    S("Individuals");gate();
    const a=S("Battle Titan Formations");
    for (const w of [true,false]) {
      const name=w?"Warlock Titan":"Phantom Titan";
      F(name,w?825:750,name,[bones,w?[]:o("Titan Exarch",50),gear("Battle Titan Weapons",2,"Titan Pulsar|Power Fist|Fusion Lance:25:1|Titan D-Cannon|Tremor Cannon:25|Titan Bright Lance|Titan Suncannon"+(w?"|Psychic Lance:25:1":""))],undefined,"1+");
    }
    ratio(1,a,S("Scout Titan Formations","≤ 1 per Battle Titan Formation"));
    const w="Sonic Lance Pair|Revenant Pulse Laser Pair|Paired Suncannons";
    F("Revenant Twins",650,"2 Revenant Titan",[gear("Scout Titan Weapons",2,w)],undefined,"1+");
    F("Revenant Solo",350,"Revenant Titan",[gear("Scout Titan Weapons",1,w)],1,"1+");
    air("Titan Clan Support Units");
    F("Wraithknight Troupe",350,"3 Wraithknight",[gear("Wraithknight Weapon",1,"Heavy Wraithcannons|Suncannon|Ghostglaive & Scattershield")],undefined,"1+");
    F("Wraithlord Troupe",250,"4 Wraithlord Harrier",[o("Wraithlord Harrier",100),swap("Wraithlord Harrier","Wraithlord Harbinger",5),swap("Wraithlord Harrier","Wraithseer",1,50)]);
    rows("Titan Clan Air Superiority Squadron:300:3 Nightwing Interceptor|Titan Clan Air Support Squadron:325:3 Phoenix Bomber|Titan Clan Vampire:300:Lugganath Vampire Hunter");eldarShip();
  }
  {
    start(13,3,"2+");unique("Exodite Dragon King");
    S("Individuals");gate(2);F("Great Drake",50,"Great Drake",[],1);
    ruling("The specific Wraithgate entry allows up to two Wraithgates.");
    rules(r=>selected(r,"Great Drake").length&&!sum(r.entries,"Dragonsinger")&&"Great Drake requires a Dragonsinger.");
    const a=S("Warhosts"),p=g("Character",1,"Exodite Dragon Prince:25|Dragonsinger:25");
    F("Exodite Dragon Knights",300,"8 Exodite Dragon Knight",[p,o("Exodite Dragon King",100,1,"Exodite Dragon King",{group:"Character"})]);
    F("Exodite Wind Knights",225,"6 Exodite Wind Knight",[p,o("2 Exodite Wind Knight",pair(75,125),2)]);
    ratio(1,"Exodite Dragon Knights","Exodite Wind Knights");
    ratio(2,a,S("Troupes","≤ 2 per Warhost"));ratio(1,a,"Raptor Outriders");ratio(1,a,"Huntsmen");
    rows("Raptor Outriders:200:6 Raptor Outrider|Dragon Riders:200:6 Dragon Rider");
    F("Megadon Troupe",200,"5 Megadon",[swap("Megadon","Void Watcher Megadon",2,25)]);
    F("Great Megadons",200,"Great Sword Megadon",[o("Great Sword Megadon",200,2),swap("Great Sword Megadon","Thundersaur",3)]);
    F("Exodite Militia",150,"7 Exodite Militia",[swap("Exodite Militia","Heavy Weapon Platform",3)]);
    F("Outcast Rangers",100,"4 Outcast Ranger",[o("Outcast Ranger",25,2)],1);walkers();
    for(const n of ["Raptor Herder","Dragon Keeper"]) F(n,225,"6 "+n,[o("2 "+n,50),p]);
    F("Huntsmen",175,"5 Huntsmen",[o("Dragonsinger",25)]);
    air("Craftworld Support, Allies & Massive Creatures");
    for (const [n,c] of [["Corsair Nightwing Interceptor",75],["Corsair Void Dragon Phoenix Bomber",100]]) F(n,225,"2 "+n,[o(n,c)],1);
    rows("Corsair Spacecraft:200:Eclipse Cruiser:1|Colossal Carnosaur:350:Colossal Carnosaurus|Colossal Carnosaur Pack:650:2 Colossal Carnosaurus|Thunder Beast:575");
    F("Eldar Knights",350,"",[mix(3,"Fire Gale|Bright Stallion|Towering Destroyer")],undefined,"1+");
  }
  {
    start(14,3,"2+");
    const edition=ARMY_INDEX["netea-"+source.id];
    edition.date=edition.menuEdition="2.31b Beta";
    ruling("This list uses the 2.31b Beta tables. Hell-Striders are fielded as six for 225 points. No price is listed for additional Hell-Striders.");
    const a=S("Battle Titans"),battle=section;
    const b=S("Greater Daemon Engines"),greater=section;
    const possession="Greater Daemon Possession";
    const template=ARMIES.get("chaos-space-marine-black-legion").sections.find(s=>s.forms.some(f=>f.ttlClass));
    for (const original of template.forms) {
      const {countsAs,...form}=original;
      form.options=Roster.options(original).map(opt=>opt.equipment?{...opt,initial:0,legacyQuantity:undefined}:opt);
      const isBattle=["Emperor","Warlord","Reaver"].includes(form.ttlClass);
      form.reference=e=>{
        const result=original.reference(e);
        if (form.ttlClass==="Emperor"||qty(e,possession)) result.profiles=result.profiles.map(p=>({...p,abilities:[...p.abilities,"Supreme Commander"],notes:p.notes.filter(t=>!t.includes("Allied Greater Daemon Possession"))}));
        return result;
      };
      (isBattle?battle:greater).forms.push(form);
    }
    const tagged=(mark,f)=>Object.assign(f,{ttlMark:mark});
    for (const [name,n,price,mark] of [["Retlaxi Death Wheel",275,500,"Chaos Undivided"],["Lord of Battles",375,700,"Khorne"],["Greater Brass Scorpion",225,400,"Khorne"]])
      tagged(mark,F(name,n,name,[o(name,price-n)]));
    const c=S("Lesser Daemon Engines");
    for (const [name,n,cost,price,mark] of [["Hell-Scourge",2,225,75,"Slaanesh"],["Hell-Knight",3,225,60,"Slaanesh"],["Hell-Strider",6,225,0,"Slaanesh"],["Renegade Knight",2,225,75,"Chaos Undivided"],["Mauler Knight",2,225,75,"Khorne"],["Decay Knight",2,225,75,"Nurgle"],["Change Knight",2,225,75,"Tzeentch"],["Daemonic Assault Engine",4,225,55,"Khorne"],["Cannon of Khorne",4,200,45,"Khorne"]])
      tagged(mark,F(name,cost,n+" "+name,price?[o(name,price,2)]:[]));
    forms().find(f=>f.name==="Hell-Strider").note="Six Hell-Striders for 225 points. No price is listed for additional units.";
    for (const mark of ["Chaos Undivided","Nurgle","Tzeentch"]) tagged(mark,F("Defiler · "+mark,200,"4 Retlaxi Pattern Defiler",[o("Retlaxi Pattern Defiler",45,2)]));
    S("Daemon Pool"); F("Lesser Daemons",15,"Lesser Daemon",[o("Lesser Daemon",15,299)],1,"—");
    air("Chaos Navy",4);rows("Hell Blade Squadron:200:3 Hell Blade Fighter|Hell Talon Squadron:225:2 Hell Talon Fighter-Bomber|Harbringer:350:Harbringer Bomber|Chaos Battleship:200:Despoiler Class Battleship:1");
    const emperor=r=>r.entries.filter(e=>e.form.ttlClass==="Emperor").length;
    const allowance=r=>selected(r,a).length+emperor(r)+sum(r.entries,possession);
    unique("Eye of the Gods");
    rules(r=>emperor(r)+sum(r.entries,possession)>1&&possession+" · 0–1",
      r=>selected(r,b).length>allowance(r)&&"Greater Daemon Engines · 1 per Battle Titan or Greater Daemon Possession",
      r=>selected(r,c).length>allowance(r)+selected(r,b).reduce((n,e)=>n+(e.name.includes(" Pair")?2:e.form.ttlClass==="Warhound"?1:1+e.counts[0]),0)&&"Lesser Daemon Engines · 1 per Battle Titan, Greater Daemon Engine model or Greater Daemon Possession");
    for (const [m,n] of [["Khorne","Slaanesh"],["Nurgle","Tzeentch"]])
      rules(r=>[m,n].every(x=>r.entries.some(e=>e.form.ttlMark===x))&&"Eternal Animosity · "+m+" / "+n);
  }
  {
    start(15,4,"1+");unique("Daemon Prince","Favoured of Khorne");
    S("World Eaters Core Formations","≤ 4 upgrades");
    const w=g("Assault Walkers",2,"Defiler:75|2 World Eaters Dreadnought:75");
    const fav=o("Favoured of Khorne",50,1,"Blood Lord");
    const pact=[o("Daemonic Pact",25),o("Keeper of Chains",25),o("Keeper of Skulls",50)];
    const prince=unit=>o("Daemon Prince",50,1,"-1 Skull Lord,-1 "+unit+",Daemon Prince");
    const tr=n=>[o("Dreadclaws",n*5,1,"-"+n/2+" Rhino,Dreadclaws"),g("Transport",n/4,"2 Slaughterfiend:125:"+n/4+":-2 Rhino,2 Slaughterfiend|2 Land Raider:125:"+n/4+":-2 Rhino,2 Land Raider"),o("No Rhinos",0,1,"-"+n/2+" Rhino")];
    const core="Berzerker Retinue";
    F(core,300,"Skull Lord,4 World Eaters Legionaire,4 Khorne Berzerker,4 Rhino",[w,pact,prince("World Eaters Legionaire"),tr(8),fav,o("World Eaters Predator",50,3)]);
    F("Bike Retinue",250,"Skull Lord,6 World Eaters Bike",[pact,o("World Eaters Bike",25,2)]);
    F("Terminator Retinue",350,"Skull Lord,4 World Eaters Terminator",[pact,fav,prince("World Eaters Terminator"),o("World Eaters Terminator",75,4)]);
    F("Possessed Retinue",200,"Skull Lord,4 World Eaters Possessed,Daemonic Pact",[prince("World Eaters Possessed"),fav]);
    F("Chosen Retinue",200,"Skull Lord,4 World Eaters Chosen,2 Rhino",[w,pact,tr(4),fav]);
    upgrades(section.forms,4);
    ratio(4,core,S("World Eaters Auxiliary","≤ 4 per Berzerker Retinue"));
    F("Bloodpack",375,"5 Khorne Berzerker,3 Slaughterfiend");
    F("Defiler Engines",275,"4 Defiler",[w],undefined,"2+");
    F("Juggernauts of Khorne",250,"5 Khorne Juggernaut",[o("Khorne Juggernaut",50,3)]);
    F("Khorne Assault Engines",250,"4 Khorne Assault Engine",[w,o("5 Blood Slaughterers",0,1,"-4 Khorne Assault Engine,5 Blood Slaughterer")],undefined,"2+");
    F("Khorne Support Engines",275,"",[w,mix(4,"Doomblaster|Hellfire Cannon")],undefined,"2+");
    air("Chaos Navy & War Engines of Khorne");
    rows("Hellblades:200:3 Hellblade Interceptor|Helltalons:250:2 Helltalon Fighter Bomber",[],"2+");
    F("Spacecraft",150,"Devastation Class Cruiser",[swap("Devastation Class Cruiser","World Eaters Battle Barge",1,100)],1,e=>e.counts[0]?"1+":"2+");
    F("Greater Brass Scorpions",200,"Greater Brass Scorpion",[o("Greater Brass Scorpion",200,2)]);
    F("Lord of Battle",425,"Lord of Battle",[o("Lord of Battle",375)]);F("Banelord Titan",800,"Banelord Titan",[o("Leader",25)]);
    S("Daemon Pool");for (const name of ["Bloodthirster","Bloodletter","Flesh Hound"]) {
      const p=name==="Bloodthirster"?50:15;
      F(name,p,name,[o(name,p,299)],1,"—");
    }
    ruling("Each Daemonic Pact, including the built-in Pact of a Possessed Retinue, adds one free Bloodletter or Flesh Hound to the army’s Daemon Pool.");
    const lesser=["Bloodletter","Flesh Hound"], gift="Free Lesser Daemon";
    army.pool=r=>{
      const total={},free={};
      const pacts=r.entries.reduce((n,e)=>n+numberOf(e,"Daemonic Pact"),0);
      for (const key of ["Bloodthirster",...lesser]) {
        free[key]=sum(r.entries,gift+" · "+key);
        total[key]=free[key]+selected(r,"Daemon Pool").reduce((n,e)=>n+numberOf(e,key),0);
      }
      const pending=pacts-countOf(free,...lesser);
      if (pending>0) total["Lesser Daemon (unassigned)"]=pending;
      return pacts?"Daemon Pool · "+Roster.counted(total)+" · "+pacts+" free from Daemonic Pact"+(pacts===1?"":"s"):"";
    };
    for (const f of forms()) {
      if (possible(f,"Daemonic Pact")) {
        const choices=pick(f,gift,lesser.map(k=>[k]),e=>numberOf(e,"Daemonic Pact"),true);
        f.note="Each Daemonic Pact adds one free Lesser Daemon to the army’s Daemon Pool. Select its type below.";
        f.poolUnit=e=>lesser[choices(e).indexOf(1)];
        view(f,"Daemonic Pact",(e,n)=>[[n,f.poolUnit(e)?"Daemon Pool · "+f.poolUnit(e):""]]);
      }
      for (const key of ["World Eaters Bike","World Eaters Terminator","No Rhinos"]) alter(f,key,{configuration:true});
      if (has(f,"Daemon Prince")) {
        f.options.push(o("Wings",0,1,"",{configuration:true,conditional:true,limit:e=>qty(e,"Daemon Prince")}));
        view(f,"Daemon Prince",(e,n)=>qty(e,"Wings")?
          [[n,"Wings",p=>({speed:"30cm",armour:"4+",notes:notes(p,"Jump Packs")})]]:[[n,"On foot",()=>({speed:"15cm",armour:"3+"})]]);
      }
      if (has(f,"Favoured of Khorne")) check(f,e=>qty(e,"Favoured of Khorne")&&!countOf(units(e),"Daemon Prince","Skull Lord")&&
        "Favoured of Khorne · Skull Lord or Daemon Prince required");
      kits(f,"Khorne Assault Engine",[["Cannons",[0,2]],["Guns",[1,2]]]);
      if (!has(f,"Dreadclaws")) continue;
      const passengers=u=>countOf(u,"World Eaters Legionaire","Khorne Berzerker","World Eaters Chosen","World Eaters Dreadnought");
      const hosts=["World Eaters Legionaire","Khorne Berzerker","World Eaters Dreadnought","Defiler","World Eaters Predator"];
      if (f.name===core) {
        alter(f,"Daemon Prince",{delta:{"Skull Lord":-1,"Daemon Prince":1}});
        const choice=pick(f,"Skull Lord host",hosts.map(k=>[k]),e=>qty(e,"Daemon Prince"),true);
        hosts.forEach((key,i)=>{
          const x=f.options[f.options.length-hosts.length+i];
          x.limit=e=>qty(e,"Daemon Prince")&&beforeAdjust(f,e,key)>0?1:0;
        });
        f.adjust=(u,e)=>{
          const index=choice(e).indexOf(1);
          // Historical saves implicitly replaced a Legionaire.
          if (u["Daemon Prince"]) {
            const key=hosts[Math.max(0,index)];
            u[key]=(u[key]||0)-1;
          }
        };
      }
      alter(f,"Dreadclaws",{delta:{Dreadclaws:1},price:(q,e)=>q*5*passengers(units(e)),note:"5 points per transported unit"});
      const original=f.adjust;
      f.adjust=(u,e)=>{
        original?.(u,e);
        if (qty(e,"Dreadclaws")||qty(e,"No Rhinos")) u.Rhino=0;
        else u.Rhino=Math.max(0,rhinos(countOf(u,"World Eaters Legionaire","Khorne Berzerker","World Eaters Chosen","Daemon Prince"))-2*qty(e,"Transport"));
      };
      check(f,(e,r)=>{
        if (!qty(e,"Dreadclaws")) return "";
        if (qty(e,"Transport")||qty(e,"No Rhinos")||countOf(units(e),"Daemon Prince","Defiler","World Eaters Predator"))
          return "Dreadclaws · only Legionnaires, Berzerkers, Chosen and Dreadnoughts. Replace all ground transport.";
        return !selected(r,"Spacecraft").length&&"Dreadclaws · Spacecraft required";
      });
    }
  }
  {
    start(16,3,"2+");
    const a=S("Dark Mechanicum Cohort","≤ 3 upgrades");
    const tr=n=>g(n,1,[2,3,4].map(q=>q+" "+n+":"+((q-1)*25)).join("|"));
    const t=tr("Triaros"),k=g("Krios",1,"2 Krios Battle Tank:75|Krios Venator:50|2 Krios Venator:100");
    const i=o("Warpcrawler Icarus",75),s=o("2 Dark Servitor",25),c=o("Warpcrawler",50),r=g("Robots",2,"2 Tainted Robot:50:1|Replace Praetorians:0:1:-2 Dark Preatorian,2 Tainted Robot"),h=o("Tech-Heretek",25);
    const hf=g("Hell-Forged",1,"Defiler:75|2 Defiler:125|Decimator:75|2 Decimator:125|2 Forgefiend:100|2 Maulerfiend:100");
    F("Dark Vanguard",225,"8 Dark Vanguard,Alpha Unit",[o("Dark Vanguard",25,3),s,t,i,k,hf]);
    F("Dark Rangers",200,"6 Dark Ranger,Alpha Unit",[r[0],t,s,c,i]);
    ratio(2,a,S("Assault Maniples","≤ 2 per Cohort"));
    F("Heavy Assault",250,"5 Dark Preatorian",[t,c,s,h,r]);
    F("Warp Speartip",200,"6 Warp Stalker",[o("Mechanicum Princeps",25),h,hf,o("Warp Stalker",25,3),swap("Warp Stalker","Dark Infiltrator",3),tr("Mechanicum Termite")]);
    F("Crawlers",200,"4 Warpcrawler",[i,c,swap("Warpcrawler","Warpcrawler Icarus",1,25,"Icarus Array")]);
    ratio(1,a,S("Support Maniples","≤ 1 per Cohort"));
    F("Tech-Guard",175,"5 Possessed Kataphron",[h,r[0],hf]);rows("Armored Vanguard:225:6 Krios Battle Tank|Armored Support:250:6 Krios Venator",[k]);
    F("Drone Unit",150,"4 Mechanicum Blight-drone");
    F("Engine Support",225,"4 War Dog");
    for (const sect of army.sections) upgrades(sect.forms,3);
    ratio(1,a,S("Hell-Forged","≤ 1 per Cohort"));
    const dread=o("Dreadblade",125);
    for(const n of ["Defiler","Decimator"])F(n+"s",n==="Defiler"?275:300,"4 "+n,[o(n,75,2),dread],undefined,"1+");
    F("Mechanicum Fiends",225,"4 Forgefiend",[o("Forgefiend",50,2),swap("Forgefiend","Maulerfiend",6),dread],undefined,"1+");
    F("Hell-Forged Karacnos",300,"4 Hell-Forged Karacnos",[],undefined,"1+");
    air("War Engines of the Mechanicum");
    F("Knight Mechanicum",350,"3 Knight Despoiler",[o("Knight Despoiler",n=>n===3?250:100*n,3),swap("Knight Despoiler","Knight Desecrator",6),o("2 War Dog",100)],undefined,"1+");
    F("Knight Rampagers",225,"2 Knight Rampager",[o("Knight Rampager",100,3),o("2 War Dog",100)],undefined,"1+");
    F("Knight Tyrant",250,"Knight Tyrant",[o("Knight Tyrant",250),o("3 War Dog",150)],undefined,"1+");
    F("Hellforge Dreadblades",275,"2 Dreadblade",[o("2 War Dog Thrall",125)],undefined,"1+");
    rows("Mechanicum Hellbore:150:Mechanicum Hellbore:1|Corrupted Acastus:375:Corrupted Acastus:1");
    ruling("Heavy Assault may both replace two Praetorians and add two Tainted Robots as one upgrade. Each War Dog may take either, both or neither of its two optional systems. This does not apply to War Dog Thralls.");
    for (const f of forms()) {
      if (possible(f,"War Dog")) {
        // Original Engine Support choice names are preserved for saved links.
        const sets=[["War Dog Autocannon",[0]],["Thermal Spear",[1]],["War Dog Autocannon + Thermal Spear",[0,1]]];
        const max=e=>numberOf(e,"War Dog");
        f.options.push(...sets.map(([label])=>o(label,0,1,"",{configuration:true,group:"War Dog options",groupMin:0,groupMax:max,limit:max,
          note:"Optional per War Dog. Leave unassigned for the base profile."})));
        view(f,"War Dog",(e,n)=>[[n-qty(e,"War Dog options"),"Base profile"],
          ...sets.map(([label,ids])=>[qty(e,label),label,p=>fitted(p,[...ids,2,3])])]);
      }
      if (has(f,"2 Triaros")) {
        const needed=e=>{
          const u=units(e);
          return Math.ceil((countOf(u,"Dark Ranger","Dark Vanguard","Dark Servitor")+2*countOf(u,"Tainted Robot","Dark Preatorian"))/4);
        };
        for (const x of t) alter(f,x.name,{limit:e=>+(x.delta.Triaros<=needed(e))});
        check(f,e=>numberOf(e,"Triaros")>needed(e)&&"Triaros · maximum "+needed(e));
      }
      if (f.name==="Warp Speartip") {
        for (const k of ["Warp Stalker","Dark Infiltrator"]) alter(f,k,{upgrade:"Speartip"});
        check(f,e=>{
          const u=units(e);
          return u["Mechanicum Termite"]&&!enough(u["Mechanicum Termite"],countOf(u,"Warp Stalker","Dark Infiltrator"),3)&&
            "Mechanicum Termite · one per three Warp Stalkers or Dark Infiltrators";
        });
      }
      kits(f,"Decimator",[["2 Siege Claws",[1,2,1,2]],["Siege Claw + Strom Laser",[1,2,3]],["Siege Claw + Soulburner Petrard",[1,2,4]],
        ["Siege Claw + Butcher Cannon",[1,2,5]],["Siege Claw + C-Beam Cannon",[1,2,6]],["Double Butcher Cannons",[5,5],{},25]],true);
      const arms=[["Thunder Gauntlet",[2]],["Twin Linked Riftcannon",[3,4]],["Warped Plasma Cannon",[5]],["Dread Rocket Launcher",[6]]];
      kits(f,"Dreadblade",[["2 Thunder Gauntlets",[0,2,2]],...pairs(arms,false).map(([label,rows])=>[label,[0,...rows]])]);
      // Both lines say 0–1, with no compulsory minimum or OR.
      for (const [key,fixed,first,second] of [["Forgefiend",[],["Hades Autocannons",0],["Ectoplasma Cannon",1]],
          ["Knight Tyrant",[0,1,2,3],["Vulcano Lance",4],["Twin Plasma Destructor",5]]]) {
        if (!possible(f,key)) continue;
        const sets=[[first],[second],[first,second]];
        const chosen=pick(f,key,sets.map(s=>[s.map(x=>x[0]).join(" + ")]),e=>numberOf(e,key));
        for (const x of f.options.slice(-3)) {x.groupMin=0;x.note="Optional · 0–1 of each per model";}
        view(f,key,(e,n)=>{
          const counts=chosen(e);
          return [[n-counts.reduce((a,b)=>a+b,0),"Standard",p=>fitted(p,fixed)],...sets.map((s,i)=>
            [counts[i],s.map(x=>x[0]).join(" + "),p=>fitted(p,[...fixed,...s.map(x=>x[1])])])];
        });
      }
    }
  }
  {
    start(17,3,"2+");unique("Daemonic Possession");
    ruling("Each complete pair of Battle Titans unlocks three Lesser Chaos Titan formations and three Support formations. Warhounds do not unlock slots.");
    const a=S("Chaos Feral Battle Titans");
    const w="Assault Fist:15|Storm Caster:20|Hex Gatling:25|Doom Cannon:25";
    const ww="Talons|Hell Mortar|Hex Blaster|Cluster Missile";
    const up=[g("Chaos Mark",1,"Khorne:100|Slaanesh:125|Nurgle:125|Tzeentch:150",1),o("Daemonic Taint",75),o("Daemonic Aura",50)];
    for(const [name,n,price] of [["Carrion Lord",6,1000],["Warlord",4,600],["Reaver",3,500]])
      F(name+" Class Titan",price,name+" Class Titan",[gear("Weapons",n,n===3?"Energy Flail:10|Twin Hell Mortar:15|Scatter Blaster:30|Rocket Launcher:45":w),up,o("Daemonic Possession",100)],undefined,"1+");
    function pairedSlots(name) {
      const group=S(name,"≤ 3 per complete pair of Battle Titans");
      rules(r=>selected(r,group).length>3*Math.floor(selected(r,a).length/2)&&group+" · 3 slots per complete pair of Battle Titans");
    }
    pairedSlots("Lesser Chaos Titan Formations");
    F("Warhound Class Titan",150,"Warhound Class Titan",[gear("Weapons",2,ww),up],undefined,"1+");
    F("Demon Knights",350,"4 Demon Knight",[gear("Weapons",4,ww)]);F("Deathwheel",275);
    pairedSlots("Support Formations");
    rows("Defiler Pack:250:4 Defiler|Soulgrinders:300:4 Soulgrinder|Chaos Marine Warband:355:8 Chaos Space Marine,Lord,4 Rhino|Obliterator Cult:350:4 Obliterator|Acolytes:150:8 Cultist,Heretek,Demonic Pact|Chosen:125:4 Chaos Space Marine");
    air("Aircraft Support");F("Hellblades",200,"3 Hellblade");
    const effects={Khorne:"+1DC +2CC attacks, Cannot sustain fire",Slaanesh:"+ 5cm movement",Nurgle:"+2DC, Cannot Triple Move",Tzeentch:"+1 Void Shield, EA +2 FF MW"};
    for (const f of forms()) if (has(f,"Khorne")) {
      for (const mark of Object.keys(effects)) view(f,mark,()=>[]);
      view(f,f.name,(e,n)=>{
        const mark=Object.keys(effects).find(k=>qty(e,k));
        if (!mark) return null;
        return [[n,mark,p=>({
          speed:mark==="Slaanesh"?(parseInt(p.speed,10)+5)+"cm":p.speed,
          notes:[...p.notes.map(s=>s.replace(/DC\s*(\d+)/,(_,x)=>"DC"+(+x+(mark==="Khorne"?1:mark==="Nurgle"?2:0)))
            .replace(/(\d+) Void Shields/,(_,x)=>(+x+(mark==="Tzeentch"?1:0))+" Void Shields")),"<p>"+mark+" "+effects[mark]+"</p>"]
        })]];
      });
    }
  }
  {
    start(18,2,"2+");unique("Explorator Archmagos");
    const c=n=>g("Commander",1,"Explorator Archmagos:75|Tech Priest Dominus:50|Explorator Magos:50").map(x=>({...x,delta:{...x.delta,[n]:-1}}));
    const dis=o("Skorpius Disintegrator",35,3),du=n=>o("Skorpius Duneriders",15*n,1,n+" Skorpius Dunerider");
    S("Core Formations");
    const a="Vanguard Maniple";
    F(a,225,"8 Skitarii Vanguard",[c("Skitarii Vanguard"),du(4),dis,...["Hoplite","Peltast"].map(n=>o("Secutarii "+n,50,1,"-4 Skitarii Vanguard,4 Secutarii "+n))]);
    F("Skorpius Cohort",200,"5 Skorpius Disintegrator",[dis]);
    ratio(1,a,S("Support Formations","≤ 1 per Vanguard Maniple"));
    F("Ranger Centuria",200,"6 Skitarii Ranger");
    for(const [name,u] of [["Ironstrider Cavaliers","Ironstrider Ballistarius"],["Sydonian Dragoons","Sydonian Dragoon"]])F(name,150,"4 "+u,[o(u,25,4)]);
    ratio(2,a,S("Elite Formations","≤ 2 per Vanguard Maniple"));
    for (const u of ["Ruststalker","Infiltrator"])check(F(u+" Killclade",250,"8 Sicarian "+u,[c("Sicarian "+u),du(4),dis,o("8 Archaeopter",120)]),e=>qty(e,"8 Archaeopter")&&(qty(e,dis.name)||qty(e,"Skorpius Duneriders"))&&"Archaeopters · no Skorpius vehicles");
    F("Fulgurite Maniple",200,"6 Fulgurite Electro-Priest",[c("Fulgurite Electro-Priest"),du(3),dis]);
    rows("Hounds:175:6 Serberys Sulphurhound|Pteraxii Maniple:225:6 Pteraxii|Kastelan Maniple:275:5 Kastelan Robot,Cybernetica Datasmith");
    F("Dunecrawler Cohort",250,"5 Dunecrawler Onager",[o("Dunecrawler Onager",50,2),swap("Dunecrawler Onager","Dunecrawler Annihilator",7),swap("Dunecrawler Onager","Dunecrawler Icarian",2)]);
    F("Kataphron Maniple",200,"6 Kataphron",[c("Kataphron")]);
    air("Allies & Aircraft");
    F("Armigers",200,"4 Knight-Warglaive",[o("Helverins",0,1,"-4 Knight-Warglaive,4 Knight-Helverin")]);
    const relics=["Relic Knight Styrix","Relic Knight Magaera"], acastus=["Acastus Knight Porphyrion","Acastus Knight Mechanicus"];
    const knights=F("Questoris Reliquae",350,"3 Relic Knight Styrix",[swap(...relics,3),o("Seneschal",25),o("Acastus Knight",125,1,"")]);
    const host=pick(knights,"Seneschal host",relics.map(k=>[k]),e=>qty(e,"Seneschal")&&relics.every(k=>beforeAdjust(knights,e,k)>0)?1:0,true);
    const variant=pick(knights,"Acastus variant",acastus.map(k=>[k]),e=>qty(e,"Acastus Knight"),true);
    function carrier(e) {
      const available=relics.filter(k=>beforeAdjust(knights,e,k)>0);
      return available.length===1?available[0]:relics[host(e).indexOf(1)];
    }
    knights.adjust=(u,e)=>{
      if (!qty(e,"Acastus Knight")||!qty(e,"Seneschal")) return;
      const key=carrier(e);
      if (!key) return;
      u[key]--;
      u[acastus[variant(e).indexOf(1)]||"Acastus Knight (choose variant)"]=1;
    };
    view(knights,"Seneschal",(e,n)=>[[n,qty(e,"Acastus Knight")?acastus[variant(e).indexOf(1)]:carrier(e)]]);
    check(knights,e=>qty(e,"Acastus Knight")&&!qty(e,"Seneschal")&&"Acastus Knight requires a Seneschal.");
    ruling("The Seneschal’s Styrix or Magaera may be upgraded to either Acastus Knight variant for 125 points.");
    F("Acastus Reliquae",450,"Seneschal",[mix(2,"Acastus Knight Porphyrion|Acastus Knight Mechanicus")]);
    rows("Avenger Strike Fighters:200:2 Avenger Strike Fighter|Ark Mechanicus Battleship:200");
    for (const f of forms()) {
      if (f.name===a) {
        const infantry=["Skitarii Vanguard","Secutarii Hoplite","Secutarii Peltast"];
        const choice=pick(f,"Commander replaces",infantry.map(k=>[k]),e=>qty(e,"Commander")&&infantry.filter(k=>beforeAdjust(f,e,k)>0).length>1?1:0,true);
        infantry.forEach((key,i)=>{
          const x=f.options[f.options.length-infantry.length+i];
          x.limit=e=>x.groupMin(e)&&beforeAdjust(f,e,key)>0?1:0;
        });
        for (const x of f.options.filter(x=>x.group==="Commander")) delete x.delta["Skitarii Vanguard"];
        f.adjust=(u,e)=>{
          if (!qty(e,"Commander")) return;
          const key=infantry[choice(e).indexOf(1)]||infantry.find(k=>u[k]>0);
          u[key]=(u[key]||0)-1;
        };
      }
      kits(f,"Ark Mechanicus Battleship",[["Pinpoint",[0]],["Orbital Bombardment",[2]]],true);
      kits(f,"Ironstrider Ballistarius",[["Twin Cognis Autocannon",[0]],["Twin Cognis Lascannon",[2]]]);
    }
  }
  {
    start(19,2,"2+"); unique("Archmagos");
    ruling("The 25-point surcharge checks every weapon system on each Titan, including fixed systems and selected defences. Apply it only once per formation.");
    const a=S("Taghmata Formations"),c=g("Commander",1,"Archmagos:75|Archmagos on Abeyant:100|Magos:50"),t=o("Triaros Armoured Conveyor",50,6),p=o("Tech Priest Auxilia",50,2);
    const robots=["Vultarax Stratos-Automata","Arlatax Battle-Automata","Domitar Battle-Automata","Thanatar-Calix Siege-Automata","Thanatar-Cavas Siege-Automata"].map((n,i)=>o(n,i<3?50:75,4));
    const u=[c,t,robots];
    F("Adsecularis Tech-Thrall Covenant",175,"10 Tech Thrall,2 Tech Priest Auxilia",u);
    F("Thallax Cohort",175,"4 Thallax",[u,p,o("4 Thallax",125)]);
    F("Castellax Battle-Automata Maniple",250,"6 Castellax Battle Automata,2 Tech Priest Auxilia",u);
    ratio(3,a,S("Taghmata Support Formations","≤ 3 per Taghmata Formation"));
    F("Myrmidon Sect",275,"4 Myrmidon Destructor",[u,o("Secutors",0,1,"-4 Myrmidon Destructor,4 Myrmidon Secutor")]);
    rows("Ursarax Cohort:225:4 Ursarax|Vorax Battle-Automata Maniple:250:6 Vorax Battle-Automata",[c,p,t]);
    F("Krios Squadron",225,"4 Krios Battle Tank",[g("Variant",1,"Irradiator:0:1:-4 Krios Battle Tank,4 Krios Irradiator|Venator:0:1:-4 Krios Battle Tank,4 Krios Venator")]);
    rows("Karacnos Assault Tank Squadron:225:2 Karacnos Assault Tank|Avenger Strike Fighter Squadron:200:2 Avenger Strike Fighter|Orbital Support:200:Ark Mechanicus Battleship:1");
    for (const sect of army.sections)for (const f of sect.forms)check(f,e=>{
      const rs=robots.map(x=>qty(e,x.name));
      if(rs.includes(1)||rs[3]&&rs[4])return "Automata Maniple · 2–4 of one type";
      if(qty(e,"Commander")&&f.options.includes(p)&&!qty(e,p.name))return "Commander requires Tech-Priest Auxilia.";
      return rs.filter(Boolean).length+[t.name,p.name,"Commander"].filter(k=>qty(e,k)).length>3&&"Taghmata Upgrades · ≤ 3";
    });
    const or=S("Ordinatus Minoris Formations","≤ 1 per Taghmata Formation"); ratio(1,a,or);
    F("Ordinatus Aktaeus",150,"Ordinatus Aktaeus",[o("Ordinatus Aktaeus",150)],1);
    rows("Ordinatus Sagittar:175|Ordinatus Ulator:150");
    cap(3,or,S("Mechanicum Allies","Ordinatus Minoris + Mechanicum Allies ≤ 1/3"));rating="1+";
    rules(r=>selected(r,"Armiger Knight Talon").length>Math.floor(r.budget/1000)&&"Armiger Knight Talon · 0–1 per full 1,000 points",r=>sum(r.entries,"Archmagos")+sum(r.entries,"Archmagos on Abeyant")>1&&"Archmagos · 0–1");
    const pc=o("Preceptor",25),vp=o("Veteran Princeps",25);
    F("Armiger Knight Talon",175,"3 Armiger Knight-Moirax",[gear("Moirax",3,"2 Lightning Lock|Volkite Veuglaire & Siege Claw")]);
    F("Questoris Knight Banner",250,"2 Questoris Knight-Magaera",[pc,o("Styrix",0,1,"-2 Questoris Knight-Magaera,2 Questoris Knight-Styrix")]);
    F("Cerastus Knight-Atrapos Banner",275,"2 Cerastus Knight-Atrapos",[pc]);
    F("Acastus Knight-Asterius Banner",275,"Acastus Knight-Asterius",[pc,o("Acastus Knight-Asterius",275)]);
    const scout="Inferno Gun|Plasma Blastgun|Turbo-Laser Destructor:25|Vulcan Mega-Bolter";
    F("Warhound",275,"Warhound Class Titan",[vp,gear("Scout",2,scout)]);
    F("Warhound Pack",500,"2 Warhound Class Titan",[vp,gear("Titan 1",2,scout),gear("Titan 2",2,scout).map(x=>({...x,name:"II · "+x.name}))]);
    F("Dire Wolf",325,"Dire Wolf Class Titan",[vp]);
    const battle="Apocalypse Missile Launcher:25|Gatling Blaster:25|Laser Blaster:50|Laser Burner|Melta Cannon:50";
    for (const [n,price,mounts] of [["Reaver",550,1],["Warbringer Nemesis",650,0],["Warlord",675,2],["Warmaster",975,0]]) {
      const warm=n==="Warmaster",arms=battle+(warm?"":"|Close Combat Weapon:25|Plasma Cannon:25|Quake Cannon:75|Volcano Cannon:50");
      const opts=[vp,o("Sacred Icon",50),gear("Arm",2,arms+"|"+scout)];
      if(mounts) opts.push(o("Carapace Multilasers",50),gear("Carapace",mounts,arms+"|"+scout+"|Carapace Landing Pad|Plasma Destructor:75|Support Missile:75").map(x=>({...x,name:"Carapace · "+x.name})));
      else if(warm)opts.push(swap("Warmaster Class Titan","Warmaster Iconoclast Class Titan"),gear("Defence",1,"Anvilus Defence Batteries|Defensor Bombard Turrets"),g("Iconoclast",1,"Kirus Grav Imploder|Kirus Siege Drill"));
      else opts.push(gear("Carapace",1,"Belicosa Volcano Cannon|Mori Quake Cannon"));
      const f=F(n,price,n+" Class Titan",opts,warm?1:undefined);
      if(warm)check(f,e=>qty(e,"Iconoclast")!==qty(e,"Warmaster Iconoclast Class Titan")&&"Iconoclast · Kirus Grav Imploder OR Kirus Siege Drill");
    }
    for (const f of section.forms.filter(f=>["Warhound","Warhound Pack","Reaver","Warlord","Warbringer Nemesis","Warmaster"].includes(f.name))) {
      f.costFn=(e,r)=>{
        const total=f.cost+f.options.reduce((s,opt,j)=>s+Roster.optionCost(opt,e.counts[j],e,r),0);
        const loadouts=new Map();
        for(const [j,opt] of f.options.entries()){
          if(!opt.equipment)continue;
          const titan=opt.group.startsWith("Titan")?opt.group:"Titan";
          if(!loadouts.has(titan))loadouts.set(titan,new Set());
          if(qty(e,opt.group)!==opt.groupMin)return total;
          if(e.counts[j])loadouts.get(titan).add(opt.name.split(" · ").at(-1));
        }
        // Every model in a Warhound Pack has separate mounts. Other Titans
        // also count their fixed systems and selected non-mount options.
        const single=loadouts.get("Titan");
        if (single) {
          const key=qty(e,"Warmaster Iconoclast Class Titan")?"Warmaster Iconoclast Class Titan":f.name+" Class Titan";
          for (const [name] of cards.get(key).weapons) {
            if (name && !/Weapon Mount|^0[-–]|^and$/i.test(name)) single.add(name.replace(/^\d+x /,""));
          }
          for (const opt of f.options) if ((opt.group==="Iconoclast"||opt.name==="Carapace Multilasers")&&qty(e,opt.name)) single.add(opt.name);
        }
        return total+([...loadouts.values()].some(set=>set.size===1)?25:0);
      };
    }
    const cards=new Map(source.profiles.map(p=>[p.name,p]));
    for (const f of forms()) {
      if (has(f,t.name)) alter(f,t.name,{limit:e=>{
        const u=units(e);
        const seats=countOf(u,"Tech Thrall","Tech Priest Auxilia","Vorax Battle-Automata")-qty(e,"Archmagos on Abeyant")+
          2*countOf(u,"Thallax","Ursarax","Myrmidon Destructor","Myrmidon Secutor");
        return Math.max(0,Math.ceil(seats/4));
      }});
      // Separate activations remain upgrades of their parent for list restrictions and saves.
      if (has(f,robots[0].name)) f.activations=e=>{
        const main={...e,counts:[...e.counts]}, result=[main];
        f.options.forEach((opt,i)=>{
          const n=e.counts[i];
          if (!n||!robots.includes(opt)) return;
          const name=opt.name+" Maniple",total=opt.cost*n;
          main.counts[i]=0; main.total-=total;
          result.push({name,total,section:e.section,id:e.id,parentOption:i,counts:[],messages:[],
            form:{name,cost:total,options:[],base:{[opt.name]:n},initiative:f.initiative}});
        });
        return result;
      };
      kits(f,"Ark Mechanicus Battleship",[["Orbital Bombardment",[0]],["Pin-point Attacks",[1]]],true);
      kits(f,"Support Missile",[["Barrage Missile",[0]],["Deathstrike Missile",[1]],["Vortex Missile",[2]],["Warp Missile",[3]]]);
      if (f.name==="Armiger Knight Talon") {
        view(f,"Armiger Knight-Moirax",(e,n)=>[[n-qty(e,"Moirax")],[qty(e,"2 Lightning Lock"),"2 Lightning Locks",p=>fitted(p,[0,1])],
          [qty(e,"Volkite Veuglaire & Siege Claw"),"Volkite Veuglaire & Siege Claw",p=>fitted(p,[2,3,4],{cc:"4+",ff:"4+"})]]);
        for (const x of f.options) view(f,Object.keys(x.delta)[0],()=>[]);
      }
      if (/^Warhound/.test(f.name)) {
        const pack=f.name==="Warhound Pack";
        for (const x of f.options.filter(x=>x.equipment)) view(f,Object.keys(x.delta)[0],()=>[]);
        view(f,"Warhound Class Titan",e=>(pack?["Titan 1","Titan 2"]:["Scout"]).map(group=>{
          const selected=f.options.flatMap((x,i)=>x.group===group&&e.counts[i]?
            Array(Math.min(2,e.counts[i])).fill(x.name.split(" · ").at(-1)):[]);
          return [1,[pack?group:"",...selected].filter(Boolean).join(" · "),()=>({weapons:selected.flatMap(k=>cards.get(k)?.weapons||[])})];
        }));
      }
      if (f.name==="Warbringer Nemesis") view(f,"Warbringer Nemesis Class Titan",(e,n)=>[[n,"",p=>fitted(p,[
        ...qty(e,"Belicosa Volcano Cannon")?[0]:[],...qty(e,"Mori Quake Cannon")?[1]:[],2,3,4])]]);
      if (f.name==="Warmaster") for (const key of ["Warmaster Class Titan","Warmaster Iconoclast Class Titan"]) view(f,key,(e,n)=>{
        const ids=[0,1,...qty(e,"Anvilus Defence Batteries")?[2]:[],...qty(e,"Defensor Bombard Turrets")?[3]:[],4];
        if (key.includes("Iconoclast")) ids.push(...qty(e,"Kirus Grav Imploder")?[5,6,7]:[],8,...qty(e,"Kirus Siege Drill")?[9]:[],10);
        else ids.push(5,6);
        return [[n,"",p=>fitted(p,ids)]];
      });
    }
  }
  // Delegate allied groups to their original rules, preserving option positions.
  function allied(slug,s,filter,forbid=()=>false) {
    const host=ARMIES.get(slug),resolve=referenceResolvers.get(slug);
    const profiles=REFERENCE_DATA.armies[slug].profiles.map(i=>REFERENCE_DATA.profiles[i]);
    for (const f of s.forms.filter(filter)) {
      const opts=Roster.options(f).map(x=>forbid(x)?{...x,max:0,limit:()=>0,hidden:true}:x.equipment?{...x,initial:0,legacyQuantity:undefined}:x);
      const local=e=>({...e,section:s.name,form:f});
      const roster=r=>({...r,army:slug,entries:r.entries.filter(e=>e.form.ally===slug).map(e=>({...e,section:e.form.originalSection,form:e.form.originalForm}))});
      section.forms.push({...f,options:opts,ally:slug,originalSection:s.name,originalForm:f,
        composition:(e,r)=>(f.composition||host.composition)(local(e),roster(r)),
        reference:(e,r)=>{
          const card=(f.reference||resolve)(local(e),roster(r));
          return {...card,units:[],optional:[],profiles:[...(card.profiles||[]),...profiles.filter(x=>card.units.includes(x.name))]};
        }});
    }
  }
  {
    start(20,2,"2+");unique("Strategos");
    const a=S("Skitarii Cataphractii Core Formations");
    const st=o("Strategos",50),fl=o("Dunecrawler Icarian",50,2),u=[o("3 Dunecrawler Onager",150),o("3 Dunecrawler Annihilator",200),fl];
    F("Leman Russ Maniple",400,"5 Leman Russ Vanquisher",[o("Executioners",0,1,"-5 Leman Russ Vanquisher,5 Leman Russ Executioner"),st,fl,g("Russ Cohort",1,"3 Leman Russ Vanquisher:200|3 Leman Russ Executioner:200")]);
    F("Dunecrawler Onager Maniple",250,"5 Dunecrawler Onager",[st,u]);F("Dunecrawler Annihilator Maniple",400,"5 Dunecrawler Annihilator",u);
    ratio(1,a,S("Heavy Assault Formations","≤ 1 per Core Formation"));
    F("Heavy Tank Century",350,"2 Macharius Heavy Tank",[mix(1,"Macharius Vulcan|Macharius Vanquisher"),st,replaces("Macharius Heavy Tank",2,"Macharius Vulcan:10|Macharius Vanquisher:10").map(x=>({...x,name:"+ "+x.name}))]);
    F("Super Heavy Tank Century",500,"",[mix(3,"Baneblade|Stormblade"),st]);
    ratio(2,a,S("Support Formations","≤ 2 per Core Formation"));
    rows("Conqueror Maniple:275:5 Skitarii Leman Russ Conqueror|Icarian Cohort:150:3 Dunecrawler Icarian|Avenger Squadron:225:2 Avenger Strike Fighter|Lightning Squadron:175:2 Lightning Primaris Interceptor|Tetrarch Heavy Lander:475|Orbital Support:200:Ark Mechanicus:1");
    F("Ironstrider Cohort",200,"4 Ironstrider Balistarii",[o("Dragoons",0,1,"-4 Ironstrider Balistarii,4 Ironstrider Dragoon")]);
    for(const sect of army.sections)for(const f of sect.forms)if(!/Squadron|Orbital|Lander/.test(f.name))f.options.push(o("Skitarii Alpha"));
    rules(r=>sum(r.entries,"Skitarii Alpha")>Math.floor(r.budget/500)&&"Skitarii Alpha · 1 per 500 points");
    for (const f of forms()) kits(f,"Ark Mechanicus",[["Pinpoint Attack",[0]],["Orbital Bombardment",[1]]],true);
    air("Cataphractii Allies");
    for(const slug of ["adeptus-mechanicus-skitarii-legion","adeptus-mechanicus-titan-legion"])for(const s of ARMIES.get(slug).sections.slice(0,2))allied(slug,s,f=>f.name!=="Majoris",x=>/^(Magos|Legate)$/.test(x.name)||x.expansion);
    section.note="≤ 1/3 · 0–1 Skitarii formation and 0–1 Collegia Titanica formation";
    for (const [ally,label] of [["adeptus-mechanicus-skitarii-legion","Skitarii"],["adeptus-mechanicus-titan-legion","Collegia Titanica"]]) {
      rules(r=>r.entries.filter(e=>e.form.ally===ally).length>1&&label+" · 0–1 allied formation");
    }
    ruling("Allies share one third of the army budget. Select up to one Skitarii formation and one Collegia Titanica formation. Skitarii Alphas are limited to ground units and may not join the Tetrarch.");
  }
  {
    start(21,5,"1+");unique("Grand Master");
    ruling("Grand Master is limited to one per army. Paladin Escort requires a Grand Master and uses one upgrade slot. A Stormraven may carry one Grey Knight Terminator.");
    amend("Stormraven Gunship",p=>({notes:notes(p,"Group ruling · May alternatively transport one Grey Knight Terminator.")}));
    const a=S("Grey Knight Core Formations","1+ Strike Squad");
    rules(r=>!selected(r,"Strike Squad").length&&"Strike Squad · ≥ 1");
    const lib=swap("Captain","Librarian",1,50),cmds=[lib,swap("Captain","Grand Master",1,75),o("Paladin Escort",50)];
    const dr=g("Eternal Warriors",2,"Grey Knight Dreadnought:50|Nemesis Dreadknight:75"),l="Land Raider|Land Raider Crusader|Land Raider Redeemer";
    const raiders=g("Land Raiders",4,"Land Raider:75|Land Raider Crusader:75|Land Raider Redeemer:75");
    const sr=o("Storm Raven",75,4);
    const squad=(n,u,p,m,opt,max)=>{
      const f=transport(F(n,p,m+" Grey Knight "+u+",Captain",[cmds,dr,opt],max));
      f.costFn=(e,r)=>f.cost+f.options.reduce((s,x,i)=>s+Roster.optionCost(x,e.counts[i],e,r),0)-25*Math.floor(qty(e,"Land Raiders")/2);
      check(f,e=>qty(e,"Paladin Escort")&&!qty(e,"Grand Master")&&"Paladin Escort requires Grand Master.");
    };
    squad("Strike Squad","Strike",325,6,[hunter,raiders,razor(6),o("3 Rhino")]);
    F("Inquisitorial Warband",200,"6 Warrior Acolyte,Inquisitor,3 Chimera",[swap("Warrior Acolyte","Death Cult Assassin",2,25)],undefined,"2+");
    ratio(1,a,S("Grey Knight Elite Formations","≤ 1 per Core Formation"));
    squad("Terminators","Terminator",375,4,[raiders,sr]);squad("Purifier Squad","Purifier",350,4,[raiders,sr,hunter,o("2 Rhino"),razor(4)],1);
    F("Eternal Warrior Formation",225,"4 Grey Knight Dreadnought",[o("4 Nemesis Dreadknight",150,1,"-4 Grey Knight Dreadnought,4 Nemesis Dreadknight")]);
    ratio(2,a,S("Grey Knight Support Formations","≤ 2 per Core Formation"));
    squad("Interceptor Squad","Interceptor",225,4,[sr]);squad("Purgation Squad","Purgation",275,4,[sr,raiders,hunter,o("2 Rhino"),razor(4)]);
    F("Land Raiders",350,"Captain",[mix(4,l),lib,hunter]);ship("Strike Cruisers");F("Storm Raven Flight",325,"4 Storm Raven");
    for(const sect of army.sections) upgrades(sect.forms.filter(f=>f.options.includes(lib)&&f.name!=="Land Raiders"),3);
    ratio(2,a,S("Inquisition Support Formations","≤ 2 per Core Formation"));
    F("Inquisitorial Storm Troopers",200,"8 Inquisitorial Storm Trooper,Inquisitor,4 Rhino",[o("4 Valkyrie",150,1,"-4 Rhino,4 Valkyrie")],undefined,"2+");
    rows("Inquisitorial Hellhound Platoon:250:6 Inquisitorial Hellhound|Inquisitional Tank Company:400:6 Leman Russ",[],"2+");
    air("Grey Knight Aircraft");rows("Thunderhawk Gunship:200|Landing Craft:350|Stormtalon Gunship:200:2 Stormtalon Gunship");F("Thunderhawk Transporter",175,"Thunderhawk Transporter",[o("Thunderhawk Transporter",100)]);
    for (const f of forms()) {
      kits(f,"Grey Knight Dreadnought",[["2 TL Auto Cannon",[0]],["Doom Fist + Heavy Psycannon",[1,2]]]);
      const rhino=f.options.find(x=>/^[23] Rhino$/.test(x.name));
      const seats=e=>countOf(e.form.base,"Grey Knight Strike","Grey Knight Purifier","Grey Knight Purgation","Grey Knight Interceptor")
        -2*(qty(e,"Land Raider")+qty(e,"Land Raider Redeemer"))-3*qty(e,"Land Raider Crusader")-qty(e,"Razorback");
      if (rhino) {
        const free={group:"Free transport",groupMax:1,note:"Counts as one of three upgrades."};
        alter(f,rhino.name,{...free,label:"Rhinos · minimum required"});
        f.options.push(o("Drop Pods",0,1,"Drop Pod",free));
        podCheck(f,"Strike Cruisers",["Grey Knight Strike","Grey Knight Purgation","Grey Knight Purifier","Grey Knight Dreadnought","Nemesis Dreadknight",
          "Captain","Grand Master","Paladin Escort","Librarian"]);
        f.adjust=(u,e)=>{
          u.Rhino=qty(e,rhino.name)?rhinos(seats(e)-2*Math.max(0,qty(e,"Storm Raven")-qty(e,"Eternal Warriors"))):0;
        };
      }
      if (f.name==="Terminators") alter(f,"Storm Raven",{max:6,note:"One Terminator or Dreadnought per Stormraven. Count remaining passengers after Land Raiders."});
      if (has(f,"Storm Raven")) check(f,e=>{
        const infantry=f.name==="Terminators"?Math.max(0,4-qty(e,"Land Raider")-qty(e,"Land Raider Redeemer")-2*qty(e,"Land Raider Crusader")):rhinos(seats(e));
        const n=qty(e,"Storm Raven"),required=infantry+qty(e,"Eternal Warriors");
        return n&&n!==required&&"Storm Raven · "+required+" required for all passengers";
      });
    }
  }
  {
    start(22,4,"1+");unique("Living Saint","Emperor’s Champion");rules(r=>sum(r.entries,"Canoness")+sum(r.entries,"Marshall")>1&&"Supreme Commander · 0–1");
    ruling("Living Saint requires a Canoness or Palatine in the same formation. No profile is provided for Redemptionist Squads in this list.");
    S("Legion of the Damned");F("Legion of the Damned",300,"4 Legion of the Damned",[o("Legion of the Damned",75,2)]);
    const a=S("Ecclesiarchy","1+ Mission");
    const sup=[g("Superior",1,"Canoness:100|Palatine:50"),o("Living Saint",75)];
    rules(r=>!selected(r,"Mission").length&&"Mission · ≥ 1");
    F("Mission",275,"8 Battle Sister Squad",[sup,replaces("Battle Sister Squad",4,"Dominions Squad:15|Retributor Squad:15|Celestine Squad:20"),o("4 Rhino"),o("Repressor",25,8),o("Immolator",25,8)]);
    F("Redemptionist",200,"Priest,10 Redemptionist Squad",[o("5 Chimera",125)]);F("Choir",250,"6 Seraphim Sister",sup,1);
    ratio(1,a,S("Black Templars","≤ 1 per Ecclesiarchy Detachment"));
    const c=g("Commander",1,"Castellan:50|Chaplain:50|Emperor’s Champion:50|Marshall:100");
    F("Crusaders",275,"6 Tactical",[c,hunter,g("Transport",1,"3 Rhino|6 Razorback:150|2 Land Raider Crusader:125")]);
    F("Assault",175,"4 Assault",[c,o("3 Land Speeder",125)]);
    F("Sword Brethren",300,"6 Sword Brethren",[g("Transport",1,"3 Rhino|6 Razorback:150")]);
    F("Sword Brethren Terminators",350,"4 Assault Terminator",[c,g("Transport",1,"4 Land Raider:300|2 Land Raider Crusader:125")]);
    F("Predator Detachment",250,"",[mix(4,pred),hunter]);
    air("Black Templars Navy");rows("Black Templars Thunderhawk:250:Thunderhawk Gunship|Black Templars Stormtalon:200:2 Stormtalon Gunship");
    for (const f of forms()) {
      if (has(f,"Living Saint")) {
        alter(f,"Living Saint",{note:"Requires a Canoness or Palatine in this formation."});
        check(f,e=>qty(e,"Living Saint")&&!qty(e,"Superior")&&"Living Saint requires a Canoness or Palatine in this formation.");
      }
      if (f.name==="Redemptionist") f.note="The source provides no separate profile for the ten Redemptionist Squads.";
      if (f.name==="Mission") {
        alter(f,"4 Rhino",{label:"4 Sororitas Rhino",delta:{"Sororitas Rhino":4}});
        alter(f,"Repressor",{max:4});
        check(f,e=>{
          const other=qty(e,"Immolator")+2*qty(e,"Repressor");
          return (qty(e,"4 Rhino")?other!==0:other!==8)&&"Transports · 4 Sororitas Rhinos or exactly 8 places in Immolators and Repressors";
        });
      }
      if (f.name==="Redemptionist") check(f,e=>!qty(e,"5 Chimera")&&"Transports · 5 Chimera required");
      for (const x of f.options.filter(x=>x.group==="Transport")) x.groupMin=1;
    }
  }
  const drones=o("2 Gun Drone",25),ether=o("Ethereal",50),sky=o("Skyray",100);
  const tiger=()=>F("Tiger Shark Squadron",175,"2 Tiger Shark",[o("6 Gun Drone",100)]);
  const path=o("Pathfinders",100,1,"2 Pathfinder,Devilfish");
  {
    start(23,3,"2+");unique("Shas’O");
    ruling("Use the initiative of the formation. Adding a R’Varna, Y’Vahra or Riptide to a 2+ formation does not change it to 1+.");
    const a=S("Ke’lshan Core Formations");
    const cmd=swap("Shas’el","Shas’O",1,75),mk=o("2 Marker Drone",50),x8=o("XV8",pair(50,75),2),x9=o("XV9",pair(50,75),2),x7=o("XV107 R’Varna",100),x09=o("XV109 Y’Vahra",100),x25=o("2 XV25",100);
    const ion=o("2 Ion Hammerhead",75),fusion=o("2 Fusion Hammerhead",100);
    F("Swift Protector Wing Cadre",250,"4 XV9,Shas’el",[g("XV9 type",1,"PSR:0:1:-4 XV9,4 XV9PSR|XV9-01:25:1:-4 XV9,4 XV9-01|XV9-04:25:1:-4 XV9,4 XV9-04"),x9,x8,x09,x25,path,cmd,mk,drones],undefined,"1+");
    F("Fire Support Cadre",300,"4 XV88 Broadside,Shas’el,XV107 R’Varna",[drones,x7]);
    ratio(3,a,S("Ke’lshan Support Formations","≤ 3 per Core Formation"));
    F("Drone-Net VX1-0",175,"4 Gun Drone,2 Sniper Drone,2 DX-6 Remora",[mk]);
    F("R’Varna Cadre",350,"3 XV107 R’Varna,Shas’el",[x7,cmd],undefined,"1+");
    F("Hunter Cadre",200,"6 Fire Warrior,3 Gun Drone",[g("Cadre",1,"Mechanised:0:1:-2 Fire Warrior,2 Devilfish,Gun Drone|Pathfinder Cadre:50:1:-2 Fire Warrior,-3 Gun Drone,2 Pathfinder,3 Devilfish"),ether,o("Bonded Team",25),g("Fire Warriors",1,"2 Fire Warrior:50|2 + transport:75:1:2 Fire Warrior,Devilfish|4 Fire Warrior:100|4 + transport:125:1:4 Fire Warrior,2 Devilfish"),ion,fusion,x09,mk,sky,path]);
    F("Retaliation Cadre",250,"5 XV8",[o("R’Varna",50,1,"-1 XV8,XV107 R’Varna"),o("Shas’el",50),cmd,x8,o("2 XV15",75),x25,drones],undefined,"1+");
    F("Nighthunter Stealth Group",225,"4 XV25,Shas’el",[x25,drones]);
    F("TX7 Interdiction Cadre",225,"4 Railgun Hammerhead",[g("Cadre",1,"Ion and Skyray:0:1:-4 Railgun Hammerhead,3 Ion Hammerhead,Skyray|Fusion and Skyray:0:1:-4 Railgun Hammerhead,3 Fusion Hammerhead,Skyray|Fusion and Remora:25:1:-4 Railgun Hammerhead,4 Fusion Hammerhead,DX-6 Remora|Rail and Skyray:50:1:-1 Railgun Hammerhead,Skyray"),ion,fusion,o("2 Railgun Hammerhead",100),sky,o("2 DX-6 Remora",100)]);
    air("Air and Heavy Ground Support");
    F("KX139 Supremacy",325,"KX139",[o("2 XV104 Riptide",200),o("2 XV88 Broadside",pair(100,175),2)]);
    F("Tiger Shark Squadron",175,"2 Tiger Shark",[g("Drone Squadron",1,"6 Gun Drone:100|4 DX-6 Remora:200")]);
    rows("Barracuda Squadron:200:3 Barracuda|Orca Dropship:150:Orca|Spacecraft:200:Protector Class Cruiser|AX-1-0 Squadron:350:2 Tiger Shark AX-1-0");
    F("Manta Dropship",575,"Manta",[],undefined,"1+");
  }
  // Target one unit already present. The attached ability never adds a passenger.
  function leader(f,group,keys,required,bonus="") {
    const choices=keys.filter(k=>possible(f,k.split(" · ")[0]));
    if (!choices.length) return;
    const get=pick(f,group,choices.map(k=>[k]),required,true);
    choices.forEach((choice,i)=>{
      const [key,kit]=choice.split(" · ");
      const opt=f.options[f.options.length-choices.length+i];
      opt.limit=e=>(kit?qty(e,choice):numberOf(e,key))?required(e):0;
      const previous=f.views?.[key];
      view(f,key,(e,n,u)=>{
        const rows=previous?.(e,n,u)||[[n]];
        if (!get(e)[i]) return rows;
        const index=kit?rows.findIndex(row=>row[1]===kit):0;
        if (index<0) return rows;
        const rest=rows.slice(), [[count,label,mod]]=rest.splice(index,1);
        return [[1,[label,group,"Leader"].filter(Boolean).join(" · "),p=>{
          const old=mod?.(p)||{};
          return {...old,name:(old.name||p.name)+" · "+[label,group,"Leader"].filter(Boolean).join(" · "),notes:notes({...p,...old},"Leader"+bonus)};
        }],[count-1,label,mod],...rest];
      });
    });
  }
  {
    start(24,3,"2+");unique("Xar’Shas’O","Ethereal");
    ruling("The 75-point Hammerhead upgrade must be a matching pair of Ion, Plasma or Missile Hammerheads. The original complement may be mixed.");
    const a=S("Hunter Cadres"),head=n=>mix(n,"Ion Hammerhead|Plasma Hammerhead|Missile Hammerhead|Railgun Hammerhead|Fusion Hammerhead");
    const c=g("Command",1,"Xar’Shas’O:100|Command Node:25");
    const h=g("Hammerheads",1,"2 Ion Hammerhead:75|2 Plasma Hammerhead:75|2 Missile Hammerhead:75|+ Rail:50:1:Railgun Hammerhead|2 Railgun Hammerhead:100|+ Fusion:50:1:Fusion Hammerhead|2 Fusion Hammerhead:100|Rail & Fusion:100:1:Railgun Hammerhead,Fusion Hammerhead");
    F("Armoured Cadre",300,"",[head(6),c,h,sky]);
    check(F("Mechanised Cadre",350,"Skyray,4 Fire Warrior,2 Devilfish",[head(2),c[1],ether,h,o("Fire Warriors",75,1,"2 Fire Warrior,Devilfish")]),e=>["Command","Ethereal","Hammerheads","Fire Warriors"].filter(k=>qty(e,k)).length>3&&"Upgrades · ≤ 3");
    ratio(2,a,S("Support Cadres","≤ 2 per Hunter Cadre"));
    F("Harassment Cadre",225,"6 Stealth Battlesuit",[drones]);F("Recon Cadre",150,"5 Tetra",[replaces("Tetra",5,"Piranha|Piranha TX42")]);
    F("Scorpionfish Cadre",225,"Scorpionfish",[c,o("Scorpionfish",175)],undefined,"1+");
    rows("Sentry Drone Network:175:4 Sentry Drone Turret:1|Skysweep Cadre:250:3 Skyray");
    air("Air Caste Formations");
    F("AX-1-0 Squadron",350,"2 Tiger Shark AX-1-0");
    F("Barracuda Squadron",150,"2 Barracuda",[o("Barracuda",75)]);F("Manta Dropship",650,"Manta",[],undefined,"1+");
    F("Spacecraft",200,"Protector Class Cruiser",[swap("Protector Class Cruiser","Custodian Class Battleship",1,25)],1);tiger();
    for (const f of forms()) {
      kits(f,"Sentry Drone Turret",[["Twin Fusion Blasters",[0]],["Twin Plasma Rifles",[1]],["Twin Missile Pods",[2]]]);
      const rows={"Ion Hammerhead":3,"Fusion Hammerhead":4,"Missile Hammerhead":5,"Plasma Hammerhead":6};
      for (const [k,i] of Object.entries(rows)) view(f,k,(e,n)=>[[n,"",p=>({...fitted(p,[0,1,i]),name:k,notes:["<p>Skimmer</p>"]})]]);
      if (has(f,"Command Node")) {
        alter(f,"Command Node",{delta:{}});
        leader(f,"Command Node",[...Object.keys(rows),"Railgun Hammerhead","Scorpionfish"],e=>qty(e,"Command Node"));
      }
    }
  }
  {
    start(25,3,"2+");unique("Enclave Shas’o");
    const a=S("Enclave Core Formations"),h=o("2 Hammerhead",100),p=o("3 Piranha",75);
    F("Crisis Battlesuit Cadre",250,"4 Enclave XV8 Crisis Battlesuit",[g("Commander",1,"Enclave Shas’el:25|Enclave Shas’o:100"),o("Enclave XV8 Crisis Battlesuit",50,4),drones],undefined,"1+");
    const fw=F("Fire Warrior Cadre",225,"8 Fire Warrior",[o("Mechanised",0,1,"-2 Fire Warrior,3 Devilfish"),o("3 XV88 Broadside",150),g("Fire Warriors",1,"4 Fire Warrior:100|4 + transport:125:1:4 Fire Warrior,2 Devilfish"),drones,h,path,p]);
    check(fw,e=>fw.options.filter((x,i)=>i&&!x.configuration&&e.counts[i]).length>3&&"Enclave upgrades · ≤ 3");
    ratio(2,a,S("Enclave Support Formations","≤ 2 per Core Formation"));
    F("Armour Support Group",200,"4 Hammerhead",[h],1);F("Broadside Group",300,"6 XV88 Broadside");
    F("Pathfinder Group",175,"4 Pathfinder,2 Devilfish",[drones,path,p]);F("Recon Skimmer Group",175,"6 Piranha",[drones,p]);
    F("Skysweep Support Group",250,"3 Skyray",[],1);F("Stealth Group",225,"6 XV15 Stealth Battlesuit",[drones]);
    air("Air Caste Formations",4);
    rows("Barracuda Squadron:175:2 Enclave Barracuda|Orca Dropship:150:Orca|Tiger Shark Strike Squadron:200:2 Tiger Shark Missile Strike");
    F("Manta Dropship",675,"Manta",[],undefined,"1+");F("Spacecraft",225,"Hero Class Cruiser",[swap("Hero Class Cruiser","Explorer Class Battleship")],1);tiger();
    for (const f of forms()) {
      kits(f,"Hammerhead",[["Railgun",[0,1,3]],["Ion Cannon",[0,1,4]],["Twin Fusion Cannons",[0,1,5]]]);
      if (army.sections[0].forms.includes(f)) {
        const rule=source.special.find(([title])=>title==="BLOOD BROTHERS")[1].match(/All Crisis Battlesuit[^<]+/)[0];
        leader(f,"Blood Brothers",["Enclave XV8 Crisis Battlesuit","Fire Warrior","Gun Drone","Pathfinder","XV88 Broadside",
          "Devilfish","Piranha","Hammerhead · Railgun","Hammerhead · Ion Cannon","Hammerhead · Twin Fusion Cannons"],()=>1,". "+rule);
        f.note=rule;
      }
    }
  }
  {
    start(26,3,"2+");unique("Kroot High Master Shaper");one("Kroot Warsphere");
    S("Warsphere");F("Kroot Warsphere",200,"Kroot Warsphere",[],1);
    const a=S("Kroot Carnivore Kindred"),c=g("Commander",1,"Kroot Shaman:25|Kroot Big Game Hunter:50"),h=o("3 Kroot Hound",50),u=o("5 Kroot Hunter",100);
    const adapt=g("Shaper Adaptation",1,"Bold|Chameleon|Eagle Eyes");
    const f=F("Kroot Carnivore Kindred",175,"Kroot Master Shaper,9 Kroot Carnivore",[c,o("Kroot High Master Shaper",75),o("5 Kroot Carnivore",75),h,u,o("3 Krootox Herd",50),o("Drop Pods",25),adapt]);
    check(f,e=>e.counts.slice(0,8).filter(Boolean).length>3&&"Upgrades · ≤ 3");
    ratio(2,a,S("Kroot Support Kindreds","≤ 2 per Carnivore Kindred"));
    for (const [n,cost,opts] of [["Vulture",150,[o("5 Kroot Vulture",100)]],["Stalker",175,[c,h]],["Hunter",150,[c,u]],["Tracker",175,[c,o("5 Kroot Tracker",125)]]])
      F("Kroot "+n+" Kindred",cost,"Kroot Shaper,4 Kroot "+n,[opts,adapt]);
    F("Feral Kroot Kindred",250,"10 Feral Kroot");F("Kroot Hound Pack",200,"10 Kroot Hound",[h]);F("Krootox Herd",200,"6 Krootox Herd");
    F("Kroot Abominations",175,"4 Abomination",[o("2 Abomination",75)]);
    F("Great Knarloc",175,"3 Great Knarloc",[g("Great Knarlocs",1,"3 Great Knarloc:175|3 Great Knarloc Skyray:175")]);
    air("Kroot Rare Units");rows("Ygothlac Forest Spitting Terror:350:2 Ygothlac Forest Spitting Terror|Troopship:175");
    const bodies=["Kroot Master Shaper","Kroot Carnivore","Kroot Hunter","Kroot Hound","Krootox Herd","Feral Kroot"];
    const cargo=e=>countOf(units(e),...bodies,"Kroot Vulture","Kroot Stalker","Kroot Tracker","Abomination","Great Knarloc","Great Knarloc Skyray","Ygothlac Forest Spitting Terror");
    alter(f,"Drop Pods",{price:(q,e)=>25*q*cargo(e),note:"25 points per unit, including the Master Shaper. Use one landing marker per formation."});
    ruling("The Master Shaper may embark on a Troopship or use a Drop Pod. Pay 25 points for each unit in the Kindred, including the Master Shaper. Use one landing marker per formation. Feral Kroot are available as a separate Kindred of ten for 250 points only.");
    view(f,"Drop Pods",(e,n,u)=>[[countOf(u,...bodies)]]);
    f.options.push(o("Launch from Troopship",0,1,"Troopship launch",{conditional:true,limit:e=>qty(e,"Drop Pods")}));
    const aboard="Aboard Warsphere";
    for (const group of forms()) {
      if (group.name==="Troopship") group.options.push(o(aboard));
      else if (group!==f && group.name!=="Kroot Warsphere") group.options.push(o(aboard));
    }
    const launched=r=>r.entries.filter(e=>qty(e,"Launch from Troopship"));
    rules(r=>r.entries.reduce((n,e)=>n+((qty(e,aboard)||qty(e,"Drop Pods")&&!qty(e,"Launch from Troopship"))?cargo(e):0),0)>80&&
        "Kroot Warsphere · maximum 80 embarked units",
      r=>sum(selected(r,"Troopship"),aboard)>6&&"Kroot Warsphere · maximum 6 embarked Troopships",
      r=>launched(r).reduce((n,e)=>n+Math.ceil(cargo(e)/10),0)>selected(r,"Troopship").length&&"Troopship launch · 10 passengers per Troopship");
    for (const name of ["Drop Pod","Kroot Troopship"]) amend(name,p=>({notes:notes(p,
      "Group ruling · The Master Shaper is an eligible passenger and occupies one place.")}));
  }
  {
    start(27,"1 (3)","1+");
    ruling("Tyranocytes are transports outside the Rare Cluster limits. A Subjugation Horde may take up to one Rare Cluster per Common Cluster, including zero.");
    army.strategy=r=>r.entries.some(e=>e.section.startsWith("Invasion"))?"1 (3)":1;unique("Dominatrix","Hive Mind Symbiote");
    const profiles=new Map(source.profiles.map(p=>[p.name,p]));
    const species=new Map(Object.entries(source.matches).map(([k,ids])=>[k,profiles.get(ids[0])]));
    function payload(e) {
      let weight=0, engines=0;
      for (const [k,n] of Object.entries(units(e))) {
        if (k==="Tyranocyte"||n<=0) continue;
        const type=species.get(k)?.type;
        if (type==="WE") engines+=n;
        weight+=n*({INF:1,LV:2,AV:4}[type]||0);
      }
      return {weight,engines};
    }
    rules(r=>r.entries.some(e=>qty(e,"Tyranocyte"))&&!selected(r,"Tyranid Cruiser").length&&"Tyranocytes · Tyranid Cruiser required",
      r=>r.entries.reduce((n,e)=>n+(qty(e,"Tyranocyte")?payload(e).weight:0),0)>60&&"Tyranid Cruiser · capacity exceeded (60 transport spaces)");
    rules(r=>new Set(r.entries.map(e=>e.section.split(" · ")[0])).size>1&&"Choose only one force: Invasion, Subjugation or Consumption.",
      r=>sum(r.entries,"Dominatrix")+sum(r.entries,"Hive Mind Symbiote")>1&&"Hive Node · 0–1");
    for (const type of ["Invasion","Subjugation","Consumption"]) {
      const inv=type==="Invasion",con=type==="Consumption";
      S(type+" · Core Formations");
      for (const sp of [false,true]) {
        const common=sp?(inv?1:0):con?3:Infinity;
        const syn=g("Synapse",sp?(con?2:1):3,"2 Tyranid Warrior:100|Hive Tyrant:100|Tervigon:100"+(con?"":"|2 Zoanthrope:50")+(inv?"|2 Shrike:125|Winged Hive Tyrant:100":"|Dominatrix:350:1"),1);
        const com=[],rare=[],repl=[];
        function cluster(list,name,size,costs,variants=[]) {
          const base=name.split(" · ")[0];
          costs.forEach((value,i)=>{
            const k=size*(i+1);
            list.push(k+" "+name+":"+value+"::"+k+" "+base);
          });
          if(variants.length) {
            const available=e=>e.form.options.reduce((n,x,i)=>n+Math.max(0,x.delta[base]||0)*e.counts[i],0);
            repl.push(replaces(base,1,variants.join("|")).map(x=>({...x,limit:available,groupMax:available,conditional:true})));
          }
        }
        if(common) {
          const sizes=all=>all.slice(0,con?1:inv?3:2);
          cluster(com,"Termagant",4,sizes([60,110,170]),["Hormagaunt"]);
          cluster(com,"Ravener",4,sizes([100,190,290]));
          if(!con)cluster(com,"Gargoyle",4,sizes([60,110,170]));
        }
        const sizes=(x,y)=>con?[x,y]:[x];
        for (const n of ["Biovore","Pyrovore"])cluster(rare,n,4,[75]);
        if(!inv)for(const n of ["Hive Guard","Tyrant Guard"])cluster(rare,n,3,sizes(75,150));
        if(!con){cluster(rare,"Venomthrope",3,[120]);cluster(rare,"Harpy",2,[100]);cluster(rare,"Hive Crone",2,[100]);}
        cluster(rare,"Carnifex",3,sizes(150,275),inv?["Haruspex","Malefactor"]:["Haruspex","Malefactor","Maleceptor","Toxicrene"]);
        cluster(rare,"Dactylis",3,sizes(200,375),["Exocrine"]);cluster(rare,"Tyranofex",1,sizes(125,225));cluster(rare,"Heirodule",1,sizes(150,300));
        if(inv)cluster(rare,"Tervigon · Rare",1,[100]);if(con)cluster(rare,"Trygon",1,[75,150]);
        const rares=g("Rare",sp&&con?4:(!inv&&!con&&!sp)?Infinity:2,rare.join("|"),sp?(con?2:1):con?1:0);
        const f=F(sp?"Specialist Swarm":"Horde Swarm",0,"",[syn,common?g("Common",common,com.join("|"),inv&&!sp?2:1):[],rares,repl,con?[]:o("Hive Mind Symbiote",50),inv?o("Tyranocyte",15,1,"Tyranocyte",{limit:e=>Math.ceil(payload(e).weight/4)}):[]]);
        // Start with a minimum-size swarm. Weapons still need an explicit choice.
        for (const group of ["Synapse","Common","Rare"]) {
          const first=f.options.find(x=>x.group===group);
          if(first)first.initial=first.groupMin;
        }
        f.units=Roster.counted(units({form:f,counts:f.options.map(x=>x.initial||0)}));
        check(f,e=>qty(e,"Hive Mind Symbiote")&&!qty(e,"Hive Tyrant")&&!qty(e,"Winged Hive Tyrant")?"Hive Mind Symbiote requires a Hive Tyrant.":!inv&&!con&&!sp&&qty(e,"Rare")>qty(e,"Common")?"≤ 1 Rare per Common Cluster":"");
        if (inv) check(f,e=>{
          if (!qty(e,"Tyranocyte")) return "";
          const {weight,engines}=payload(e);
          if (engines) return "Tyranocytes · War Engines cannot embark";
          return !enough(qty(e,"Tyranocyte"),weight,4)&&"Tyranocytes · "+Math.ceil(weight/4)+" required for the entire swarm";
        });
      }
      const b=S(type+" · Independent Swarms",con?"≤ 2/3":"≤ 1/3");cap(con?1.5:3,b);
      if(!con){
        F("Genestealers",150,"6 Genestealer",[o("Genestealer",25,inv?6:3),o("Broodlord",50)]);
        F("Lictors",200,(inv?4:3)+" Lictor",[o("Lictor",50,inv?4:2)]);
        F("Harridan",150,"Harridan,4 Gargoyle");
      } else F("Harridan",125);
      if(inv) F("Tyranid Cruiser",75,"Tyranid Cruiser",[],1);
      else {
        const upgrade=n=>[o("Heirodule",100,2),o("Malanthrope",n)];
        F("Heirophant",325,"Heirophant",con?upgrade(125):[]);F("Trygon Swarm",225,"3 Trygon",[o("Ravener",35,6)]);
        if(con){F("Hydraphant",550,"Hydraphant",upgrade(150));S(type+" · Tyranoforming");F("Spore Chimneys",125,"Spore Chimney",[],3);}
      }
    }
    const monstrous="Monstrous Scything Talons|Crushing Claws or Lash Whip and Bonesword|Heavy Venom Cannon|Strangelthorn Cannon|Twin-linked Devourer Cannons";
    const heavy="Venom Cannon|Barbed Strangler|Lashwhip and Bonesword:10";
    const carapace="Bio Acid Spray:20|Gargantuan Venom Cannon:30|Gargantuan Strangelthorn Cannon:30";
    const limb="Gargantuan Scything Talons|Gargantuan Crushing Claws:15|Twin Gargantuan Venom Cannons|Twin Gargantuan Stranglethorn Cannons|Twin Spine Launchers:10";
    function weapons(f,unit,count,list,optional=false,label=unit) {
      if(!f.base[unit]&&!f.options.some(x=>x.delta[unit]>0))return;
      const limit=e=>Math.max(0,(units(e)[unit]||0)*count);
      f.options.push(...g(label,1,list).map(x=>({...x,name:label+" · "+x.name,group:label,groupMin:optional?0:limit,groupMax:limit,limit,equipment:true,conditional:true})));
    }
    for(const s of army.sections)for (const f of s.forms){
      weapons(f,"Tyranid Warrior",1,heavy);
      weapons(f,"Shrike",1,heavy,true);
      for(const u of ["Hive Tyrant","Winged Hive Tyrant","Carnifex"]) weapons(f,u,2,monstrous);
      weapons(f,"Tervigon",1,monstrous.split("|").slice(0,2).join("|"));
      weapons(f,"Heirodule",2,limb);
      weapons(f,"Heirodule",1,carapace,true,"Heirodule carapace");
      weapons(f,"Heirophant",1,"Gargantuan Scything Talons|Gargantuan Crushing Claws:50|Twin Gargantuan Venom Cannons:15|Twin Gargantuan Stranglethorn Cannons:15|Twin Spine Launchers:15");
      weapons(f,"Heirophant",1,carapace+"|Bile Launcher:50|Spine-Cloud Spray:15",true,"Heirophant carapace");
      weapons(f,"Hydraphant",1,"Hydraphant Scything Talons|Hydraphant Crushing Claws:75");
      weapons(f,"Hydraphant",1,"Hydraphant Bile Launcher:50|Hydraphant Bio-Plasma Cannon:60|Acidic Thorn Driver:40",true,"Hydraphant carapace");
      // Keep aggregate choices readable in older saves. Where more than one
      // pairing is possible require the owner to assign complete kits.
      for (const key of ["Tyranid Warrior","Shrike","Tervigon","Hive Tyrant","Winged Hive Tyrant","Carnifex","Heirodule"]) {
        const slots=f.options.filter(x=>x.group===key);
        if (!slots.length) continue;
        const tops=f.options.filter(x=>x.group===key+" carapace");
        const total=e=>slots.reduce((s,x)=>s+qty(e,x.name),0);
        const label=x=>Object.keys(x.delta)[0];
        for (const x of [...slots,...tops]) {
          x.assignedToModel=true;
          const item=label(x);
          view(f,item,(e,n)=>{
            const used=f.options.reduce((s,opt,j)=>s+(opt.assignedToModel&&opt.delta[item]?e.counts[j]:0),0);
            return [[n-used]];
          });
        }
        const card=(count,items)=>[count,items.map(label).join(" + "),p=>({
          weapons:[...p.weapons.filter(row=>row[1]!=="*"),...items.flatMap(x=>species.get(label(x))?.weapons||[])]
        })];
        if (["Tyranid Warrior","Shrike","Tervigon"].includes(key)) {
          view(f,key,(e,n)=>[[n-total(e)],...slots.map(x=>card(qty(e,x.name),[x]))]);
          continue;
        }
        const mode="Individual kits · "+key;
        f.options.push(o(mode,0,1,"",{limit:e=>+!!numberOf(e,key),conditional:true,note:"Choose complete sets instead of pooled equipment."}));
        for (const x of [...slots,...tops]) {
          x.configuration=true;
          const max=x.limit;
          x.limit=x.groupMax=e=>qty(e,mode)?0:max(e);
          if (!tops.includes(x)) x.groupMin=x.limit;
        }
        const need=e=>qty(e,mode)?numberOf(e,key):0;
        const sets=slots.flatMap((first,j)=>slots.slice(j).flatMap(second=>[null,...tops].map(top=>[first,second,top].filter(Boolean))));
        const choices=pick(f,key+" kit",sets.map(set=>[set.map(label).join(" + "),set.reduce((s,x)=>s+x.cost,0)]),need);
        const chosen=e=>[...slots,...tops].flatMap(x=>Array(Math.min(3,qty(e,x.name))).fill(x));
        const ambiguous=e=>!qty(e,mode)&&numberOf(e,key)>1&&
          (slots.filter(x=>qty(e,x.name)).length>1||tops.filter(x=>qty(e,x.name)).length>1);
        check(f,e=>ambiguous(e)&&key+" · assign mixed equipment using Individual kits");
        view(f,key,(e,n)=>{
          if (qty(e,mode)) {
            const amounts=choices(e);
            return [[n-amounts.reduce((s,q)=>s+q,0)],...sets.map((set,j)=>card(amounts[j],set))];
          }
          if (ambiguous(e)||total(e)!==n*2) {
            const pooled=[...slots,...tops].filter(x=>qty(e,x.name)).map(x=>qty(e,x.name)+" × "+label(x));
            return pooled.length?[[n,"Unassigned · "+pooled.join(", ")]]:null;
          }
          if (n===1) return [card(n,chosen(e))];
          const main=slots.find(x=>qty(e,x.name)),top=tops.find(x=>qty(e,x.name));
          const withTop=top?qty(e,top.name):0;
          return [card(n-withTop,[main,main]),...top?[card(withTop,[main,main,top])]:[]];
        });
      }
    }
  }
  for(const i of [28,29,30]) {
    const m=i===30,s=i===28;
    start(i,2,m?"2+":"1+");
    S("Necron Individuals");F(i===29?"Tomb Complex Awakened":"Tomb Complex",i===29?25:75,"Tomb Complex",[],1,"—");
    if(i===29)F("Tomb Citadel",300,"Tomb Citadel",[],1);
    const over=swap("Lord","Overlord",1,75),l=o("Lord",25),w=o("Wraith",50,3),t=o("Triarch Stalker",50,3),b=o("Command Barge",50,1,"Command Barge,Lord");
    const sp=o("Tomb Spyder",50,3),imm=o("2 Immortal",75),an=o("Annihilation Barge",50,3),sup=[over,o("Cryptek",50),w,t,o("C’tan Shard",125)];
    const nem=g("Nemesor",1,"Flayer King:75|Destroyer Overlord:75|Catacomb Overlord:75").map(x=>({...x,delta:{...x.delta,Lord:-1}}));
    unique("Overlord","C’tan Shard",...nem.map(x=>x.name));
    if(m)rules(r=>sum(r.entries,"Nemesor")>Math.floor(r.budget/1500)&&"Nemesor · ≤ 1 per full 1,500 points");
    if(m)ruling("Take up to one Nemesor per full 1,500 points of the army budget, with at most one of each type.");
    const a=S("Phalanxes");
    const eques=()=>F("Eques Maniple",m?275:300,"",[mix(6,"Destroyer|Heavy Destroyer"),l,m?[w,nem]:[]]);
    const venator=()=>F("Venator Maniple",200,m?"6 Flayed One,Lord":"6 Flayed One",[w,m?nem:[]]);
    if(m){
      venator();eques();
      F("Warrior Phalanx",200,"6 Warrior",[o("Ghost Ark",25,3),b,o("3 Immortal",100),nem]);
    }else{
      F("Warrior Phalanx",200,"6 Warrior,Lord",[s?sup:[over,w],o("Warrior",25,4),sp]);
      F("Ghost Ark Phalanx",275,"3 Ghost Ark,6 Warrior,Lord",[s?[sup,an]:[over,w,t],o("Doomsday Ark",50,3)]);
      if(s) F("Immortal Phalanx",275,"6 Immortal,Lord",[sup,imm,sp]);
      else F("Lychguard Phalanx",275,"6 Lychguard,Lord",[over,imm]);
    }
    const n=m?1:s?3:2;
    ratio(n,a,S("Support Formations","≤ "+n+" per Phalanx"));
    F("Blade Maniple",200,"6 Tomb Blade");
    if(s||m) {
      F("Iudicium Maniple",250,"",[mix(5,"Doomsday Ark|Obelisk|Annihilation Barge"),b,m?nem:[]]);
      F("Letum Maniple",175,"4 Deathmark",[l,m?nem:[]]);
    }
    if(!m){
      eques();venator();
      F("Monolith Maniple",s?175:250,(s?2:3)+" Monolith",[o("Obelisk",50,3),o("Monolith",75,2)]);
      F("Sentry Maniple",250,"4 Sentry Pylon",s?[]:[sp]);
      if(s)F("Triarch Phalanx",275,"4 Triarch Praetorian",[l,sup,o("2 Triarch Praetorian",125),an]);
      else F("Immortal Maniple",275,"6 Immortal,Lord",[imm,sp,w]);
    }
    F("Stalker Maniple",m?250:200,(m?5:4)+" Triarch Stalker");
    if(!s)F("Tomb Sentinel Maniple",m?350:300,(m?3:2)+" Tomb Sentinel",m?[]:[sp]);
    if(m)F("Custodian Maniple",300,"2 Tomb Spyder,4 Immortal");
    air(m?"Harvesters":"Harvesters and Aircraft");
    F("Abattoir",700);F("Warbarques",300,"Warbarque",m?[]:[o("Overlord",75)]);
    if(!m)F("Space Craft",s?325:300,"Scythe Class Harvester");
    if(s||m)F("Pylon",200,"Pylon",s?[o("2 Sentry Pylon",100)]:[]);
    if(s){
      rows("Æonic Orb:600|Tesseract Vault:300:Tesseract Vault:1|Night Scythes:175:2 Night Scythe|Night Shroud Bomber:275:2 Night Shroud Bomber");
      F("Doom Scythes",225,"2 Doom Scythe",[o("Doom Scythe",100)]);
    }else if(!m)F("Seraptek Heavy Construct",350);
    for (const f of forms()) {
      if (!((s&&f.name==="Triarch Phalanx") || (m&&f.options.some(x=>x.group==="Nemesor")))) continue;
      const required=f.base.Lord?null:has(f,"Command Barge")?"Command Barge":"Lord";
      const full=required==="Command Barge"?125:required?100:75;
      const note=required?"Requires "+required+" · +"+full+" points in total":"Lord included · +75 points in total";
      for (const x of f.options) if (x.group==="Nemesor"||x.name==="Overlord") alter(f,x.name,{note});
      const replacing=e=>qty(e,s?"Overlord":"Nemesor");
      if (required) {
        f.adjust=u=>{ if (u.Lord<0) u.Lord=0; };
        check(f,e=>replacing(e)&&!qty(e,required)&&note);
      }
      if (required==="Command Barge") view(f,"Command Barge",(e,n)=>replacing(e)?
        [[n,"",()=>({name:"Catacomb Command Barge"})]]:null);
    }
  }
})();
