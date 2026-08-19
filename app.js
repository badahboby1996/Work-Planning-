(() => {
  "use strict";

  const content = window.HUSTLE_CONTENT;
  const root = document.getElementById("app");
  if (!root || !content) return;

  const STORAGE_KEY = "hustle-content-studio-v1";
  const statusMap = {
    planned: { label: "Планирано", color: "#b5afa6" },
    filming: { label: "За снимане", color: "#ffb547" },
    editing: { label: "За монтаж", color: "#5b8def" },
    published: { label: "Публикувано", color: "#43b99c" },
  };
  const accents = ["#5b8def", "#ff6b55", "#43b99c", "#9b7de5", "#f18aac", "#ff9f43"];
  const ui = { tab: "today", filter: "all", search: "", selectedId: null, sheetMode: "brief", insightsWindow: "24h" };
  let toastTimer;

  const emptyState = () => ({ version: 1, items: {} });
  const loadState = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return parsed && parsed.version === 1 && parsed.items ? parsed : emptyState();
    } catch {
      return emptyState();
    }
  };
  let state = loadState();

  const itemState = (id) => {
    if (!state.items[id]) state.items[id] = { status: "planned", shots: {}, insights: { "24h": {}, "7d": {} }, notes: "", publishedAt: "" };
    if (!state.items[id].insights) state.items[id].insights = { "24h": {}, "7d": {} };
    if (!state.items[id].insights["24h"]) state.items[id].insights["24h"] = {};
    if (!state.items[id].insights["7d"]) state.items[id].insights["7d"] = {};
    if (!state.items[id].shots) state.items[id].shots = {};
    return state.items[id];
  };
  const saveState = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const esc = (value = "") => String(value).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));
  const num = (value) => Number(value || 0);
  const compact = (value) => new Intl.NumberFormat("bg-BG", { notation: Number(value) >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(Number(value || 0));
  const percent = (value) => `${Number(value || 0).toFixed(1)}%`;
  const parseDate = (value) => {
    const [day, month, year] = value.split(".").map(Number);
    return new Date(year, month - 1, day, 12);
  };
  const isoLocal = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const dateLabel = (value) => parseDate(value).toLocaleDateString("bg-BG", { weekday: "short", day: "numeric", month: "long" });
  const accentFor = (item) => accents[(item.n + (item.kind === "post" ? 2 : 0)) % accents.length];
  const getItem = (id) => content.items.find((item) => item.id === id);

  function icon(name) {
    const paths = {
      home: '<path d="M3 10.8 12 3l9 7.8v9.7a.5.5 0 0 1-.5.5H15v-7H9v7H3.5a.5.5 0 0 1-.5-.5z"/>',
      calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18"/>',
      chart: '<path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/>',
      more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
      arrow: '<path d="m9 18 6-6-6-6"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      spark: '<path d="m13 2-2 7H5l5 4-2 9 10-12h-6z"/>',
      hook: '<path d="M18 8a6 6 0 1 0-6 6h3a4 4 0 0 0 4-4V5"/><path d="m16 6 3-3 3 3"/>',
      camera: '<path d="M5 7h3l1.5-2h5L16 7h3a2 2 0 0 1 2 2v9H3V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/>',
      script: '<path d="M6 3h9l3 3v15H6z"/><path d="M14 3v4h4M9 11h6m-6 4h6"/>',
      check: '<path d="m4 12 5 5L20 6"/>',
      text: '<path d="M4 6V4h16v2M12 4v16m-4 0h8"/>',
      copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
      insight: '<path d="M4 19V9m5 10V5m5 14v-7m5 7V3"/>',
      shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
      download: '<path d="M12 3v12m-4-4 4 4 4-4M4 20h16"/>',
      upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 20h16"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
      book: '<path d="M4 5a3 3 0 0 1 3-2h5v17H7a3 3 0 0 0-3 2zm16 0a3 3 0 0 0-3-2h-5v17h5a3 3 0 0 1 3 2z"/>',
    };
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.info}</svg>`;
  }

  function toast(message) {
    let node = document.querySelector(".toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "toast";
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove("show"), 2200);
  }

  function nextContent() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return content.items.find((item) => itemState(item.id).status !== "published" && parseDate(item.date) >= today)
      || content.items.find((item) => itemState(item.id).status !== "published")
      || content.items[content.items.length - 1];
  }

  function nav() {
    const items = [
      ["today", "home", "Днес"], ["plan", "calendar", "План"], ["analysis", "chart", "Анализ"], ["more", "more", "Още"],
    ];
    return `<nav class="bottom-nav" aria-label="Основна навигация"><div class="bottom-nav-inner">${items.map(([id, iconName, label]) => `<button class="nav-item ${ui.tab === id ? "active" : ""}" data-action="nav" data-tab="${id}" aria-current="${ui.tab === id ? "page" : "false"}">${icon(iconName)}<span>${label}</span></button>`).join("")}</div></nav>`;
  }

  function topbar(title, eyebrow = "HUSTLE · 180 ДНИ", action = "more") {
    return `<header class="topbar"><div class="brand"><div class="brand-mark" aria-hidden="true">H</div><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1></div></div><button class="icon-btn" data-action="nav" data-tab="${action}" aria-label="Още опции">${icon("more")}</button></header>`;
  }

  function itemCard(item) {
    const saved = itemState(item.id);
    const status = statusMap[saved.status] || statusMap.planned;
    const accent = accentFor(item);
    const preview = item.kind === "reel" ? item.hook : (item.slides?.[0] || item.caption);
    return `<article class="content-card" data-action="open-item" data-id="${item.id}" style="--accent:${accent}">
      <div class="card-accent"></div><div class="card-body">
        <div class="card-top"><div class="badge-row"><span class="badge primary">${esc(item.kind === "reel" ? "REEL" : item.type.includes("Карусел") ? "КАРУСЕЛ" : "СНИМКА")}</span><span class="badge">${esc(item.day)}</span></div><span class="status-pill" style="--status-color:${status.color}">${status.label}</span></div>
        <h3>${esc(item.title)}</h3><p class="hook-preview">${esc(preview)}</p>
        <div class="card-foot"><span>${esc(dateLabel(item.date))}${item.time ? ` · ${esc(item.time)}` : ""}</span><span class="arrow">${icon("arrow")}</span></div>
      </div></article>`;
  }

  function renderToday() {
    const next = nextContent();
    const published = content.items.filter((item) => itemState(item.id).status === "published").length;
    const filming = content.items.filter((item) => ["filming", "editing"].includes(itemState(item.id).status)).length;
    const withInsights = content.items.filter((item) => num(itemState(item.id).insights?.["24h"]?.views) > 0).length;
    const progress = Math.round((published / content.items.length) * 100);
    const upcoming = content.items.filter((item) => item.id !== next.id && itemState(item.id).status !== "published").slice(0, 3);
    return `<section class="screen">${topbar("Content Studio")}
      <div class="today-layout">
        <section class="hero"><div class="hero-kicker"><span>30 ДНИ · ДЕН 50–79</span><span>${published}/${content.items.length} готови</span></div><h2>От обещания към действия.</h2><p>Планът, снимачните brief-ове и резултатите от всяка публикация са на едно място.</p><div class="hero-progress"><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div><div class="progress-labels"><span>Старт</span><span>${progress}% изпълнено</span></div></div></section>
        <div><div class="section-head"><div><h2>Следващото съдържание</h2><p>Отвори и снимай по brief-а</p></div></div>${itemCard(next)}</div>
        <div class="stats-grid"><div class="stat"><i class="dot" style="background:var(--mint)"></i><strong>${published}</strong><span>ПУБЛИКУВАНИ</span></div><div class="stat"><i class="dot" style="background:var(--blue)"></i><strong>${filming}</strong><span>В РАБОТА</span></div><div class="stat"><i class="dot" style="background:var(--coral)"></i><strong>${withInsights}</strong><span>С INSIGHTS</span></div></div>
      </div>
      <div class="section-head"><div><h2>Следващи в плана</h2><p>Подготви кадрите предварително</p></div><button class="text-btn" data-action="nav" data-tab="plan">Виж всички</button></div>
      <div class="content-list">${upcoming.map(itemCard).join("")}</div>
    </section>`;
  }

  function planMatches(item) {
    const saved = itemState(item.id);
    const q = ui.search.trim().toLocaleLowerCase("bg");
    const matchesSearch = !q || [item.title, item.hook, item.role, item.cover, item.caption, item.format, item.type, item.kind].filter(Boolean).join(" ").toLocaleLowerCase("bg").includes(q);
    const matchesFilter = ui.filter === "all" || ui.filter === item.kind || ui.filter === saved.status;
    return matchesSearch && matchesFilter;
  }

  function renderPlan() {
    const filtered = content.items.filter(planMatches);
    let lastMonth = "";
    const cards = filtered.map((item) => {
      const month = parseDate(item.date).toLocaleDateString("bg-BG", { month: "long", year: "numeric" });
      const heading = month !== lastMonth ? `<div class="date-group">${esc(month)}</div>` : "";
      lastMonth = month;
      return heading + itemCard(item);
    }).join("");
    const chips = [["all","Всички"],["reel","Reels"],["post","Постове"],["filming","За снимане"],["editing","За монтаж"],["published","Качени"]];
    return `<section class="screen">${topbar("Контент план", "19 АВГУСТ – 17 СЕПТЕМВРИ")}
      <div class="filters"><label class="search-box">${icon("search")}<input id="plan-search" type="search" value="${esc(ui.search)}" placeholder="Търси hook, тема или формат…" aria-label="Търсене в плана" />${ui.search ? `<button class="search-clear" type="button" data-action="clear-search" aria-label="Изчисти търсенето">${icon("close")}</button>` : ""}</label><div class="chips">${chips.map(([id,label]) => `<button class="chip ${ui.filter === id ? "active" : ""}" data-action="filter" data-filter="${id}">${label}</button>`).join("")}</div></div>
      <div class="content-list plan-list">${cards || '<div class="empty"><strong>Няма намерено съдържание</strong>Промени търсенето или филтъра.</div>'}</div>
    </section>`;
  }

  function bestInsight(saved) {
    return num(saved.insights?.["7d"]?.views) > 0 ? saved.insights["7d"] : saved.insights?.["24h"] || {};
  }

  function derived(insight) {
    const reach = num(insight.reach);
    const engagement = num(insight.likes) + num(insight.comments) + num(insight.shares) + num(insight.saves);
    return {
      engagementRate: reach ? (engagement / reach) * 100 : 0,
      shareRate: reach ? (num(insight.shares) / reach) * 100 : 0,
      followRate: reach ? (num(insight.followers) / reach) * 100 : 0,
    };
  }

  function renderAnalysis() {
    const measured = content.items.map((item) => ({ item, insight: bestInsight(itemState(item.id)) })).filter((row) => num(row.insight.views) > 0);
    const totals = measured.reduce((sum, row) => {
      Object.keys(sum).forEach((key) => { sum[key] += num(row.insight[key]); });
      return sum;
    }, { views: 0, reach: 0, shares: 0, saves: 0, followers: 0 });
    const ranking = measured.slice().sort((a,b) => num(b.insight.views) - num(a.insight.views)).slice(0, 7);
    const maxViews = Math.max(1, ...ranking.map((row) => num(row.insight.views)));
    const averageEngagement = measured.length ? measured.reduce((total,row) => total + derived(row.insight).engagementRate,0) / measured.length : 0;
    return `<section class="screen">${topbar("Анализ", "РЕЗУЛТАТИ ОТ INSIGHTS")}
      <section class="analysis-hero"><h2>${measured.length ? `${measured.length} измерени публикации` : "Тук ще видиш кое работи"}</h2><p>${measured.length ? "Използваме последните налични данни — 7 дни, а когато ги няма, 24 часа." : "След като качиш Reel, отбележи го като публикуван и въведи Insights след 24 часа и след 7 дни."}</p></section>
      <div class="metric-grid"><div class="metric-card"><strong>${compact(totals.views)}</strong><span>ОБЩО ГЛЕДАНИЯ</span></div><div class="metric-card"><strong>${compact(totals.reach)}</strong><span>ОБЩ REACH</span></div><div class="metric-card"><strong>${compact(totals.shares + totals.saves)}</strong><span>SHARES + SAVES</span></div><div class="metric-card"><strong>${percent(averageEngagement)}</strong><span>СР. ENGAGEMENT / REACH</span></div></div>
      <div class="section-head"><div><h2>Класация по гледания</h2><p>Последните налични Insights</p></div></div>
      ${ranking.length ? `<div class="ranking">${ranking.map((row,index) => `<div class="rank-row" data-action="open-item" data-id="${row.item.id}"><div class="rank-top"><strong>${index + 1}. ${esc(row.item.title)}</strong><span>${compact(row.insight.views)}</span></div><div class="rank-track"><div class="rank-fill" style="width:${Math.max(4,Math.round(num(row.insight.views)/maxViews*100))}%"></div></div></div>`).join("")}</div>` : '<div class="empty"><strong>Още няма въведени Insights</strong>Отвори публикувано съдържание и натисни „Добави Insights“.</div>'}
      <div class="section-head"><div><h2>Данни за следващия анализ</h2><p>Експортирай ги и ми ги изпрати</p></div></div>
      <div class="button-row"><button class="btn" data-action="export-json">${icon("download")} Експорт за анализ</button><button class="btn secondary" data-action="export-csv">CSV таблица</button></div>
    </section>`;
  }

  function renderMore() {
    return `<section class="screen">${topbar("Настройки", "ТВОЯТ HUSTLE АРХИВ", "today")}
      <div class="settings-grid">
        <section class="settings-card"><h3>Инсталиране на iPhone</h3><p>Отвори линка през Safari, натисни Share и избери „Add to Home Screen“. Приложението ще се отваря самостоятелно и ще пази данните на телефона.</p><div class="button-row"><button class="btn secondary" data-action="install-help">${icon("info")} Покажи стъпките</button></div></section>
        <section class="settings-card"><h3>Резервно копие</h3><p>Свали всички статуси, отметки и Insights. Запази файла, преди да сменяш телефон или да изчистваш Safari.</p><div class="button-row"><button class="btn" data-action="export-json">${icon("download")} Свали backup</button><label class="btn secondary" for="import-file">${icon("upload")} Върни backup</label><input class="file-input" id="import-file" type="file" accept="application/json" /></div></section>
        <section class="settings-card"><h3>Как се използва</h3><p>1. Отвори съдържанието. 2. Промени статуса. 3. Отмятай заснетите кадри. 4. След публикуване въведи Insights на 24 часа и 7 дни.</p></section>
        <section class="settings-card"><h3>Къде се пазят данните</h3><p>В тази версия те се пазят локално на устройството. Не напускат телефона ти. Затова backup файлът е важен при смяна или преинсталиране.</p></section>
        <section class="settings-card"><h3>Планът вътре</h3><p>20 Reels, 2 карусела и 2 фото поста за Ден 50–79. Всеки Reel включва hook, идея, сценарий, кадри, CTA, caption, Stories и условие за истинност.</p></section>
        <section class="settings-card"><h3>HUSTLE Content Studio</h3><p>Версия 1.0 · Направено за документалния сериал „180 дни от обещания към действия“.</p></section>
      </div>
    </section>`;
  }

  function detailSheet(item) {
    const saved = itemState(item.id);
    const accent = accentFor(item);
    const checklist = item.kind === "reel" ? item.shots : item.slides;
    const checklistTitle = item.kind === "reel" ? "Кадри за заснемане" : "Съдържание на поста";
    return `<div class="sheet-backdrop ${ui.selectedId ? "open" : ""}" data-action="close-sheet"></div><aside class="sheet ${ui.selectedId ? "open" : ""}" role="dialog" aria-modal="true" aria-label="${esc(item.title)}" style="--accent:${accent}"><div class="sheet-grab"></div><header class="sheet-head"><h2>${esc(item.title)}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Затвори">${icon("close")}</button></header><div class="sheet-content">
      <section class="brief-cover"><small>${esc(item.day)} · ${esc(item.kind === "reel" ? "REEL" : item.type.toUpperCase())}</small><h3>${esc(item.cover || item.title)}</h3><p>${esc(item.date)}${item.time ? ` · ${esc(item.time)}` : ""}</p></section>
      <select class="status-select" data-role="status" data-id="${item.id}" aria-label="Статус">${Object.entries(statusMap).map(([key,value]) => `<option value="${key}" ${saved.status === key ? "selected" : ""}>${value.label}</option>`).join("")}</select>
      <div class="detail-grid" style="margin-top:12px"><div class="detail-cell"><span>Формат</span><strong>${esc(item.format)}</strong></div><div class="detail-cell"><span>${item.kind === "reel" ? "Дължина" : "Роля"}</span><strong>${esc(item.kind === "reel" ? item.duration : "Пост в Feed")}</strong></div><div class="detail-cell"><span>Цел</span><strong>${esc(item.role || "Бранд и близост")}</strong></div><div class="detail-cell"><span>Публикуване</span><strong>${esc(item.time || "По план")}</strong></div></div>
      ${item.hook ? `<section class="brief-section tint"><div class="brief-label">${icon("hook")} Hook</div><h4>${esc(item.hook)}</h4><div class="copy-row"><button class="btn secondary" data-action="copy" data-copy="hook" data-id="${item.id}">${icon("copy")} Копирай</button></div></section>` : ""}
      ${item.truth ? `<section class="brief-section"><div class="brief-label">${icon("shield")} Условие за истинност</div><p>${esc(item.truth)}</p></section>` : ""}
      ${item.script ? `<section class="brief-section"><div class="brief-label">${icon("script")} Сценарий</div><p>${esc(item.script)}</p><div class="copy-row"><button class="btn secondary" data-action="copy" data-copy="script" data-id="${item.id}">${icon("copy")} Копирай сценария</button></div></section>` : ""}
      <section class="brief-section"><div class="brief-label">${icon("camera")} ${checklistTitle}</div><div class="checklist">${(checklist || []).map((shot,index) => `<label class="check-item ${saved.shots[index] ? "checked" : ""}"><input type="checkbox" data-role="shot" data-id="${item.id}" data-index="${index}" ${saved.shots[index] ? "checked" : ""}/><span>${esc(shot)}</span></label>`).join("")}</div></section>
      ${item.screen ? `<section class="brief-section"><div class="brief-label">${icon("text")} Текст върху екрана</div><p>${esc(item.screen)}</p></section>` : ""}
      <section class="brief-section"><div class="brief-label">${icon("spark")} Финал и CTA</div><p>${esc(item.cta)}</p></section>
      <section class="brief-section"><div class="brief-label">${icon("text")} Caption</div><p>${esc(item.caption)}</p><div class="copy-row"><button class="btn secondary" data-action="copy" data-copy="caption" data-id="${item.id}">${icon("copy")} Копирай caption</button></div></section>
      ${item.stories ? `<section class="brief-section"><div class="brief-label">${icon("book")} Stories около публикацията</div><div class="checklist">${item.stories.map((story) => `<div class="check-item"><span>${esc(story)}</span></div>`).join("")}</div></section>` : ""}
      ${item.psych ? `<section class="brief-section"><div class="brief-label">${icon("insight")} Психологически техники</div><p>${esc(item.psych)}</p></section>` : ""}
      ${item.metric ? `<section class="brief-section"><div class="brief-label">${icon("chart")} Какво измерваме</div><p>${esc(item.metric)}</p></section>` : ""}
      <section class="brief-section"><div class="brief-label">${icon("insight")} Резултат след публикуване</div><p>${saved.status === "published" ? "Добави данните след 24 часа и после ги допълни след 7 дни." : "Когато го качиш, смени статуса на „Публикувано“, след което въведи Insights."}</p><div class="button-row"><button class="btn coral block" data-action="open-insights" data-id="${item.id}" ${saved.status !== "published" ? "disabled" : ""}>${icon("chart")} ${num(saved.insights?.["24h"]?.views) ? "Редактирай Insights" : "Добави Insights"}</button></div></section>
    </div></aside>`;
  }

  const insightFields = [
    ["views","Гледания"],["reach","Reach"],["likes","Харесвания"],["comments","Коментари"],["shares","Споделяния"],["saves","Запазвания"],["followers","Нови последователи"],["profileVisits","Посещения на профила"],["avgWatch","Средно гледане (сек.)"],["watchRate","Изгледано докрай (%)"],
  ];

  function insightsSheet(item) {
    const saved = itemState(item.id);
    const insight = saved.insights[ui.insightsWindow] || {};
    const rates = derived(insight);
    return `<div class="sheet-backdrop open" data-action="close-sheet"></div><aside class="sheet open" role="dialog" aria-modal="true" aria-label="Insights за ${esc(item.title)}"><div class="sheet-grab"></div><header class="sheet-head"><button class="icon-btn" data-action="back-brief" aria-label="Назад">${icon("arrow").replace('m9 18 6-6-6-6','m15 18-6-6 6-6')}</button><h2>Insights · ${esc(item.title)}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Затвори">${icon("close")}</button></header><div class="sheet-content">
      <section class="brief-section"><div class="brief-label">${icon("calendar")} Публикувано на</div><div class="field"><label for="published-at">Дата и час</label><input id="published-at" type="datetime-local" value="${esc(saved.publishedAt || "")}" /></div></section>
      <div class="insights-tabs"><button class="insights-tab ${ui.insightsWindow === "24h" ? "active" : ""}" data-action="insights-tab" data-window="24h">След 24 часа</button><button class="insights-tab ${ui.insightsWindow === "7d" ? "active" : ""}" data-action="insights-tab" data-window="7d">След 7 дни</button></div>
      <div class="form-grid">${insightFields.map(([key,label]) => `<div class="field"><label for="insight-${key}">${label}</label><input id="insight-${key}" data-insight-key="${key}" type="number" inputmode="decimal" min="0" step="${["avgWatch","watchRate"].includes(key) ? "0.1" : "1"}" value="${esc(insight[key] ?? "")}" placeholder="0" /></div>`).join("")}<div class="field full"><label for="insight-notes">Бележка: какво според теб проработи?</label><textarea id="insight-notes" placeholder="Hook, тема, кадър, коментар от хората…">${esc(insight.notes || "")}</textarea></div></div>
      <div class="formula-strip"><div class="formula"><strong>${percent(rates.engagementRate)}</strong><span>ENGAGEMENT / REACH</span></div><div class="formula"><strong>${percent(rates.shareRate)}</strong><span>SHARES / REACH</span></div><div class="formula"><strong>${percent(rates.followRate)}</strong><span>FOLLOWS / REACH</span></div></div>
      <div class="button-row" style="margin-bottom:8px"><button class="btn coral block" data-action="save-insights" data-id="${item.id}">Запази Insights</button></div>
    </div></aside>`;
  }

  function sheetMarkup() {
    if (!ui.selectedId) return "";
    const item = getItem(ui.selectedId);
    return ui.sheetMode === "insights" ? insightsSheet(item) : detailSheet(item);
  }

  function render() {
    const screen = ui.tab === "today" ? renderToday() : ui.tab === "plan" ? renderPlan() : ui.tab === "analysis" ? renderAnalysis() : renderMore();
    root.innerHTML = `${screen}${nav()}${sheetMarkup()}`;
    document.body.style.overflow = ui.selectedId ? "hidden" : "";
  }

  function copyText(item, field) {
    const text = item?.[field] || "";
    if (!text) return;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => toast("Копирано")).catch(() => toast("Не успях да копирам"));
      return;
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); toast("Копирано"); } catch { toast("Не успях да копирам"); }
    area.remove();
  }

  function downloadFile(name, type, body) {
    const blob = new Blob([body], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function exportJson() {
    const exportData = { exportedAt: new Date().toISOString(), app: content.meta, state };
    downloadFile(`HUSTLE-backup-${isoLocal(new Date())}.json`, "application/json", JSON.stringify(exportData, null, 2));
    toast("Backup файлът е свален");
  }

  function exportCsv() {
    const headers = ["id","date","format","title","status","window","views","reach","likes","comments","shares","saves","followers","profileVisits","avgWatch","watchRate","notes"];
    const rows = [headers];
    content.items.forEach((item) => {
      const saved = itemState(item.id);
      ["24h","7d"].forEach((windowName) => {
        const ins = saved.insights?.[windowName] || {};
        if (num(ins.views) || saved.status === "published") rows.push([item.id,item.date,item.format,item.title,saved.status,windowName,...headers.slice(6).map((key) => ins[key] ?? "")]);
      });
    });
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g,'""')}"`).join(",")).join("\n");
    downloadFile(`HUSTLE-insights-${isoLocal(new Date())}.csv`, "text/csv;charset=utf-8", `\ufeff${csv}`);
    toast("CSV таблицата е свалена");
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "nav") { ui.tab = target.dataset.tab; ui.selectedId = null; ui.sheetMode = "brief"; render(); window.scrollTo(0,0); }
    if (action === "filter") { ui.filter = target.dataset.filter; render(); }
    if (action === "clear-search") { ui.search = ""; render(); }
    if (action === "open-item") { ui.selectedId = target.dataset.id; ui.sheetMode = "brief"; render(); }
    if (action === "close-sheet") { ui.selectedId = null; ui.sheetMode = "brief"; render(); }
    if (action === "open-insights") { ui.selectedId = target.dataset.id; ui.sheetMode = "insights"; ui.insightsWindow = "24h"; render(); }
    if (action === "back-brief") { ui.sheetMode = "brief"; render(); }
    if (action === "insights-tab") { ui.insightsWindow = target.dataset.window; render(); }
    if (action === "copy") copyText(getItem(target.dataset.id), target.dataset.copy);
    if (action === "export-json") exportJson();
    if (action === "export-csv") exportCsv();
    if (action === "install-help") alert("На iPhone:\n\n1. Отвори приложението в Safari.\n2. Натисни Share (квадратчето със стрелка).\n3. Избери Add to Home Screen / Добави към Начален екран.\n4. Остави Open as Web App включено и натисни Add.");
    if (action === "save-insights") {
      const saved = itemState(target.dataset.id);
      const values = {};
      document.querySelectorAll("[data-insight-key]").forEach((input) => { values[input.dataset.insightKey] = input.value === "" ? "" : Number(input.value); });
      values.notes = document.getElementById("insight-notes")?.value || "";
      saved.publishedAt = document.getElementById("published-at")?.value || saved.publishedAt;
      saved.insights[ui.insightsWindow] = values;
      saveState(); toast(`Insights за ${ui.insightsWindow === "24h" ? "24 часа" : "7 дни"} са записани`); render();
    }
  });

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (target.matches('[data-role="status"]')) {
      const saved = itemState(target.dataset.id);
      saved.status = target.value;
      if (target.value === "published" && !saved.publishedAt) {
        const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); saved.publishedAt = now.toISOString().slice(0,16);
      }
      saveState(); toast(`Статус: ${statusMap[target.value].label}`); render();
    }
    if (target.matches('[data-role="shot"]')) {
      const saved = itemState(target.dataset.id); saved.shots[target.dataset.index] = target.checked; saveState();
      target.closest(".check-item")?.classList.toggle("checked", target.checked);
    }
    if (target.id === "import-file" && target.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          const nextState = imported.state || imported;
          if (!nextState || nextState.version !== 1 || !nextState.items) throw new Error("invalid");
          if (confirm("Това ще замени текущите статуси и Insights с данните от backup файла. Продължаваме ли?")) {
            state = nextState; saveState(); render(); toast("Backup файлът е възстановен");
          }
        } catch { toast("Този файл не е валиден HUSTLE backup"); }
        target.value = "";
      };
      reader.readAsText(target.files[0]);
    }
  });

  document.addEventListener("input", (event) => {
    if (event.target.id === "plan-search") {
      ui.search = event.target.value;
      const cursor = event.target.selectionStart;
      render();
      const input = document.getElementById("plan-search");
      if (input) { input.focus(); input.setSelectionRange(cursor, cursor); }
    }
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }

  render();
})();
