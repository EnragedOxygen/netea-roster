(() => {
  'use strict';
  function opt(name, cost, max = 1, more = {}) { return {name, cost, max, ...more}; }
  function form(name, units, cost, options = [], more = {}) { return {name, units, cost, options, composition:describeFormation,unitCounts:(e,r)=>formationContents(e,r).parts, ...more}; }
  function section(name, forms, note = '') { return {name, forms, note}; }
  function unique(name, units, cost, options = []) { return form(name, units, cost, options, {max:1}); }
  function oneOf(names, prices, group, min = 0, max = 1) {
    return names.map((name,i) => opt(name, prices[i], max, {group, groupMin:min, groupMax:max, initial:i === 0 ? min : 0}));
  }
  function qty(entry, name) {
    const i = entry.form.options.findIndex(o => o.name === name);
    return i < 0 ? 0 : entry.counts[i];
  }
  function sumOpts(e, names) { return names.reduce((n, name) => n + qty(e, name), 0); }
  function inSection(r, name) { return r.entries.filter(e => e.section === name); }
  function named(r, name) { return r.entries.filter(e => e.name === name).length; }
  function totalOpt(r, name) { return r.entries.reduce((n,e) => n + qty(e,name), 0); }
  function atMostOne(r, names) {
    return names.filter(n => totalOpt(r,n) > 1).map(n => n + ' разрешён только один на армию.');
  }
  function support(r, cores, auxiliary, limit) {
    if (inSection(r,auxiliary).length <= inSection(r,cores).length * limit) return [];
    return [auxiliary + ' — максимум ' + limit + ' на каждую формацию ' + cores + '.'];
  }
  function budgetThird(r, sections) {
    const points = r.entries.filter(e => sections.includes(e.section)).reduce((sum,e) => sum + e.total, 0);
    if (points * 3 <= r.budget) return [];
    const categories = r.entries.some(e=>e.form.ttlMark) ? [...sections, 'Traitor Titan Legions'] : sections;
    return [categories.join(' / ') + ' превышают треть лимита армии.'];
  }
  function nExtra(name, unit, cost, n, max) {
    return form(name, n + ' × ' + unit, cost * n, [opt('+ ' + unit, cost, max-n)]);
  }
  function selection(e, names) { return names.find(n => qty(e,n)) || names[0]; }

  // Fixed complements in this catalogue use comma-separated "[count] unit" terms.
  // Variable complements instead come entirely from the chosen options.
  const selectedCore = new Set(['Aspect Warrior','Engine of Vaul','Eques Maniple','Daemon Pool','Knight Pack','Slaanesh Daemon Scout Titans']);
  const unitNames = {
    Falcons:'Falcon', 'War Walkers':'War Walker', 'Wave Serpents':'Wave Serpent', Jetbike:'Jetbikes',
    'Saim-Hann Jetbikes (Scout)':'Saim-Hann Jetbikes', 'Titan Pulsars':'Titan Pulsar', Wraithblades:'Wraithblade', Wraithlords:'Wraithlord',
    Ranger:'Rangers', Pathfinder:'Pathfinders', Hornets:'Hornet', Obelisks:'Obelisk', Monoliths:'Monolith', Ravagers:'Ravager',
    'Daemonic Assault Engines':'Daemonic Assault Engine', Firelords:'Firelord', Cultist:'Cultists', Mutant:'Mutants',
    'Chaos Space Marine':'Chaos Space Marines', Rhinos:'Chaos Rhinos', 'Land Raiders':'Chaos Land Raiders', Vindicators:'Chaos Vindicators',
    Dreadnoughts:'Chaos Dreadnoughts', Cruiser:'Devastation Class Cruiser'
  };
  function formationContents(e, roster) {
    const parts = {};
    const extra = [];
    function addTerms(text, multiplier) {
      for (const term of text.split(/, | и | \+ /)) {
        const [, count, label] = term.match(/^(?:(\d+) (?:× )?)?(.+)$/);
        const unit = unitNames[label] || label;
        parts[unit] = (parts[unit] || 0) + Number(count || 1) * multiplier;
      }
    }
    const core = e.form.units;
    if (e.name === 'Plague Zombie Infestations') extra.push(core);
    else if (e.name === 'Cult Marines') addTerms('Chaos Lord', 1);
    else if (!selectedCore.has(e.name) && !e.form.options.some(o => o.group === 'Танки') &&
        !(roster.army === 'dark-eldar' && e.name === 'Spacecraft')) addTerms(core, 1);
    for (const [i, opt] of e.form.options.entries()) {
      const n = e.counts[i];
      if (!n) continue;
      const name = opt.name;
      if (name === '+ Базовый юнит') {
        addTerms(core.split(', ')[0].replace(/^\d+ /, ''), n);
      } else if (name === 'Wave Serpents для всей пехоты') {
        addTerms('Wave Serpent', 4 + qty(e,'+ Wraithblade') + qty(e,'+ Wraithguard'));
      } else if (name === 'Dreadclaws' || name === 'Drop Pods') {
        extra.push(name + ' (' + e.form.podPassengers(e) + ' юн.)');
      } else {
        const [to, from] = (opt.label || name).replace(/^\+ /, '').split(' вместо ');
        addTerms(to, n);
        if (from) addTerms(name === 'Saim-Hann Vyper вместо Jetbike' ? 'Saim-Hann Jetbikes' : from, -n);
      }
    }
    if (qty(e,'Autarch') && roster.army === 'eldar-biel-tan') addTerms('Exarch', -1);
    if (qty(e,'Wraithseer')) addTerms('Spiritseer', -1);
    if (qty(e,'Archon')) addTerms('Dracon', -1);
    if (qty(e,'Warsmith') || qty(e,'Daemon Prince')) {
      const leader = ['Chaos Lord','Sorcerer Lord','Iron Warriors Lord','Demagogue','Aspiring Champion'].find(name => parts[name] > 0);
      if (leader) addTerms(leader, -1);
    }
    if (qty(e,'Daemonic Pact') && e.form.podPassengers) extra.push('1 × ' + (roster.army.endsWith('red-corsairs') ? 'Minor' : 'Lesser') + ' Daemon в пуле');
    return {parts,extra};
  }
  function describeFormation(e,roster) {
    const {parts,extra}=formationContents(e,roster);
    return [Roster.counted(parts), ...extra].filter(Boolean).join(' · ') || (e.name === 'Daemon Pool' ? 'Пул пуст' : 'Состав не выбран');
  }


  const wraithseer = opt('Wraithseer',100);
  const FALCON = '+ Falcon';
  const PRISM = 'Fire Prism вместо Falcon';
  const STORM = 'Firestorm вместо Falcon';
  const serpent = 'Wave Serpent';
  const falcon = 'Falcon';
  const arch = 'Autarch';
  const aspects = ['Dark Reapers','Dire Avengers','Fire Dragons','Howling Banshees','Shining Spears','Striking Scorpions','Swooping Hawks','Warp Spiders'];
  function aspect(craft) {
    const n = craft === 'biel-tan' ? 8 : craft === 'iyanden' ? 4 : 6;
    const types = aspects.filter(t => craft !== 'saim-hann' || t !== 'Shining Spears');
    const slots = oneOf(types,types.map(() => 0),'Aspect Warriors',n,n);
    const leaders = craft === 'alaitoc'
      ? oneOf(['Exarch',arch],[25,75],'Командир')
      : [opt('Exarch',25,craft === 'biel-tan' ? 2 : 1)];
    if (craft === 'biel-tan') leaders.push(opt(arch,50,1,{note:'Заменяет уже купленного Exarch.'}));
    return form('Aspect Warrior',n+' × Aspect Warrior', n===8 ? 300 : n===4 ? 175 : 225,
      [...slots,...leaders,opt(serpent,50,Math.ceil(n/2)),opt(falcon,50,n)],{
        validate(e) {
          const msgs = [];
          if (craft === 'biel-tan' && qty(e,arch) > qty(e,'Exarch')) msgs.push('Сначала купите Exarch, которого заменит Autarch.');
          const infantry = sumOpts(e,types.filter(t => !['Shining Spears','Warp Spiders','Swooping Hawks'].includes(t)));
          const s = qty(e,serpent), f = qty(e,falcon), seats = 2*s+f;
          if (seats && (seats < infantry || seats-(f ? 1 : 2) >= infantry)) msgs.push('Транспорт должен вмещать ровно необходимое число пеших Aspect Warriors ('+infantry+').');
          return msgs;
        }
      });
  }
  function guardian(craft) {
    const HW = 'Heavy Weapon Platforms вместо Guardians';
    if (craft === 'saim-hann') return form('Guardian','6 Guardians, 3 Wave Serpents',250,[
      opt(HW,0,3),opt('2 Wraithguard и Wave Serpent вместо 2 Guardians',125),opt('Farseer',25)]);
    const wg = 'Wraithguard', wb = 'Wraithblade', sw = '3 Support Weapon Platforms', sr = '4 Wave Serpents';
    const iy = craft === 'iyanden';
    const spirits = iy ? [wg,wb] : [wg];
    return form('Guardian','1 Farseer, 7 Guardians',150,[opt(HW,0,3),opt(sw,50),
      ...oneOf(spirits,spirits.map(()=>50),'Wraith units',0,3),
      iy ? opt('Wraithlord',50,3) : opt('3 Wraithlords',175), opt(sr,200)], {
      validate(e) {
        const n = sumOpts(e,spirits);
        const msgs = [];
        if (n===1) msgs.push('Добавьте 2–3 Wraith units или уберите их.');
        if (qty(e,sr) && (n || sumOpts(e,[sw,'Wraithlord','3 Wraithlords']))) msgs.push('Wave Serpents доступны только Farseer, Guardians и Heavy Weapon Platforms.');
        return msgs;
      }
    });
  }
  function eldarArmy(craft) {
    const biel = craft === 'biel-tan', iy = craft === 'iyanden', saim = craft === 'saim-hann', alaitoc = craft === 'alaitoc';
    const troupesPerHost = alaitoc || biel ? 3 : 2;
    const riderJet = '3 Saim-Hann Jetbikes', riderVyper = 'Saim-Hann Vyper вместо Jetbike';
    const host = [];
    if (biel) host.push(aspect(craft));
    if (biel || alaitoc) host.push(guardian(craft));
    if (alaitoc) host.push(form('Ranger','8 Rangers',200,oneOf(['3 War Walkers вместо 4 Rangers','4 Falcons вместо 4 Rangers'],[0,200],'Замена')));
    if (iy) host.push(form('Ghost Warrior','4 Wraithblades, Spiritseer',225,[
      opt('4 Wraithguard вместо 4 Wraithblades',50),...oneOf(['+ Wraithblade','+ Wraithguard'],[50,50],'Дополнительные воины',0,2),
      opt('Wraithlord',50,3),opt('Wave Serpents для всей пехоты',50,1,{
        price:(n,e)=>n*50*(4+sumOpts(e,['+ Wraithblade','+ Wraithguard'])),
        note:'По одному Wave Serpent на каждый Wraithblade или Wraithguard.'}),wraithseer
    ],{details:e=>qty(e,'Wave Serpents для всей пехоты') ? 'Wave Serpents · '+(4+sumOpts(e,['+ Wraithblade','+ Wraithguard']))+' шт.' : ''}),form('Wraithlord','6 Wraithlords, Spiritseer',350,[wraithseer]));
    if (saim) host.push(form('Wild Rider Clan','1 Wild Riders, 6 Saim-Hann Jetbikes',250,[
      opt(riderJet,75,2),opt(riderVyper,0,12,{limit:e=>6+3*qty(e,riderJet)}),opt('Farseer',25),opt('Wild Rider Chieftain',75)
    ]),form('Shining Spears','8 Shining Spears',300,[opt('Exarch',25,2)]));
    const troupes = [];
    if (!biel) troupes.push(aspect(craft));
    troupes.push(form('Engine of Vaul','1–3 Engines of Vaul',0,oneOf(['Cobra','Scorpion','Storm Serpent'],[250,250,250],'Engines',1,3)));
    if (iy || saim) troupes.push(guardian(craft));
    if (saim) troupes.push(form('Hornets','4 Hornets',200,[opt('+ Hornet',50)]));
    troupes.push(form('Night Spinner','3 Night Spinners',175));
    if (alaitoc) troupes.push(form('Pathfinder','4 Pathfinders',200,[opt('+ Pathfinder',50,2)]));
    if (biel || iy) troupes.push(form('Ranger','4 Rangers',100,[opt('+ Ranger',25,4)]));
    if (saim) troupes.push(form('Scout Rider','6 Saim-Hann Jetbikes (Scout)',200,[opt(riderVyper,0,2)]));
    troupes.push(form('Swords of Vaul','5 Falcons',250,[opt(FALCON,50), opt(STORM,0,2),opt(PRISM,15,6)],{
      validate:e=>sumOpts(e,[STORM,PRISM]) > 5+qty(e,FALCON) ? ['Заменено больше Falcons, чем в формации.'] : []}));
    if (biel) troupes.push(nExtra('Void Spinner','Void Spinner',275,1,3));
    if (!saim) troupes.push(form('War Walker','4 War Walkers',150,[opt('+ War Walker',25,2)]),
      form('Windrider','6 Jetbikes',200,[opt('Vyper вместо Jetbike',0,6)]));
    const air = 'Spacecraft, Aircraft & Titans';
    const fleet = [form('Nightwings','3 Nightwing Interceptors',300)];
    const titanArm=Roster.explicitWeapons('Оружие',1,[{name:'Titan Pulsar'},{name:'Power Fist вместо Titan Pulsar',label:'Titan Power Fist'}]);
    if (!saim) fleet.push(form('Phantom','1 Phantom Titan, Titan Pulsar',750,titanArm));
    fleet.push(form('Phoenix','3 Phoenix Bombers',325),form('Revenants','2 Revenant Titans',650),
      unique('Spacecraft','1 Wraithship',150,[opt('Dragonship вместо Wraithship',150),opt('Pin-Point вместо Orbital Bombardment',0)]),
      form('Vampire',saim ? '1 Vampire Hunter' : '1 Vampire Raider',saim ? 275 : 200));
    if (!saim) fleet.push(unique('Warlock','1 Warlock Titan, Psychic Lance',850,titanArm));
    registerArmy('eldar-'+craft,{
      sections:[section('Warhosts',host),section('Troupes',troupes,'До '+troupesPerHost+' на Warhost.'),
        section(air,fleet,'До трети лимита армии.'),
        section('Individuals',[unique('Avatar',biel ? 'Avatar и Court of the Young King' : '1 Avatar',0),unique('Wraithgate','Webway Portal на цели',50)])],
      validate(r) {
        const msgs = [...support(r,'Warhosts','Troupes',troupesPerHost),...budgetThird(r,[air]),...atMostOne(r,[arch,'Wraithseer','Wild Rider Chieftain'])];
        if (iy && named(r,'Wraithlord') > named(r,'Ghost Warrior')) msgs.push('На каждый Wraithlord Warhost нужен отдельный Ghost Warrior Warhost.');
        if (saim && ['Shining Spears','Scout Rider'].some(name=>named(r,name)>named(r,'Wild Rider Clan'))) msgs.push('На каждый Wild Rider Clan разрешено по одному Shining Spears и Scout Rider.');
        return msgs;
      }
    });
  }
  ['alaitoc','biel-tan','iyanden','saim-hann'].forEach(eldarArmy);

  {
    const lord = 'Necron Lord', over = 'Necron Overlord', ctan = 'C’tan';
    const extra = ['Destroyers','Heavy Destroyers','Wraiths'];
    const lordOpt = opt(lord,25), overOpt = opt(over,50,1,{note:'Требуется Necron Lord или Warbarque. Несовместим с C’tan.'});
    const infantryUpgrades = [opt('Tomb Spyders',50,3),opt('Wraiths',50,3),opt('Pariahs',60)];
    registerArmy('necron',{
      sections:[
        section('Phalanxes',[form('Infantry Phalanx','6 Necron Warriors, Necron Lord',225,[opt('Immortals',40,3),...infantryUpgrades,overOpt])]),
        section('Support',[
          form('Armoured Phalanx','6 Obelisks',300),
          form('Eques Maniple','6 Destroyers, Heavy Destroyers или Wraiths',300,[
            ...oneOf(extra,[0,0,0],'Базовые юниты',6,6),lordOpt,overOpt,
            ...oneOf(extra.map(s=>'+ '+s),[50,50,50],'Дополнительные юниты',0,3)]),
          form('Monolith Maniple','1 Monolith, 2 Obelisks',200,[opt('+ Obelisk',50),opt('+ Monolith',75)]),
          form('Monolith Phalanx','3 Monoliths',275,[opt('+ Obelisk',50,3)]),
          form('Venator Maniple','6 Flayed Ones',200,[lordOpt,...infantryUpgrades,overOpt])],'До трёх на Phalanx.'),
        section('Harvesters',[unique(ctan,'The Deceiver',300,[opt('The Nightbringer вместо The Deceiver',0)]),
          form('Harvester Engine','Abattoir',600,[opt('Æonic Orb вместо Abattoir',0)]),unique('Spacecraft','1 Scythe Class Harvester',350),
          form('Pylon','1 Pylon',200),form('Warbarque','1 Warbarque',300,[overOpt])],'До трети лимита армии.'),
        section('Individuals',[unique('Tomb Complex','Portal на цели',75)])],
      validate(r) {
        const msgs=[...support(r,'Phalanxes','Support',3),...budgetThird(r,['Harvesters']),...atMostOne(r,[over])];
        if (totalOpt(r,over) && named(r,ctan)) msgs.push('Necron Overlord и C’tan несовместимы.');
        if (r.entries.some(e=>qty(e,over) && !['Infantry Phalanx','Warbarque'].includes(e.name) && !qty(e,lord))) msgs.push('Для Necron Overlord добавьте Necron Lord в ту же формацию.');
        return msgs;
      }
    });
  }
  {
    const archon = 'Archon', dracon = 'Dracon', rav = 'Ravager', talos = 'Talos';
    const h = 'Haemonculi + Grotesques', inc = '2 Incubi', mand = '2 Mandrakes', scour = '2 Scourges', syb = 'Sybarite';
    const wr = '2 Warriors', wy = '2 Wyches', he = '2 Hellions', re = '2 Reavers', wb = '2 Warp Beasts', per='Perditor', vessel='Vessel of Pain';
    const pairs = [h,inc,mand,scour,wr,wy,he,re,wb];
    const upgrades = new Map([
      [dracon,opt(dracon,50)], [h,opt(h,100,2)], [inc,opt(inc,75,2)], [mand,opt(mand,75,2)],
      [scour,opt(scour,75,2)], [syb,opt(syb,25)], [wr,opt(wr,50,2)], [wy,opt(wy,50,2)],
      [he,opt(he,50,2)], [re,opt(re,50,2)], [wb,opt(wb,50,2)], [talos,opt(talos,50,2)],
      [per,opt(per,150,2)], [vessel,opt(vessel,250)], [rav,opt(rav,50)]
    ]);
    const barge='Barge of Pleasure', rider='Raider', slave='Slavebringer';
    function kabal(name,desc,points,baseInf,keys,hasTransport=false, more={}) {
      const coterie = name === 'Kabal Coterie', flotilla = name === 'Kabal Flotilla';
      const opts = keys.map(k=>upgrades.get(k));
      if (coterie || keys.includes(dracon)) opts.push(opt(archon,50,1,{note:'Заменяет Dracon. При наличии Kabal Coterie должен находиться там.'}));
      if (flotilla) opts.unshift(opt('+ 2 Ravagers',100));
      if (hasTransport) opts.push(opt(rider,0,4),opt(barge,125,2),opt(slave,200,1,{note:'Самостоятельная формация, приписанная к этому отряду.'}));
      return form(name,desc,points,opts,{...more, validate(e) {
        const msgs=[];
        const inf=baseInf+2*sumOpts(e,pairs);
        if (inf>8) msgs.push('В формации максимум 8 пехотных юнитов, выбрано '+inf+'.');
        if (qty(e,archon) && !coterie && !qty(e,dracon)) msgs.push('Сначала добавьте Dracon для замены на Archon.');
        if (!hasTransport) return msgs;
        const r=qty(e,rider), b=qty(e,barge), s=qty(e,slave);
        if (!r && !b && !s) return msgs;
        const mandrakes=2*qty(e,mand), beasts=2*qty(e,wb);
        const mounted=2*qty(e,re), jumping=2*sumOpts(e,[he,scour]);
        const walkers=(name==='Talos Swarm' ? 4 : 0)+qty(e,talos);
        const normal=inf-mandrakes-beasts-mounted-jumping;
        // The extra Mandrake berths are in addition to the ordinary infantry berths.
        function fits(raiders,barges,boats) {
          const capacity=raiders*2+barges*4+boats*8;
          if (2*walkers > boats*8) return false;
          if (beasts+2*walkers > barges*4+boats*8) return false;
          const otherwiseUncarried = Math.max(0,mandrakes-(raiders+2*barges+4*boats));
          const airPassengers = boats && !raiders && !barges ? jumping : 0;
          return normal+beasts+2*walkers+airPassengers+otherwiseUncarried <= capacity;
        }
        if (!fits(r,b,s)) msgs.push('Выбранному транспорту не хватает подходящих мест. Проверьте Talos, Warp Beasts и места для Mandrakes.');
        else if ((r && fits(r-1,b,s)) || (b && fits(r,b-1,s)) || (s && fits(r,b,s-1))) msgs.push('Уберите лишний транспорт: оставшиеся машины уже вмещают отряд.');
        else if (!s && r*2+b*4 > normal+beasts+Math.max(0,mandrakes-r-2*b)+1 && !(beasts && !r)) msgs.push('Подберите Raider и Barge of Pleasure без свободных мест, когда это возможно.');
        return msgs;
      }});
    }
    const fleet='Aircraft, Spacecraft & Other Horrors';
    registerArmy('dark-eldar',{
      sections:[
        section('Kabals',[
          kabal('Kabal Coterie','4 Incubi, Dracon',250,4,[h,inc,mand,rav,scour,syb,wr,wy],true,{max:1}),
          kabal('Kabal Flotilla','4 Ravagers',250,0,[dracon,syb,vessel]),
          kabal('Kabal Syndicate','6 Warriors',200,6,[dracon,h,mand,rav,scour,syb,wr,wy],true)]),
        section('Partisans',[
          kabal('Haemonculi Coven','2 Haemonculi, 4 Grotesques',250,6,[h,per,syb,talos],true),
          nExtra('Heavy Barges','Vessel of Pain',250,1,2),kabal('Hellion Murder','6 Hellions',200,6,[he,syb]),
          kabal('Mandrake Throng','6 Mandrakes',225,6,[mand]),kabal('Reaver Gang','6 Reavers',200,6,[re,syb]),
          kabal('Scourge Flight','6 Scourges',225,6,[scour,syb]),kabal('Talos Swarm','4 Talos',200,0,[per,talos],true),
          kabal('Wych Cult','6 Wyches',200,6,[he,re,syb,wb,wy],true)],'До двух на Kabal.'),
        section(fleet,[form('Executor','1 Executor Landing Module',750),nExtra('Ravens','Raven Fighter',100,2,3),
          nExtra('Razorwings','Razorwing Bomber',125,2,3),
          unique('Spacecraft','1 Torture Class Cruiser или 1–3 Corsair Class Escorts',0,[
            opt('Torture Class Cruiser',300,1,{initial:1}),opt('Corsair Class Escort',150,3)]),
          form('Tormentor','1 Tormentor Titan',500)],'До трети лимита армии.'),
        section('Individuals',[unique('Kashnarak','1 Kashnarak',50),unique('Webway Portal','Webway Portal на цели',50)])],
      validate(r) {
        const msgs=[...support(r,'Kabals','Partisans',2),...budgetThird(r,[fleet]),...atMostOne(r,[archon])];
        if (named(r,'Kabal Coterie') && r.entries.some(e=>e.name!=='Kabal Coterie' && qty(e,archon))) msgs.push('Переместите Archon в Kabal Coterie.');
        if (r.entries.some(e=>e.name==='Spacecraft' && !!qty(e,'Torture Class Cruiser') === !!qty(e,'Corsair Class Escort'))) msgs.push('Выберите один Torture Class Cruiser или 1–3 Corsair Class Escorts.');
        return msgs;
      }
    });
  }

  const gods=['Chaos Undivided','Khorne','Nurgle','Slaanesh','Tzeentch'];
  function allegiance() { return oneOf(gods,[0,0,0,0,0],'Allegiance',1,1); }
  const dp='Daemon Prince', wings='Крылья Daemon Prince', pact='Daemonic Pact';
  function daemonPool(greater, lesser, minor=false) {
    return section('Daemon Pool',[unique('Daemon Pool','Дополнительно купленные демоны',0,[
      opt('Greater Daemon',greater,99999),opt(minor ? 'Minor Daemon' : 'Lesser Daemon',lesser,99999)])]);
  }
  function cultArmy(slaves) {
    const core='Covens', sup='Daemon Engines', navy='Traitor Navy', troops='Traitor Support';
    const big='Big Mutant вместо Mutant', mutant='Mutant вместо Cultist', mPlus='+ Mutant', cPlus='+ Cultist';
    const plague='Nurgle Plague Tower', lord='Arch-Heretic', land='Land Transporter', chimera='Chimera', fs='Traitor Support Squad';
    const cOpts=[...allegiance(),opt('Aspiring Champion вместо Demagogue',0),opt(lord,0),opt(mutant,0,11),
      ...oneOf([cPlus,mPlus],[15,15],'Дополнительные Cultists и Mutants',0,8),
      opt(big,20,6,{limit:e=>Math.min(6,sumOpts(e,[mutant,mPlus]))}),opt('Chaos Altar',150),opt('Chaos Hounds',10,3),
      opt('Chaos Spawn',25),opt(dp,50),opt(wings,0),opt('Icon Bearer',25),opt(land,10,26)];
    if (slaves) cOpts.push(opt('Technical',25,2),opt(plague,300));
    else cOpts.push(opt(pact,25),opt(fs,25,4),opt('Hydra',50,2),opt('Griffon',35,3),opt('Hellhound',50,3),
      ...oneOf(['Leman Russ','Leman Russ Demolisher'],[70,70],'Traitor Tank Squadron',0,3),opt(chimera,25,26));
    const coven=form('Coven','1 Demagogue, 11 Cultists'+(slaves ? ', Daemonic Pact и 1 Lesser Daemon' : ''),200,cOpts,{
      validate(e) {
        const msgs=[];
        if (qty(e,wings) && !qty(e,dp)) msgs.push('Крылья доступны только Daemon Prince.');
        if (qty(e,plague) && !qty(e,'Nurgle')) msgs.push('Nurgle Plague Tower требует allegiance Nurgle.');
        const seats = 12 + sumOpts(e,[cPlus,mPlus,big,'Chaos Hounds',fs]) + 2*qty(e,'Chaos Spawn') - qty(e,wings);
        const transports=sumOpts(e,[land,chimera]);
        const target=Math.max(0,Math.ceil((seats-16*qty(e,plague))/2));
        if (transports && transports!==target) msgs.push('Требуется '+target+' Land Transporter / Chimera для выбранного состава либо откажитесь от транспортного улучшения.');
        return msgs;
      }
    });
    const engines=[
      form('Chaos Undivided Defilers','4 Defilers',250),form('Chaos Undivided Hellfire Cannons','4 Hellfire Cannons',200),
      form('Khorne Daemonic Assault Engines','4 Daemonic Assault Engines',slaves ? 275 : 300,slaves ? [opt('+ Daemonic Assault Engine',75,2)] : []),
      nExtra('Khorne Lord of Battles','Lord of Battles',400,1,2),form('Nurgle Contagion Towers','4 Contagion Towers',325),
      nExtra('Nurgle Plague Towers','Plague Tower',slaves ? 300 : 325,1,slaves ? 2 : 3),
      form('Slaanesh Daemon Knights','4 Daemon Knights',275),form('Slaanesh Daemon Scout Titans','1–2 Scout Titans',0,
        oneOf(['Questor','Subjugator'],[275,225],'Scout Titans',1,2)),form('Tzeentch Doomwings','3 Doomwings',150),
      slaves ? form('Tzeentch Firelords','2 Firelords',250,[opt('+ Firelord',100)]) : nExtra('Tzeentch Firelords','Firelord',150,1,3),
      form('Tzeentch Silver Towers','4 Silver Towers',300)];
    const sections=[section(core,[coven],'Назначьте одного бесплатного Arch-Heretic на армию.'),
      section(sup,engines,'Daemon Engines требуют подходящей allegiance у Coven.')];
    if (!slaves) sections.push(section(navy,[
      form('Marauder Squadron','2 Marauder Bombers',250,allegiance()),form('Thunderbolt Squadron','2 Thunderbolt Fighters',150,allegiance())]),
      section(troops,[form('Armoured Company','6 Leman Russ',400,allegiance()),form('Artillery Battery','4 Basilisks',325,allegiance()),
        form('Rough Rider Platoon','6 Rough Riders',150,allegiance()),form('Sentinel Squadron','4 Sentinels',100,allegiance())]));
    sections.push(section('Plague Zombies',[form('Plague Zombie Infestations','3 + 2D6 Plague Zombies',175,allegiance(),{max:2})]),
      daemonPool(slaves ? 50 : 75,slaves ? 15 : 20));
    registerArmy('chaos-cultist-'+(slaves ? 'slaves-to-darkness':'stigmatus-covenant'),{
      sections,validate(r) {
        const covens=inSection(r,core), engines=inSection(r,sup), msgs=[];
        const per=slaves ? 2 : 1;
        if (totalOpt(r,lord)!==1 && r.entries.length) msgs.push('Назначьте ровно одного бесплатного Arch-Heretic в Coven.');
        if (engines.length + inSection(r,navy).length + inSection(r,troops).length + totalOpt(r,plague) > per*covens.length)
          msgs.push('Каждый Coven открывает '+per+' Support Coven'+(slaves ? '. Nurgle Plague Tower занимает одно место.' : '.'));
        for (const god of gods) {
          const matching=covens.filter(e=>qty(e,god));
          if (!slaves && matching.reduce((n,e)=>n+qty(e,dp),0)>1) msgs.push('Допускается один Daemon Prince на allegiance '+god+'.');
          if (god===gods[0]) continue;
          const demand=engines.filter(e=>e.form.ttlMark===god || e.name.startsWith(god+' ')).length;
          const capacity=per*matching.length-matching.reduce((n,e)=>n+qty(e,plague),0);
          if (demand>capacity) msgs.push('Недостаточно мест в Covens с allegiance '+god+' для выбранных Daemon Engines.');
        }
        return msgs;
      }
    });
  }
  cultArmy(true);
  cultArmy(false);

  function marineArmy(slug) {
    const black=slug==='black-legion', ec=slug==='emperors-children', iron=slug==='iron-warriors', red=slug==='red-corsairs';
    const core=ec?'Retinues':'Core', elite=iron?'Siege Assault':'Elite', sup=iron?'Siege Support':'Support';
    const navy='Chaos Navy', engines='Chaos War Engines';
    const warlord='Chaos Warlord', sorcerer='Sorcerer Lord вместо Chaos Lord', smith='Warsmith';
    const dr='Dreadnoughts', sd='Siege Dreadnought', df='Defilers', lr='Land Raiders', rh='Rhinos', vd='Vindicators', ob='Obliterators';
    const dcl=red?'Drop Pods':'Dreadclaws', hm='Havocs', cult='Cult Marines', addMar='Chaos Marines', asm='Assault Marines', noise='Noise Marines';
    const cv='Chaos Champion', ico='Icon Bearer', stalk='Stalker', hunt='Hunter', em='Emplacements';
    const types=['Berzerkers','Noise Marines','Plague Marines','Thousand Sons'];
    const cultNames=types.map(t=>'4 '+t+(red ? ' вместо 4 Chaos Space Marines' : ''));
    const havocs=ec ? '2 Havocs вместо 2 Chaos Space Marines' : red ? '4 Havocs вместо 4 Chaos Space Marines' : '4 Havocs';
    const noisePair='2 Noise Marines вместо 2 Chaos Space Marines', plus='+ Базовый юнит';
    const lordList=['Retinue','Chaos Terminators',"Emperor's Children Terminators",'Bike Company','Raptor Cult','Hounds Squadron','Renegade Warband','Terminator Retinue','Noise Marines','Cult Marines'];
    function tagged(o,upgrade) { return {...o,upgrade}; }
    function passengerCount(e, infantry) {
      return infantry(e) + qty(e,dr) + qty(e,sd) + (e.name==='Dreadnought Assault Pack' ? 5 : 0);
    }
    function upgrades(allowed, infantry) {
      const result=[];
      const defs={
        [cv]:[opt(cv,50)], [warlord]:[opt(warlord,50)], [dp]:[opt(dp,50)],
        [pact]:[opt(pact,25,1,{note:red?'Включает 1 Minor Daemon в пул.':'Включает 1 Lesser Daemon в пул.'})],
        [ico]:[opt(ico,25)], [stalk]:[opt(stalk,50)], [hunt]:[opt(hunt,50)],
        [em]:[opt(em,25,1,{note:'По одной позиции для каждой бронированной машины.'})],
        [dr]:[opt(dr,50,3)], [sd]:[opt(sd,50)], [df]:[opt(df,75,3)], [lr]:[opt(lr,75,4)],
        [vd]:[opt(vd,35,3)], [ob]:[opt(ob,75,3)], [addMar]:[opt('+ Chaos Space Marine',25,6)],
        [asm]:[opt('4 Chaos Assault Marines',125)], [hm]:[opt(havocs,ec?25:red?50:150,ec?2:1)],
        [noise]:[opt(noisePair,25,2)], [cult]:oneOf(cultNames,[0,0,0,0].map(()=>red?50:150),cult),
        [rh]:[opt(rh,10,30,{note:'По одному Rhino на двоих подходящих пехотинцев.'})],
        [dcl]:[opt(dcl,red?10:5,1,{price:(q,e)=>q*(red?10:5)*passengerCount(e,infantry),
          note:'Цена за каждый юнит в десанте. Требуется космический корабль.'})]
      };
      for (const key of allowed) {
        if (!defs[key]) throw Error('Unknown Chaos upgrade '+key);
        result.push(...defs[key].map(o=>tagged(o,key)));
      }
      if (allowed.includes(dp)) result.push(opt(wings,0));
      return result;
    }
    function formation(name,desc,cost,allowed=[], settings={}) {
      const {own=[],baseInf=0,baseLR=0,hasIronLord=false,fixedLord=false,max,baseRhinos=0}=settings;
      function infantry(e) {
        let n=baseInf+qty(e,plus)+qty(e,'+ Chaos Space Marine')+4*qty(e,'4 Chaos Assault Marines')+qty(e,ob);
        if (!ec && !red) n+=4*qty(e,havocs);
        if (black) n+=4*sumOpts(e,cultNames);
        if (red && name==='Cult Marines' && qty(e,'8 Berzerkers')) n+=2;
        return n;
      }
      const opts=[...own];
      if (!iron && !fixedLord && lordList.includes(name)) opts.push(opt(sorcerer,0));
      if (iron && (hasIronLord || name==='Dreadnought Assault Pack')) opts.push(opt(smith,name==='Dreadnought Assault Pack'?100:50),
        opt('Servo Arm вместо Daemon Weapon',0));
      opts.push(...upgrades(allowed,infantry));
      return form(name,desc,cost,opts,{...(max ? {max} : {}),
        podPassengers:e=>qty(e,dcl) ? passengerCount(e,infantry) : 0,
        details(e) {
          const notes=[];
          if (qty(e,dcl)) notes.push(dcl+' · '+passengerCount(e,infantry)+' юн.');
          if (qty(e,pact)) notes.push('В пуле +1 '+(red?'Minor':'Lesser')+' Daemon от Daemonic Pact.');
          return notes.join(' ');
        },
        validate(e) {
        const msgs=[];
        const bought=new Set(e.form.options.filter((o,i)=>o.upgrade && e.counts[i]).map(o=>o.upgrade));
        if (!iron && bought.size>4) msgs.push('На формацию разрешено максимум четыре разных улучшения.');
        if (qty(e,wings) && !qty(e,dp)) msgs.push('Крылья доступны только Daemon Prince.');
        if (qty(e,sorcerer) && (qty(e,dp) || qty(e,warlord))) msgs.push('Для Daemon Prince или Chaos Warlord нужен Chaos Lord.');
        if (red && qty(e,dp) && qty(e,warlord)) msgs.push('В Red Corsairs Chaos Warlord назначается на Chaos Lord. При замене на Daemon Prince подходящий командир исчезает.');
        if (iron && qty(e,'Servo Arm вместо Daemon Weapon') && !qty(e,smith) && (!hasIronLord || qty(e,dp)))
          msgs.push('Servo Arm требует Iron Warriors Lord или Warsmith.');
        if (black && sumOpts(e,cultNames)) {
          const god=['Khorne','Slaanesh','Nurgle','Tzeentch'][cultNames.findIndex(n=>qty(e,n))];
          if (!qty(e,god)) msgs.push('Для этих Cult Marines требуется allegiance '+god+'.');
        }
        if (ec && 2*sumOpts(e,[havocs,noisePair]) > baseInf+qty(e,'+ Chaos Space Marine')) msgs.push('Число замен на Havocs и Noise Marines превышает число Chaos Space Marines.');
        const rhinos=qty(e,rh);
        // Only the Red Corsair chart deducts infantry already riding Land Raiders.
        if (rhinos) {
          const eligible=Math.max(0,infantry(e)-qty(e,ob)-qty(e,dp));
          const raiders=red ? qty(e,lr) : 0;
          const min=Math.ceil(Math.max(0,eligible-2*raiders)/2);
          const max=Math.ceil(Math.max(0,eligible-2*Math.max(0,raiders-qty(e,ob)))/2);
          if (rhinos < min || rhinos > max) msgs.push('По составу формации требуется '+(min===max ? min : min+'–'+max)+' Rhinos либо откажитесь от улучшения.');
        }
        if (qty(e,dcl)) {
          const forbidden=baseLR+baseRhinos+sumOpts(e,[rh,lr,df,vd,stalk,hunt])+(red ? qty(e,ob) : 0);
          if (forbidden) msgs.push(dcl+' принимают только подходящую пехоту и Dreadnoughts.');
        }
        return msgs;
      }});
    }
    function armoured(allowed) {
      const vehicles=ec?["Emperor's Children Predator","Emperor's Children Land Raider"]:['Chaos Predator','Chaos Land Raider'];
      return formation('Armoured Company','4–8 танков',0,allowed,{own:oneOf(vehicles,ec?[55,80]:[50,75],'Танки',4,8)});
    }
    function term(name,cost,extra,allowed) {
      return formation(name,'4 Chaos Terminators, '+(iron?'Iron Warriors Lord':'Chaos Lord'),cost,allowed,{
        own:[opt(plus,extra,2,{note:'Дополнительный Terminator.'})],baseInf:4,hasIronLord:iron});
    }
    function raptor() { return formation('Raptor Cult','4 Raptors, '+(iron?'Iron Warriors Lord':'Chaos Lord'),175,iron?[]:[pact],{
      own:[opt(plus,35,4,{note:'Дополнительный Raptor.'})],baseInf:4,hasIronLord:iron}); }
    function bikes(name) { return formation(name,'8 Chaos Space Marine Bikes, Chaos Lord',300,[pact,ico],{baseInf:8}); }
    const sections=[];
    let coreForms=[],eliteForms=[],supForms=[],warForms=[];
    if (black) {
      const all=[cv,warlord,cult,dp,pact,df,dcl,dr,hm,ico,lr,ob,rh,vd];
      coreForms=[armoured([df,vd]),formation('Retinue','8 Chaos Space Marines, Chaos Lord',275,all,{baseInf:8})];
      eliteForms=[term('Chaos Terminators',275,60,all.filter(u=>![cult,hm,rh,vd].includes(u))),
        formation('Chosen','4 Chaos Space Marine Chosen',125,[pact,dcl,dr,rh],{baseInf:4})];
      supForms=[bikes('Bike Company'),formation('Defiler Assault Pack','4 Defilers',275),
        formation('Havocs','4 Havocs, Chaos Lord, 2 Chaos Rhinos',225,[cv,dp,pact,dr,ico],{
          own:[opt('2 Chaos Land Raiders вместо 2 Chaos Rhinos',125)],baseInf:4,fixedLord:true}),raptor()];
      warForms=[form('Banelord','1 Banelord Titan',800),nExtra('Deathwheels','Deathwheel',275,1,3),
        nExtra('Decimators','Decimator',225,1,3),form('Feral','1 Feral Titan',275),form('Ravager','1 Ravager Titan',650)];
    }
    if (ec) {
      const all=[cv,addMar,warlord,dp,pact,dcl,dr,hm,ico,lr,noise,rh,stalk];
      coreForms=[formation('Retinue','6 Chaos Space Marines, Chaos Lord',225,all,{baseInf:6})];
      eliteForms=[formation('Chosen','4 Chaos Space Marine Chosen',125,[pact,dcl,dr,rh],{baseInf:4}),
        term("Emperor's Children Terminators",275,60,[cv,warlord,dp,pact,dcl,dr,ico,lr]),
        formation('Noise Marines','6 Noise Marines, Chaos Lord',300,[cv,pact,dcl,dr,ico,lr,rh],{
          own:[opt(plus,35,4,{note:'Дополнительный Noise Marine.'})],baseInf:6})];
      supForms=[armoured([stalk]),bikes('Bike Company'),raptor()];
      warForms=[form('Questor','1 Questor Titan',300),form('Subjugator','1 Subjugator Titan',250),form('Thunderhawk','1 Chaos Thunderhawk',200),
        unique('Knight Pack','4–6 Slaanesh Knights',0,oneOf(['Hell-Strider','Hell-Knight','Hell-Scourge'],[50,75,90],'Knights',4,6))];
    }
    if (iron) {
      coreForms=[formation('Armoured Assault Company','6 Chaos Vindicators',250,[vd]),
        formation('Defiler Assault Pack','6 Defilers',425,[df,dr,sd]),formation('Grand Battery','9 Chaos Basilisks',650,[em,stalk]),
        formation('Retinue','6 Chaos Space Marines, 2 Havocs, Iron Warriors Lord',300,[asm,dp,dr,hm,lr,ob,rh,sd,stalk,vd],{hasIronLord:true,baseInf:8})];
      supForms=[formation('Artillery Battery','4 Chaos Basilisks',325,[em,stalk]),armoured([stalk,vd]),
        formation('Daemonic Artillery','3 Daemonic Artillery',325,[em,stalk]),nExtra('Super Heavy Company','Decimator',225,1,3)];
      eliteForms=[term('Chaos Terminators',275,60,[dp,lr,ob]),formation('Chosen','4 Chaos Space Marine Chosen',125,[dcl,dr,rh],{baseInf:4}),
        formation('Dreadnought Assault Pack','5 Chaos Dreadnoughts',225,[dcl,sd]),
        formation('Havocs','4 Havocs, 2 Chaos Land Raiders, Iron Warriors Lord',325,[dp,dr,df,hm,lr,stalk],{baseInf:4,baseLR:2,hasIronLord:true}),
        unique('Obliterator Cult','4 Obliterators',350),raptor(),
        formation('Siege Hammer Company','6 Chaos Assault Marines, Iron Warriors Lord',225,[asm,dp,dcl,dr,rh,sd,stalk],{baseInf:6,hasIronLord:true})];
      warForms=[form('Ordinatus','1 Ordinatus Medrendgard',625),form('Ravager','1 Ravager Titan',650),form('Siege Lord','1 Siege Lord Titan',850)];
    }
    if (red) {
      const all=[cv,warlord,cult,dp,pact,df,dr,dcl,hm,hunt,ico,lr,ob,rh,vd];
      coreForms=[bikes('Hounds Squadron'),formation('Renegade Warband','8 Chaos Space Marines, Chaos Lord',275,all,{baseInf:8}),
        term('Terminator Retinue',300,50,all.filter(u=>![cult,dcl,hm,rh].includes(u)))];
      supForms=[armoured([df,hunt,vd]),form('Blight Drones','6 Blight Drones',300),form('Blood Slaughterers','5 Blood Slaughterers',225),
        form('Brass Scorpions','2 Brass Scorpions',250),formation('Chosen','6 Chaos Space Marine Chosen',175,[cv,pact,dcl,rh],{baseInf:6}),
        formation('Cult Marines','1 Chaos Lord, отряд Cult Marines',275,[cv,pact,df,dr,dcl,rh],{
          baseInf:6,own:oneOf(['8 Berzerkers','6 Noise Marines','6 Plague Marines','6 Thousand Sons'],[0,0,0,0],'Cult units',1,1)}),
        form('Daemon Knights','4 Daemon Knights',250),form('Defilers','4 Defilers',275),raptor(),form('Silver Towers','4 Silver Towers',300),
        unique('Strike Cruiser','1 Strike Cruiser',200,[opt('Battle Barge вместо Strike Cruiser',150)]),form('Thunderhawk','1 Chaos Thunderhawk',200)];
    }
    sections.push(section(core,coreForms),section(sup,supForms,'До '+(ec?1:2)+' на основную формацию.'));
    if (!red) sections.push(section(elite,eliteForms,black?'Не более одной на Retinue.':'Не более одной на основную формацию.'));
    const ships=[form('Harbinger','1 Harbinger',400),form('Hell Blades','3 Hell Blades',200),form('Hell Talons','2 Hell Talons',225)];
    if (!red) ships.push(unique('Spacecraft','1 Devastation Class Cruiser',150,[opt('Despoiler Class Battleship вместо Cruiser',100)]));
    sections.push(section(navy,ships,red ? 'До трети лимита армии.' : 'Суммарно с Chaos War Engines до трети лимита армии.'));
    if (!red) sections.push(section(engines,warForms,'Суммарно с Chaos Navy до трети лимита армии.'));
    if (black) for (const s of sections) for (const f of s.forms) f.options.push(...allegiance());
    if (!iron) sections.push(daemonPool(50,red?10:15,red));
    registerArmy('chaos-space-marine-'+slug,{
      sections,validate(r) {
        const msgs=[...support(r,core,sup,ec?1:2),...budgetThird(r,red?[navy]:[navy,engines]),...atMostOne(r,[warlord,smith])];
        if (!red && inSection(r,elite).length > (black?named(r,'Retinue'):inSection(r,core).length))
          msgs.push('Каждой формации '+elite+' нужна собственная '+(black?'Retinue':core)+'.');
        if (black) {
          for (const god of gods) if (r.entries.filter(e=>qty(e,god) && qty(e,dp)).length>1)
            msgs.push('Допускается один Daemon Prince на allegiance '+god+'.');
        } else msgs.push(...atMostOne(r,[dp]));
        const passengers = r.entries.reduce((n,e)=>n+(e.form.podPassengers?.(e) || 0),0);
        if (passengers) {
          const ship = r.entries.find(e=>e.name===(red?'Strike Cruiser':'Spacecraft'));
          if (!ship) msgs.push(dcl+' требуют космического корабля для Planetfall.');
          else {
            const capacity=red ? (qty(ship,'Battle Barge вместо Strike Cruiser') ? 60 : 20)
              : (qty(ship,'Despoiler Class Battleship вместо Cruiser') ? 40 : 20);
            if (passengers>capacity) msgs.push('Для планетарного десанта выбрано '+passengers+' юн., корабль вмещает '+capacity+'.');
          }
        }
        return msgs;
      }
    });
  }
  ['black-legion','emperors-children','iron-warriors','red-corsairs'].forEach(marineArmy);
})();
