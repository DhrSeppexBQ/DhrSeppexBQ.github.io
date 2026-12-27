let db = loadDb();
if (!db.monsterFlavors) db.monsterFlavors = structuredClone(MONSTER_FLAVORS);
let currentTab = "today";
let tabHistory = [];
let selectedDateIso = toIso(new Date());

function toIso(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(iso, delta) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + delta);
  return toIso(d);
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...structuredClone(defaultDb), ...JSON.parse(raw) } : structuredClone(defaultDb);
  } catch {
    return structuredClone(defaultDb);
  }
}

function saveDb() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  render();
  scheduleCloudSync();
}

function getDay(iso = selectedDateIso) {
  if (!db.days[iso]) {
    db.days[iso] = { creatine: 0, activityLogs: {}, monsterLogs: [], meals: [], weightKg: null };
  }
  return db.days[iso];
}

function getCurrentTheme() {
  return localStorage.getItem("fitness_theme") || db.theme || (db.darkMode ? "dark" : "light");
}

function setTheme(themeId) {
  localStorage.setItem("fitness_theme", themeId);
  db.theme = themeId;
  db.darkMode = themeId !== "light";
  document.getElementById("themeMenu")?.classList.add("hidden");
  applyTheme();
  saveDb();
  if (typeof pushToCloud === "function") pushToCloud();
}

function applyTheme() {
  const theme = getCurrentTheme();
  document.body.classList.remove("dark", "theme-stealth", "theme-blue", "theme-ember");

  if (theme === "dark") {
    document.body.classList.add("dark");
  } else if (theme === "stealth") {
    document.body.classList.add("dark", "theme-stealth");
  } else if (theme === "blue") {
    document.body.classList.add("dark", "theme-blue");
  } else if (theme === "ember") {
    document.body.classList.add("dark", "theme-ember");
  }

  // Laat de Android/browser statusbalk meekleuren
  const themeObj = THEMES.find(t => t.id === theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme && themeObj?.barColor) {
    metaTheme.setAttribute("content", themeObj.barColor);
  }
  document.documentElement.style.backgroundColor = themeObj.barColor;
}

function setTheme(themeId) {
  db.theme = themeId;
  db.darkMode = themeId !== "light";
  document.getElementById("themeMenu")?.classList.add("hidden");
  saveDb();
  if (typeof pushToCloud === "function") pushToCloud();
}

function toggleThemeMenu(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById("themeMenu");
  if (!menu) return;

  const isHidden = menu.classList.contains("hidden");
  if (isHidden) {
    const current = getCurrentTheme();
    menu.innerHTML = THEMES.map(t => `
      <button type="button" class="theme-option ${t.id === current ? "active" : ""}" onclick="setTheme('${t.id}')">
        <span>${t.label}</span>
        <span>${t.id === current ? "✓" : ""}</span>
      </button>
    `).join("");
    menu.classList.remove("hidden");
  } else {
    menu.classList.add("hidden");
  }
}

document.addEventListener("click", (e) => {
  const wrap = document.querySelector(".theme-dropdown-wrap");
  const menu = document.getElementById("themeMenu");
  if (menu && wrap && !wrap.contains(e.target)) {
    menu.classList.add("hidden");
  }
});


function switchTab(tab, isBack = false) {
  if (!isBack && tab !== currentTab) {
    tabHistory.push(currentTab);
  }
  currentTab = tab;

  const backBtn = document.getElementById("backBtn");
  if (backBtn) backBtn.classList.toggle("hidden", tab === "today");

  const titles = {
    today: "Fitness Tracker",
    activities: "Activiteiten",
    monster: "Monster Energy",
    nutrition: "Voeding & Gewicht"
  };
  const headerTitle = document.getElementById("headerTitle");
  if (headerTitle) headerTitle.textContent = titles[tab] || "Fitness Tracker";

  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  ["today", "activities", "monster", "nutrition"].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== tab);
  });
  render();
}

function goBack() {
  const prev = tabHistory.pop() || "today";
  switchTab(prev, true);
}

function changeDay(delta) {
  selectedDateIso = addDays(selectedDateIso, delta);
  render();
}

function selectDate(iso) {
  selectedDateIso = iso;
  render();
}

function jumpToToday() {
  selectedDateIso = toIso(new Date());
  render();
}

function getActivityTotal(day, actId) {
  const act = db.activities.find(a => a.id === actId);
  if (act && act.subExercises && act.subExercises.length > 0) {
    return (day?.subLogs?.[actId] || []).length;
  }
  const logs = day?.activityLogs?.[actId] || [];
  return logs.reduce((s, v) => s + v, 0);
}

function getCreatineStreak(fromIso = toIso(new Date())) {
  let streak = 0;
  let cursor = fromIso;
  while ((db.days[cursor]?.creatine || 0) >= db.creatineTarget) {
    streak++;
    cursor = addDays(cursor, -1);
    if (streak > 3650) break;
  }
  return streak;
}

function getActivityStreak(act, fromIso = toIso(new Date())) {
  let streak = 0;
  let cursor = fromIso;
  while (getActivityTotal(db.days[cursor], act.id) >= act.goal) {
    streak++;
    cursor = addDays(cursor, -1);
    if (streak > 3650) break;
  }
  return streak;
}

function logActivity(actId, amount) {
  const day = getDay();
  if (!day.activityLogs[actId]) day.activityLogs[actId] = [];
  day.activityLogs[actId].push(amount);
  saveDb();
}

function undoActivity(actId) {
  const day = getDay();
  if (day.activityLogs[actId]?.length) {
    day.activityLogs[actId].pop();
    saveDb();
  }
}

function toggleSubExercise(actId, subId) {
  const day = getDay();
  if (!day.subLogs) day.subLogs = {};
  if (!day.subLogs[actId]) day.subLogs[actId] = [];

  const idx = day.subLogs[actId].indexOf(subId);
  if (idx > -1) {
    day.subLogs[actId].splice(idx, 1);
  } else {
    day.subLogs[actId].push(subId);
  }
  saveDb();
}

function getSubDoneList(day, actId) {
  return day?.subLogs?.[actId] || [];
}

function adjustCreatine(delta) {
  const day = getDay();
  day.creatine = Math.max(0, Math.round((day.creatine + delta) * 10) / 10);
  saveDb();
}

function toggleCreatine() {
  const day = getDay();
  day.creatine = day.creatine >= db.creatineTarget ? 0 : db.creatineTarget;
  saveDb();
}

function logMonster(flavorId) {
  const f = db.monsterFlavors.find(x => x.id === flavorId);
  if (!f) return;
  getDay().monsterLogs.push({ id: Date.now(), flavorId: f.id, name: f.name, caffeineMg: f.caffeineMg, sugarG: f.sugarG, kcal: f.kcal, ml: f.ml });
  saveDb();
}

function removeMonster(logId) {
  const day = getDay();
  day.monsterLogs = day.monsterLogs.filter(x => x.id !== logId);
  saveDb();
}

function saveWeight() {
  const val = parseFloat(document.getElementById("weightInput").value.replace(",", "."));
  if (!isNaN(val) && val > 20 && val < 300) {
    getDay().weightKg = Math.round(val * 10) / 10;
    saveDb();
  }
}

function removeMeal(id) {
  const day = getDay();
  day.meals = day.meals.filter(m => m.id !== id);
  saveDb();
}
