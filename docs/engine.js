"use strict";

const ARMIES = new Map();
function registerArmy(slug, army) {
  if (ARMIES.has(slug)) throw new Error(I18n.t("Повтор списка ") + slug);
  ARMIES.set(slug, army);
}

const Roster = (() => {
  const {t} = I18n;
  const displayTitle = raw => raw.title.trim() || t("Новый ростер");
  const uuid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const options = form => form.options || [];
  const stageNames = ["Developmental","Experimental"];
  const stageOf = item => item.expansion || ARMY_INDEX[item.sourceArmy || item.ally]?.stage;
  function stageAllowed(item, roster) {
    const stage = stageOf(item);
    return !stage || roster.enabledStages.includes(stage);
  }
  const initial = opt => opt.initial ?? opt.min ?? 0;
  // Compact shared rosters omit counts equal to initial. New purchases can use a different loadout.
  const startingQuantity = opt => opt.equipment ? 0 : initial(opt);
  const bound = (value,e) => typeof value === "function" ? value(e) : value;
  // Earlier catalogues stored only replacements for the first weapon. Recover the
  // implied quantity when reading those records. New records store every selection.
  function explicitWeapons(group,required,choices) {
    return choices.map((opt,i)=>({...opt,cost:0,equipment:true,group,groupMin:required,groupMax:required,
      ...(typeof required==="function" ? {limit:required} : {max:required}),
      ...(i===0 ? {legacyQuantity:e=>Math.max(0,bound(required,e)-e.form.options.reduce(
        (sum,o,j)=>sum+(o.group===group && o.name!==opt.name ? e.counts[j] : 0),0))} : {})}));
  }
  const optionCost = (opt, qty, entry, roster) => opt.price ? opt.price(qty, entry, roster) : qty * (opt.cost || 0);
  const maximum = (opt, entry, roster) => opt.limit ? opt.limit(entry, roster) : opt.max ?? 1;
  function titanLegionCost(entry,roster) {
    let total=entry.form.cost;
    const remaining=new Map(), types=new Set();
    options(entry.form).forEach((opt,i)=>{
      const count=entry.counts[i];
      total+=optionCost(opt,count,entry,roster);
      if (!opt.weapon) return;
      remaining.set(opt.group,(remaining.get(opt.group) ?? opt.groupMin)-count);
      if (count) types.add(opt.weapon);
    });
    return total+(types.size===1 && [...remaining.values()].every(n=>n===0) ? 25 : 0);
  }
  const number = value => Number.isSafeInteger(value) && value >= 0;
  function formFor(slug, section, name) {
    return ARMIES.get(slug)?.sections.find(s => s.name === section)?.forms.find(f => f.name === name);
  }
  function create(army, title = "", budget = 3000) {
    return {version: 1, id: uuid(), army, revision: ARMY_INDEX[army].date, title, budget, entries: []};
  }
  function add(raw, section, form) {
    const choices = options(form).map((opt, i) => [opt.name, startingQuantity(opt), i]);
    const entry = {id: uuid(), section, name: form.name, choices};
    raw.entries.push(entry);
    return entry;
  }
  function entryCost(entry, roster) {
    const form = entry.form;
    return form.costFn ? form.costFn(entry, roster) : options(form).reduce(
      (sum, opt, i) => sum + optionCost(opt, entry.counts[i], entry, roster), form.cost);
  }
  function startingCost(form, section, budget) {
    const entry = {section, name: form.name, form, counts: options(form).map(startingQuantity)};
    return entryCost(entry, {budget, entries:[entry]});
  }
  function decode(raw) {
    if (!raw || raw.version !== 1 || !ARMIES.has(raw.army)) throw new Error(t("Неизвестный формат или армейский список."));
    if (typeof raw.title !== "string" || raw.title.length > 200 || !number(raw.budget) || raw.budget < 1 ||
        !Array.isArray(raw.entries) || raw.entries.length > 3000) throw new Error(t("Проверьте название, лимит очков и состав ростера."));
    const ids = new Set();
    const roster = {army: raw.army, budget: raw.budget, entries: [], messages: [], total: 0};
    // Only the list and purchases set badges. The two visibility preferences can
    // also enable unused categories without affecting the status of the roster.
    const baseStage = ARMY_INDEX[raw.army].stage;
    const sections = ARMIES.get(raw.army).sections;
    const stages = new Set([baseStage]);
    roster.usesExpansions = false;
    for (const item of raw.entries) {
      const section = sections.find(s=>s.name===item.section);
      const form = section?.forms.find(f=>f.name===item.name);
      if (!form) throw new Error(t("В каталоге отсутствует формация «") + String(item.name) + "».");
      if (typeof item.id !== "string" || ids.has(item.id) || !Array.isArray(item.choices)) throw new Error(t("Некорректная запись формации."));
      ids.add(item.id);
      const opts = options(form);
      const counts = opts.map(initial);
      const seen = new Set();
      for (const choice of item.choices) {
        if (!Array.isArray(choice) || !number(choice[1])) throw new Error(t("Некорректное количество улучшений."));
        const [name, qty, savedIndex] = choice;
        const index = opts[savedIndex]?.name === name ? savedIndex : opts.findIndex(opt => opt.name === name);
        if (index < 0 || seen.has(index)) throw new Error(t("Неизвестная или повторная опция «") + String(name) + "».");
        seen.add(index);
        counts[index] = qty;
      }
      const entry = {id: item.id, name: form.name, section: item.section, form, counts, messages: []};
      for (const [field, limit] of [["customName",120],["description",1200]]) {
        if (item[field] === undefined) continue;
        if (typeof item[field] !== "string" || item[field].length > limit) throw new Error(t("Некорректная запись формации."));
        if (item[field].trim()) entry[field] = item[field].trim();
      }
      opts.forEach((opt,i)=>{ if (opt.legacyQuantity && !seen.has(i)) counts[i]=opt.legacyQuantity(entry); });
      roster.entries.push(entry);
      const sources = new Set([stageOf(section), stageOf(form)]);
      if (section.expansion) roster.usesExpansions = true;
      for (const [i,opt] of opts.entries()) {
        if (!counts[i]) continue;
        sources.add(stageOf(opt));
        if (opt.expansion) roster.usesExpansions = true;
      }
      entry.extraStages = stageNames.filter(stage=>stage!==baseStage && sources.has(stage));
      for (const stage of entry.extraStages) stages.add(stage);
    }
    roster.stages = stageNames.filter(stage=>stages.has(stage));
    // The old single switch exposed Developmental expansion sections and upgrades.
    const enabled = Array.isArray(raw.enabledStages) ? raw.enabledStages :
      (raw.showExpansions ?? raw.houseRules) === true ? ["Developmental"] : [];
    roster.enabledStages = stageNames.filter(stage=>stages.has(stage) || enabled.includes(stage));
    for (const entry of roster.entries) {
      entry.total = entryCost(entry, roster);
      if (!Number.isSafeInteger(entry.total)) throw new Error(t("Не удалось рассчитать стоимость ") + entry.name);
      roster.total += entry.total;
    }
    for (const entry of roster.entries) {
      const {form, counts} = entry;
      const groups = new Map();
      for (const [i, opt] of options(form).entries()) {
        const max = maximum(opt, entry, roster);
        const min = opt.min ?? 0;
        if (counts[i] < min || counts[i] > max || (counts[i] - min) % (opt.step || 1) !== 0)
          entry.messages.push(catalogueText(opt.label || opt.name) + t(" — допустимое количество ") + min + "–" + max + (opt.step > 1 ? t(", шаг ") + opt.step : "") + ".");
        if (!opt.group) continue;
        if (!groups.has(opt.group)) groups.set(opt.group, {count: 0, min: 0, max: 1});
        const g = groups.get(opt.group);
        if (opt.equipment) g.equipment = true;
        g.count += counts[i];
        if (opt.groupMax !== undefined) g.max = bound(opt.groupMax,entry);
        if (opt.groupMin !== undefined) g.min = bound(opt.groupMin,entry);
      }
      for (const [name, g] of groups) {
        if (g.count >= g.min && g.count <= g.max) continue;
        const label = g.equipment && name !== "Оружие" ? catalogueText("Оружие") + " · " + catalogueText(name) : catalogueText(name);
        entry.messages.push(label + t(" — выбрано ") + g.count + t(", требуется ") + (g.max===Infinity ? "≥ "+g.min : g.min === g.max ? g.min : g.min + "–" + g.max) + ".");
      }
      if (form.validate) entry.messages.push(...form.validate(entry, roster).map(catalogueText));
    }
    const army = ARMIES.get(raw.army);
    for (const section of army.sections) {
      for (const form of section.forms) {
        if (form.max === undefined) continue;
        const count = roster.entries.filter(e => e.form === form).length;
        if (count > form.max) roster.messages.push(form.name + t(" — максимум ") + form.max + t(" на армию, выбрано ") + count + ".");
      }
    }
    if (army.validate) {
      const entries = roster.entries.map(e => e.form.countsAs ? {...e, section:e.form.countsAs} : e);
      roster.messages.push(...army.validate({...roster, entries}, army).map(catalogueText));
    }
    if (roster.total > roster.budget) roster.messages.push(t("Ростер превышает лимит на ") + (roster.total - roster.budget) + t(" очк."));
    if (raw.revision !== ARMY_INDEX[raw.army].date) roster.messages.push(t("Редакция сохранённого списка отличается. Проверьте стоимость и состав по текущей таблице."));
    const groups = new Map();
    // List validation and serialization use the purchases. The roster and reports use activations.
    roster.activations = roster.entries.flatMap(e=>e.form.activations?.(e) ?? [e]);
    roster.reminders = army.reminders?.(roster) ?? [];
    roster.pool = army.pool?.(roster) || "";
    for (const entry of roster.activations) {
      const key = JSON.stringify([entry.section, entry.name, entry.counts, entry.total, entry.customName, entry.description]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(entry);
    }
    roster.groups = [...groups.values()];
    return roster;
  }
  function groupName(copies, custom = true) {
    const entry = copies[0];
    return (custom && entry.customName ? entry.customName + " (" + entry.name + ")" : entry.name) + (copies.length > 1 ? " ×" + copies.length : "");
  }
  function portable(raw, roster) {
    const copy = structuredClone(raw);
    delete copy.houseRules;
    delete copy.showExpansions;
    copy.enabledStages = [...roster.enabledStages];
    if (roster.stages.length) copy.stages = [...roster.stages];
    else delete copy.stages;
    for (const [i,entry] of roster.entries.entries()) {
      const omitted = new Set(options(entry.form).filter((o,j) => o.expansion && !entry.counts[j]).map(o=>o.name));
      copy.entries[i].choices = copy.entries[i].choices.filter(([name])=>!omitted.has(name));
    }
    return copy;
  }
  function composition(entry, roster) {
    const describe = entry.form.composition || ARMIES.get(roster.army).composition;
    return describe ? catalogueText(describe(entry, roster)) : t("Не удалось загрузить состав формации.");
  }
  function counted(parts) {
    return Object.entries(parts).filter(([, n]) => n > 0).map(([name, n]) => n + " × " + name).join(", ");
  }
  function problems(roster, custom = true) {
    return [...new Set([...roster.messages, ...roster.groups.flatMap((copies, i) =>
      copies.flatMap(e => e.messages.map(m => (i + 1) + ". " + groupName(copies,custom) + " — " + m)))])];
  }
  function format(raw, roster) {
    const info = ARMY_INDEX[raw.army];
    const lines = [displayTitle(raw), info.title, roster.total + " / " + raw.budget + t(" очк."), ""];
    if (roster.stages.length) lines.splice(2, 0, roster.stages.join(" · "));
    for (const [i, copies] of roster.groups.entries()) {
      const entry = copies[0];
      lines.push((i + 1) + ". " + groupName(copies) + " — " + entry.total * copies.length + t(" очк."), "   " + composition(entry, roster));
      lines.push("");
    }
    if (roster.pool) lines.push(roster.pool, "");
    const warnings = problems(roster);
    if (warnings.length) lines.push(t("Замечания к ростеру"), ...warnings, "");
    lines.push((info.stage ? info.title : "NetEA Tournament Pack") + " · " + info.date, info.url);
    const sources = roster.entries.flatMap(e => [e.form.sourceUrl, ...options(e.form).filter((o,i) => e.counts[i]).map(o => o.sourceUrl)]);
    for (const source of new Set(sources.filter(url => url && url !== info.url))) lines.push(source);
    return lines.join("\n");
  }
  return {stageNames, stageOf, stageAllowed, displayTitle, create, add, decode, portable, problems, format, composition, counted, groupName, formFor, options, optionCost, startingCost, maximum, explicitWeapons, titanLegionCost, uuid};
})();
