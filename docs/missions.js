"use strict";

const Missions = (() => {
  const official = [
    {number:"6.1",title:"Epic Tournament Game Rules",url:"https://tp.net-armageddon.org/tournament-pack/#epic-tournament-game-rules",fields:[
      ["Forces","2,000–5,000 points per side, using tournament army lists."],
      ["Battlefield","90–150 × 150–240cm. Six objective markers."],
      ["Objectives","Each side places one on its own table edge and two in the enemy half. Those two must be at least 30cm from the enemy edge and other markers."],
      ["Deployment","Spacecraft, then garrisons, then remaining formations. Standard deployment depth: 15cm."],
      ["Victory","Check goals in the end phase of turns 3 and 4. Achieve at least two and more than the opponent."],
      ["Blitzkrieg","Control the objective on the enemy table edge."],
      ["Break Their Spirit","Destroy a highest-cost enemy formation. Any one of those tied qualifies."],
      ["Defend the Flag","Control all three objectives in your half."],
      ["Take and Hold","Control two objectives in the enemy half."],
      ["They Shall Not Pass","Keep your half clear of unbroken enemy formations."],
      ["Tiebreak","With no winner after turn 4, both roll a D6. Matching results extend the game one turn. Otherwise score destroyed, broken and reduced formations under §6.1.7."]
    ]},
  ];
  const packs = {official, house:HOUSE_MISSION_PACK.missions};
  const selection = {official:0, house:0};
  let pack = "official";
  const $ = id => document.getElementById(id);
  const {t} = I18n;
  function render() {
    const list = packs[pack], index = selection[pack], mission = list[index];
    $("mission-count").textContent=t("Миссии")+" · "+list.length;
    for (const button of $("mission-packs").querySelectorAll("[data-pack]"))
      button.setAttribute("aria-pressed",String(button.dataset.pack === pack));
    $("mission-list").innerHTML = list.map((m,i)=>'<li><button type="button" data-mission="'+i+'"'+
      (i===index ? ' aria-current="true"' : '')+'><span lang="en" translate="no">'+m.title+'</span>'+
      (m.number ? '<small>§ '+m.number+'</small>' : '')+'</button></li>').join("");
    $("mission-select").innerHTML = list.map((m,i)=>'<option value="'+i+'"'+(i===index?' selected':'')+'>'+m.title+'</option>').join("");
    const isOfficial = pack==="official";
    const meta = isOfficial ? t("Турнирная миссия")+" · § "+mission.number : t("Хоумрульная миссия");
    const url = isOfficial ? mission.url : HOUSE_MISSION_PACK.url;
    const header = '<header class="mission-card-head"><p class="mission-meta">'+meta+'</p><h2 id="mission-title" lang="en" translate="no">'+mission.title+
      '</h2><a href="'+url+'" target="_blank" rel="noopener">'+(isOfficial ? "NetEA Tournament Pack" : "Mission pack.docx")+' ↗</a></header>';
    let body;
    if (isOfficial) {
      body = '<dl class="mission-facts" lang="en" translate="no">'+mission.fields.map(([label,value])=>'<dt>'+label+'</dt><dd>'+value+'</dd>').join("")+'</dl>'+
        '<details class="mission-source"><summary>'+t("Оригинал правил NetEA")+'</summary></details>';
    } else {
      body = '<div class="mission-rules" lang="en" translate="no">'+mission.sections.map(s=>'<section><h3>'+s.title+'</h3>'+
        (s.map ? '<img class="mission-map" src="'+s.map+'" alt="'+s.alt+'">' : '')+s.paragraphs.join("")+'</section>').join("")+'</div>'+
        '<details class="mission-common"><summary>'+t("Общие правила пака")+'</summary><div lang="en" translate="no">'+HOUSE_MISSION_PACK.shared+'</div></details>';
    }
    $("mission-card").innerHTML = header+body;
    const details = $("mission-card").querySelector(".mission-source");
    if (details) details.addEventListener("toggle",()=>{
      if (!details.open || details.querySelector("iframe")) return;
      const reader = document.createElement("iframe");
      reader.title = mission.title+" · NetEA Tournament Pack";
      reader.setAttribute("sandbox","allow-popups allow-popups-to-escape-sandbox");
      reader.referrerPolicy = "no-referrer";
      reader.src = mission.url;
      details.append(reader);
    });
  }
  function choose(index, announce=false) {
    selection[pack]=index;
    render();
    $("mission-status").textContent=announce ? t("Выбрана миссия · ")+packs[pack][index].title+
      (packs[pack].length===1 ? ". "+t("В этом паке одна турнирная миссия.") : "") : "";
  }
  function init() {
    $("mission-packs").addEventListener("click",event=>{
      const button=event.target.closest("[data-pack]");
      if (!button || pack===button.dataset.pack) return;
      pack=button.dataset.pack;
      choose(selection[pack]);
    });
    $("mission-random").addEventListener("click",()=>choose(Math.floor(Math.random()*packs[pack].length),true));
    $("mission-list").addEventListener("click",event=>{
      const button=event.target.closest("[data-mission]");
      if (!button) return;
      choose(Number(button.dataset.mission));
      $("mission-list").querySelector('[aria-current="true"]').focus({preventScroll:true});
    });
    $("mission-select").addEventListener("change",event=>choose(Number(event.target.value)));
  }
  return {init,render};
})();
