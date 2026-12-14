"use strict";

(() => {
  const {t} = I18n;
  const $ = id => document.getElementById(id);
  const esc = val => String(val ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const num = val => val.toLocaleString(I18n.language);
  const point = val => num(val) + t(" очк.");
  const rosterName = Roster.displayTitle;
  const categories = ["NetEA Tournament Pack", ...Roster.stageNames];
  const badges = stages => (stages || []).map(stage =>
    '<span class="stage-badge category-' + categories.indexOf(stage) + '">' + esc(stage) + '</span>').join(" ");
  const signed = n => (n > 0 ? "+" : "") + point(n);
  const date = str => new Intl.DateTimeFormat(I18n.language, {year:"numeric", month:"2-digit", day:"2-digit", timeZone:"UTC"}).format(new Date(str));
  const prefix = "netea.workshop.v2.roster.";
  const activeKey = "netea.workshop.v2.active";
  const migratedKey = "netea.workshop.v2.imported";
  const oldPrefix = "netea.workshop.v1.roster.";
  const library = new Map();
  const reportKey = "netea.workshop.reportOptions";
  const reportOptions = {...RosterReport.defaults};
  const reportFields = {
    detail:["Подробность",{full:"Полный вид",minimal:"Краткий вид"}],
    costs:["Стоимость",{all:"Все очки",root:"Только формации и итоги",none:"Без очков"}],
    profiles:["Профили юнитов",{inline:"У формаций",summary:"Сводка в конце",none:"Скрыть"}],
    rules:["Правила",{summary:"У формаций и сводка в конце",inline:"У формаций",none:"Скрыть"}],
    custom:["Пользовательские названия",{both:"Имена и описания",names:"Только имена",none:"Скрыть"}]
  };
  try {
    const saved = JSON.parse(localStorage.getItem(reportKey) || "{}");
    for (const key of Object.keys(reportOptions)) {
      if (reportFields[key] ? Object.hasOwn(reportFields[key][1],saved[key]) : typeof saved[key] === "boolean") reportOptions[key]=saved[key];
    }
  } catch { /* Defaults also work offline and with restricted storage. */ }
  let reportFormat="html";
  const reportStyle=document.createElement("style");
  reportStyle.textContent=RosterReport.css;
  document.head.append(reportStyle);
  const dialog = $("dialog");
  const defaultSlug = "space-marine-codex-astartes";
  const existingBanner = {
    "space-marine-codex-astartes": "battlefield.webp",
    "chaos-space-marine-black-legion": "factions/chaos-space-marine.webp",
    "chaos-cultist-slaves-to-darkness": "factions/chaos-cultist.webp",
    "inquisition-ordo-xenos": "factions/inquisition.webp",
    "dark-eldar": "factions/dark-eldar.webp",
    necron: "factions/necron.webp",
    squat: "factions/squat.webp",
    tau: "factions/tau.webp",
    tyranid: "factions/tyranid.webp"
  };
  let raw, roster, modal = "", editing = "", search = "", sectionFilter = "", timer;
  let hasEdits = false;
  const linkBtn = (action, label, cls = "secondary") => '<button class="' + cls + '" data-act="' + action + '">' + label + '</button>';
  function displayPage(page = new URLSearchParams(location.search).get("view")) {
    const showMissions = page === "missions";
    $("missions-view").hidden = !showMissions;
    $("builder-view").hidden = showMissions;
    $("edition").hidden = showMissions;
    for (const page of ["builder","missions"]) {
      const tab = document.querySelector('nav [data-act="'+page+'"]');
      const active = page === (showMissions ? "missions" : "builder");
      tab.classList.toggle("nav-active",active);
      if (active) tab.setAttribute("aria-current","page");
      else tab.removeAttribute("aria-current");
    }
    if (showMissions) Missions.render();
  }
  function navigate(page) {
    if (location.protocol === "file:") {
      displayPage(page);
      window.scrollTo(0,0);
      return;
    }
    const url = new URL(location.href);
    if (page === "missions") url.searchParams.set("view","missions");
    else url.searchParams.delete("view");
    if (url.href !== location.href) {
      history.pushState(null,"",url);
      displayPage();
      window.scrollTo(0,0);
    }
  }
  // Give copied and exported links a fresh preview key when the social card changes.
  const entryUrl = new URL(location.href);
  if (["http:", "https:"].includes(entryUrl.protocol) && !RosterShare.matches(entryUrl.hash)) {
    if (entryUrl.pathname.endsWith("/")) entryUrl.pathname += "index.html";
    entryUrl.searchParams.set("preview", "squirrel");
    if (entryUrl.href !== location.href) history.replaceState(history.state, "", entryUrl);
  }
  Missions.init();
  displayPage();
  window.addEventListener("popstate",()=>displayPage());
  document.querySelector(".brand").addEventListener("click",event=>{
    if (!$("missions-view").hidden && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      navigate("builder");
    }
  });
  document.querySelector(".language-switch").addEventListener("click", event => {
    const button = event.target.closest("[data-language]");
    if (!button) return;
    I18n.select(button.dataset.language);
    document.querySelector('[data-act="toggle-roster"]').textContent = $("roster-content").hidden ? t("Развернуть") : t("Свернуть");
    if ($("storage-warning").dataset.message) storageWarning($("storage-warning").dataset.message);
    $("toast").textContent = "";
    if (raw) renderAll();
    if (!$("missions-view").hidden) { Missions.render(); $("mission-status").textContent=""; }
  });
  function notice(message) {
    $("toast").textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => { $("toast").textContent = ""; }, 2400);
  }
  function storageWarning(message) {
    $("storage-warning").dataset.message = message;
    $("storage-warning").textContent = t(message);
    $("storage-warning").hidden = false;
  }
  function clearSharedLink() {
    if (RosterShare.matches(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  }
  function saveRoster() {
    const saved = Roster.portable(raw, roster);
    saved.updated = Date.now();
    try {
      localStorage.setItem(prefix + saved.id, JSON.stringify(saved));
    } catch {
      storageWarning("Не удалось сохранить ростер в этом браузере. Скачайте JSON в меню «Экспорт».");
      return;
    }
    library.set(saved.id, saved);
    raw.updated = saved.updated;
    hasEdits = false;
    $("save-roster").disabled = true;
    try { localStorage.setItem(activeKey, saved.id); } catch { /* The roster itself is already saved. */ }
    clearSharedLink();
    notice(t("Ростер сохранён в «Мои ростеры»"));
  }
  function readRecords(keyPrefix) {
    const records = new Map();
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(keyPrefix)) continue;
      try {
        const item = JSON.parse(localStorage.getItem(key));
        Roster.decode(item);
        if (item.id === key.slice(keyPrefix.length)) records.set(item.id, item);
      } catch { storageWarning("Не удалось прочитать один из сохранённых ростеров. Его запись сохранена в браузере."); }
    }
    return records;
  }
  function importOldLibrary() {
    if (localStorage.getItem(migratedKey)) return;
    for (const item of readRecords(oldPrefix).values()) {
      // Older tabs saved this untouched starter whenever the last roster disappeared.
      if (item.army === defaultSlug && item.title === "Новый ростер" &&
          item.budget === 3000 && item.entries.length === 0) continue;
      library.set(item.id, item);
    }
    for (const [id, item] of library) {
      if (localStorage.getItem(prefix + id) === null)
        localStorage.setItem(prefix + id, JSON.stringify(item));
    }
    const last = localStorage.getItem("netea.workshop.v1.active");
    if (!localStorage.getItem(activeKey) && library.has(last)) localStorage.setItem(activeKey, last);
    localStorage.setItem(migratedKey, "1");
  }
  async function readLibrary() {
    let active;
    try {
      if (!localStorage.getItem(migratedKey)) {
        if (navigator.locks) await navigator.locks.request(migratedKey, importOldLibrary);
        else importOldLibrary();
      }
      library.clear();
    } catch { storageWarning("Не удалось перенести все сохранения. Для резервной копии используйте экспорт JSON."); }
    try {
      for (const [id, item] of readRecords(prefix)) library.set(id, item);
      active = localStorage.getItem(activeKey);
    } catch { storageWarning("Не удалось прочитать сохранения в этом браузере."); }
    return library.get(active) || [...library.values()].sort((a,b) => b.updated - a.updated)[0];
  }
  function switchTo(next, fromLink = false) {
    raw = structuredClone(next);
    hasEdits = false;
    search = "";
    sectionFilter = "";
    $("form-search").value = "";
    if (!fromLink) clearSharedLink();
    close();
    renderAll();
  }
  const pickerKey = "netea.workshop.armyPicker";
  let picker = {query:"", top:0};
  try {
    const saved = JSON.parse(sessionStorage.getItem(pickerKey));
    if (typeof saved?.query === "string" && Number.isFinite(saved.top)) picker = saved;
  } catch { /* The picker also works without browser storage. */ }
  function rememberPicker() {
    if (modal !== "armies" && modal !== "new") return;
    picker = {query:$("army-search").value, top:dialog.scrollTop};
    try { sessionStorage.setItem(pickerKey, JSON.stringify(picker)); } catch {}
  }
  function close() {
    rememberPicker();
    if (dialog.open) dialog.close();
    modal = "";
    editing = "";
  }
  function open(type, title, html) {
    rememberPicker();
    modal = type;
    $("dialog-title").textContent = title;
    $("dialog-body").innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function faction(info) {
    const [family, list] = info.title.split(" – ");
    return {group: list ? family : "NetEA Tournament Pack", name: list || family};
  }
  function bannerFile(slug) {
    return existingBanner[slug] || "armies/" + slug + ".webp";
  }
  function armyPreview(slug) {
    return '<img class="army-preview" src="assets/previews/' + esc(bannerFile(slug)) +
      '" alt="" width="144" height="56" loading="lazy" decoding="async">';
  }
  function renderAll() {
    roster = Roster.decode(raw);
    const info = ARMY_INDEX[raw.army];
    const army = ARMIES.get(raw.army);
    const {group, name} = faction(info);
    const banner = document.querySelector(".banner");
    banner.style.setProperty("--banner-image", 'url("assets/' + bannerFile(raw.army) + '")');
    banner.classList.toggle("faction-art", raw.army !== defaultSlug);
    banner.classList.toggle("long-title", name.length > 26);
    $("faction").textContent = [group, info.stage].filter(Boolean).join(" · ");
    $("army-name").textContent = name;
    $("army-source").href = info.url;
    $("edition").textContent = t("Редакция армейского листа · ") + (info.stage ? info.date : date(info.date));
    if (sectionFilter !== "" && !Roster.stageAllowed(army.sections[sectionFilter],roster)) sectionFilter = "";
    $("section-filter").innerHTML = '<option value="">' + t("Все разделы") + '</option>' + army.sections.map((s, i) =>
      Roster.stageAllowed(s,roster) ? '<option value="' + i + '">' + esc(s.name) + '</option>' : "").join("");
    $("section-filter").value = sectionFilter;
    renderCatalogue();
    renderSheet(roster);
  }
  function renderCatalogue() {
    const army = ARMIES.get(raw.army);
    const output = [];
    army.sections.forEach((section, si) => {
      if (!Roster.stageAllowed(section,roster)) return;
      if (sectionFilter !== "" && sectionFilter !== String(si)) return;
      const rows = [];
      section.forms.forEach((form, fi) => {
        if (form.hidden || !Roster.stageAllowed(form,roster)) return;
        if (search && !(form.name + " " + catalogueText(form.units)).toLocaleLowerCase().includes(search)) return;
        rows.push('<div class="form-row"><div class="form-copy"><div class="form-name">' + esc(form.name) +
          '</div><div class="units">' + esc(catalogueText(form.units)) + '</div></div><span class="form-points" title="' + t("Стоимость при добавлении с начальной комплектацией") + '">' +
          num(Roster.startingCost(form, section.name, raw.budget)) + ' <small>' + t("очк.") + '</small></span><button class="add" data-act="add" data-section="' + si +
          '" data-form="' + fi + '" aria-label="' + t("Добавить ") + esc(form.name) + '">+</button></div>');
      });
      if (!rows.length) return;
      output.push('<div class="catalog-group"><h3>' + esc(section.name) + (section.expansion ? " · " + esc(section.expansion) : "") + '</h3>' +
        (section.sourceUrl ? '<a href="' + esc(section.sourceUrl) + '" target="_blank" rel="noopener">' + t("Источник") + ' ↗</a>' : '') + '<span>' + rows.length + '</span></div>');
      if (section.note) output.push('<p class="group-note">' + esc(catalogueText(section.note)) + '</p>');
      output.push(...rows);
    });
    $("forms").innerHTML = output.join("") || '<div class="empty"><strong>' + t("Формации не найдены") + '</strong><p>' + t("Измените запрос или выберите другой раздел.") + '</p></div>';
  }
  function warningList(messages, expanded = false) {
    if (!messages.length) return "";
    return '<details class="warnings"' + (expanded ? " open" : "") + '><summary>' + t("Замечания к ростеру · ") +
      messages.length + '</summary><ul>' + messages.map(m => '<li>' + esc(m) + '</li>').join("") + '</ul></details>';
  }
  function renderSheet(decoded = Roster.decode(raw)) {
    roster = decoded;
    raw.enabledStages = [...roster.enabledStages];
    $("house-label").hidden = !roster.stages.length;
    $("house-label").innerHTML = badges(roster.stages);
    document.querySelector(".sheet-top h2").textContent = rosterName(raw);
    $("save-roster").disabled = library.has(raw.id) && !hasEdits;
    const remaining = raw.budget - roster.total;
    $("score").innerHTML = '<div class="score-card"><div class="score-number">' + num(roster.total) + ' <small>/ ' + point(raw.budget) +
      '</small></div><div class="meter' + (remaining < 0 ? ' over' : '') + '"><i style="width:' +
      Math.max(0, Math.min(100, roster.total * 100 / raw.budget)) + '%"></i></div><div class="score-caption"><span>' + t("Формаций · ") +
      roster.activations.length + '</span><span>' + (remaining >= 0 ? t("Осталось ") : t("Сверх лимита ")) + point(Math.abs(remaining)) + '</span></div></div>';
    $("checks").innerHTML = roster.entries.length ? warningList(Roster.problems(roster)) +
      roster.reminders.map(s=>'<p class="subtle">'+esc(s)+'</p>').join("") : "";
    if (!roster.entries.length) {
      $("roster-list").innerHTML = '<div class="empty"><div class="empty-mark" aria-hidden="true"></div><strong>' + t("Ростер пока пуст") + '</strong><p>' + t("Выберите формацию в каталоге и нажмите «+».") + '</p></div>';
    } else {
      $("roster-list").innerHTML = roster.groups.map((copies, i) => {
        const entry = copies.at(-1);
        const edit = (copies.length > 1 ? t("Настроить одну копию ") : t("Настроить ")) + entry.name;
        const remove = (copies.length > 1 ? t("Удалить одну копию ") : t("Удалить формацию ")) + entry.name;
        return '<div class="roster-row"><span class="row-id">' + String(i+1).padStart(2,"0") +
          '</span><button class="entry-main" data-act="edit" data-id="' + esc(entry.id) + '" title="' + esc(edit) + '"><span class="form-name">' +
          esc(Roster.groupName(copies)) + '</span> ' + badges(entry.extraStages) + '<div class="units">' + esc(Roster.composition(entry, roster)) + '</div></button><span class="form-points" title="' +
          copies.length + ' × ' + point(entry.total) + '">' + num(entry.total * copies.length) + '</span><button class="icon" data-act="edit" data-id="' + esc(entry.id) +
          '" aria-label="' + esc(edit) + '" title="' + esc(edit) + '">⋯</button><button type="button" class="icon danger" data-act="remove" data-id="' +
          esc(entry.id) + '" data-parent-option="' + (entry.parentOption ?? "") + '" aria-label="' + esc(remove) + '" title="' + esc(remove) + '">×</button></div>';
      }).join("") + (roster.pool ? '<p class="group-note">'+esc(roster.pool)+'</p>' : "");
    }
    const memo = $("reference-body");
    if (memo) {
      if (typeof RosterReference !== "undefined" && typeof REFERENCE_DATA !== "undefined" && referenceResolvers.has(roster.army)) {
        RosterReference.render(memo, roster, esc);
      } else {
        memo.textContent = t("Не удалось загрузить памятку. Обновите страницу или распакуйте архив целиком.");
      }
    }
  }
  function draftChanged() { hasEdits = true; renderSheet(); }
  function stageHint(locked) {
    return locked ? t("Категории выбранного листа и добавленных юнитов всегда включены.") :
      t("Откроются только те дополнения, которые разрешены для выбранной армии.");
  }
  function stageControls(current) {
    const locked = current?.stages || [];
    const checked = current?.enabledStages || [];
    const controls = Roster.stageNames.map((stage,i) => {
      const id = (current ? "settings-" : "new-") + stage.toLowerCase();
      return '<label class="stage-choice category-' + (i+1) + '"><input type="checkbox" name="stage" id="' + id + '" value="' +
        stage + '"' + (checked.includes(stage) ? ' checked' : '') + (locked.includes(stage) ? ' disabled' : '') + '>' + stage + '</label>';
    });
    return '<fieldset class="stage-controls"><legend>' + t("Дополнительные формации и улучшения") +
      '</legend><div>' + controls.join("") + '</div><p class="subtle" id="stage-hint" aria-live="polite">' + stageHint(locked.length) + '</p></fieldset>';
  }
  function selectedStages() {
    return [...dialog.querySelectorAll('input[name="stage"]:checked')].map(input=>input.value);
  }
  function updateStageHint() {
    const sections = ARMIES.get(raw.army).sections;
    const unused = selectedStages().filter(stage => {
      const match = item => !item.hidden && Roster.stageOf(item) === stage;
      return !roster.stages.includes(stage) &&
        !sections.some(s=>match(s) || s.forms.some(f=>!f.hidden && (match(f) || Roster.options(f).some(match))));
    });
    $("stage-hint").textContent = unused.length ? t("Для этого листа нет дополнений из ") + unused.join(", ") + "." :
      stageHint(roster.stages.length);
  }
  function armies(newRoster = false) {
    open(newRoster ? "new" : "armies", newRoster ? t("Армия нового ростера") : t("Выбор армии"),
      '<label class="search"><i aria-hidden="true"></i><input id="army-search" type="search" aria-label="' + t("Найти армию") + '" placeholder="' + t("Найти армию…") + '"></label>' +
      stageControls() + '<div id="army-options"></div>');
    $("army-search").value = picker.query;
    filterArmies(picker.query);
    dialog.scrollTop = picker.top;
    const top = dialog.querySelector(".dialog-head").getBoundingClientRect().bottom;
    const firstVisible = [...dialog.querySelectorAll(".army-choice")].find(row => row.getBoundingClientRect().top >= top);
    (dialog.scrollTop && firstVisible ? firstVisible : $("army-search")).focus({preventScroll:true});
  }
  function filterArmies(value) {
    let last = "";
    const html = [];
    const order = info => info.stage ? categories.indexOf(info.stage) : 0;
    const searchable = text => text.normalize("NFD").toLowerCase().replace(/[\u0300-\u036f'’‘´]/g,"");
    const query = searchable(value.trim());
    let active = -1;
    for (const [slug, info] of Object.entries(ARMY_INDEX).sort((a,b) => order(a[1]) - order(b[1]) ||
      (order(a[1]) ? a[1].title.localeCompare(b[1].title,"en") : 0))) {
      const category = order(info);
      if (!searchable(info.title+" "+categories[category]+" "+(info.aliases || "")+" "+(info.menuEdition || "")).includes(query)) continue;
      if (active !== category) {
        html.push('<h3 class="category-heading category-'+category+'">' + esc(categories[category]) + '</h3>');
        active = category;
        last = "";
      }
      const {group, name} = faction(info);
      if (group !== last && group !== categories[category]) html.push('<h3 class="group-head">' + esc(group) + '</h3>');
      last = group;
      html.push('<button class="army-choice' + (slug === raw.army ? ' current' : '') + '" data-act="choose" data-army="' +
        esc(slug) + '"' + (slug === raw.army ? ' aria-current="true"' : '') + '><span>' + esc([name,info.menuEdition].filter(Boolean).join(" · ")) +
        '</span>' + armyPreview(slug) + '</button>');
    }
    $("army-options").innerHTML = html.join("") || '<p class="subtle">' + t("Армия не найдена.") + '</p>';
  }
  function showLibrary() {
    const rows = [...library.values()].sort((a,b) => b.updated - a.updated).map(item => {
      const result = Roster.decode(item);
      return '<div class="library-item"><button class="library-open" data-act="load" data-id="' + esc(item.id) +
        '"><span><strong>' + esc(rosterName(item)) + '</strong>' +
        (result.stages.length ? '<span class="stage-labels">' + badges(result.stages) + '</span>' : '') +
        '<span class="subtle">' + esc(ARMY_INDEX[item.army].title) + ' · ' +
        num(result.total) + ' / ' + point(item.budget) + '</span></span>' + armyPreview(item.army) +
        '</button><button class="text-btn danger" data-act="remove-roster" data-id="' +
        esc(item.id) + '">' + t("Удалить") + '</button></div>';
    });
    open("library", t("Мои ростеры"), '<p class="dialog-intro subtle">' +
      (rows.length ? t("Здесь хранятся ростеры, сохранённые в этом браузере.") : t("Список пока пуст. Чтобы добавить ростер, нажмите «Сохранить» рядом с его названием.")) + '</p>' +
      rows.join("") + '<div class="dialog-actions">' + linkBtn("new",t("Новый ростер"),"primary") + linkBtn("import",t("Импорт JSON")) + '</div>');
  }
  function settings() {
    open("settings",t("Настройки ростера"), '<form id="settings-form"><label class="field">' + t("Название ростера") + '<input id="roster-title" maxlength="200" placeholder="' + t("Новый ростер") + '" value="' +
      esc(raw.title) + '"></label><label class="field">' + t("Лимит очков") + '<input type="number" min="1" step="1" id="budget" required value="' +
      raw.budget + '"></label>' +
      stageControls(roster) +
      '<button class="primary">' + t("Применить") + '</button></form>');
    updateStageHint();
  }
  function editor(id, keep = false) {
    const e = roster.entries.find(entry => entry.id === id);
    if (!e) { close(); return; }
    const oldScroll = dialog.scrollTop;
    const focused = document.activeElement?.dataset;
    const opts = Roster.options(e.form);
    const mounts = new Map();
    opts.forEach((opt,i) => {
      if (!opt.mountChoice || opt.hidden || !Roster.stageAllowed(opt,roster)) return;
      if (!mounts.has(opt.group)) mounts.set(opt.group, []);
      mounts.get(opt.group).push(i);
    });
    const rows = opts.map((opt, i) => {
      if (opt.hidden || !Roster.stageAllowed(opt,roster)) return "";
      if (opt.conditional && !opt.mountChoice && !e.counts[i] && !Roster.maximum(opt,e,roster)) return "";
      if (opt.mountChoice) {
        const indices = mounts.get(opt.group);
        const selected = indices.filter(j => e.counts[j] > 0);
        // Keep individual controls for repairing malformed imports with multiple selections.
        if (selected.length <= 1 && selected.every(j=>e.counts[j] === 1)) {
          if (indices[0] !== i) return "";
          const choices = indices.filter(j => e.counts[j] || Roster.maximum(opts[j],e,roster)>0).map(j => {
            const x = opts[j], w = x.weapon;
            const label = w ? w.name + " · " + w.category : x.label + (x.cost ? " · " + signed(x.cost) : "");
            return '<option value="' + j + '"' + (e.counts[j] ? ' selected' : '') + '>' + esc(label) + '</option>';
          });
          if (!choices.length) return "";
          const empty = '<option value=""' + (selected.length ? '' : ' selected') + '>—</option>';
          return '<label class="edit-row mount-select"><span class="form-name">' + esc(opt.group) +
            '</span><select data-act="mount" data-opt="' + i + '" data-selected="' + (selected[0] ?? '') +
            '">' + empty + choices.join("") + '</select></label>';
        }
      }
      const qty = e.counts[i], step = opt.step || 1, min = opt.min || 0, max = Roster.maximum(opt, e, roster);
      const name = esc(catalogueText(opt.label || opt.name));
      const curCost = Roster.optionCost(opt, qty, e, roster);
      const label = opt.price ? (qty ? signed(curCost) + t(" за ") + qty : signed(Roster.optionCost(opt, step, e, roster)) + t(" за ") + step) :
        opt.cost ? signed(opt.cost) + (max > 1 ? t(" / шт.") : "") : t("Без доплаты");
      const facts = [label, Roster.stageOf(opt), catalogueText(opt.group || ""), catalogueText(opt.note || "")].filter(Boolean).map(esc).join(" · ");
      return '<div class="edit-row"><div><div class="form-name">' + name + '</div><div class="subtle">' + facts +
        '</div></div><div class="qty"><button data-act="minus" data-opt="' + i + '" aria-label="' + t("Убрать ") + name + '"' +
        (qty <= min ? ' disabled' : '') + '>−</button><input class="amount-input" type="number" step="' + step + '" min="' + min +
        '" data-opt="' + i + '" data-act="amount" aria-label="' + t("Количество ") + name + '" value="' + qty +
        '"><button data-act="plus" data-opt="' + i + '" aria-label="' + t("Добавить ") + name + '"' +
        (qty + step > max ? ' disabled' : '') + '>+</button></div></div>';
    }).join("");
    const body = '<p class="dialog-intro">' + esc(Roster.composition(e, roster)) + '</p><p class="subtle">' + t("Базовая стоимость · ") + point(e.form.cost) + '</p>' +
      (e.form.note ? '<p class="subtle">' + esc(catalogueText(e.form.note)) + '</p>' : '') + warningList(e.messages, true) +
      (opts.length ? '<h3 class="group-head">' + t("Состав и улучшения") + '</h3>' + rows : '') +
      '<details class="formation-notes"><summary>'+t("Имя и описание формации")+'</summary>'+
      '<label class="field">'+t("Название формации")+'<input data-entry-field="customName" maxlength="120" value="'+esc(e.customName || "")+'"></label>'+
      '<label class="field">'+t("Описание формации")+'<textarea data-entry-field="description" maxlength="1200">'+esc(e.description || "")+'</textarea></label></details>'+
      '<div class="details-foot"><strong>' + t("Стоимость · ") + point(e.total) + '</strong>' + linkBtn("close",t("Готово"),"primary") +
      '</div><div class="dialog-actions">' + linkBtn("duplicate",t("Дублировать формацию")) + linkBtn("remove",t("Убрать из ростера"),"text-btn danger") + '</div>';
    editing = id;
    open("editor", e.name, body);
    if (keep) {
      dialog.scrollTop = oldScroll;
      if (focused?.opt !== undefined && ["minus","plus","amount","mount"].includes(focused.act)) {
        dialog.querySelector('[data-act="' + focused.act + '"][data-opt="' + Number(focused.opt) + '"]')?.focus({preventScroll:true});
      }
    }
  }
  function setQty(index, val) {
    const e = roster.entries.find(entry => entry.id === editing);
    const opts = Roster.options(e.form), opt = opts[index];
    const min = opt.min || 0, max = Math.max(min, Roster.maximum(opt, e, roster)), step = opt.step || 1;
    if (!Number.isSafeInteger(val) || val < min || (val - min) % step !== 0 || (val > max && val >= e.counts[index])) {
      editor(editing, true); return;
    }
    const counts = e.counts.slice();
    counts[index] = val;
    if (val === 1 && opt.group && (opt.groupMax ?? 1) === 1) {
      opts.forEach((other, j) => { if (j !== index && other.group === opt.group) counts[j] = 0; });
    }
    // Clear dependent choices only when the corresponding model has disappeared.
    // Saved/imported data stays untouched until the user edits this formation.
    const next={...e,counts};
    opts.forEach((x,i)=>{
      if (counts[i] && x.configuration && x.conditional && x.limit && !x.limit(next,roster) && x.limit(e,roster)) counts[i]=0;
    });
    raw.entries.find(item => item.id === editing).choices = opts.map((o,i) => [o.name, counts[i], i]);
    draftChanged(); editor(editing, true);
  }
  function exportPanel() {
    const shareable = /^https?:$/.test(location.protocol) && !["127.0.0.1","localhost","[::1]"].includes(location.hostname);
    const select=(key,label,values,current)=>'<label class="field">'+t(label)+'<select data-report="'+key+'">'+
      Object.entries(values).map(([v,name])=>'<option value="'+v+'"'+(v===current?' selected':'')+'>'+t(name)+'</option>').join("")+'</select></label>';
    open("export", t("Экспорт ростера"),select("format","Формат",{html:"HTML",txt:"Обычный текст",md:"Markdown",bbcode:"BBCode"},reportFormat)+
      '<details class="report-settings"><summary>'+t("Настройки документа")+'</summary><div class="report-grid">'+
      Object.entries(reportFields).map(([key,[label,values]])=>select(key,label,values,reportOptions[key])).join("")+'</div>'+
      [["references","Ссылки на источники"],["indent","Отступы"]].map(([key,label])=>'<label class="house-check"><input type="checkbox" data-report="'+key+'"'+
        (reportOptions[key]?' checked':'')+'>'+t(label)+'</label>').join("")+'</details>'+
      '<div id="report-preview" class="report-preview" role="region" aria-label="'+t("Предпросмотр")+'"></div>'+
      '<textarea readonly class="export-copy" id="export-text" aria-label="'+t("Текст ростера")+'"></textarea>'+
      '<div class="dialog-actions">'+linkBtn("report-download",t("Скачать документ"),"primary")+linkBtn("pdf",t("Скачать PDF"))+
      linkBtn("report-print",t("Печать"))+linkBtn("copy",t("Копировать текст"))+'</div>'+
      '<div class="dialog-actions">'+linkBtn("json",t("Скачать JSON"))+(shareable?linkBtn("share",t("Ссылка на ростер")):"")+'</div>');
    renderReportPreview();
  }
  function renderReportPreview() {
    const blocks=RosterReport.build(raw,roster,reportOptions);
    const formatted=reportFormat==="html";
    $("report-preview").hidden=!formatted;
    $("report-preview").innerHTML=formatted ? RosterReport.html(blocks,reportOptions) : "";
    $("export-text").hidden=formatted;
    $("export-text").value=RosterReport.text(blocks,reportOptions,reportFormat);
    dialog.querySelector('[data-act="report-download"]').textContent=t("Скачать")+" "+({html:"HTML",md:"Markdown",txt:"TXT",bbcode:"BBCode"}[reportFormat]);
  }
  function shareUrl() {
    const url = new URL(location.href);
    url.pathname=url.pathname.replace(/\/index\.html$/,"/");
    url.search="";
    url.hash=RosterShare.encode(raw,roster);
    return url.href;
  }
  function readShared() {
    if (!RosterShare.matches(location.hash)) return;
    try {
      const item = RosterShare.decode(location.hash);
      item.id = Roster.uuid();
      for (const entry of item.entries) entry.id = Roster.uuid();
      Roster.decode(item);
      switchTo(item, true);
      notice(t("Ростер из ссылки открыт"));
    } catch { storageWarning("Не удалось прочитать ссылку на ростер. Попробуйте импортировать файл JSON."); }
  }
  function download(blob,ext,name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = (name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,"_") || "NetEA") + "." + ext;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function printRoster() {
    if (roster && $("missions-view").hidden) $("printout").innerHTML=RosterReport.html(RosterReport.build(raw,roster,reportOptions),reportOptions);
  }

  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-act]");
    if (!button || !raw) return;
    const {act, id, opt} = button.dataset;
    if (act === "close") close();
    if (act === "builder" || act === "missions") { close(); navigate(act); }
    if (act === "armies" || act === "new") armies(act === "new");
    if (act === "library") showLibrary();
    if (act === "toggle-roster") {
      const content = $("roster-content");
      content.hidden = !content.hidden;
      button.setAttribute("aria-expanded", String(!content.hidden));
      button.textContent = content.hidden ? t("Развернуть") : t("Свернуть");
    }
    if (act === "save") saveRoster();
    if (act === "load") { navigate("builder"); switchTo(library.get(id)); }
    if (act === "choose") {
      navigate("builder");
      const slug = button.dataset.army;
      const selected = selectedStages();
      if (modal !== "new" && slug === raw.army) close();
      else {
        const saved = modal !== "new" && [...library.values()].filter(x => x.army === slug).sort((a,b) => b.updated - a.updated)[0];
        switchTo(saved || Roster.create(slug));
      }
      // Choosing a saved list must not clear its existing preferences.
      if (selected.some(stage=>!roster.enabledStages.includes(stage))) {
        raw.enabledStages = [...new Set([...roster.enabledStages,...selected])];
        hasEdits = true;
        renderAll();
      }
    }
    if (act === "add") {
      const section = ARMIES.get(raw.army).sections[Number(button.dataset.section)], form = section.forms[Number(button.dataset.form)];
      const item = Roster.add(raw, section.name, form);
      draftChanged();
      if (Roster.options(form).length) editor(item.id);
      else notice(t("Добавлено · ") + form.name);
    }
    if (act === "edit") editor(id);
    if (act === "settings") settings();
    if (act === "plus" || act === "minus") {
      const e = roster.entries.find(item => item.id === editing), index = Number(opt);
      const step = Roster.options(e.form)[index].step || 1;
      setQty(index, e.counts[index] + (act === "plus" ? step : -step));
    }
    if (act === "duplicate") {
      const item = structuredClone(raw.entries.find(item => item.id === editing));
      item.id = Roster.uuid(); raw.entries.push(item);
      draftChanged(); close(); notice(t("Формация продублирована"));
    }
    if (act === "remove") {
      const index = raw.entries.findIndex(item => item.id === (id ?? editing));
      if (index < 0) return;
      const row = roster.groups.findIndex(copies => copies.some(entry => entry.id === raw.entries[index].id));
      if (button.dataset.parentOption) {
        const parent = roster.entries[index], option = Number(button.dataset.parentOption);
        raw.entries[index].choices = Roster.options(parent.form).map((o,i)=>[o.name,i===option ? 0 : parent.counts[i],i]);
      } else raw.entries.splice(index, 1);
      draftChanged(); close();
      const buttons = $("roster-list").querySelectorAll('.icon[data-act="remove"]');
      (buttons[row] || buttons[row - 1] || $("save-roster")).focus({preventScroll:true});
    }
    if (act === "remove-roster") {
      open("confirm",t("Удалить ростер?"), '<p>' + esc(rosterName(library.get(id))) + t(" будет удалён из этого браузера.") + '</p><div class="dialog-actions">' +
        linkBtn("library",t("Отмена")) + '<button class="secondary danger" data-act="confirmed" data-id="' + esc(id) + '">' + t("Удалить ростер") + '</button></div>');
    }
    if (act === "confirmed") {
      try {
        if (!localStorage.getItem(migratedKey)) localStorage.removeItem(oldPrefix + id);
        localStorage.removeItem(prefix + id);
        if (localStorage.getItem(activeKey) === id) localStorage.removeItem(activeKey);
      }
      catch { storageWarning("Не удалось удалить сохранение из хранилища браузера."); close(); return; }
      library.delete(id);
      if (raw.id === id) switchTo(library.values().next().value || Roster.create(defaultSlug));
      showLibrary();
    }
    if (act === "export" || act === "print") exportPanel();
    if (act === "json") download(new Blob([JSON.stringify(Roster.portable(raw,roster),null,2)],{type:"application/json"}),"json",rosterName(raw));
    if (act === "report-download" || act === "pdf") {
      const blocks=RosterReport.build(raw,roster,reportOptions), name=rosterName(raw);
      if (act==="pdf") {
        button.disabled=true;
        try { download(await RosterReport.pdf(blocks,reportOptions),"pdf",name); }
        catch { notice(t("Не удалось создать PDF. Можно сохранить его через «Печать».")); }
        finally { button.disabled=false; }
      } else {
        const html=reportFormat==="html";
        const body=html ? RosterReport.documentHtml(blocks,reportOptions) : $("export-text").value;
        download(new Blob([body],{type:html?"text/html;charset=utf-8":"text/plain;charset=utf-8"}),reportFormat==="bbcode"?"txt":reportFormat,name);
      }
    }
    if (act === "share") {
      let url;
      try { url=shareUrl(); }
      catch (error) { notice(error.message); return; }
      open("share",t("Ссылка на ростер"),'<p class="subtle">' + t("Игрок с доступом к сайту откроет копию текущего состава.") + '</p><textarea id="share-url" class="export-copy" aria-label="' + t("Ссылка на ростер") + '" readonly></textarea>' +
        '<div class="dialog-actions">' + linkBtn("copy-link",t("Копировать ссылку"),"primary") + '</div>');
      $("share-url").value = url;
      $("share-url").select();
    }
    if (act === "copy-link") {
      try { await navigator.clipboard.writeText($("share-url").value); notice(t("Ссылка скопирована")); }
      catch { $("share-url").focus(); $("share-url").select(); document.execCommand("copy"); }
    }
    if (act === "copy") {
      try { await navigator.clipboard.writeText($("export-text").value); notice(t("Ростер скопирован")); }
      catch { const el=$("export-text"); el.hidden=false; el.focus(); el.select(); document.execCommand("copy"); el.hidden=reportFormat==="html"; }
    }
    if (act === "import") { $("import-file").value = ""; $("import-file").click(); }
    if (act === "report-print") { window.print(); }
  });
  document.addEventListener("input", e => {
    if (e.target.dataset.entryField && editing) {
      const item=raw.entries.find(entry=>entry.id===editing);
      if (item) { item[e.target.dataset.entryField]=e.target.value; draftChanged(); }
    }
    if (e.target.id === "army-search") filterArmies(e.target.value);
    if (e.target.id === "form-search") { search = e.target.value.trim().toLowerCase(); renderCatalogue(); }
  });
  document.addEventListener("change", async e => {
    if (modal === "settings" && e.target.name === "stage") updateStageHint();
    if (e.target.dataset.report) {
      const key=e.target.dataset.report;
      if (key==="format") reportFormat=e.target.value;
      else {
        reportOptions[key]=e.target.type==="checkbox"?e.target.checked:e.target.value;
        try { localStorage.setItem(reportKey,JSON.stringify(reportOptions)); } catch {}
      }
      renderReportPreview();
    }
    if (e.target.id === "section-filter") { sectionFilter = e.target.value; renderCatalogue(); }
    if (e.target.dataset.act === "mount") {
      if (e.target.value !== "") setQty(Number(e.target.value), 1);
      else if (e.target.dataset.selected !== "") setQty(Number(e.target.dataset.selected), 0);
    }
    if (e.target.dataset.act === "amount") setQty(Number(e.target.dataset.opt), e.target.valueAsNumber);
    if (e.target.id === "import-file" && e.target.files[0]) {
      try {
        const file = e.target.files[0];
        if (file.size > 8 * 1024 * 1024) throw new Error(t("Файл превышает 8 МБ."));
        const item = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
        Roster.decode(item);
        navigate("builder"); item.id = Roster.uuid(); switchTo(item); notice(t("Ростер импортирован"));
      } catch (error) {
        open("error",t("Импорт не удался"), '<p>' + esc(error.message) + '</p>' + linkBtn("library",t("К ростерам")));
      }
    }
  });
  document.addEventListener("submit", e => {
    if (e.target.id !== "settings-form") return;
    e.preventDefault();
    const budget = $("budget").valueAsNumber, title = $("roster-title").value.trim();
    if (!Number.isSafeInteger(budget) || budget <= 0) return;
    raw.title = title; raw.budget = budget;
    raw.enabledStages = selectedStages();
    if (raw.revision !== ARMY_INDEX[raw.army].date) raw.revision = ARMY_INDEX[raw.army].date;
    hasEdits = true; renderAll(); close();
  });
  dialog.addEventListener("click", e => { if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  }});
  dialog.addEventListener("cancel", () => { rememberPicker(); modal = ""; editing = ""; });
  window.addEventListener("beforeprint", printRoster);
  window.addEventListener("storage", e => {
    if (!raw || !e.key?.startsWith(prefix)) return;
    const id = e.key.slice(prefix.length);
    const wasLibrary = modal === "library";
    let value;
    try { value = localStorage.getItem(e.key); } catch { return; }
    if (value === null) {
      library.delete(id);
      if (id === raw.id && !hasEdits) {
        switchTo(library.values().next().value || Roster.create(defaultSlug));
      }
    } else {
      try {
        const newer = JSON.parse(value);
        if (newer.id !== id) return;
        Roster.decode(newer); library.set(id, newer);
        if (id === raw.id && !hasEdits) { raw = structuredClone(newer); renderAll(); if (modal === "editor") editor(editing,true); }
      } catch { return; }
    }
    if (wasLibrary) showLibrary();
  });
  const missing = Object.keys(ARMY_INDEX).filter(slug => !ARMIES.has(slug));
  if (missing.length) {
    storageWarning("Каталог загрузился не полностью. Распакуйте все файлы конструктора в одну папку.");
    return;
  }
  // An older cached index can still load this script through its original URL.
  if (!$("save-roster")) {
    const save = document.createElement("button");
    save.type = "button";
    save.className = "primary";
    save.id = "save-roster";
    save.dataset.act = "save";
    save.textContent = t("Сохранить");
    document.querySelector('[data-act="settings"]').after(save);
  }
  if ($("reference") && window.matchMedia("(max-width:720px)").matches) $("reference").open = false;
  readLibrary().then(saved => {
    raw = structuredClone(saved || Roster.create(defaultSlug));
    renderAll();
    readShared();
    window.addEventListener("hashchange", readShared);
  });
})();
