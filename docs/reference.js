"use strict";

const referenceResolvers = new Map();
function registerReferenceResolver(slug, resolve, describe) {
  const {t} = I18n;
  if (referenceResolvers.has(slug)) throw new Error(t("Повтор привязок профилей: ") + slug);
  referenceResolvers.set(slug, resolve);
  ARMIES.get(slug).composition = describe || ((entry, roster) =>
    Roster.counted(resolve(entry, roster).parts) || t("Состав не выбран"));
}

const RosterReference = (() => {
  const {t} = I18n;
  const profilesByArmy = new Map();
  function collect(roster, entries = roster.activations || roster.entries) {
    const base = REFERENCE_DATA.armies[roster.army];
    const strategy = ARMIES.get(roster.army).strategy;
    const army = typeof strategy === "function" ? {...base,strategy:strategy(roster)} : base;
    if (!profilesByArmy.has(roster.army)) {
      const profiles = army.profiles.map(index => REFERENCE_DATA.profiles[index]);
      profilesByArmy.set(roster.army, new Map(profiles.map(profile => [profile.name.normalize(), profile])));
    }
    const profiles = profilesByArmy.get(roster.army);
    const units = new Set(), optional = new Set(), initiative = new Map();
    const extraProfiles = new Map(), extraRules = new Set();
    function addGroup(name, rating) {
      if (!initiative.has(rating)) initiative.set(rating, new Map());
      const groups = initiative.get(rating);
      groups.set(name, (groups.get(name) || 0) + 1);
    }
    const resolve = referenceResolvers.get(roster.army);
    for (const entry of entries) {
      const result = (entry.form.reference || resolve)(entry, roster);
      addGroup(entry.name, result.initiative);
      for (const group of result.additionalInitiative || []) addGroup(group.name, group.initiative);
      for (const name of result.units) units.add(name.normalize());
      for (const name of result.optional || []) optional.add(name.normalize());
      for (const profile of result.profiles || []) extraProfiles.set(profile.variantKey || profile, profile);
      for (const rule of result.rules || []) extraRules.add(rule);
    }
    for (const name of units) optional.delete(name);
    function cards(names) {
      return [...names].map(name => {
        const profile = profiles.get(name);
        if (!profile) throw new Error(t("Отсутствует профиль ") + roster.army + " / " + name);
        return profile;
      });
    }
    return {army, initiative, units: [...new Set([...cards(units), ...extraProfiles.values()])], optional: cards(optional),
      ruleIds:[...new Set([...army.rules, ...(roster.usesExpansions ? army.expansionRules || [] : []), ...extraRules])]};
  }

  const statLabels = [["speed","Speed"],["armour","Armour"],["cc","CC"],["ff","FF"]];

  function render(container, roster, esc) {
    const data = collect(roster);
    const expanded = new Set(container.dataset.army === roster.army
      ? [...container.querySelectorAll("details[open]")].map(node => node.dataset.key) : []);
    container.dataset.army = roster.army;
    function details(key, title, body, className = "") {
      return '<details class="' + className + '" data-key="' + esc(key) + '"' + (expanded.has(key) ? " open" : "") +
        '><summary>' + title + '</summary>' + body + '</details>';
    }
    function original(markup) {
      return markup ? '<div class="ref-original" lang="en" translate="no">' + markup + '</div>' : "";
    }
    function weaponsTable(rows) {
      return '<div class="ref-table"><table lang="en" translate="no">' +
        '<thead><tr><th scope="col">Weapon</th><th scope="col">Range</th><th scope="col">Firepower</th></tr></thead><tbody>' +
        rows.map(([weapon, range, attack, definitions]) => '<tr><td>' + esc(weapon) + '</td><td>' + esc(range) +
          '</td><td' + (definitions ? ' title="' + esc(definitions) + '"' : '') + '>' + esc(attack) + '</td></tr>').join("") +
        '</tbody></table></div>';
    }
    function card(p) {
      const stats = statLabels.map(([key, label]) => '<div><dt>' + label + '</dt><dd>' + esc(p[key]) + '</dd></div>').join("");
      const name = esc(p.name);
      const weapons = p.weapons.length ? weaponsTable(p.weapons) : "";
      const notes = original(p.notes.join(""));
      return '<article class="ref-card"><div class="ref-unit-title" lang="en" translate="no"><h4>' + name + '</h4><span>' +
        esc(p.type) + '</span></div><dl class="ref-stats" lang="en" translate="no">' +
        stats + '</dl>' + (p.abilities.length ? '<p class="ref-traits" lang="en" translate="no">' + p.abilities.map(esc).join(" · ") + '</p>' : "") +
        (weapons || notes ? details("card-" + (p.source || "") + (p.variantKey || p.name), weapons || p.source ? t("Вооружение и особенности") : t("Особенности"), weapons + notes) : "") +
        (p.source ? '<a class="subtle" href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.source) + '</a>' : '') + '</article>';
    }
    const groups = [...data.initiative].sort(([a],[b]) => a.localeCompare(b, "en")).map(([rating, names]) =>
      '<div class="ref-group"><dt>' + esc(rating === "—" ? t("Без активации") : rating) + '</dt><dd>' +
      [...names].map(([name,n]) => esc(name) + (n > 1 ? ' × ' + n : "")).join(", ") + '</dd></div>').join("");
    const source = ARMY_INDEX[roster.army].url;
    const rules = data.ruleIds.map(id => {
      const rule = REFERENCE_DATA.rules[id];
      return details("rule-" + id, '<span lang="en" translate="no">' + esc(rule.name) + '</span>', original(rule.body) +
        '<a href="' + esc(rule.url || source + "#" + id) + '" target="_blank" rel="noopener">' + t(rule.url ? "Источник" : "Полное правило NetEA") + '</a>', "ref-rule");
    }).join("");
    const selections = roster.entries.length ? '<section><h3>' + t("Инициатива формаций") + '</h3><dl class="ref-groups">' +
      groups + '</dl>' + original(data.army.initiativeText) + '</section>' +
      (data.units.length ? '<section><h3>' + t("Профили юнитов") + '</h3>' + data.units.map(card).join("") + '</section>' : "") +
      (data.optional.length ? details("optional", t("Возможные профили · ") + data.optional.length,
        '<p class="subtle">' + t("Зависят от выбора комплектации, транспорта или призыва.") + '</p>' + data.optional.map(card).join(""), "ref-section") : "") :
      '<p class="ref-empty">' + t("Добавьте формацию, чтобы увидеть её инициативу и профили юнитов.") + '</p>';
    container.innerHTML = '<div class="ref-meta"><span>' + t("Стратегия армии ") + '<b>' + data.army.strategy + '</b></span>' +
      '<a href="' + esc(data.army.pdf) +
      '" target="_blank" rel="noopener">' + (ARMY_INDEX[roster.army].document ? t("Армейский лист")+" "+ARMY_INDEX[roster.army].document :
        t(ARMY_INDEX[roster.army].stage ? "Армейский лист" : "Армейский лист PDF")) + '</a></div>' + selections +
      details("rules", t("Спецправила листа · ") + data.ruleIds.length, original(data.army.ruleIntro) + rules, "ref-section") +
      (roster.usesExpansions ? '<div class="ref-meta"><a href="https://drive.google.com/open?id=1OOo5MZ3fwBhy8X9N22kxdJ0fBZHSenmW" target="_blank" rel="noopener">Expansion rules 1.03 ↗</a><a href="https://drive.google.com/open?id=1icyjQMG_WjaHl8hb8-2fNtJUc8YYChYS" target="_blank" rel="noopener">Mission pack ↗</a></div>' : '');
    // Cross-references in source passages are relative to the official army page.
    for (const link of container.querySelectorAll(".ref-original a[href]")) {
      link.href = new URL(link.getAttribute("href"), source).href;
    }
  }
  return {collect, render};
})();
