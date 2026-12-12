(() => {
  'use strict';
  const opt = (name,cost=0,max=1,extra={}) => ({name,cost,max,...extra});
  const qty = (e,name) => e.counts[e.form.options.findIndex(o=>o.name===name)] || 0;
  const sum = (e,predicate) => e.form.options.reduce((n,o,i)=>n+(predicate(o)?e.counts[i]:0),0);
  const choices = (names,costs,group,max=1,min=0) => names.map((name,i)=>opt(name,Array.isArray(costs)?costs[i]:costs,max,{
    group,groupMax:max,groupMin:min,initial:i===0?min:0
  }));
  function mix(form,n,names) {
    form.options.push(...choices(names,0,'Основной состав',n,n));
  }
  function paired(options,single,pair) {
    const names=options.map(o=>o.name);
    const total=q=>Math.floor(q/2)*pair+(q%2)*single;
    return options.map((o,i)=>({...o,note:'Пара стоит '+pair+' очков.',price:(q,e)=>{
      const before=names.slice(0,i).reduce((n,name)=>n+qty(e,name),0);
      return total(q+before)-total(before);
    }}));
  }
  function extraRule(form,test,message) {
    const old=form.validate;
    form.validate=(e,r)=>[...(old?old(e,r):[]),...(test(e,r)?[message]:[])];
  }
  function allowedWhen(form,o,available) {
    o.limit=e=>Math.max(0,Math.min(o.max,available(e)));
    form.options.push(o);
  }
  const numbers = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12};
  function coreVariants(form) {
    const any=form.units.match(/any (two|three|four|five|six|nine) of the following units?: (.+)$/i);
    if(any)mix(form,numbers[any[1].toLowerCase()],any[2].split(', '));
  }
  function faction(slug){return slug.replace(/^(space-marine-|imperial-guard-|inquisition-)/,'');}
  const isAllied = name=>/Aircraft|Titan Legion Battlegroups|Imperial Navy|Static Defences|Salamander Restricted/.test(name);
  const command=['Captain','Chaplain','Librarian'];
  const standardCommander=()=>choices([...command,'Supreme Commander'],[50,50,50,100],'Commander');
  const role=(name,army)=>army==='space-wolves'&&name==='Commander'?'Hero':name;
  const addReason=(list,test,message)=>{if(test) list.push(message)};
  function makeMarine(form,army,section,upgrades) {
    const {name,options}=form;
    const add=(...args)=>options.push(opt(...args));
    const fists=army==='imperial-fists', wolves=army==='space-wolves', scions=army==='scions-of-iron';
    const salam=army==='salamanders', scars=army==='white-scars', ordo=army==='ordo-xenos';
    const raven=army==='raven-guard';
    coreVariants(form);
    if(form.units.includes('plus transport')){
      const notes={
        'imperial-fists':'В стоимость входят минимально необходимые Rhino. Tactical и Devastator могут перед боем заменить их двумя бункерами и 52 см траншей или минных полей.',
        'space-wolves':'Бесплатные Rhino рассчитываются после улучшений только для подходящей пехоты. Перед боем можно выбрать пеший строй или Space Wolf Drop Pods при наличии корабля и подходящих юнитов.',
        'raven-guard':'Берите минимум необходимых Rhino. Отказ от транспорта возможен при высадке с воздуха или по специальному правилу.',
        'white-scars':'Минимальный транспорт обязателен, кроме высадки из Thunderhawk. Для Terminator это Land Raider. При выборе Drop Pods вся транспортируемая армия высаживается в капсулах с корабля.',
        'scions-of-iron':'Формация получает минимум Rhino после выбора улучшений.',
        'ordo-xenos':'Минимально необходимые Rhino входят в стоимость. Пеший строй и Deathwatch Drop Pods выбираются до расстановки.'
      };
      form.note=notes[army]||'Минимум Rhino для оставшейся пехоты входит в стоимость. Перед боем допустимы пеший строй или Drop Pods для подходящего состава при наличии корабля.';
    }
    if(scions&&name==='Terminator')form.note='Начинает игру с Teleport либо на Land Raider.';
    if(wolves&&upgrades.includes('Commander'))form.note='В перечне формаций указано Commander. В таблице улучшений Space Wolves соответствующий выбор персонажа называется Hero.';
    if(wolves&&name==='Great Company')options.push(...choices(command,0,'Включённый Hero',1,1));
    if(fists&&name==='Fortified Positions')options.push(...choices(['52 cm Trenches','52 cm Minefields'],0,'Позиции',1,1));
    if(name==='Infantry'&&ordo)add('7 Chimera',150);
    if(name==='Storm Trooper'&&ordo)options.push(...choices(['4 Chimera вместо Rhino','4 Valkyries вместо Rhino'],[100,150],'Транспорт'));
    const raiderUpgrade='Доп. Land Raider',crusaderUpgrade='Доп. Land Raider Crusader';
    const coreRaider=e=>qty(e,'Land Raider')+(name==='Land Raider'&&!form.units.startsWith('Any')?4:0);
    const plainRaiders=e=>coreRaider(e)+qty(e,raiderUpgrade)+qty(e,'Land Raider · Close Support')+4*qty(e,'4 Land Raiders · Transport')-qty(e,'Redeemer вместо Land Raider');
    function transportSeats(e) {
      // Heavy support guns need two seats each. Load them in suitable carriers first.
      const base = (wolves&&name==='Wolf Guard Terminators')?0:(numbers[form.units.split(' ')[0].toLowerCase()]||0);
      const light = base+2*(qty(e,'2 Salamander Devastators')+qty(e,'2 Salamander Tacticals')+qty(e,'2 Grey Hunters')+qty(e,'2 Blood Claws')+qty(e,'2 Long Fangs'));
      const heavy = qty(e,'Доп. Thudd Gun')+qty(e,'Доп. Rapier');
      const plain = plainRaiders(e), crusaders=qty(e,crusaderUpgrade)+qty(e,'Land Raider Crusader');
      const extraCapacity = 2*(qty(e,'Land Raider Redeemer · Close Support')+qty(e,'Land Raider Prometheus · Close Support')+qty(e,'Corvus Blackstar')+qty(e,'Supreme Commander · Prometheus вместо Predator Destructor / Vindicator'))+4*qty(e,'4 Land Speeder Storms');
      const termies = qty(e,'Доп. Wolf Guard Terminator');
      const termiesInCrusaders=Math.min(termies,2*crusaders);
      const usedCrusaders=Math.ceil(termiesInCrusaders/2);
      const spareCrusaderSeats=termiesInCrusaders%2;
      const usedPlain=Math.min(plain,termies-termiesInCrusaders);
      const doubleSeatCarriers=plain-usedPlain+crusaders-usedCrusaders;
      const heavyCarried=Math.min(heavy,doubleSeatCarriers);
      const seats = 2*(plain-usedPlain)+3*(crusaders-usedCrusaders)+spareCrusaderSeats+extraCapacity;
      return { light:Math.max(0,light-(seats-2*heavyCarried)), heavy:heavy-heavyCarried };
    }
    const transportInfantry=e=>transportSeats(e).light;
    if(form.units.includes('plus transport')){
      form.details=e=>{
        if(scars&&name==='Terminator')return 'Включённый транспорт: 4 Land Raiders.';
        const {light,heavy}=transportSeats(e);
        const rhinos=heavy+Math.ceil(Math.max(0,light-qty(e,'Razorback'))/2);
        return 'Включённый транспорт: '+rhinos+' Rhino.';
      };
    }
    for(let upgrade of upgrades){
      switch(role(upgrade,army)){
        case 'None':case '':break;
        case 'Commander':
          if(!scions){options.push(...standardCommander());break;}
          options.push(...choices(command,50,'Commander'));
          for(const [label,cost,available] of [
            ['Supreme Commander · Land Raider',100,e=>plainRaiders(e)],
            ['Supreme Commander · Prometheus вместо Land Raider',100,e=>plainRaiders(e)],
            ['Supreme Commander · Prometheus вместо Predator Destructor / Vindicator',125,e=>
              (name==='Vindicator'?4:0)+qty(e,'Vindicator')+qty(e,'Predator Destructor')+qty(e,'Доп. Vindicator')+qty(e,'Доп. Predator Destructor')]
          ]){
            allowedWhen(form,opt(label,cost,1,{group:'Commander',groupMax:1}),available);
          }
          break;
        case 'Hero':options.push(...choices(command,50,'Hero'));break;
        case 'Battle Barge':add('Battle Barge вместо Strike Cruiser',salam?125:150);break;
        case 'Bikes': {
          const n=scars?8:scions?4:5;
          const replacements=choices([scars?'White Scars Bike вместо Attack Bike':'Bike вместо Attack Bike','Multi-melta Attack Bike вместо Attack Bike'],10,'Замена Attack Bike',n);
          if(scars)for(let i=0;i<replacements.length;i++){
            const earlier=replacements.slice(0,i).map(o=>o.name);
            replacements[i].note='При замене всех восьми общая цена улучшения 75.';
            replacements[i].price=(q,e)=>q*10-(q>0&&q+earlier.reduce((a,s)=>a+qty(e,s),0)===8?5:0);
          }
          options.push(...replacements);break;
        }
        case 'Dreadnoughts':
          if(fists)options.push(...choices(['Hellfire Dreadnought','Siege Dreadnought'],50,'Dreadnoughts',2));
          else if(ordo)add('Venerable Dreadnought',75,2);
          else {
            add(salam?'Salamander Dreadnought':'Dreadnought',50,2);
            if(wolves)add('Venerable Dreadnought',75);
          }
          break;
        case 'Hunter':add('Hunter',75);break;
        case 'Land Raider':case 'Land Raiders':{
          if(ordo){
            const o=paired([opt(raiderUpgrade,75,4)],75,125)[0];
            allowedWhen(form,o,e=>name==='Terminator'?4:2);break;
          }
          const names=fists||wolves||scions?[raiderUpgrade,crusaderUpgrade]:[raiderUpgrade];
          const opts=paired(choices(names,75,'Дополнительные Land Raiders',4),75,125);
          options.push(...opts);
          if(scions)add('Доп. Land Raider Helios',100,4,{group:'Дополнительные Land Raiders',groupMax:4});
          break;
        }
        case 'Razorbacks':allowedWhen(form,opt('Razorback',25,20),transportInfantry);break;
        case 'Sniper':case 'Snipers':add('Sniper для Scout',10,4);break;
        case 'Typhoons':case 'Tempests': {
          const base=ordo?'Land Speeder Tornado':'Land Speeder';
          const o=opt((upgrade==='Typhoons'?'Typhoon':'Tempest')+' вместо '+base,upgrade==='Typhoons'?10:15,5,{group:'Замена Land Speeder',groupMax:5});
          options.push(o);
          extraRule(form,(e)=>sum(e,x=>x.group==='Замена Land Speeder')>(ordo?5:qty(e,'Land Speeder'))&&o===options.find(x=>x.group==='Замена Land Speeder'),'Недостаточно базовых Land Speeder для всех замен.');
          break;
        }
        case 'Vindicator':case 'Vindicators':options.push(...paired([opt(scars?'Доп. White Scar Vindicator':'Доп. Vindicator',50,2)],50,75));break;
        case 'Achilles':allowedWhen(form,opt('Achilles вместо Land Raider',25,2),plainRaiders);break;
        case 'Support Battery':options.push(...choices(['Доп. Thudd Gun','Доп. Rapier'],25,'Support Battery',4));break;
        case 'Tarantulas':add('Tarantula Platform + Gun Emplacement',25,4);break;
        case 'Techmarine':add('Techmarine',25);break;
        case 'Whirlwinds':add('2 Whirlwinds',125);break;
        case 'Ambush':add('Self Planetfall для пехоты',50);break;
        case 'Land Speeders':options.push(...choices(['Доп. Land Speeder','Доп. Land Speeder Tornado','Доп. Land Speeder Typhoon'],[35,35,45],'Дополнительные Land Speeders',scions?3:2));break;
        case 'Planetfall':add('Planetfall',25);break;
        case 'Storms':add('4 Land Speeder Storms',75);break;
        case 'Close Support':options.push(...choices(['Predator Incinerator','Hunter','Land Raider','Land Raider Redeemer','Land Raider Prometheus'].map(n=>n+' · Close Support'),[50,75,75,75,85],'Close Support',2));break;
        case 'Devastators':add('2 Salamander Devastators',100);break;
        case 'Tacticals':add('2 Salamander Tacticals',75);break;
        case 'Land Raider Transport':add('4 Land Raiders · Transport',250);allowedWhen(form,opt('Redeemer вместо Land Raider',0,4),e=>4*qty(e,'4 Land Raiders · Transport'));break;
        case 'Helios':allowedWhen(form,opt('Helios вместо Land Raider',25,6),plainRaiders);break;
        case 'Armour':options.push(...choices(['Доп. Predator Annihilator','Доп. Predator Destructor','Доп. Vindicator'],50,'Armour',2));break;
        case 'Thunderhawk Transport':add('Доп. Thunderhawk Transporter',100,2);break;
        case 'Wolf Lord':allowedWhen(form,opt('Wolf Lord вместо Captain',50),e=>qty(e,'Captain'));break;
        case 'Blood Claws':add('2 Blood Claws',50);break;
        case 'Skyclaws':add('2 Skyclaws',75);break;
        case 'Space Wolves':
          for(const [label,cost,max] of [['2 Grey Hunters',75,1],['2 Blood Claws',50,1],['2 Long Fangs',125,1],['Доп. Wolf Guard Terminator',75,2]])add(label,cost,max,{pack:true});
          extraRule(form,e=>options.filter((o,i)=>o.pack&&e.counts[i]>0).length>2,'Можно выбрать только два вида улучшений Space Wolves.');break;
        case 'Commissar':add('Commissar',25);break;
        case 'Corvus Blackstars':
          allowedWhen(form,opt('Corvus Blackstar',50,4),e=>{
            if(name==='Veterans')return Math.ceil(Math.max(0,4-2*qty(e,raiderUpgrade)-qty(e,'Razorback'))/2);
            if(name==='Scout')return Math.ceil(Math.max(0,4-qty(e,'Razorback'))/2);
            return name==='Terminator'?4-qty(e,raiderUpgrade):4;
          });
          break;
        case 'Hydra':add('Hydra',50);break;
        case 'Inquisitor Lord':add('Inquisitor Lord',50);break;
        default:throw new Error('Unknown Imperial upgrade: '+upgrade);
      }
    }
  }

  const variantPrices = {
    'Leman Russ':20,'Leman Russ Conqueror':10,'Leman Russ Demolisher':20,
    'Leman Russ Exterminator':10,'Destroyer Tank Hunter':10,'Leman Russ Executioner':20,'Leman Russ Vanquisher':45
  };
  const rareVariants=new Set(['Destroyer Tank Hunter','Leman Russ Executioner','Leman Russ Vanquisher']);
  function tankVariants(form,army,capacity) {
    const minerva=army==='minervan-tank-legion';
    const table=minerva?variantPrices:{'Leman Russ':20,'Leman Russ Demolisher':20,...(form.name==='Tank Platoon'?{'Leman Russ Vanquisher':50}:{})};
    for(const [tank,cost] of Object.entries(table)){
      const max=!minerva&&tank==='Leman Russ Vanquisher'?1:13;
      allowedWhen(form,opt(tank+' вместо Thunderer',cost,max,{variant:true,rare:minerva&&rareVariants.has(tank)}),capacity);
    }
    extraRule(form,e=>sum(e,o=>o.variant)>capacity(e),'Выбрано больше вариантов Leman Russ, чем мест в составе.');
    if(minerva)extraRule(form,e=>sum(e,o=>o.rare)>Math.floor(capacity(e)/5),'На каждые пять танков семейства Leman Russ разрешён один редкий вариант.');
    form.details=e=>{
      const n=capacity(e)-sum(e,o=>o.variant);
      return n>0?'В базовом варианте остаются Thunderer × '+n+'.':'';
    };
  }
  function guardCompany(form,army) {
    const {name,options}=form;
    const baran=army==='baran-siegemasters',minerva=army==='minervan-tank-legion',krieg=army==='death-korps-of-krieg',steel=army==='steel-legion';
    const add=(label,cost,max=1,extra={})=>options.push(opt(label,cost,max,{companyUpgrade:label,...extra}));
    if(!krieg)add('3 Griffons',50);
    if(krieg||steel)add(krieg?'4 Fire Support':'4 Support Squads',krieg?75:100);
    if(krieg)add('3 Hellhounds',100);
    else add('Hellhound',25,3);
    if(baran){
      add('3 Rapier Laser Destroyers',75);add('6 Siege Infantry',75);add('Sniper',25,2);add('3 Thudd Guns',75);
    }
    if(krieg){
      if(name!=='Death Rider Company'){
        add('2 Gorgons',200);
        allowedWhen(form,opt('Gorgon Mortars для обеих Gorgons',25),e=>qty(e,'2 Gorgons'));
      }
      add('Macharius',125);add('10 Infantry',175);
    }
    if(minerva){add('Salamander Command',25);add('Supreme Commander',75);}
    if(minerva||steel)add('Hydra',50,minerva?2:1);
    if(minerva||krieg){
      add('Tank Squadron · 3 Thunderers',140);
      if(name==='Tank Company')options.push(opt('Расширение Tank Company · 4 Thunderers',145));
      const total=e=>(name==='Tank Company'?6:0)+4*qty(e,'Расширение Tank Company · 4 Thunderers')+3*qty(e,'Tank Squadron · 3 Thunderers');
      tankVariants(form,army,total);
    }
    if(steel){
      add('6 Infantry',100);add('Ogryn',25,2);add('Sniper',25,2);
      options.push(...choices(['3 Leman Russ','3 Leman Russ Demolishers'],175,'Tank Squadron').map(o=>({...o,companyUpgrade:'Tank Squadron'})));
      if(name==='Tank Company')options.push(opt('Vanquisher вместо Leman Russ'));
      const extraInfantry=e=>4*qty(e,'4 Support Squads')+6*qty(e,'6 Infantry')+qty(e,'Ogryn')+qty(e,'Sniper');
      allowedWhen(form,opt('Доп. Chimera',25,14),extraInfantry);
      const builtInChimera=['Mechanized Infantry Company','Regimental HQ'].includes(name)?7:0;
      const baseInfantry=(builtInChimera||name==='Infantry Company')?13:0;
      extraRule(form,e=>{
        const chimera=builtInChimera+qty(e,'Доп. Chimera');
        return chimera>0&&2*chimera<baseInfantry+extraInfantry(e)+qty(e,'Ogryn');
      },'При наличии Chimera для всей пехоты должны быть места. Ogryn занимает два места.');
    }
    extraRule(form,e=>new Set(options.filter((o,i)=>o.companyUpgrade&&e.counts[i]>0).map(o=>o.companyUpgrade)).size>3,'Роте разрешено не более трёх видов улучшений.');
  }
  function makeGuard(form,army,section) {
    const {name,options}=form;
    const add=(...args)=>options.push(opt(...args));
    const minerva=army==='minervan-tank-legion',krieg=army==='death-korps-of-krieg',baran=army==='baran-siegemasters';
    const isCompany=section.endsWith('Companies'),support=section.endsWith('Support Formations');
    coreVariants(form);
    if(isCompany)guardCompany(form,army);
    if(isCompany||support)add('Commissar',0);
    if(name==='Artillery Battery'&&!baran) options.push(...choices(['3 Bombards','3 Manticores'],0,'Орудия',1,1));
    if(name==='Artillery Support Company')mix(form,9,['Gun Emplacement','Trojan']);
    if(name==='Flak Battery'&&baran)options.push(...choices(['3 Bruenhilde','3 Gun Emplacements'],0,'Оснащение',1,1));
    if(name==='Fortified Positions'&&baran){
      options.push(...choices(['Gun Emplacement','Bunker'],0,'Укрепления',6));add('Траншеи, см',0,52);add('Razor wire, см',0,52);
    }
    if(/^Super-heavy Tank Platoon$/i.test(name)){
      const names=['Baneblade','Shadowsword'];
      if(krieg||minerva)names.push('Stormblade',...(minerva?['Stormhammer']:[]),'Stormsword');
      mix(form,1,names);
    }
    if(name==='Heavy Support Battery'){
      options.push(...choices(['3 Heavy AA Platforms','3 Earthshaker Platforms','3 Medusa Platforms'],[0,75,150],'Батарея',1,1));
      allowedWhen(form,opt('Hydra Platform вместо Heavy AA Platform',0,3),e=>3*qty(e,'3 Heavy AA Platforms'));
      add('3 Trojans вместо Gun Emplacements',25);
    }
    if(name==='Light Support Battery'){
      options.push(...choices(['4 Heavy Mortars','4 Quad Launchers'],0,'Орудия',1,1),...choices(['4 Centaurs','20 cm Trenches'],0,'Оснащение',1,1));
    }
    if(name==='Grenadiers Platoon')options.push(...choices(['Gorgon · без Scout','8 Centaurs'],75,'Транспорт'));
    if(name==='Tank Platoon'&&krieg)tankVariants(form,army,()=>6);
    if(name==='Assault Gun Battery')add('3 дополнительных Medusas',100);
    if(['Mechanised Platoon','Salamander Scout Platoon'].includes(name))add('Salamander Command',25);
    if(name==='Storm Trooper Platoon')options.push(...choices(['4 Chimera','4 Valkyries'],[100,150],'Транспорт'));
    if(name==='Orbital Support')options.push(...choices(['Lunar Class Cruiser','Emperor Class Battleship'],0,'Корабль',1,1));
  }
  function guardChecks(army,roster,issues){
    const {entries,budget}=roster, baran=army==='baran-siegemasters',krieg=army==='death-korps-of-krieg';
    const number=(pred)=>entries.filter(pred).length;
    const companies=number(e=>e.section.endsWith('Companies'));
    addReason(issues,number(e=>e.section.endsWith('Support Formations'))>2*companies,'На каждую роту разрешено две формации поддержки.');
    if(baran){
      addReason(issues,number(e=>e.name==='Regimental HQ')!==1,'Требуется ровно один Regimental HQ.');
      addReason(issues,number(e=>e.name==='Fortified Positions')>companies,'На каждую роту разрешён один набор Fortified Positions.');
    }
    if(krieg){
      addReason(issues,number(e=>e.name==='Trenchworks')>number(e=>['Regimental HQ','Infantry Company'].includes(e.name)),'Trenchworks доступны по одному на Regimental HQ или Infantry Company.');
      addReason(issues,number(e=>e.name==='Death Rider Company')>Math.floor(budget/1500),'Death Rider Company доступна за каждые полные 1500 очков лимита.');
    }
    const commissars=number(e=>qty(e,'Commissar')>0);
    const command=entries.find(e=>e.name==='Regimental HQ'||qty(e,'Supreme Commander')>0);
    addReason(issues,commissars>Math.ceil(budget/500),'Разрешён один Commissar на каждые 500 очков или их часть.');
    addReason(issues,commissars&&command&&!qty(command,'Commissar'),'Первый Commissar должен быть приписан к формации Supreme Commander.');
  }
  function validateArmy(army,roster){
    const {entries,budget}=roster,issues=[];
    const count=(pred)=>entries.filter(pred).length;
    const guard=['baran-siegemasters','steel-legion','death-korps-of-krieg','minervan-tank-legion'].includes(army);
    const fraction=army==='baran-siegemasters'?4:3;
    const ally=entries.filter(e=>isAllied(e.section)).reduce((acc,e)=>acc+e.total,0);
    addReason(issues,ally*fraction>budget,'На союзников и ограниченные формации можно потратить не более 1/'+fraction+' лимита ('+Math.floor(budget/fraction)+' очк.).');
    if(guard)guardChecks(army,roster,issues);
    const supreme=entries.reduce((n,e)=>n+sum(e,o=>/^Supreme Commander|^Wolf Lord/.test(o.name)),0);
    addReason(issues,supreme>1,'В армии может быть только один Supreme Commander.');
    if(army==='raven-guard'){
      const core=count(e=>e.section==='Raven Guard Detachments');
      for(const type of ['Elite','Support']){
        addReason(issues,count(e=>e.section==='Raven Guard '+type+' Detachments')>core,'На один основной отряд разрешён один отряд '+type+'.');
      }
    }
    if(army==='ordo-xenos'){
      addReason(issues,count(e=>e.section.startsWith('Inducted Imperial'))>count(e=>e.section==='Deathwatch Detachments'),'Каждой формации поддержки требуется отдельный отряд Deathwatch.');
      addReason(issues,count(e=>qty(e,'Inquisitor Lord')>0)>1,'В армии разрешён только один Inquisitor Lord.');
    }
    if(army==='imperial-fists'){
      const scouts=count(e=>e.name==='Scout');
      for(const name of ['Hyperios','Tarantulas'])addReason(issues,count(e=>e.name===name)>scouts,'На отряд Scout доступна одна формация '+name+'.');
    }
    if(army==='scions-of-iron'){
      for(const section of ['0–2 Imperial Navy Aircraft','0–2 Titan Legion Battlegroups']){
        addReason(issues,count(e=>e.section===section)>2,'Разрешено не более двух формаций из раздела '+section+'.');
      }
    }
    if(army==='space-wolves'){
      const great=count(e=>e.name==='Great Company');
      addReason(issues,great<1,'Требуется хотя бы одна Great Company.');
      for(const name of new Set(entries.filter(e=>e.section==='Hunting Packs').map(e=>e.name))){
        addReason(issues,count(e=>e.name===name)>great,'На каждую Great Company разрешена одна Hunting Pack типа '+name+'.');
      }
      addReason(issues,count(e=>qty(e,'Venerable Dreadnought')>0)>1,'В армии разрешён один Venerable Dreadnought.');
    }
    return issues;
  }
  function defineArmy(slug,tables){
    const army=faction(slug),guard=slug.startsWith('imperial-guard-');
    const sections=Object.entries(tables).map(([section,rows])=>{
      const forms=rows.map(([rawName,units,cost,upgrades])=>{
        const name=rawName.replace(/^(0–1 |1\+? )/,'').replace(/ per (Scout detachment|1500 points)$/,'');
        const form={name,units,cost,options:[]};
        if((rawName.startsWith('0–1 ')&&!rawName.includes(' per '))||rawName.startsWith('1 '))form.max=1;
        if(guard)makeGuard(form,army,section);
        else makeMarine(form,army,section,upgrades.split(', '));
        return form;
      });
      const result={name:section,forms};
      if(isAllied(section))result.note='Общий лимит союзников и ограниченных формаций — '+(army==='baran-siegemasters'?'¼':'⅓')+' бюджета.';
      if(guard&&section.endsWith('Companies'))result.note='До трёх видов ротных улучшений. Каждая рота открывает две формации поддержки.';
      return result;
    });
    registerArmy(slug,{sections,validate:roster=>validateArmy(army,roster)});
  }

  defineArmy("imperial-guard-baran-siegemasters", {
    "Baran Siegemaster Companies": [
      ["Infantry Company", "One Commander unit and nine Siege Infantry units", 175, ""],
      ["1 Regimental HQ", "One Supreme Commander unit and nine Siege Infantry units", 225, ""]
    ],
    "Baran Siegemaster Support Formations": [
      ["Artillery Battery", "Three Götterdämmerung Howitzers and three Bruenhilde", 150, ""],
      ["Artillery Company", "Nine Götterdämmerung Howitzers and nine Gun Emplacements", 425, ""],
      ["Bombard Battery", "Three Bombards", 250, ""],
      ["0–1 Deathstrike Battery", "Two Deathstrikes", 200, ""],
      ["Flak Battery", "Three Blitzen AA Guns and either three Bruenhilde or three Gun Emplacements", 125, ""],
      ["Heavy Tank Platoon", "Six Ragnarok Heavy Tanks", 300, ""],
      ["Light Tank Platoon", "Six Siegfried Light Tanks", 150, ""],
      ["Rough Rider Platoon", "Six Rough Rider units", 150, ""],
      ["0–1 Sapper Platoon", "Eight Sappers (may be distributed among companies).", 250, ""],
      ["Super-heavy Tank Platoon", "One Baneblade or Shadowsword", 200, ""]
    ],
    "Baran Siegemaster Fortified Positions": [
      ["Fortified Positions", "Up to 52cm of trenches and 52cm of razor wire, plus up to six of the following: Gun Emplacements, Bunkers", 75, ""]
    ],
    "Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 150, ""]
    ]
  });
  defineArmy("imperial-guard-death-korps-of-krieg", {
    "Death Korps of Krieg Companies": [
      ["0–1 Death Rider Company per 1500 points", "Twelve Death Riders", 250, ""],
      ["Infantry Company", "One Commander unit and nineteen Infantry units", 300, ""],
      ["0–1 Regimental HQ", "One Supreme Commander unit and nineteen Infantry units", 400, ""]
    ],
    "Death Korps of Krieg Support Formations": [
      ["Artillery Support Company", "Nine Earthshaker Platforms and nine of the following: Gun Emplacements, Trojans", 600, ""],
      ["0–1 Deathstrike Silo", "One Deathstrike Silo", 250, ""],
      ["Death Rider Scout Platoon", "Six Death Riders Note: All units in the formation have Scout", 150, ""],
      ["Engineers Platoon", "Eight Engineers and a Hades Breaching Drill", 250, ""],
      ["Grenadiers Platoon", "Eight Grenadiers", 225, ""],
      ["Heavy Support Battery", "Three Gun Emplacements; choose the battery below.", 125, ""],
      ["Heavy Tank Platoon", "One Macharius Command and two Macharius", 325, ""],
      ["Light Support Battery", "Four Heavy Mortars or Quad Launchers, and either four Centaurs or 20cm of Trenches", 200, ""],
      ["Self-Propelled Heavy Support", "Three Bombards", 250, ""],
      ["Super-Heavy Tank Platoon", "One Baneblade, Shadowsword, Stormblade or Stormsword", 200, ""],
      ["Super-Heavy Tank Support Company", "Any three of the following units: Baneblade, Shadowsword, Stormblade, Stormsword", 500, ""],
      ["Tank Platoon", "Add any six Leman Russ variants, up to one of which may be a Leman Russ Vanquisher", 280, ""]
    ],
    "Death Korps of Krieg Fortified Positions": [
      ["Trenchworks", "Four Bunkers and 80cm of Trenches", 75, ""]
    ],
    "Imperial Navy Aircraft": [
      ["Heavy Marauder", "One Marauder Heavy Bomber", 150, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 150, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ]
  });
  defineArmy("imperial-guard-minervan-tank-legion", {
    "Minervan Tank Legion Companies": [
      ["Artillery Company", "Any nine of the following units: Basilisk, Manticore", 550, ""],
      ["Super-heavy Tank Company", "Any three of the following units: Baneblade, Shadowsword, Stormblade, Stormhammer, Stormsword", 500, ""],
      ["Tank Company", "Any six Leman Russ variants", 280, ""]
    ],
    "Minervan Tank Legion Support Formations": [
      ["Artillery Battery", "Three Bombards or Manticores", 250, ""],
      ["Assault Gun Battery", "Three Medusas", 150, ""],
      ["Basilisk Battery", "Three Basilisks", 225, ""],
      ["0–1 Deathstrike Battery", "Two Deathstrikes", 200, ""],
      ["Destroyer Squadron", "Three Destroyer Tank Hunters", 200, ""],
      ["Flak Battery", "Three Hydras", 150, ""],
      ["Griffon Battery", "Six Griffons", 200, ""],
      ["Hellhound Platoon", "Six Hellhounds", 250, ""],
      ["Mechanised Platoon", "Ten Infantry units and five Chimera", 300, ""],
      ["Salamander Scout Platoon", "Three Salamander Scouts", 100, ""],
      ["Storm Trooper Platoon", "Eight Storm Troopers", 200, ""],
      ["Super-heavy Tank Platoon", "One Baneblade, Shadowsword, Stormblade, Stormhammer or Stormsword", 200, ""],
      ["Vulture Squadron", "Four Vultures", 300, ""]
    ],
    "Imperial Navy Assets": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 150, ""],
      ["0–1 Orbital Support", "Lunar Class Cruiser or Emperor Class Battleship", 150, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ]
  });
  defineArmy("imperial-guard-steel-legion", {
    "Steel Legion Companies": [
      ["Artillery Company", "Any nine of the following units: Basilisk, Manticore", 550, ""],
      ["Infantry Company", "One Commander unit and twelve Infantry units", 250, ""],
      ["Mechanized Infantry Company", "One Commander unit, twelve Infantry units and seven Chimera", 400, ""],
      ["0–1 Regimental HQ", "One Supreme Commander unit, twelve Infantry units and seven Chimera", 475, ""],
      ["Super-heavy Tank Company", "Any three of the following units: Baneblade, Shadowsword", 500, ""],
      ["Tank Company", "Ten Leman Russ", 650, ""]
    ],
    "Steel Legion Support Formations": [
      ["Artillery Battery", "Three Bombards or Manticores", 250, ""],
      ["Basilisk Battery", "Three Basilisks", 225, ""],
      ["0–1 Deathstrike Battery", "Two Deathstrikes", 200, ""],
      ["Flak Battery", "Three Hydras", 150, ""],
      ["Rough Rider Platoon", "Six Rough Riders", 150, ""],
      ["Sentinel Squadron", "Four Sentinels", 100, ""],
      ["Storm Trooper Platoon", "Eight Storm Troopers", 200, ""],
      ["Super-heavy Tank Platoon", "One Baneblade or Shadowsword", 200, ""],
      ["Vulture Squadron", "Four Vultures", 300, ""]
    ],
    "Imperial Navy Assets": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 150, ""],
      ["0–1 Orbital Support", "Lunar Class Cruiser or Emperor Class Battleship", 150, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ]
  });
  defineArmy("inquisition-ordo-xenos", {
    "Deathwatch Detachments": [
      ["Assault", "Four Deathwatch Assault units", 225, "Commander, Corvus Blackstars"],
      ["Bike", "Four Deathwatch Bike units", 225, "Commander, Corvus Blackstars"],
      ["Land Speeder", "Five Land Speeder Tornadoes", 200, "Commander, Typhoons"],
      ["Landing Craft", "One Landing Craft", 350, ""],
      ["Scout", "Four Deathwatch Scout units plus transport", 250, "Commander, Corvus Blackstars, Razorbacks"],
      ["0–1 Strike Cruiser", "One Strike Cruiser", 200, "Battle Barge"],
      ["Terminator", "Four Deathwatch Terminator units", 350, "Commander, Corvus Blackstars, Dreadnoughts, Land Raiders"],
      ["Veterans", "Four Deathwatch Veteran units plus transport", 225, "Commander, Corvus Blackstars, Dreadnoughts, Land Raiders, Razorbacks"]
    ],
    "Inducted Imperial Guard and Inquisitorial Support Formations": [
      ["Infantry", "One Ordo Xenos Inquisitor and twelve Infantry units", 250, "Commissar, Hydra, Inquisitor Lord"],
      ["Rough Rider", "Six Rough Riders", 150, "Commissar"],
      ["Sentinel", "Four Sentinels", 100, "Commissar"],
      ["Storm Trooper", "One Ordo Xenos Inquisitor, seven Inquisitorial Storm Troopers and four Rhinos", 200, "Commissar, Inquisitor Lord"],
      ["Leman Russ", "Six Leman Russ", 400, "Commissar, Hydra"]
    ],
    "Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 175, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ],
    "Deathwatch Aircraft": [
      ["Thunderhawk Gunship", "One Thunderhawk Gunship", 200, ""]
    ]
  });
  defineArmy("space-marine-codex-astartes", {
    "Space Marine Detachments": [
      ["Assault", "Four Assault units", 175, "Commander, Vindicators"],
      ["Bike", "Five Attack Bikes", 150, "Commander, Bikes"],
      ["Devastator", "Four Devastator units plus transport", 250, "Commander, Dreadnoughts, Hunter, Land Raiders, Razorbacks"],
      ["Land Raider", "Four Land Raiders", 325, "Commander, Hunter, Vindicators"],
      ["Land Speeder", "Any five of the following units: Land Speeder, Land Speeder Tornado", 200, "Commander, Typhoons"],
      ["Landing Craft", "One Landing Craft", 350, "None"],
      ["Predator", "Any four of the following units: Predator Annihilator, Predator Destructor", 250, "Commander, Hunter, Vindicators"],
      ["Scout", "Four Scout units plus transport", 150, "Commander, Razorbacks, Snipers"],
      ["0–1 Strike Cruiser", "One Strike Cruiser", 200, "Battle Barge"],
      ["Tactical", "Six Tactical units plus transport", 275, "Commander, Dreadnoughts, Hunter, Land Raiders, Razorbacks, Vindicators"],
      ["Terminator", "Four Terminator units", 350, "Commander, Dreadnoughts, Land Raiders, Vindicators"],
      ["Vindicator", "Four Vindicators", 200, "Commander, Hunter"],
      ["Whirlwind", "Four Whirlwinds", 275, "Commander, Hunter"]
    ],
    "Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 175, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ],
    "Space Marine Aircraft": [
      ["Thunderhawk Gunship", "One Thunderhawk Gunship", 200, ""]
    ]
  });
  defineArmy("space-marine-imperial-fists", {
    "Imperial Fist Detachments": [
      ["Bastion", "One Bastion", 200, "Support Battery, Tarantulas, Techmarine"],
      ["Centurion", "Any four of the following units: Assault Centurion, Devastator Centurion", 300, "Land Raider, Vindicator"],
      ["Devastator", "Four Devastator units plus transport", 250, "Achilles, Commander, Dreadnoughts, Hunter, Land Raiders, Razorbacks, Support Battery, Vindicators"],
      ["Land Raider", "Any four of the following units: Land Raider, Land Raider Crusader", 325, "Achilles, Commander, Hunter, Vindicators"],
      ["Land Speeder", "Any five of the following units: Land Speeder, Land Speeder Tornado", 200, "Commander, Typhoons"],
      ["Predator", "Any four of the following units: Predator Annihilator, Predator Destructor", 250, "Commander, Hunter, Vindicators"],
      ["Fellblade", "One Fellblade", 325, "None"],
      ["Scout", "Four Scout units plus transport", 150, "Commander, Razorbacks, Snipers"],
      ["Tactical", "Six Tactical units plus transport", 275, "Achilles, Commander, Dreadnoughts, Hunter, Land Raiders, Razorbacks, Support Battery, Vindicators"],
      ["Terminator", "Four Terminator units", 325, "Commander, Dreadnoughts, Land Raiders, Vindicators"],
      ["Thunderfire", "Four Thunderfire Cannons", 250, "Dreadnoughts, Techmarine"],
      ["Vindicator", "Four Vindicators", 200, "Commander, Hunter, Vindicators"],
      ["Whirlwind", "Four Whirlwinds", 275, "Commander, Hunter, Whirlwinds"]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warlord", "One Deathstrike pattern Warlord Class Titan", 825, ""]
    ],
    "Imperial Fist Aircraft": [
      ["Storm Talon Squadron", "Two Storm Talons", 200, ""],
      ["Thunderhawk SB", "One Thunderhawk Saturation Bomber", 250, ""]
    ],
    "Imperial Fist Static Defences": [
      ["Fortified Positions", "Two Bunkers and 52cm of Trenches or Minefields", 50, ""],
      ["0–1 Hyperios per Scout detachment", "Three Hyperios Platforms", 125, ""],
      ["0–1 Tarantulas per Scout detachment", "Four Tarantula Platforms and four Gun Emplacements", 100, ""]
    ]
  });
  defineArmy("space-marine-raven-guard", {
    "Raven Guard Detachments": [
      ["Assault", "Four Assault units", 175, "Commander, Land Speeders"],
      ["Devastator", "Four Devastator units plus transport", 250, "Commander, Hunter, Land Speeders, Razorbacks"],
      ["Scout", "Four Scout units plus transport", 150, "Commander, Land Speeders, Storms, Snipers"],
      ["Tactical", "Four Tactical units plus transport", 200, "Commander, Hunter, Land Speeders, Razorbacks"]
    ],
    "Raven Guard Elite Detachments": [
      ["Sternguard Veteran", "Four Sternguard Veteran units plus transport", 250, "Ambush, Commander, Hunter, Land Speeders, Razorbacks"],
      ["0–1 Terminator", "Four Terminator units", 350, "Commander"],
      ["Vanguard Assault Veteran", "Four Vanguard Assault Veteran units", 250, "Commander, Land Speeders"],
      ["Vanguard Veteran", "Four Vanguard Veteran units plus transport", 250, "Commander, Hunter, Land Speeders, Razorbacks"]
    ],
    "Raven Guard Support Detachments": [
      ["Bike", "Five Attack Bikes", 150, "Commander, Bikes"],
      ["Land Speeder", "Any five of the following units: Land Speeder, Land Speeder Tornado", 200, "Commander, Planetfall, Tempests, Typhoons"],
      ["0–1 Strike Cruiser", "One Strike Cruiser", 200, "Battle Barge"]
    ],
    "Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 175, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""]
    ],
    "Raven Guard Aircraft": [
      ["Storm Talon Squadron", "Two Storm Talons", 200, ""],
      ["Storm Eagle", "One Storm Eagle", 125, ""],
      ["Thunderhawk Gunship", "One Thunderhawk Gunship", 200, ""]
    ]
  });
  defineArmy("space-marine-salamanders", {
    "Salamander Detachments": [
      ["Devastator", "Four Devastator units plus transport", 250, "Close Support, Commander, Devastators, Dreadnoughts, Razorbacks"],
      ["Land Raider", "Four Land Raiders", 325, "Close Support, Commander, Helios"],
      ["Landing Craft", "One Landing Craft", 350, "None"],
      ["Predator", "Any four of the following units: Predator Annihilator, Predator Destructor", 250, "Close Support, Commander"],
      ["0–1 Strike Cruiser", "One Strike Cruiser", 200, "Battle Barge"],
      ["Tactical", "Six Tactical units plus transport", 275, "Close Support, Commander, Dreadnoughts, Razorbacks, Tacticals"],
      ["Terminator", "Four Salamander Terminator units", 325, "Close Support, Commander, Dreadnoughts, Land Raider Transport, Helios"],
      ["Vindicator", "Four Vindicators", 200, "Close Support, Commander"],
      ["Whirlwind", "Four Whirlwinds", 275, "Close Support, Commander, Helios"]
    ],
    "Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 175, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ],
    "Salamander Restricted Formations": [
      ["0–1 Assault", "Four Assault units", 150, "Close Support, Commander"],
      ["0–1 Fast Attack", "Any five of the following units: Bike, Land Speeder, Multi-melta Attack Bike", 200, "Commander"],
      ["Scout", "Four Scout units plus transport", 150, "Commander, Razorbacks, Snipers"],
      ["Thunderhawk Gunship", "One Thunderhawk Gunship", 200, "None"]
    ]
  });
  defineArmy("space-marine-scions-of-iron", {
    "Scions of Iron Detachments": [
      ["Bike", "Four Attack Bikes", 125, "Commander, Bikes, Land Speeders"],
      ["Heavy Tactical", "Four Tactical units and any two of the following units: Land Raider, Land Raider Crusader", 325, "Commander, Hunter, Land Raiders"],
      ["Helios", "Four Land Raider Helios", 425, "Commander, Hunter"],
      ["Land Raider", "Four Land Raiders", 325, "Commander, Hunter, Land Raiders"],
      ["Landing Craft", "One Landing Craft", 350, "None"],
      ["Predator", "Any four of the following units: Predator Annihilator, Predator Destructor", 250, "Armour, Commander, Hunter"],
      ["Scout", "Four Scout units plus transport", 150, "Commander, Land Speeders, Razorbacks, Snipers"],
      ["0–1 Strike Cruiser", "One Strike Cruiser", 150, "Battle Barge"],
      ["Tactical", "Four Tactical units plus transport, and any two of the following units: Predator Annihilator, Predator Destructor, Vindicator", 300, "Armour, Commander, Hunter, Razorbacks"],
      ["Terminator", "Four Terminator units", 350, "Commander, Land Raiders"],
      ["Thunderhawk Transporter", "Two Thunderhawk Transporters", 250, "Thunderhawk Transport"],
      ["Vindicator", "Four Vindicators", 200, "Armour, Commander, Hunter"],
      ["Whirlwind", "Four Whirlwinds", 275, "Commander, Hunter"]
    ],
    "0–2 Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 175, ""]
    ],
    "0–2 Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ],
    "Scions of Iron Aircraft Formations": [
      ["Thunderhawk CAS", "One Thunderhawk Close Air Support", 250, ""],
      ["Thunderhawk SB", "One Thunderhawk Saturation Bomber", 250, ""]
    ]
  });
  defineArmy("space-marine-space-wolves", {
    "Companies": [
      ["1+ Great Company", "Six Grey Hunter units and one Hero upgrade plus transport", 300, "Dreadnoughts, Hunter, Land Raiders, Razorbacks, Space Wolves, Vindicators, Wolf Lord"],
      ["Land Raider", "Any four of the following units: Land Raider, Land Raider Crusader", 325, "Commander, Hunter, Vindicators"],
      ["Land Speeder", "Any five of the following units: Land Speeder, Land Speeder Tornado", 200, "Commander, Typhoons"],
      ["Landing Craft", "One Landing Craft", 350, "None"],
      ["Predator", "Any four of the following units: Predator Annihilator, Predator Destructor", 250, "Commander, Hunter, Vindicators"],
      ["0–1 Strike Cruiser", "One Strike Cruiser", 200, "Battle Barge"],
      ["Vindicator", "Four Vindicators", 200, "Commander, Hunter"],
      ["Whirlwind", "Four Whirlwinds", 275, "Hero, Hunter"]
    ],
    "Hunting Packs": [
      ["Blood Claws", "Six Blood Claws plus transport", 200, "Blood Claws, Dreadnoughts, Hero, Vindicators"],
      ["Fenrisian Wolves", "Six Fenrisian Wolves", 150, "Hero"],
      ["Long Fangs", "Four Long Fangs plus transport", 300, "Dreadnoughts, Hero, Hunter, Land Raiders, Razorbacks"],
      ["Skyclaws", "Six Skyclaws", 225, "Hero, Skyclaws"],
      ["Swiftclaws", "Any six of the following units: Multi-melta Attack Bike, Swiftclaws", 200, "Hero"],
      ["Wolf Guard Terminators", "Four Wolf Guard Terminators plus transport", 325, "Dreadnoughts, Hero, Land Raiders, Wolf Lord"],
      ["Wolf Scouts", "Four Wolf Scouts", 225, "Hero, Sniper"]
    ],
    "Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 175, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Reaver", "One Reaver Class Titan", 650, ""],
      ["Warlord", "One Warlord Class Titan", 825, ""]
    ],
    "Space Wolf Aircraft": [
      ["Thunderhawk Gunship", "One Thunderhawk Gunship", 200, ""]
    ]
  });
  defineArmy("space-marine-white-scars", {
    "White Scar Detachments": [
      ["Assault", "Four Assault units", 175, "Commander, Vindicators"],
      ["Bike", "Eight Attack Bikes", 250, "Commander, Bikes"],
      ["Land Speeder", "Any five of the following units: Land Speeder, Land Speeder Tornado", 200, "Commander, Typhoons"],
      ["Landing Craft", "One Landing Craft", 350, "None"],
      ["Predator", "Any four of the following units: Predator Annihilator, Predator Destructor", 250, "Commander, Hunter, Vindicators"],
      ["Scout", "Four Scout units plus transport", 150, "Commander, Razorbacks, Snipers"],
      ["0–1 Strike Cruiser", "One Strike Cruiser", 200, "Battle Barge"],
      ["Tactical", "Six Tactical units plus transport", 275, "Commander, Hunter, Razorbacks, Vindicators"],
      ["Terminator", "Four Terminator units plus transport", 575, "Commander, Hunter, Vindicators"],
      ["Vindicator", "Four White Scar Vindicators", 200, "Commander, Hunter"],
      ["Whirlwind", "Four Whirlwinds", 275, "Commander, Hunter, Vindicators"]
    ],
    "Imperial Navy Aircraft": [
      ["Marauder Squadron", "Two Marauder Bombers", 250, ""],
      ["Thunderbolt Squadron", "Two Thunderbolt Fighters", 175, ""]
    ],
    "Titan Legion Battlegroups": [
      ["Warhound", "One Warhound Class Titan", 275, ""],
      ["Warhound Pack", "Two Warhound Class Titans", 500, ""]
    ],
    "White Scar Aircraft": [
      ["Thunderhawk Gunship", "One Thunderhawk Gunship", 200, ""]
    ]
  });
})();
