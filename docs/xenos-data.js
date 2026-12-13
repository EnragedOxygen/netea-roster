/* NetEA Tournament Pack. Values follow the edition identified in each army's metadata. */
(() => {
  "use strict";
  const unrestricted = Number.MAX_SAFE_INTEGER;
  const opt = (name,cost=0,max=1,other={}) => ({name,cost,max,...other});
  const form = (name,units,cost,options=[],other={}) => ({name,units,cost,options,...other});
  const section = (name,forms,note) => ({name,forms,note});
  const count = (e,name) => e.counts[e.form.options.findIndex(o=>o.name===name)] || 0;
  const sum = (e,names) => names.reduce((s,n)=>s+count(e,n),0);
  const numberOf = (r,sections) => r.entries.filter(e=>sections.includes(e.section)).length;
  const slots = (r,core,support,n) => numberOf(r,support)>n*numberOf(r,core)
    ? [support.join(' / ')+' — до '+n+' формаций на каждую '+core.join(' / ')+'.'] : [];
  const cap = (r,sections,divisor) => r.entries.reduce((s,e)=>s+(sections.includes(e.section)?e.total:0),0)*divisor > r.budget
    ? [sections.join(' / ')+' — максимум 1/'+divisor+' лимита армии.'] : [];
  const unique = (r,...names) => names.flatMap(n=>r.entries.reduce((s,e)=>s+count(e,n),0)>1 ? [n+' — максимум один на армию.'] : []);
  const requireCommander = (r,n) => r.entries.length && r.entries.reduce((s,e)=>s+count(e,n),0)!==1 ? ['Назначьте ровно одного '+n+'.'] : [];
  const limited = (name,cost,limit,max=unrestricted) => opt(name,cost,max,{limit});
  const group = (name,cost,g,other={}) => opt(name,cost,1,{group:g,...other});
  const size = e => 1+count(e,'Big')+2*count(e,'’Uge')+count(e,'M')+2*count(e,'L');
  const scaled = (name,cost,n) => limited(name,cost,e=>n*size(e),n*3);
  const sizes = (prices,ork=false) => prices.slice(1).map((p,i)=>group((ork?['Big','’Uge']:['M','L'])[i],p-prices[0],'Размер',{
    note:i===0?'Базовый состав ×2.':'Базовый состав ×3.'}));
  const bulk = (names,cost) => names.map(n=>opt(n,cost,unrestricted));
  const sizeForm = (name,units,prices,opts=[],other={},ork=false) => form(name,units,prices[0],[...sizes(prices,ork),...opts],{
    details:e=>size(e)>1?'Базовый состав ×'+size(e)+'.':'',...other
  });
  const mkArmy = (id,sections,validate) => registerArmy(id,{sections,validate});
  const commander = [group('Seneschal',25,'Командир'),group('Baron',200,'Командир')];
  const navy = (thunderbolt=150) => [
    form('Marauder Squadron','2 Marauder Bombers',250),
    form('Thunderbolt Squadron','2 Thunderbolt Fighters',thunderbolt)
  ];
  mkArmy('adeptus-mechanicus-knight-world',[
    section('Knight Households',[form('Knight Household','3 Knight Paladins',300,[
      opt('Knight Paladin',90,3),limited('Paladin → Errant',10,e=>3+count(e,'Knight Paladin'),6),...commander])]),
    section('Support Households',[
      form('Custodian Household','3 Knight Castellans',375,[group('Доп. Knight Castellan',115,'Доп. рыцарь'),group('Доп. Knight Crusader',115,'Доп. рыцарь'),opt('Базовый Castellan → Crusader',0,3),opt('Seneschal',25)]),
      form('Lancer Household','3 Knight Lancers',300,[opt('Knight Lancer',90,3),...commander]),
      form('Warden Household','3 Wardens',275,[opt('Warden',85,3),opt('Seneschal',25)])]),
    section('Support Levy',[
      ...[['AA Gun Battery','3 AA Guns',125],['Howitzer Battery','3 Howitzers',175]].map(([n,u,c])=>form(n,u+' + 3 Gun Transporters',c,[opt('3 Gun Transporters → 3 Gun Emplacements')])),
      form('Infantry Platoon','1 Levy Command + 8 Infantry Levy',175,[opt('2 Infantry Levy',25,2),...['Rapier','Thudd Gun'].map(n=>opt(n,25,3,{group:'Орудия',groupMax:3})),opt('Sniper',25,2),opt('Aspirant',25),opt('Trench + Razor Wire (до 52 см каждого)',50)]),
      form('Rough Rider Platoon','6 Rough Riders',150,[opt('Aspirant',25)])]),
    section('Imperial Navy Aircraft',navy())],
    r=>[...slots(r,['Knight Households'],['Support Households'],1),...slots(r,['Knight Households'],['Support Levy'],1),...cap(r,['Imperial Navy Aircraft'],4),...unique(r,'Baron')]);

  const battleWeapons = [['Apocalypse Missile Launcher',25],['Carapace Landing Pad',0],['Close Combat Weapon',25],['Corvus Assault Pod',0],['Gatling Blaster',25],['Laser Blaster',50],['Laser Burner',0],['Melta Cannon',50],['Plasma Cannon',25],['Plasma Destructor',75],['Quake Cannon',75],...['Barrage','Deathstrike','Vortex','Warp'].map(n=>['Support Missile · '+n,75]),['Volcano Cannon',50]];
  const scoutWeapons = [['Inferno Gun',0],['Plasma Blastgun',0],['Turbo-Laser Destructor',25],['Vulcan Mega-Bolter',0]];
  const titanUpgrades = titanLegion => [opt('Carapace Multilasers',50),...(titanLegion?[opt('Legate',50)]:[]),opt('Sacred Icon',50),opt('Veteran Princeps',25)];
  function titanForms(titanLegion) {
    const missileChoices=['Deathstrike','Vortex','Warp'].map(n=>limited('Warmonger · Barrage Missile → '+n,0,e=>count(e,'Imperator → Warmonger')*8,8));
    const emperor = form('Emperor','1 Imperator Class Titan',1250,[opt('Imperator → Warmonger',0,1,{note:'У Warmonger восемь Barrage Missiles с возможностью замены.'}),...missileChoices,...titanUpgrades(titanLegion)],{validate:e=>sum(e,missileChoices.map(o=>o.name))>8?['Warmonger несёт восемь ракет.']:[]});
    const titans = [['Reaver',550,2,1],['Warlord',675,2,2],['Warhound',275,2,0],['Warhound Pack',500,4,0]].map(([name,base,arms,carapace])=>{
      const isScout=!carapace, weapons=isScout?scoutWeapons:[...battleWeapons,...scoutWeapons];
      const opts=[];
      const skitariiBattle = !titanLegion && !isScout;
      function mount(label,qty,choices,starter=choices[0][0]) {
        choices.forEach(([n,c],i)=>opts.push(opt(label+' · '+n,c,qty,{group:label,groupMin:qty,groupMax:qty,initial:i===0?qty:0,
          startingQty:n===starter?qty:0,weapon:n.startsWith('Support Missile')?'Support Missile':n})));
      }
      const armChoices=weapons.filter(([n])=>n!=='Plasma Destructor'&&!n.startsWith('Support Missile'));
      if(arms===4){mount('Warhound I',2,armChoices);mount('Warhound II',2,armChoices);}
      else mount('Руки',arms,armChoices,skitariiBattle?'Plasma Blastgun':undefined);
      if(carapace)mount('Карапас',carapace,weapons,skitariiBattle?'Vulcan Mega-Bolter':undefined);
      opts.push(...(isScout?[opt('Veteran Princeps',25)]:titanUpgrades(titanLegion)));
      return form(name,(arms===4?'2 Warhound':'1 '+name)+' Class Titan'+(arms===4?'s':''),base,opts,titanLegion?{
        note:'Если на всю формацию выбран один тип оружия, к итогу добавляется 25 очков.',
        costFn:e=>{
          const types=new Set(opts.filter((o,i)=>o.weapon&&e.counts[i]).map(o=>o.weapon));
          return base+opts.reduce((s,o,i)=>s+o.cost*e.counts[i],0)+(types.size===1?25:0);
        }}:{});
    });
    return {battle:[emperor,...titans.slice(0,2)],scout:titans.slice(2)};
  }
  const orbital = () => form('Orbital Support','1 Ark Mechanicus Battleship',200,[opt('Orbital Bombardment → Pin-point Attacks')],{max:1});
  const titan=titanForms(true);
  mkArmy('adeptus-mechanicus-titan-legion',[
    section('Battle Titan Formations',titan.battle),section('Scout Titan Formations',titan.scout),
    section('Support Formations',[form('Crusader Scout Maniple','4 Crusader Robots',150),form('Forge Knight Maniple','5 Forge Knights',250),form('Lysander Fighter','1 Lysander Fighter',75),orbital(),form('Skitarii Demi-Century','8 Hypaspist + 2 Secutor',250),...navy()])],
    r=>[...slots(r,['Battle Titan Formations'],['Scout Titan Formations'],2),...slots(r,['Battle Titan Formations','Scout Titan Formations'],['Support Formations'],1),...unique(r,'Legate'),
      ...(r.entries.filter(e=>e.name==='Lysander Fighter').length>r.entries.reduce((s,e)=>s+count(e,'Imperator → Warmonger'),0)?['Требуется Warmonger на каждый Lysander Fighter.']:[])]);

  function minorusWeapons(max) {
    return battleWeapons.map(([n,c])=>opt('Minorus · '+n,c+(n==='Carapace Landing Pad'?50:n==='Quake Cannon'?25:0),max));
  }
  const weaponCount=e=>e.form.options.reduce((s,o,i)=>s+(o.name.startsWith('Minorus · ')?e.counts[i]:0),0);
  const checkMinorus = (e,n)=>weaponCount(e)===n?[]:['Выберите по одному Battle Titan Weapon на каждый Ordinatus Minorus ('+n+').'];
  const demiExtras=(hasSecutor)=>[...[
    opt('10 Chimedons',175),opt('Hydra',50),opt('Linked Neural Network',25),...(hasSecutor?[opt('Magos',50)]:[]),opt('Ordinatus Minorus',100)
  ].map(o=>({...o,group:'Улучшения demi-century',groupMax:3})),...minorusWeapons(1)];
  const demiValidation=e=>checkMinorus(e,count(e,'Ordinatus Minorus'));
  const allies=titanForms(false);
  mkArmy('adeptus-mechanicus-skitarii-legion',[
    section('Demi-century Formations',[
      form('Sagitarii','5 Sagitarii + 5 Gun Servitors',250,[opt('5 Gun Servitors → 3 Rapier'),...demiExtras(false)],{validate:demiValidation}),
      form('Skitarii','8 Hypaspist + 2 Secutor',225,[opt('Hypaspist → Gun Servitor',0,5),opt('3 Hypaspist → 3 Secutor',125),...demiExtras(true)],{validate:demiValidation})]),
    section('Ordinatus Formations',[
      form('Majoris','1 Ordinatus Majoris (Mars)',450,[group('Mars → Golgotha',100,'Вариант Majoris'),group('Mars → Armageddon',50,'Вариант Majoris')]),
      form('Minorus','2 Ordinatus Minorus',250,[opt('Ordinatus Minorus',100),...minorusWeapons(3)],{validate:e=>checkMinorus(e,2+count(e,'Ordinatus Minorus'))})]),
    section('Support Formations',[form('Assault Maniple','4 Colossus Robots',200),form('Avengers','2 Avenger Strike Fighters',200),orbital(),
      form('Praetorian Maniple','5 Praetorian Combat Servitors',250,[opt('Self-Reliant',25),opt('Ordinatus Minorus',100),...minorusWeapons(1)],{validate:demiValidation}),form('Scout Maniple','4 Crusader Robots',125)]),
    section('Mechanicus Allies',[form('Cataphractii','1 Macharius Command + 2 Macharius',350,[opt('Macharius Command · Vulcan Mega-Bolter → 2 Vanquisher')]),...allies.battle,...allies.scout])],
    r=>[...slots(r,['Demi-century Formations'],['Ordinatus Formations'],1),...slots(r,['Demi-century Formations'],['Support Formations'],2),...cap(r,['Mechanicus Allies'],3),...unique(r,'Magos')]);


  const drones=opt('2 Gun Drones',25), piranhas=opt('3 Piranhas',75),skyray=opt('Skyray',100);
  const hhIons='2 Hammerheads · Ion Cannon', hhRail='Hammerhead · Railgun', hhFusion='Hammerhead · Twin Fusion Cannon';
  const hhExtras=[opt(hhIons,75),opt(hhRail,50,2),opt(hhFusion,50,2)];
  const firePack=[group('4 Fire Warriors',100,'Fire Warriors'),group('4 Fire Warriors + 2 Devilfish',125,'Fire Warriors')];
  function tauChecks(e) {
    const chosen=e.form.options.filter((o,i)=>e.counts[i]>0&&!o.core);
    const groups=new Set(chosen.map(o=>[hhIons,hhRail,hhFusion].includes(o.name)?'Hammerheads':o.group||o.name));
    const messages=[];
    if(groups.size>3)messages.push('Разрешено до трёх разных улучшений на формацию.');
    if(sum(e,[hhRail,hhFusion])>2 || (count(e,hhIons)&&sum(e,[hhRail,hhFusion])))messages.push('Hammerheads дают пару Ion Cannon или до двух Railgun / Twin Fusion Cannon.');
    return messages;
  }
  mkArmy('tau',[
    section('Tau Cadres',[
      form('Crisis Battlesuit Cadre','4 Crisis Battlesuits + Shas’el',250,[opt('Shas’o',75),opt('2 Crisis Battlesuits',75),drones]),
      form('Fire Warrior Cadre','8 Fire Warriors',225,[opt('Базовый состав: 6 Fire Warriors + 3 Devilfish',0,1,{core:true}),opt('Bonded Team',25),opt('3 Broadside Battlesuits',150),opt('Ethereal',50),...firePack,drones,...hhExtras,opt('2 Pathfinders + Devilfish',100),piranhas,skyray],{validate:tauChecks})]),
    section('Tau Support Formations',[
      form('Armour Support Group','4 Hammerheads с Ion Cannon',200,[
        opt('Базовый · Railgun',25,4,{group:'Базовые Hammerheads',groupMax:4,core:true,price:q=>q?25:0,note:'25 очков за один или несколько.'}),
        opt('Базовый · Twin Fusion Cannon',0,4,{group:'Базовые Hammerheads',groupMax:4,core:true}),...hhExtras,skyray],{validate:tauChecks}),
      form('Broadside Group','6 Broadside Battlesuits',300,[drones]),form('Kroot Kindred','1 Kroot Master Shapers + 9 Kroot Warriors',175,[opt('5 Kroot Warriors',75),opt('3 Kroot Hounds',50),opt('3 Krootox',50)]),
      form('Pathfinder Group','4 Pathfinders + 2 Devilfish',200,[drones,piranhas]),form('Recon Skimmer Group','6 Piranhas',175,[opt('Базовая Piranha → Tetra',0,6),drones,piranhas]),
      form('Skysweep Support Group','3 Skyrays',250),form('Stealth Group','6 Stealth Battlesuits',225,[drones])]),
    section('Air Caste Formations',[form('Barracuda Squadron','2 Barracudas',150),form('Manta Dropship','1 Manta',650),form('Orca Dropship','1 Orca',150),form('Spacecraft','1 Protector Class Cruiser',200,[opt('Protector → Custodian Class Battleship',25)],{max:1}),
      form('Tiger Shark Squadron','2 Tiger Sharks',175,[opt('Отдельная формация: 6 Gun Drones',100)]),form('Tiger Shark AX-1-0 Squadron','2 Tiger Shark AX-1-0',350)])],
    r=>[...slots(r,['Tau Cadres'],['Tau Support Formations'],3),...cap(r,['Air Caste Formations'],3),...unique(r,'Ethereal','Shas’o')]);

  const squashChars=[opt('Grand Warlord',50),opt('Living Ancestor',50)];
  const squatTransport=['Rhino','Termite','Mole'].map((n,i)=>opt(n,i===2?25:10,unrestricted));
  function squatChecks(e) {
    const base={Warrior:10,Thunderer:5,Berserker:6}[e.name]*size(e);
    const seats=base+sum(e,['Berserker','Thunderer','Warrior','Hearthguard','Hearthguard → Warlord'])+2*count(e,'Rapier');
    const rhino=count(e,'Rhino'),term=count(e,'Termite'),mole=count(e,'Mole');
    const capacity=rhino*2+term*2+mole*10;
    const errs=[];
    if(rhino&&(term||mole))errs.push('Rhino несовместимы с Mole и Termite.');
    if(capacity&&(capacity<seats||capacity-(term||rhino?2:10)>=seats))errs.push('Выберите минимальный транспорт для '+seats+' мест.');
    if(sum(e,squashChars.map(o=>o.name))&&!count(e,'Hearthguard → Warlord'))errs.push('Для Grand Warlord и Living Ancestor в братстве нужен Warlord.');
    return errs;
  }
  function baseMix(defaultUnit,alternatives,core) {
    const opts=alternatives.map(n=>scaled('Базовый '+defaultUnit+' → '+n,0,core));
    return {options:opts,validate:e=>sum(e,opts.map(o=>o.name))>core*size(e)?['Число замен превышает базовый состав ('+core*size(e)+').']:[]};
  }
  const artillery=baseMix('Mole Mortar',['Tarantula','Thudd Gun'],5), gyro=baseMix('Iron Eagle',['Steel Hawk','War Hawk'],3);
  const cars=[['Dragon',25],['Skyhammer',25],['Mortar',25],['Iron Eagle + Recon Iron Eagle',50],['Fire Shield',50],['Bomb',75]].map(([n,p])=>opt('Berserker Battlecar → '+n,p,4));
  mkArmy('squat',[
    section('Brotherhoods',[
      sizeForm('Berserker','1 Hearthguard + 5 Berserkers',[175,300,425],[...bulk(['Berserker'],20),...squatTransport],{validate:squatChecks}),
      sizeForm('Thunderer','5 Thunderers',[225,400,575],[...bulk(['Thunderer'],40),scaled('Rapier',25,3),scaled('Hearthguard',50,1),...squatTransport],{validate:squatChecks}),
      sizeForm('Warrior','1 Hearthguard + 9 Warriors',[250,450,650],[...bulk(['Warrior'],20),scaled('Rapier',25,3),scaled('Hearthguard → Warlord',25,1),...squashChars,...squatTransport],{validate:squatChecks})]),
    section('Support Formations',[
      sizeForm('Air Attack Corps','1 Overlord',[250,450,650]),sizeForm('Artillery Battery','5 Mole Mortars',[150,275,375],[...artillery.options,...bulk(['Mole Mortar','Tarantula','Thudd Gun'],25)],{validate:artillery.validate}),
      form('Guild Robot Squadron','5 Colossus Class Robots',200,[opt('Colossus → Conqueror Class Robot',0,5)]),
      sizeForm('Guild Squadron','1 Guildmaster + 5 Guild Bikers',[150,250,350],[...bulk(['Guild Biker'],20),limited('Guild Biker → Guild Trike',5,e=>5*size(e)+count(e,'Guild Biker')),squashChars[0]]),
      sizeForm('Gyrocopter Wing','3 Iron Eagles',[225,375,525],[...gyro.options,...bulk(['Iron Eagle','Steel Hawk','War Hawk'],50)],{validate:gyro.validate}),
      sizeForm('Super-Heavy Artillery Battery','1 Goliath',[200,300,400]),form('Thunderfire Battery','2 Thunderfires',150,[opt('Thunderfire',25)])]),
    section('War Engines',[form('Colossus','1 Colossus + 1 Recon Iron Eagle',600,squashChars),form('Cyclops','1 Cyclops',600,squashChars),
      form('Land Train','1 Land Train + 1 Berserker Battlecar',275,[opt('Berserker Battlecar',50,3),...cars,...squashChars],
        {validate:e=>sum(e,cars.map(o=>o.name))>1+count(e,'Berserker Battlecar')?['Для каждой замены нужен Berserker Battlecar.']:[]}),
      form('Leviathan','1 Leviathan',400,squashChars)])],
    r=>[...slots(r,['Brotherhoods'],['Support Formations'],2),...cap(r,['War Engines'],3),...unique(r,'Grand Warlord','Living Ancestor')]);

  const tyrantChange='Hive Tyrant → 2 Tyranid Warriors',domChange='Hive Tyrant → Dominatrix';
  const bioWeapons=['Bile Launcher','Bio-Titan Bio-Cannon','Cluster Spines','Pyro-Acid Spray','Razorclaw'].map((n,i)=>opt(n,0,i===4?2:1,{group:'Оружие',groupMin:2,groupMax:2,initial:i===4?2:0}));
  mkArmy('tyranid',[
    section('Synapse Swarm Formations',[
      sizeForm('Tyranid Swarm','1 Hive Tyrant + 6 Hormagaunts',[200,375,525],[
        scaled(tyrantChange,0,1),scaled('Базовый Hormagaunt → Termagant',0,6),...bulk(['Hormagaunts','Termagants'],15),...bulk(['Gargoyles'],20),...bulk(['Biovore','Zoanthrope'],25),...bulk(['Raveners'],30),...bulk(['Carnifex','Exocrine','Haruspex','Malefactor','Trygon'],50),...bulk(['Dactylis'],75),
        scaled('Tyranid Warriors',50,1),limited(domChange,225,e=>size(e)-count(e,tyrantChange),3),
        limited('Symbiote',50,e=>size(e)>count(e,tyrantChange)?1:0,1)])]),
    section('Independent Swarm Formations',[
      sizeForm('Biovore Swarm','5 Biovores',[150,275,375],bulk(['Biovore'],25)),sizeForm('Dactylis Swarm','3 Dactylis',[250,475,675],bulk(['Dactylis'],75)),
      sizeForm('Exocrine Swarm','3 Exocrine',[175,325,450],bulk(['Exocrine'],50)),
      form('Genestealer Swarm','6 Genestealers',150,[...bulk(['Genestealers'],20),opt('Brood Lord',25)]),form('Lictor Swarm','4 Lictors',150,[opt('Lictor',35,2)],{max:2})]),
    section('War Engine Formations',[
      sizeForm('Harridan Swarm','1 Harridan',[150,300,450],[...bulk(['Gargoyles'],20),scaled('4 Gargoyles',75,1)]),
      form('Hierodule Bio-Titan','1 Hierodule Bio-Titan',350,bioWeapons),form('Hierophant Bio-Titan','1 Hierophant Bio-Titan',525,bioWeapons),
      form('Trygon Swarm','3 Trygons',200,[opt('Trygon',60,3),...bulk(['Raveners'],30)])]),
    section('Tyranid Individuals',[form('Brood Nest','1 Brood Nest objective',50,[],{max:1})])],
    r=>[...slots(r,['Synapse Swarm Formations'],['Independent Swarm Formations'],1),...cap(r,['War Engine Formations'],3),...unique(r,'Symbiote'),
      ...(r.entries.reduce((s,e)=>s+count(e,domChange),0)>Math.floor(r.budget/2000)?['Не более одной Dominatrix на каждые полные 2000 очков лимита.']:[])]);


  // Unit deltas keep mixed mobs, character hosts and transport capacity in step with the selected mob size.
  const plus = (name,cost,units={[name]:1},perSize=null) => ({...(perSize===null?opt(name,cost,unrestricted):scaled(name,cost,perSize)),units});
  const extras=(names,cost)=>names.map(n=>plus(n,cost));
  function orkForm(name,core,prices,opts=[],other={}) {
    return sizeForm(name,Object.entries(core).map(([n,q])=>q+' '+n).join(' + '),prices,opts,{
      ...other,core,composition:orkComposition,details:e=>'Состав: '+orkComposition(e)+'.'
    },true);
  }
  function unitsOf(e) {
    const bag=Object.fromEntries(Object.entries(e.form.core||{}).map(([n,q])=>[n,q*size(e)]));
    e.form.options.forEach((o,i)=>{for(const [n,q] of Object.entries(o.units||{}))bag[n]=(bag[n]||0)+q*e.counts[i];});
    return bag;
  }
  function orkComposition(e) {
    const units = unitsOf(e);
    for (const [i, opt] of e.form.options.entries()) {
      if (!e.counts[i] || opt.units || opt.group === 'Размер') continue;
      const [original, replacement] = opt.name.split(' → ');
      const mount = original.split(' · ').slice(0, -1);
      const name = replacement ? [...mount, replacement].join(' · ') : opt.name;
      units[name] = (units[name] || 0) + e.counts[i];
    }
    return Roster.counted(units);
  }
  const inBag=(bag,names)=>names.reduce((acc,n)=>acc+(bag[n]||0),0);
  const mix=(base,alternatives,perSize)=>alternatives.map(n=>({...plus('Базовый '+base+' → '+n,0,{[base]:-1,[n]:1},perSize),replaceBase:base}));
  const boyGrot=[plus('Boyz',25),plus('Boyz + Grotz',25,{Boyz:1,Grotz:1})];
  const oddNames=['Oddboy · Soopagun','Oddboy · Supa-Zzap-Gun','Oddboy · D3 Power Fields'];
  function oddboys(n,hosts) {
    return oddNames.map(nm=>({...scaled(nm,50,n),oddLimit:n,hosts}));
  }
  const stompaGuns=limited('Stompa · Big Gun → Kombat ’Ammer',0,e=>unitsOf(e).Stompa||0);
  const fightas=()=>orkForm('Fighta Sqwadron',{'Fighta Bommer':3},[150],[plus('Fighta Bommer',50,{'Fighta Bommer':1},6)]);
  const landa=()=>orkForm('Landa',{Landa:1},[200]);
  const kroozer=()=>orkForm('Kill Kroozer',{'Kill Kroozer':1},[150],[{...opt('Kill Kroozer → Battlekroozer',50),units:{'Kill Kroozer':-1,Battlekroozer:1}}],{max:1});
  function orkChecks(e) {
    const bag=unitsOf(e), msgs=[];
    const replaced=e.form.options.filter(o=>o.replaceBase);
    if(Object.values(bag).some(q=>q<0)||(replaced.length&&sum(e,replaced.map(o=>o.name))>size(e)*e.form.core[replaced[0].replaceBase]))msgs.push('Число замен превышает количество соответствующих юнитов.');
    const odd=e.form.options.find(o=>o.oddLimit);
    if(odd&&sum(e,oddNames)>Math.min(size(e)*odd.oddLimit,inBag(bag,odd.hosts)))msgs.push('Каждому Oddboy нужен подходящий юнит. Допустимо до '+size(e)*odd.oddLimit+' Oddboy при данном размере.');
    return msgs;
  }
  const attachChecks=(forms,character,extraCheck) => forms.map(f=>{
    const validator=f.validate;
    return {...f,options:[...f.options,...(character?[opt(character)]:[])],validate:(e,r)=>[...orkChecks(e),...(validator?validator(e,r):[]),...(extraCheck?extraCheck(e,r):[])]};
  });
  const slow25=['Skorcha','Warbikes','Warbuggy'];
  const mech35=['Deth Kopta','Flakwagon','Gunwagon'];
  const blitzMix=mix('Deth Kopta',['Flakwagon','Gunwagon'],4);
  const bosses='Warlord';
  const warOrks=attachChecks([
    orkForm('Blitz Brigade',{'Deth Kopta':4},[150,250,350],[...blitzMix,...extras(slow25,25),...extras(mech35,35),plus('Gunfortress',125,{Gunfortress:1},1),...oddboys(1,['Gunfortress','Gunwagon'])]),
    kroozer(),
    ...[['Kommando Warhorde','Kommandos'],['Stormboyz Warhorde','Stormboyz']].map(([n,u])=>orkForm(n,{[u]:6},[150],[...extras(['Kommandos','Skorcha','Stormboyz','Warbikes','Warbuggy'],25),plus('Deth Kopta',35)])),
    orkForm('Kult Of Speed',{Skorcha:8},[200,350,500],[...mix('Skorcha',['Warbikes','Warbuggy'],8),...extras(slow25,25),...extras(mech35,35),...oddboys(1,['Gunwagon'])]),
    orkForm('Mekboy Gunzmob',{'Big Gunz':5},[125,225,325],[...extras(['Battlewagon','Big Gunz'],25),plus('Flakwagon',35),plus('Nobz',35,{Nobz:1},1),...oddboys(1,['Big Gunz'])]),
    orkForm('Mekboy Stompamob',{Stompa:3},[175,300,425],[plus('Killa Kan',25),...extras(['Dreadnought','Flakwagon'],35),plus('Stompa',50),stompaGuns,
      plus('Supa-Stompa',275,{'Supa-Stompa':1},1),limited('Supa-Stompa · Soopagun → Mega-Choppa',0,e=>unitsOf(e)['Supa-Stompa']||0)]),
    orkForm('Warband',{Nobz:2,Boyz:6,Grotz:2},[200,350,500],[...extras(['Battlewagon','Big Gunz','Killa Kan','Kommandos','Skorcha','Stormboyz','Warbikes','Warbuggy'],25),...boyGrot,...extras(['Deth Kopta','Dreadnought','Flakwagon','Gunwagon'],35),plus('Nobz',35,{Nobz:1},2),plus('Stompa',50),stompaGuns,plus('Battlefortress',115),plus('Gunfortress',125),...oddboys(1,['Battlefortress','Big Gunz','Gunfortress','Gunwagon'])])
  ],bosses);
  const warAir=attachChecks([fightas(),orkForm('Gargant',{Gargant:1},[650],[group('Soopagun → Mega-Choppa',0,'Третье орудие'),group('Soopagun → Supa-Zzap-Gun',0,'Третье орудие')]),
    orkForm('Great Gargant',{'Great Gargant':1},[850],[opt('Twin Soopagun → Lifta-Droppa')]),landa()],bosses);
  mkArmy('ork-war-horde',[section('Ork Formations',warOrks),section('Ork Aircraft and Gargant Formations',warAir)],r=>{
    const rank=e=>e.name==='Great Gargant'?2:(e.name==='Gargant'||unitsOf(e).Nobz>0)?1:0;
    const requiredRank=Math.max(0,...r.entries.map(rank));
    return [...cap(r,['Ork Aircraft and Gargant Formations'],3),...requireCommander(r,bosses),...(r.entries.some(e=>count(e,bosses)&&rank(e)<requiredRank)?['Назначьте Warlord на Great Gargant, при его отсутствии — на Gargant или Nobz.']:[])];
  });

  const wyrdboy=scaled('Wyrdboy',50,1);
  const feralAdd=[plus('Boarboyz',25),plus('2 Wildboyz',25,{Wildboyz:2}),plus('Squiggoth',50),plus('Squig Katapult',25,{'Squig Katapult':1},3),plus('Nobz',35,{Nobz:1},1),wyrdboy,plus('Orkeosaurus',175,{Orkeosaurus:1},1)];
  const feral=attachChecks([
    orkForm('Boarboyz Horde',{Boarboyz:5},[100,175,250],[plus('Boarboyz',25),wyrdboy]),
    orkForm('Junka Brigade',{Boyz:6,Junkatrukk:6},[175,300],[plus('Boyz + Junkatrukk',25,{Boyz:1,Junkatrukk:1}),plus('Nobz + Junkatrukk',50,{Nobz:1,Junkatrukk:1},1),wyrdboy]),
    orkForm('Madboyz Horde',{Madboyz:6},[100],[plus('Madboyz',15,{Madboyz:1},6),opt('Wyrdboy',50,3)],{max:1}),
    orkForm('Steam Gargant',{'Steam Gargant':1},[200,350,500],[scaled('Soopagun → Mega-Choppa',0,2)],{max:1,note:'Каждый Steam Gargant вооружён двумя Soopagun, любой можно заменить на Mega-Choppa.'}),
    orkForm('Trappas',{Wildboyz:6},[150],[plus('Nobz',35,{Nobz:1},1)],{note:'Все юниты получают Scout.'}),
    orkForm('Warband',{Nobz:2,Boyz:6,Grotz:2},[200,350,500],[...feralAdd,...boyGrot]),
    orkForm('Wildboyz',{Nobz:2,Wildboyz:6},[125,225,325],feralAdd)
  ],bosses);
  function feralWeight(e) {return Object.entries(unitsOf(e)).reduce((s,[n,q])=>s+q*({Orkeosaurus:6,'Steam Gargant':4}[n]||1),0);}
  mkArmy('ork-feral-orks',[section('Ork Formations',feral)],r=>{
    const largest=Math.max(0,...r.entries.map(feralWeight));
    return [...requireCommander(r,bosses),...(r.entries.some(e=>count(e,bosses)&&feralWeight(e)<largest)?['Назначьте Warlord в крупнейшую формацию, считая по одному юниту за каждую стартовую DC боевой машины.']:[]),
      ...(r.entries.reduce((s,e)=>s+(e.name==='Steam Gargant'?e.total:0),0)*3>r.budget?['Steam Gargants — максимум треть лимита армии.']:[])];
  });

  const speedNob=[plus('Nobz + Trukk',35,{Nobz:1,Trukk:1},1),plus('Nob Warbikes',35,{'Nob Warbikes':1},1)];
  const mekSpeed=plus('Mekboy Speedsta',50,{'Mekboy Speedsta':1},1);
  function speedChecks(e) {
    const b=unitsOf(e),heavy=b['Big Gunz']||0;
    const seats=(b.Trukk||0)+2*(b.Battlewagon||0)+(b.Flakwagon||0)+(b.Gunwagon||0)+8*(b.Battlefortress||0)+4*(b.Gunfortress||0);
    const artillerySeats=inBag(b,['Trukk','Battlewagon','Flakwagon','Gunwagon','Battlefortress','Gunfortress']);
    const messages=[];
    if(heavy>artillerySeats || heavy+inBag(b,['Boyz','Nobz'])>seats)messages.push('Каждый юнит со скоростью ниже 30 см должен поместиться в транспорт своей формации.');
    if(['Blitz Brigade','Fortress Mob'].includes(e.name)&&sum(e,speedNob.map(o=>o.name))>size(e))messages.push('Лимит Nobz / Nob Warbikes общий и равен размеру формации.');
    return messages;
  }
  const speedBoss='Mekboy Bad Ork Bikerboy';
  const speedGround=attachChecks([
    orkForm('Blitz Brigade',{'Deth Kopta':4},[150,250,350],[...blitzMix,...extras(['Boyz','Guntrukk',...slow25],25),...extras(mech35,35),...speedNob,mekSpeed,plus('Gunfortress',125)]),
    orkForm('Fortress Mob',{Battlefortress:2},[275,475,675],[...mix('Battlefortress',['Gunfortress'],2),plus('Boyz',25),plus('Flakwagon',35),...speedNob,plus('Battlefortress',115),plus('Gunfortress',125)]),
    kroozer(),orkForm('Kult Of Speed',{Guntrukk:8},[200,350,500],[...mix('Guntrukk',slow25,8),...extras(['Guntrukk',...slow25],25),...extras(mech35,35),speedNob[1],mekSpeed]),
    orkForm('Warband',{Nobz:1,Boyz:3,Trukk:4,Guntrukk:4},[200,375,550],[...mix('Guntrukk',slow25,4),...extras(['Big Gunz','Guntrukk','Skorcha','Stormboyz','Warbikes','Warbuggy'],25),plus('Boyz + Trukk',25,{Boyz:1,Trukk:1}),...extras(['Battlewagon',...mech35],35),speedNob[0],mekSpeed,{...limited('Nobz + Trukk → Nob Warbikes',0,e=>size(e)+count(e,'Nobz + Trukk')),units:{Nobz:-1,Trukk:-1,'Nob Warbikes':1}}]),
    orkForm('Warbike Outriders',{Warbikes:5},[150,250,350],[],{note:'Все юниты получают Scout.'})
  ],speedBoss,speedChecks);
  mkArmy('ork-speed-freeks',[section('Ork Formations',speedGround),section('Ork Aircraft Formations',attachChecks([fightas(),landa()],speedBoss))],
    r=>[...cap(r,['Ork Aircraft Formations'],3),...requireCommander(r,speedBoss)]);


  const supaWeapons=[['Gatling Cannon',50],['Loadz o’ Guns',25],['Mega-Choppa',25,'arm'],['Mega-Lobba',50,'arm'],['Soopagun',50],['Snappa',25,'belly'],['Supa-Zzap-Gun',50]];
  const gargantWeapons=[['Deth Kannon',75],['Krooz Missiles',75,'arm'],['Krusha',25,'arm'],['Lifta-Droppa',75,'arm'],['Supa-Lifta-Droppa',50,'arm'],['Twin Soopagun',75],['Ultra-Lobba',75,'arm']];
  function gargantLoadout(supa,dc) {
    const legal=supa?supaWeapons:[...supaWeapons,...gargantWeapons];
    const mounts=['arm','belly'].flatMap(pos=>{
      const n=pos==='arm'?2:1, label=pos==='arm'?'Руки':'Корпус';
      return legal.filter(([, ,restriction])=>!restriction||restriction===pos).map(([name,cost])=>opt(label+' · '+name,cost,n,{
        initial:name==='Loadz o’ Guns'?n:0,group:label,groupMax:n,groupMin:n}));
    });
    const loadz=e=>sum(e,['Руки · Loadz o’ Guns','Корпус · Loadz o’ Guns']);
    const kustoms=[['Banna',25],['Big Gun Head',0],['Skorcha Head',0],['’Eavy Armour',75],['Flak Gunz',25],['Gork or Mork Head',50],['Kart',25*dc/4],['Ordz Duruk',50]].map(([n,p])=>opt(n,p,1,{group:'Kustom Upgrades',groupMax:supa?1:2}));
    return [...mounts,...kustoms,limited('Loadz o’ Guns · Big Gun → Skorcha',0,loadz,3),limited('Loadz o’ Guns · Big Gun → Flak Gun',0,loadz,3)];
  }
  const gargantChecks=e=>sum(e,['Big Gun Head','Skorcha Head'])>1?['Big Gun Head и Skorcha Head — варианты одного улучшения.']:[];
  const gargantBoss='Mekboy Big Boss';
  const bigMob=attachChecks([orkForm('Gargant',{Gargant:1},[475],gargantLoadout(false,8),{validate:gargantChecks}),
    orkForm('Great Gargant',{'Great Gargant':1},[650],[...gargantLoadout(false,12),opt('Базовый Big Gun → Skorcha',0,2)],{validate:gargantChecks}),
    orkForm('Mega Gargant',{'Mega Gargant':1},[1000],[],{note:'В стоимость входит Gork or Mork Head.'})],gargantBoss);
  const gargantSupport=[plus('Dreadnought',35),plus('Flakwagon',35),plus('Killa Kan',25),plus('Stompa',50),stompaGuns,
    {...limited('Killa Kan → Dreadnought',10,e=>Math.max(0,(unitsOf(e)['Killa Kan']||0)+count(e,'Killa Kan → Dreadnought'))),units:{'Killa Kan':-1,Dreadnought:1}}];
  const lootaOdd=oddboys(1,['Battlefortress','Big Gunz','Gunfortress','Stompa']);
  const mobSupport=attachChecks([
    orkForm('Kan Mob',{'Killa Kan':8},[200,350,500],gargantSupport),kroozer(),
    orkForm('Loota Warband',{Boyz:6,Grotz:2,'Big Gunz':1},[150,275,375],[...mix('Big Gunz',['Killa Kan'],1),...gargantSupport,...lootaOdd,plus('Battlefortress',115,{Battlefortress:1},1),plus('Big Gunz',25),plus('Boyz + Grotz',25,{Boyz:1,Grotz:1}),plus('Deth Kopta',35),plus('Gunfortress',125,{Gunfortress:1},2),plus('Nobz',35,{Nobz:1},1)]),
    orkForm('Mekboy Stompamob',{Stompa:3},[175,300,425],[...gargantSupport,...lootaOdd]),
    orkForm('Supa-Stompa Mob',{'Supa-Stompa':1},[150],[...gargantSupport,...gargantLoadout(true,4)],{validate:gargantChecks})],null);
  mkArmy('ork-gargant-mob',[section('Gargant Mob Core Formations',bigMob),section('Gargant Mob Support',mobSupport),section('Gargant Mob Aircraft',attachChecks([fightas(),orkForm('Bommer',{Bommer:1},[175])],null))],
    r=>{const core=r.entries.filter(e=>e.section==='Gargant Mob Core Formations'),highest=Math.max(0,...core.map(e=>e.total));
      return [...slots(r,['Gargant Mob Core Formations'],['Gargant Mob Support','Gargant Mob Aircraft'],3),...cap(r,['Gargant Mob Aircraft'],3),...requireCommander(r,gargantBoss),
        ...(core.some(e=>count(e,gargantBoss)&&e.total<highest)?['Mekboy Big Boss должен присоединиться к самой дорогой формации Gargant.']:[])];});
})();

