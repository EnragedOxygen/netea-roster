"use strict";

const referenceResolvers = new Map();
function registerReferenceResolver(slug, resolve) {
  if (referenceResolvers.has(slug)) throw new Error("Повтор привязок профилей: " + slug);
  referenceResolvers.set(slug, resolve);
}

const RosterReference = (() => {
  const profilesByArmy = new Map();
  function collect(roster) {
    const army = REFERENCE_DATA.armies[roster.army];
    if (!profilesByArmy.has(roster.army)) {
      const profiles = army.profiles.map(index => REFERENCE_DATA.profiles[index]);
      profilesByArmy.set(roster.army, new Map(profiles.map(profile => [profile.name.normalize(), profile])));
    }
    const profiles = profilesByArmy.get(roster.army);
    const units = new Set(), optional = new Set(), initiative = new Map();
    function addGroup(name, rating) {
      if (!initiative.has(rating)) initiative.set(rating, new Map());
      const groups = initiative.get(rating);
      groups.set(name, (groups.get(name) || 0) + 1);
    }
    const resolve = referenceResolvers.get(roster.army);
    for (const entry of roster.entries) {
      const result = resolve(entry, roster);
      addGroup(entry.name, result.initiative);
      for (const group of result.additionalInitiative || []) addGroup(group.name, group.initiative);
      for (const name of result.units) units.add(name.normalize());
      for (const name of result.optional || []) optional.add(name.normalize());
    }
    for (const name of units) optional.delete(name);
    function cards(names) {
      return [...names].map(name => {
        const profile = profiles.get(name);
        if (!profile) throw new Error("Отсутствует профиль " + roster.army + " / " + name);
        return profile;
      });
    }
    return {army, initiative, units: cards(units), optional: cards(optional)};
  }

  const modifiers = {
    "adeptus-mechanicus-knight-world": "У Knight Household и Support Household +1 к Engage и Rally.",
    "chaos-cultist-stigmatus-covenant": "Проверьте дистанцию 15 см до враждующей фракции для бонуса +1 по Factions.",
    "necron": "+1 к Marshal. March недоступен.",
    "ork-feral-orks": "+2 к Charge или Double. Бонус к Rally зависит от численности по Mob Rule.",
    "space-marine-space-wolves": "Blood Claws, Skyclaws и Swiftclaws получают +1 к Engage.",
    "squat": "+1 к Rally у всех, кроме Guild Robot Squadrons.",
    "tyranid": "Synapse Swarm без synapse проверяется на 3+. Пока synapse присутствует, при Rally игнорируйте −2 за слом."
  };
  const orkModifier = "+2 к Engage и Double, у авиации также к Interception и Ground Attack. Для Rally учитывайте численность по Mob Rule.";
  const orks = ["ork-gargant-mob", "ork-speed-freeks", "ork-war-horde"];
  const statLabels = [["speed","Скорость"],["armour","Броня"],["cc","Ближний бой (CC)"],["ff","Перестрелка (FF)"]];
  const types = {CH:"Персонаж", INF:"Пехота", LV:"Лёгкая техника", AV:"Бронетехника", WE:"Боевая машина",
    AC:"Авиация", SC:"Космический корабль", "AC/WE":"Авиация / боевая машина"};
  const marineScope = {
    "inquisition-ordo-xenos":"Только отряды Deathwatch.", "space-marine-codex-astartes":"Отряды Codex Astartes.",
    "space-marine-imperial-fists":"Отряды, авиация и стационарная оборона Imperial Fists.",
    "space-marine-salamanders":"Обычные и ограниченные отряды Salamanders.",
    "space-marine-scions-of-iron":"Отряды и авиация Scions of Iron.", "space-marine-white-scars":"Отряды White Scars.",
    "space-marine-space-wolves":"Формации Space Wolves.", "space-marine-raven-guard":"Формации Raven Guard."
  };

  function render(container, roster, esc) {
    const data = collect(roster);
    const expanded = new Set(container.dataset.army === roster.army
      ? [...container.querySelectorAll("details[open]")].map(node => node.dataset.key) : []);
    container.dataset.army = roster.army;
    function details(key, title, body, className = "") {
      return '<details class="' + className + '" data-key="' + esc(key) + '"' + (expanded.has(key) ? " open" : "") +
        '><summary>' + title + '</summary>' + body + '</details>';
    }
    function table(headers, rows, caption = "") {
      return '<div class="ref-table"><table>' + (caption ? '<caption>' + esc(caption) + '</caption>' : "") +
        '<thead><tr>' + headers.map(h => '<th scope="col">' + esc(h) + '</th>').join("") + '</tr></thead><tbody>' +
        rows.map(row => '<tr>' + row.map(value => '<td>' + esc(value) + '</td>').join("") + '</tr>').join("") +
        '</tbody></table></div>';
    }
    function card(p) {
      const stats = statLabels.map(([key, label]) => '<div><dt>' + label + '</dt><dd>' + esc(p[key]) + '</dd></div>').join("");
      const name = esc(p.name);
      const modes = p.weapons.map(([weapon, range, attack]) =>
        [weapon === "or" ? "или" : weapon === "and" ? "и" : weapon, range, attack]);
      const weapons = modes.length ? table(["Оружие","Дальность","Атака"], modes) : "";
      const notes = p.notes.map(note => '<p>' + esc(note) + '</p>').join("");
      return '<article class="ref-card"><div class="ref-unit-title"><h4>' + name + '</h4><span>' +
        esc(types[p.type] ? types[p.type] + " · " + p.type : p.type) + '</span></div><dl class="ref-stats">' +
        stats + '</dl>' + (p.abilities.length ? '<p class="ref-traits">' + p.abilities.map(esc).join(" · ") + '</p>' : "") +
        (weapons || notes ? details("card-" + p.name, weapons ? "Вооружение и особенности" : "Особенности", weapons + notes) : "") + '</article>';
    }
    const groups = [...data.initiative].sort(([a],[b]) => a.localeCompare(b, "en")).map(([rating, names]) =>
      '<div class="ref-group"><dt>' + esc(rating === "—" ? "Без активации" : rating) + '</dt><dd>' +
      [...names].map(([name,n]) => esc(name) + (n > 1 ? ' × ' + n : "")).join(", ") + '</dd></div>').join("");
    const modifier = modifiers[roster.army] || (orks.includes(roster.army) ? orkModifier : "");
    const source = ARMY_INDEX[roster.army].url;
    const rules = data.army.rules.map(id => {
      const rule = REFERENCE_DATA.rules[id];
      const scope = id === "they-shall-know-no-fear" ? marineScope[roster.army] : "";
      return details("rule-" + id, esc(rule.name), (scope ? '<p><b>' + esc(scope) + '</b></p>' : "") +
        '<p>' + esc(rule.summary) + '</p>' + rule.tables.map(t => table(t.headers,t.rows,t.title)).join("") +
        '<a href="' + esc(source + "#" + id) + '" target="_blank" rel="noopener">Полное правило NetEA</a>', "ref-rule");
    }).join("");
    const selections = roster.entries.length ? '<section><h3>Инициатива формаций</h3><dl class="ref-groups">' +
      groups + '</dl>' + (modifier ? '<p class="ref-modifier">' + esc(modifier) + '</p>' : "") + '</section>' +
      (data.units.length ? '<section><h3>Профили юнитов</h3>' + data.units.map(card).join("") + '</section>' : "") +
      (data.optional.length ? details("optional", "Возможные профили · " + data.optional.length,
        '<p class="subtle">Зависят от выбора комплектации, транспорта или призыва.</p>' + data.optional.map(card).join(""), "ref-section") : "") :
      '<p class="ref-empty">Добавьте формацию, чтобы увидеть её инициативу и профили юнитов.</p>';
    container.innerHTML = '<div class="ref-meta"><span>Стратегия армии <b>' + data.army.strategy + '</b></span>' +
      '<a href="' + esc(data.army.pdf) +
      '" target="_blank" rel="noopener">Армейский лист PDF</a></div>' + selections +
      details("rules", "Спецправила листа · " + data.army.rules.length, rules, "ref-section");
  }
  return {collect, render};
})();
