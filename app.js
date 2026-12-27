const STORAGE_KEY = "fitness_pwa_db_v1";

const VAPID_PUBLIC_KEY = "BMjY1fsJLQPDeF5iNu8REyaXmjKqVD2EqrxzXwR3DwcP55T9rP-imrDpitQ5PCpxtrD4pKeSCYDzizVV933I_JE";
const PUSH_WORKER_URL = "https://winter-base-d35e.seppe-vdbroek.workers.dev";
const SUPABASE_URL = "https://dztuxwvkprwnvqjddumn.supabase.co"
const SUPABASE_KEY = "sb_publishable_XWKbJtuW_DSNQs5ZPBlUDA_v3Q0KHRD";

const MONSTER_FLAVORS = [
  { id: "white", name: "Ultra White", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 },
  { id: "original", name: "Original Green", caffeineMg: 160, sugarG: 55, kcal: 237, ml: 500 },
  { id: "mango", name: "Mango Loco", caffeineMg: 160, sugarG: 55, kcal: 237, ml: 500 },
  { id: "rosa", name: "Ultra Rosa", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 },
  { id: "paradise", name: "Ultra Paradise", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 },
  { id: "peachy", name: "Ultra Peachy Keen", caffeineMg: 150, sugarG: 0, kcal: 11, ml: 500 }
];

const defaultDb = {
    darkMode: false,
    creatineTarget: 5,
    caffeineLimitMg: 400,
    calorieGoal: 2400,
    idealWeightKg: 75,
    activities: [
        { id: 1, name: "Pompen", unit: "reps", goal: 50, increments: [10, 20, 25] },
        { id: 2, name: "Squats", unit: "reps", goal: 40, increments: [10, 15, 20] }
    ],
    foodLibrary: [],
    reminders: {
        creatineEnabled: false, creatineTime: "09:00",
        activitiesEnabled: false, activitiesTime: "19:00"
    },
    days: {},
    monsterFlavors: structuredClone(MONSTER_FLAVORS),
    foodLibrary: [],
    customMeals: [],
};

const MEAL_CATEGORIES = ["Ontbijt", "Lunch", "Avond", "Snack"];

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

function applyTheme() {
  document.body.classList.toggle("dark", !!db.darkMode);
}

function toggleTheme() {
  db.darkMode = !db.darkMode;
  saveDb();
}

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

function renderDateHeader() {
  const todayIso = toIso(new Date());
  const d = new Date(selectedDateIso + "T12:00:00");
  document.getElementById("selectedDateLabel").textContent =
    selectedDateIso === todayIso ? "Vandaag" : d.toLocaleDateString("nl-BE", { weekday: "long" });
  document.getElementById("selectedDateSub").textContent =
    d.toLocaleDateString("nl-BE", { day: "numeric", month: "short", year: "numeric" });

  // Weekstrip (laatste 7 dagen t/m vandaag)
  const strip = document.getElementById("weekStrip");
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayIso, i - 6));
  strip.innerHTML = days.map(iso => {
    const dt = new Date(iso + "T12:00:00");
    const dayData = db.days[iso];
    const hasCreatine = (dayData?.creatine || 0) >= db.creatineTarget;
    const allActsDone = db.activities.length > 0 && db.activities.every(a => getActivityTotal(dayData, a.id) >= a.goal);
    const label = dt.toLocaleDateString("nl-BE", { weekday: "short" }).replace(".", "");
    return `
      <div class="day-pill ${iso === selectedDateIso ? "selected" : ""}" onclick="selectDate('${iso}')">
        <div>${label}</div>
        <div><strong>${dt.getDate()}</strong></div>
        <div class="dots">
          <span class="dot creatine ${hasCreatine ? "on" : ""}" title="Creatine"></span>
          <span class="dot ${allActsDone ? "on" : ""}" title="Activiteiten"></span>
        </div>
      </div>
    `;
  }).join("");
}

function render() {
  applyTheme();
  renderDateHeader();
  if (currentTab === "today") renderToday();
  if (currentTab === "activities") renderActivities();
  if (currentTab === "monster") renderMonster();
  if (currentTab === "nutrition") renderNutrition();
}

function renderToday() {
  const day = getDay();
  const creatineMet = day.creatine >= db.creatineTarget;
  const cStreak = getCreatineStreak(selectedDateIso);
  const doneActs = db.activities.filter(a => getActivityTotal(day, a.id) >= a.goal).length;
  const totalActs = db.activities.length;
  const totalGoals = totalActs + 1;
  const completedGoals = doneActs + (creatineMet ? 1 : 0);
  const pct = totalGoals ? Math.round((completedGoals / totalGoals) * 100) : 0;

  const totalCaffeine = day.monsterLogs.reduce((s, m) => s + m.caffeineMg, 0);
  const totalKcal = day.meals.reduce((s, m) => s + m.kcal, 0);
  const totalP = Math.round(day.meals.reduce((s, m) => s + m.protein, 0) * 10) / 10;
  const totalC = Math.round(day.meals.reduce((s, m) => s + m.carbs, 0) * 10) / 10;
  const totalF = Math.round(day.meals.reduce((s, m) => s + m.fat, 0) * 10) / 10;

  const cPct = Math.min(100, (day.creatine / db.creatineTarget) * 100);
  const cafClass = totalCaffeine >= db.caffeineLimitMg ? "danger" : totalCaffeine >= db.caffeineLimitMg * 0.75 ? "warn" : "";

  document.getElementById("tab-today").innerHTML = `
    <section class="card hero">
      <div class="row">
        <div>
          <p class="title">${completedGoals === totalGoals ? "Alle doelen gehaald!" : `${completedGoals} van ${totalGoals} doelen klaar`}</p>
          <p class="sub">Creatine: ${creatineMet ? "Ingenomen" : "Nog doen"} • Activiteiten: ${doneActs}/${totalActs}</p>
        </div>
        <span class="badge">${pct}%</span>
      </div>
      <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
    </section>

    <section class="card">
      <div class="row">
        <div>
          <p class="title">Creatine ${cStreak > 0 ? `• 🔥 ${cStreak}d` : ""}</p>
          <p class="sub">${day.creatine} / ${db.creatineTarget} g</p>
        </div>
        <span class="badge">${creatineMet ? "✓ Klaar" : "Open"}</span>
      </div>
      <div class="progress-bar"><div class="progress-fill" style="width:${cPct}%"></div></div>
      <div class="btns">
        <button class="small" onclick="adjustCreatine(-1)">-1 g</button>
        <button onclick="adjustCreatine(2.5)">+2,5 g</button>
        <button class="primary" onclick="toggleCreatine()">${creatineMet ? "Reset" : "Afvinken"}</button>
      </div>
    </section>

    <section class="card" style="cursor:pointer" onclick="switchTab('monster')">
      <div class="row">
        <div>
          <p class="title">Monster Energy</p>
          <p class="sub">${day.monsterLogs.length} blikje(s) • Tik om per soort te loggen</p>
        </div>
        <span class="badge ${cafClass ? cafClass + "-text" : ""}">${totalCaffeine} mg</span>
      </div>
      <div class="progress-bar"><div class="progress-fill ${cafClass}" style="width:${Math.min(100, (totalCaffeine / db.caffeineLimitMg) * 100)}%"></div></div>
    </section>

    <section class="card" style="cursor:pointer" onclick="switchTab('nutrition')">
      <div class="row">
        <div>
          <p class="title">Voeding & Gewicht</p>
          <p class="sub">E ${totalP}g • K ${totalC}g • V ${totalF}g • Gewicht: ${day.weightKg ?? "--"} kg</p>
        </div>
        <span class="badge">${totalKcal} / ${db.calorieGoal}</span>
      </div>
      <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, (totalKcal / db.calorieGoal) * 100)}%"></div></div>
    </section>

    <div class="row" style="margin: 12px 2px 6px;">
      <h2>Dagelijkse activiteiten</h2>
      <button class="small" onclick="switchTab('activities')">Beheren</button>
    </div>
    ${db.activities.map(a => {
      const total = getActivityTotal(day, a.id);
      const streak = getActivityStreak(a, selectedDateIso);
      const aPct = Math.min(100, (total / a.goal) * 100);
      const hasUndo = (day.activityLogs[a.id] || []).length > 0;
      return `
        <section class="card">
          <div class="row">
            <div>
              <p class="title">${a.name} ${streak > 0 ? `• 🔥 ${streak}d` : ""}</p>
              <p class="sub">${total} / ${a.goal} ${a.unit}</p>
            </div>
            <div class="row">
              ${hasUndo ? `<button class="small" onclick="undoActivity(${a.id})" title="Ongedaan maken">↩</button>` : ""}
              <span class="badge">${total >= a.goal ? "✓" : Math.round(aPct) + "%"}</span>
            </div>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${aPct}%"></div></div>
          <div class="btns">
            ${a.increments.map(i => `<button onclick="logActivity(${a.id}, ${i})">+${i}</button>`).join("")}
          </div>
        </section>
      `;
    }).join("")}
  `;
}

function renderActivities() {
  const day = getDay();
  document.getElementById("tab-activities").innerHTML = `
    <div class="row" style="margin-bottom:10px;">
      <h2>Activiteiten beheren</h2>
      <button class="small primary" onclick="openActivityModal()">+ Toevoegen</button>
    </div>
    ${db.activities.map(a => {
      const total = getActivityTotal(day, a.id);
      const streak = getActivityStreak(a, selectedDateIso);
      return `
        <section class="card">
          <div class="row">
            <div>
              <p class="title">${a.name} ${streak > 0 ? `• 🔥 ${streak}d` : ""}</p>
              <p class="sub">Doel: ${a.goal} ${a.unit} • Vandaag: ${total} ${a.unit}</p>
            </div>
            <button class="small" onclick="openActivityModal(${a.id})">Bewerk</button>
          </div>
          <div class="btns">
            ${a.increments.map(i => `<button onclick="logActivity(${a.id}, ${i})">+${i}</button>`).join("")}
          </div>
        </section>
      `;
    }).join("")}
  `;
}

function renderMonster() {
  const day = getDay();
  const totalCaf = day.monsterLogs.reduce((s, m) => s + m.caffeineMg, 0);
  const totalKcal = day.monsterLogs.reduce((s, m) => s + m.kcal, 0);
  const totalSugar = day.monsterLogs.reduce((s, m) => s + m.sugarG, 0);
  const cafClass = totalCaf >= db.caffeineLimitMg ? "danger" : totalCaf >= db.caffeineLimitMg * 0.75 ? "warn" : "";

  document.getElementById("tab-monster").innerHTML = `
    <section class="card hero">
      <div class="row">
        <div>
          <p class="title">Monster vandaag</p>
          <p class="sub">${day.monsterLogs.length} blikje(s) • ${totalKcal} kcal • ${totalSugar} g suiker</p>
        </div>
        <span class="badge ${cafClass ? cafClass + "-text" : ""}">${totalCaf} / ${db.caffeineLimitMg} mg</span>
      </div>
      <div class="progress-bar"><div class="progress-fill ${cafClass}" style="width:${Math.min(100, (totalCaf / db.caffeineLimitMg) * 100)}%"></div></div>
    </section>

    <section class="card">
      <div class="row" style="margin-bottom:8px;">
        <h2 style="margin:0;">Snel toevoegen</h2>
        <button class="small primary" onclick="openMonsterFlavorModal()">+ Soort</button>
      </div>
      <div class="grid-2">
        ${db.monsterFlavors.map(f => `
          <div style="position:relative;">
            <button onclick="logMonster('${f.id}')" style="width:100%; text-align:left; padding-right:34px;">
              <div>${f.name}</div>
              <div class="sub">${f.caffeineMg} mg • ${f.kcal} kcal</div>
            </button>
            <button class="small" onclick="event.stopPropagation(); openMonsterFlavorModal('${f.id}')" title="Bewerk smaak" style="position:absolute; top:6px; right:6px; padding:4px 7px; font-size:0.75rem;">✎</button>
          </div>
        `).join("")}
      </div>
    </section>


    <section class="card">
      <h2>Gelogd op deze dag</h2>
      ${day.monsterLogs.length === 0 ? `<p class="sub">Nog geen blikjes gelogd.</p>` : day.monsterLogs.map(m => `
        <div class="list-item">
          <div>
            <div class="title">${m.name}</div>
            <div class="sub">${m.caffeineMg} mg • ${m.sugarG} g suiker • ${m.kcal} kcal</div>
          </div>
          <button class="small danger" onclick="removeMonster(${m.id})">✕</button>
        </div>
      `).join("")}
    </section>
  `;
}

function renderNutrition() {
  const day = getDay();
  const totalKcal = day.meals.reduce((s, m) => s + m.kcal, 0);
  const totalP = Math.round(day.meals.reduce((s, m) => s + m.protein, 0) * 10) / 10;
  const totalC = Math.round(day.meals.reduce((s, m) => s + m.carbs, 0) * 10) / 10;
  const totalF = Math.round(day.meals.reduce((s, m) => s + m.fat, 0) * 10) / 10;

  const sectionsHtml = MEAL_CATEGORIES.map(cat => {
  const items = day.meals.filter(m => (m.category || "Snack") === cat);
    const catKcal = items.reduce((s, m) => s + m.kcal, 0);
    return `
      <section class="card">
        <div class="row" style="margin-bottom:6px;">
          <div>
            <p class="title">${cat}</p>
            <p class="sub">${catKcal} kcal</p>
          </div>
          <button class="small primary" onclick="openMealModal('${cat}')">+ Toevoegen</button>
        </div>
        ${items.length === 0 ? `<p class="sub">Nog niets gelogd.</p>` : items.map(m => `
          <div class="list-item">
            <div>
              <div class="title">${m.name} (${m.qty} × ${m.unit})</div>
              <div class="sub">${m.kcal} kcal • E ${m.protein}g • K ${m.carbs}g • V ${m.fat}g</div>
            </div>
            <button class="small danger" onclick="removeMeal(${m.id})">✕</button>
          </div>
        `).join("")}
      </section>
    `;
  }).join("");

  document.getElementById("tab-nutrition").innerHTML = `
    <section class="card hero">
      <div class="row">
        <div>
          <p class="title">Calorieën vandaag</p>
          <p class="sub">E ${totalP}g • K ${totalC}g • V ${totalF}g</p>
        </div>
        <span class="badge" style="cursor:pointer;" onclick="openSettingsModal()" title="Doel aanpassen">${totalKcal} / ${db.calorieGoal} kcal ✎</span>
      </div>
      <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, (totalKcal / db.calorieGoal) * 100)}%"></div></div>
    </section>

    <section class="card">
      <h2>Gewicht</h2>
      <div class="row">
        <input id="weightInput" type="number" step="0.1" placeholder="bv. 76.5" value="${day.weightKg ?? ""}" />
        <button class="small primary" onclick="saveWeight()">Opslaan</button>
      </div>
      <p class="sub" style="margin-top:6px;">Streefgewicht: ${db.idealWeightKg} kg</p>
    </section>

    <div class="row" style="margin: 12px 2px 6px;">
      <h2>Maaltijden</h2>
      <button class="small" onclick="openComboMealModal()">+ Maaltijd samenstellen</button>
    </div>

    ${sectionsHtml}
  `;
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

/* ---------- MODALS ---------- */
function closeModal() {
  document.getElementById("modalRoot").innerHTML = "";
}

function openActivityModal(editId = null) {
  const act = editId ? db.activities.find(a => a.id === editId) : null;
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>${act ? "Activiteit bewerken" : "Nieuwe activiteit"}</h2>
        <div style="display:grid; gap:10px;">
          <div><label>Naam</label><input id="actName" value="${act?.name ?? ""}" placeholder="bv. Plank" /></div>
          <div class="grid-2">
            <div><label>Dagdoel</label><input id="actGoal" type="number" value="${act?.goal ?? 50}" /></div>
            <div><label>Eenheid</label><input id="actUnit" value="${act?.unit ?? "reps"}" /></div>
          </div>
          <div><label>Snelknoppen (komma's)</label><input id="actInc" value="${act ? act.increments.join(",") : "10,20,25"}" /></div>
          ${act ? `<button class="danger" onclick="deleteActivity(${act.id})">🗑 Activiteit verwijderen</button>` : ""}
          <div class="btns">
            <button onclick="closeModal()">Annuleren</button>
            <button class="primary" onclick="saveActivity(${editId ?? "null"})">Opslaan</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function saveActivity(editId) {
  const name = document.getElementById("actName").value.trim();
  const goal = parseInt(document.getElementById("actGoal").value) || 1;
  const unit = document.getElementById("actUnit").value.trim() || "reps";
  const increments = document.getElementById("actInc").value
    .split(",").map(s => parseInt(s.trim())).filter(n => n > 0).slice(0, 3);
  if (!name) return;

  if (editId) {
    const act = db.activities.find(a => a.id === editId);
    if (act) Object.assign(act, { name, goal, unit, increments: increments.length ? increments : [1] });
  } else {
    db.activities.push({ id: Date.now(), name, goal, unit, increments: increments.length ? increments : [1] });
  }
  closeModal();
  saveDb();
}

function deleteActivity(id) {
  db.activities = db.activities.filter(a => a.id !== id);
  closeModal();
  saveDb();
}

function openMonsterFlavorModal(editId = null) {
  const f = editId ? db.monsterFlavors.find(x => x.id === editId) : null;
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>${f ? "Monster-soort bewerken" : "Nieuwe Monster-soort"}</h2>
        <div style="display:grid; gap:10px;">
          <div><label>Naam</label><input id="mfName" value="${f?.name ?? ""}" placeholder="bv. Ultra Strawberry Dreams" /></div>
          <div class="grid-2">
            <div><label>Cafeïne (mg)</label><input id="mfCaf" type="number" value="${f?.caffeineMg ?? 150}" /></div>
            <div><label>Inhoud (ml)</label><input id="mfMl" type="number" value="${f?.ml ?? 500}" /></div>
          </div>
          <div class="grid-2">
            <div><label>Suiker (g)</label><input id="mfSugar" type="number" step="0.1" value="${f?.sugarG ?? 0}" /></div>
            <div><label>Calorieën (kcal)</label><input id="mfKcal" type="number" value="${f?.kcal ?? 11}" /></div>
          </div>
          ${f ? `<button class="danger" onclick="deleteMonsterFlavor('${f.id}')">🗑 Soort verwijderen</button>` : ""}
          <div class="btns">
            <button onclick="closeModal()">Annuleren</button>
            <button class="primary" onclick="saveMonsterFlavor(${editId ? `'${editId}'` : "null"})">Opslaan</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function saveMonsterFlavor(editId) {
  const name = document.getElementById("mfName").value.trim();
  const caffeineMg = parseInt(document.getElementById("mfCaf").value) || 0;
  const ml = parseInt(document.getElementById("mfMl").value) || 500;
  const sugarG = parseFloat(document.getElementById("mfSugar").value) || 0;
  const kcal = parseInt(document.getElementById("mfKcal").value) || 0;
  if (!name) return;

  if (editId) {
    const f = db.monsterFlavors.find(x => x.id === editId);
    if (f) Object.assign(f, { name, caffeineMg, ml, sugarG, kcal });
  } else {
    db.monsterFlavors.push({ id: "m_" + Date.now(), name, caffeineMg, ml, sugarG, kcal });
  }
  closeModal();
  saveDb();
}

function deleteMonsterFlavor(id) {
  db.monsterFlavors = db.monsterFlavors.filter(x => x.id !== id);
  closeModal();
  saveDb();
}

function openStatsModal() {
  const todayIso = toIso(new Date());
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(todayIso, i - 6));

  let creatineDays = 0;
  let monsterCans = 0;
  let monsterCaffeine = 0;
  let kcalSum = 0;
  let kcalDays = 0;
  const weights = [];

  last7.forEach(iso => {
    const d = db.days[iso];
    if (!d) return;
    if ((d.creatine || 0) >= db.creatineTarget) creatineDays++;
    const cans = d.monsterLogs?.length || 0;
    monsterCans += cans;
    monsterCaffeine += (d.monsterLogs || []).reduce((s, m) => s + (m.caffeineMg || 0), 0);
    const dayKcal = (d.meals || []).reduce((s, m) => s + (m.kcal || 0), 0);
    if (dayKcal > 0) {
      kcalSum += dayKcal;
      kcalDays++;
    }
    if (d.weightKg != null) weights.push({ iso, kg: d.weightKg });
  });

  const avgKcal = kcalDays > 0 ? Math.round(kcalSum / kcalDays) : 0;
  const weightText = weights.length >= 2
    ? `${weights[0].kg} kg → ${weights[weights.length - 1].kg} kg (${(weights[weights.length - 1].kg - weights[0].kg >= 0 ? "+" : "")}${(weights[weights.length - 1].kg - weights[0].kg).toFixed(1)} kg)`
    : weights.length === 1
      ? `${weights[0].kg} kg`
      : "Nog geen gewicht gelogd";

  const activityRows = db.activities.map(a => {
    const doneDays = last7.filter(iso => getActivityTotal(db.days[iso], a.id) >= a.goal).length;
    const pct = Math.round((doneDays / 7) * 100);
    return `
      <div style="margin-bottom:8px;">
        <div class="row">
          <span><strong>${a.name}</strong></span>
          <span class="sub">${doneDays}/7 dagen (${pct}%)</span>
        </div>
        <div class="progress-bar" style="margin:4px 0;"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join("");

  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>Statistieken (laatste 7 dagen)</h2>
        <div style="display:grid; gap:10px;">
          <div class="card" style="margin:0;">
            <div class="row">
              <strong>Creatine</strong>
              <span class="badge">${creatineDays}/7 dagen • 🔥 ${getCreatineStreak(todayIso)}d</span>
            </div>
            <div class="progress-bar" style="margin:6px 0 0;"><div class="progress-fill" style="width:${Math.round((creatineDays / 7) * 100)}%"></div></div>
          </div>

          <div class="card" style="margin:0;">
            <div class="row">
              <strong>Monster Energy</strong>
              <span class="badge">${monsterCans} blikje${monsterCans === 1 ? "" : "s"}</span>
            </div>
            <div class="sub">Totaal cafeïne: ${monsterCaffeine} mg (gem. ${Math.round(monsterCaffeine / 7)} mg/dag)</div>
          </div>

          <div class="card" style="margin:0;">
            <div class="row">
              <strong>Voeding & Gewicht</strong>
              <span class="badge">${avgKcal} kcal/dag</span>
            </div>
            <div class="sub">Gewicht (7d): ${weightText}</div>
          </div>

          <div class="card" style="margin:0;">
            <h2 style="margin-bottom:8px;">Activiteiten</h2>
            ${activityRows || '<p class="sub">Geen activiteiten ingesteld.</p>'}
          </div>

          <button class="primary" onclick="closeModal()">Sluiten</button>
        </div>
      </div>
    </div>
  `;
}

function openRemindersModal() {
  const r = db.reminders;
  const supported = "Notification" in window && "serviceWorker" in navigator;
  const perm = supported ? Notification.permission : "unsupported";

  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>Herinneringen</h2>
        <p class="sub" style="margin-bottom:10px;">
          Status: <strong>${perm === "granted" ? "Toegestaan ✓" : perm === "denied" ? "Geblokkeerd" : perm === "default" ? "Nog niet ingesteld" : "Niet ondersteund"}</strong>
        </p>
        <div style="display:grid; gap:10px;">
          <div class="row">
            <div><strong>Creatine</strong></div>
            <input id="remCreatineTime" type="time" value="${r.creatineTime}" style="width:auto;" />
            <input id="remCreatineOn" type="checkbox" ${r.creatineEnabled ? "checked" : ""} style="width:auto;" />
          </div>
          <div class="row">
            <div><strong>Activiteiten</strong></div>
            <input id="remActTime" type="time" value="${r.activitiesTime}" style="width:auto;" />
            <input id="remActOn" type="checkbox" ${r.activitiesEnabled ? "checked" : ""} style="width:auto;" />
          </div>

          ${supported ? `
            <div class="btns">
              <button onclick="sendTestNotification()">Testmelding</button>
            </div>
          ` : `<p class="sub">Zet de app op je beginscherm (iOS Safari) om meldingen te gebruiken.</p>`}

          <div class="btns">
            <button onclick="closeModal()">Annuleren</button>
            <button class="primary" onclick="saveReminders()">Opslaan</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function requestPushPermission() {
  if (!("Notification" in window)) {
    alert("Je browser ondersteunt geen meldingen.");
    return;
  }
  const result = await Notification.requestPermission();
  if (result === "granted") {
    alert("Meldingen staan aan! Je kunt nu een testmelding sturen.");
  } else {
    alert("Meldingen zijn geweigerd of geblokkeerd in je browserinstellingen.");
  }
  openRemindersModal();
}

async function sendTestNotification() {
  try {
    if (!("serviceWorker" in navigator)) {
      alert("Service worker wordt niet ondersteund.");
      return;
    }
    if (Notification.permission !== "granted") {
      alert("Geef eerst toestemming voor meldingen.");
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification("Tijd voor creatine!", {
      body: "Vergeet je dagelijkse creatine niet af te vinken.",
      tag: "fitness-test"
    });
    alert("Testmelding verzonden ✓");
  } catch (err) {
    alert("Fout bij melding: " + err.message);
  }
}

async function saveReminders() {
  db.reminders.creatineEnabled = document.getElementById("remCreatineOn").checked;
  db.reminders.creatineTime = document.getElementById("remCreatineTime").value;
  db.reminders.activitiesEnabled = document.getElementById("remActOn").checked;
  db.reminders.activitiesTime = document.getElementById("remActTime").value;
  saveDb();

  if (db.reminders.creatineEnabled || db.reminders.activitiesEnabled) {
    await subscribeToPush();
  } else {
    await syncPushPreferences(true);
  }
  closeModal();
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

async function syncPushPreferences(showAlert = false) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;

  const res = await fetch(`${PUSH_WORKER_URL}/subscribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      subscription: sub,
      preferences: {
        ...db.reminders,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Brussels"
      }
    })
  });
  if (showAlert) {
    alert(res.ok ? "Tijden opgeslagen en gesynchroniseerd! ✓" : "Kon tijden niet opslaan bij worker.");
  }
}

async function subscribeToPush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    alert("Push wordt niet ondersteund op dit toestel.");
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    alert("Meldingen zijn niet toegestaan.");
    return;
  }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
  }
  await syncPushPreferences(true);
}

function openMealModal(defaultCategory = "Lunch") {
  const combos = db.customMeals || [];
  const comboHtml = combos.length
    ? `<div class="sub"><strong>Samengestelde maaltijden:</strong></div>` + combos.map((c, i) => `
        <div class="list-item" style="cursor:pointer; padding:5px 0;" onclick="pickComboMeal(${i})">
          <div>
            <strong>${c.name}</strong>
            <div class="sub">${c.ingredients.map(ing => `${ing.name}`).join(" + ")}</div>
          </div>
          <span class="badge">${c.kcal} kcal</span>
        </div>`).join("")
    : "";

  const libHtml = db.foodLibrary.length
    ? `<div class="sub"><strong>Lokale bibliotheek:</strong></div>` + db.foodLibrary.map((f, i) => `
        <div class="list-item" style="cursor:pointer; padding:5px 0;" onclick="pickLibrary(${i})">
          <div><strong>${f.name}</strong> <span class="sub">(${f.unit})</span></div>
          <span class="badge">${f.kcal} kcal</span>
        </div>`).join("")
    : "";

  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>Maaltijd / ingrediënt</h2>
        <div style="display:grid; gap:8px;">
          <div>
            <label>Moment</label>
            <select id="mCategory">
              ${MEAL_CATEGORIES.map(c => `<option value="${c}" ${c === defaultCategory ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
          <div class="row">
            <input id="offQuery" placeholder="Zoek op Open Food Facts..." />
            <button class="small" onclick="searchOpenFoodFacts()">Zoek</button>
          </div>
          <div id="offResults" class="sub"></div>
          ${comboHtml}
          ${libHtml}
          <div><label>Naam</label><input id="mName" placeholder="bv. Havermout" /></div>
          <div class="grid-2">
            <div><label>Aantal</label><input id="mQty" type="number" step="0.1" value="1" oninput="updateMealPreview()" /></div>
            <div><label>Eenheid</label><input id="mUnit" value="100g" oninput="updateMealPreview()" /></div>
          </div>
          <div class="chip-row">
            <span class="chip" onclick="setMealUnit('50g')">50g</span>
            <span class="chip" onclick="setMealUnit('100g')">100g</span>
            <span class="chip" onclick="setMealUnit('250ml')">250ml</span>
            <span class="chip" onclick="setMealUnit('stuks')">stuks</span>
          </div>
          <div><label>Basiswaarden (per 100g / 1 stuk)</label><input id="mKcal" type="number" placeholder="kcal" oninput="updateMealPreview()" /></div>
          <div class="grid-3">
            <div><label>Eiwit (g)</label><input id="mP" type="number" step="0.1" value="0" oninput="updateMealPreview()" /></div>
            <div><label>Carbs (g)</label><input id="mC" type="number" step="0.1" value="0" oninput="updateMealPreview()" /></div>
            <div><label>Vet (g)</label><input id="mF" type="number" step="0.1" value="0" oninput="updateMealPreview()" /></div>
          </div>
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input id="mSaveLib" type="checkbox" style="width:auto;" /> Ook opslaan in lokale bibliotheek
          </label>
          <p class="badge" id="mPreview">Subtotaal: 0 kcal</p>
          <div class="btns">
            <button onclick="closeModal()">Annuleren</button>
            <button class="primary" onclick="saveMeal()">Opslaan</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function pickComboMeal(idx) {
  const c = (db.customMeals || [])[idx];
  if (!c) return;
  document.getElementById("mName").value = c.name;
  document.getElementById("mUnit").value = "portie";
  document.getElementById("mQty").value = 1;
  document.getElementById("mKcal").value = c.kcal;
  document.getElementById("mP").value = c.protein;
  document.getElementById("mC").value = c.carbs;
  document.getElementById("mF").value = c.fat;
  updateMealPreview();
}

function saveMeal() {
  const name = document.getElementById("mName").value.trim();
  const category = document.getElementById("mCategory")?.value || "Snack";
  if (!name) return;
  const s = getMealScaled();
  if (document.getElementById("mSaveLib").checked) {
    db.foodLibrary.unshift({
      name, unit: s.unit, kcal: s.baseKcal, protein: s.baseP, carbs: s.baseC, fat: s.baseF
    });
  }
  getDay().meals.push({ id: Date.now(), category, name, qty: s.qty, unit: s.unit, kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat });
  closeModal();
  saveDb();
}

let draftComboIngredients = [];

function openComboMealModal() {
  draftComboIngredients = [];
  renderComboMealModal();
}

function renderComboMealModal() {
  const libOptions = db.foodLibrary.length
    ? db.foodLibrary.map((f, i) => `<option value="${i}">${f.name} (${f.kcal} kcal / ${f.unit})</option>`).join("")
    : `<option value="">(Sla eerst producten op in je bibliotheek)</option>`;

  const totKcal = draftComboIngredients.reduce((s, x) => s + x.kcal, 0);
  const totP = Math.round(draftComboIngredients.reduce((s, x) => s + x.protein, 0) * 10) / 10;
  const totC = Math.round(draftComboIngredients.reduce((s, x) => s + x.carbs, 0) * 10) / 10;
  const totF = Math.round(draftComboIngredients.reduce((s, x) => s + x.fat, 0) * 10) / 10;

  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>Maaltijd samenstellen</h2>
        <div style="display:grid; gap:10px;">
          <div>
            <label>Naam van de maaltijd</label>
            <input id="comboName" placeholder="bv. Boterham met préparé" />
          </div>

          <div class="card" style="margin:0;">
            <label>Ingrediënt toevoegen uit bibliotheek</label>
            <div class="row">
              <select id="comboLibSelect">${libOptions}</select>
              <button class="small primary" onclick="addLibToCombo()">+</button>
            </div>
          </div>

          <div>
            <div class="sub" style="margin-bottom:4px;"><strong>Ingrediënten (${draftComboIngredients.length}):</strong></div>
            ${draftComboIngredients.length === 0 ? `<p class="sub">Nog geen ingrediënten toegevoegd.</p>` : draftComboIngredients.map((ing, i) => `
              <div class="list-item">
                <div>
                  <strong>${ing.name}</strong> <span class="sub">(${ing.unit})</span>
                  <div class="sub">${ing.kcal} kcal • E ${ing.protein}g • K ${ing.carbs}g • V ${ing.fat}g</div>
                </div>
                <button class="small danger" onclick="removeComboIng(${i})">✕</button>
              </div>
            `).join("")}
          </div>

          <p class="badge">Totaal: ${totKcal} kcal • E ${totP}g • K ${totC}g • V ${totF}g</p>

          <div class="btns">
            <button onclick="closeModal()">Annuleren</button>
            <button class="primary" onclick="saveComboMeal()">Opslaan</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function addLibToCombo() {
  const sel = document.getElementById("comboLibSelect");
  const idx = parseInt(sel.value, 10);
  const f = db.foodLibrary[idx];
  if (!f) return;
  draftComboIngredients.push({ ...f });
  const currentName = document.getElementById("comboName")?.value || "";
  renderComboMealModal();
  if (currentName) document.getElementById("comboName").value = currentName;
}

function removeComboIng(idx) {
  const currentName = document.getElementById("comboName")?.value || "";
  draftComboIngredients.splice(idx, 1);
  renderComboMealModal();
  if (currentName) document.getElementById("comboName").value = currentName;
}

function saveComboMeal() {
  const name = document.getElementById("comboName").value.trim();
  if (!name || draftComboIngredients.length === 0) return;
  if (!db.customMeals) db.customMeals = [];
  db.customMeals.unshift({
    id: Date.now(),
    name,
    ingredients: [...draftComboIngredients],
    kcal: draftComboIngredients.reduce((s, x) => s + x.kcal, 0),
    protein: Math.round(draftComboIngredients.reduce((s, x) => s + x.protein, 0) * 10) / 10,
    carbs: Math.round(draftComboIngredients.reduce((s, x) => s + x.carbs, 0) * 10) / 10,
    fat: Math.round(draftComboIngredients.reduce((s, x) => s + x.fat, 0) * 10) / 10
  });
  closeModal();
  saveDb();
}

function pickLibrary(idx) {
  const f = db.foodLibrary[idx];
  document.getElementById("mName").value = f.name;
  document.getElementById("mUnit").value = f.unit;
  document.getElementById("mQty").value = 1;
  document.getElementById("mKcal").value = f.kcal;
  document.getElementById("mP").value = f.protein;
  document.getElementById("mC").value = f.carbs;
  document.getElementById("mF").value = f.fat;
  updateMealPreview();
}

function setMealUnit(u) {
  document.getElementById("mUnit").value = u;
  updateMealPreview();
}

function parseGramOrMl(u) {
  const m = String(u).trim().toLowerCase().match(/^([0-9]+(?:[.,][0-9]+)?)\s*(g|gr|gram|ml)$/);
  return m ? parseFloat(m[1].replace(",", ".")) : null;
}

function getMealScaled() {
  const qty = parseFloat(document.getElementById("mQty").value) || 1;
  const unit = document.getElementById("mUnit").value;
  const g = parseGramOrMl(unit);
  const factor = g ? (g / 100) * qty : qty;
  const baseKcal = parseFloat(document.getElementById("mKcal").value) || 0;
  const baseP = parseFloat(document.getElementById("mP").value) || 0;
  const baseC = parseFloat(document.getElementById("mC").value) || 0;
  const baseF = parseFloat(document.getElementById("mF").value) || 0;
  return {
    qty, unit, baseKcal, baseP, baseC, baseF,
    kcal: Math.round(baseKcal * factor),
    protein: Math.round(baseP * factor * 10) / 10,
    carbs: Math.round(baseC * factor * 10) / 10,
    fat: Math.round(baseF * factor * 10) / 10
  };
}

function updateMealPreview() {
  const s = getMealScaled();
  document.getElementById("mPreview").textContent =
    `Subtotaal: ${s.kcal} kcal • E ${s.protein}g • K ${s.carbs}g • V ${s.fat}g`;
}

async function searchOpenFoodFacts() {
  const q = document.getElementById("offQuery").value.trim();
  const box = document.getElementById("offResults");
  if (!q) return;
  box.textContent = "Zoeken...";
  try {
    const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=6`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const products = (data.products || []).filter(p => p.product_name);
    if (!products.length) { box.textContent = "Geen resultaten."; return; }
    window._offCache = products;
    box.innerHTML = products.map((p, i) => {
      const n = p.nutriments || {};
      const kcal = Math.round(n["energy-kcal_100g"] || 0);
      return `<div class="list-item" style="cursor:pointer" onclick="pickOff(${i})">
        <div><strong>${p.product_name}</strong><div class="sub">${kcal} kcal / 100g</div></div>
        <span class="badge">Kies</span>
      </div>`;
    }).join("");
  } catch (e) {
    box.textContent = "Open Food Facts is even druk (probeer zo opnieuw).";
  }
}

function pickOff(idx) {
  const p = window._offCache[idx];
  const n = p.nutriments || {};
  document.getElementById("mName").value = p.product_name;
  document.getElementById("mUnit").value = "100g";
  document.getElementById("mQty").value = 1;
  document.getElementById("mKcal").value = Math.round(n["energy-kcal_100g"] || 0);
  document.getElementById("mP").value = Math.round((n.proteins_100g || 0) * 10) / 10;
  document.getElementById("mC").value = Math.round((n.carbohydrates_100g || 0) * 10) / 10;
  document.getElementById("mF").value = Math.round((n.fat_100g || 0) * 10) / 10;
  updateMealPreview();
}

function openSettingsModal() {
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>Instellingen & Backup</h2>
        <div style="display:grid; gap:10px;">
          <div class="grid-2">
            <div><label>Creatine-doel (g)</label><input id="setCreatine" type="number" step="0.5" value="${db.creatineTarget}" /></div>
            <div><label>Cafeïnelimiet (mg)</label><input id="setCaffeine" type="number" value="${db.caffeineLimitMg}" /></div>
          </div>
          <div class="grid-2">
            <div><label>Caloriedoel (kcal)</label><input id="setKcal" type="number" value="${db.calorieGoal}" /></div>
            <div><label>Streefgewicht (kg)</label><input id="setWeight" type="number" step="0.1" value="${db.idealWeightKg}" /></div>
          </div>
          <div class="btns">
            <button onclick="exportBackup()">⬇ Export JSON</button>
            <button onclick="document.getElementById('importFile').click()">⬆ Import JSON</button>
            <input id="importFile" type="file" accept="application/json" class="hidden" onchange="importBackup(event)" />
          </div>
          <div class="btns">
            <button onclick="closeModal()">Annuleren</button>
            <button class="primary" onclick="saveSettings()">Opslaan</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function saveSettings() {
  db.creatineTarget = parseFloat(document.getElementById("setCreatine").value) || 5;
  db.caffeineLimitMg = parseInt(document.getElementById("setCaffeine").value) || 400;
  db.calorieGoal = parseInt(document.getElementById("setKcal").value) || 2400;
  db.idealWeightKg = parseFloat(document.getElementById("setWeight").value) || 75;
  closeModal();
  saveDb();
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `fitness-backup-${toIso(new Date())}.json`;
  a.click();
}

function importBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      db = { ...structuredClone(defaultDb), ...parsed };
      closeModal();
      saveDb();
    } catch {
      alert("Ongeldig backup-bestand.");
    }
  };
  reader.readAsText(file);
}

/* ---------- Supabase Auth, Cloud Sync & Leaderboard ---------- */

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let currentUser = null;

async function initAuth() {
  const { data: { session } } = await sb.auth.getSession();
  currentUser = session?.user || null;
  updateAccountButton();

  sb.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    updateAccountButton();
    if (currentUser) {
      await pullFromCloud();
    }
  });

  if (currentUser) {
    await pullFromCloud();
  }
}

async function signInWithGoogle() {
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (error) alert("Inloggen mislukt: " + error.message);
}

async function signOutGoogle() {
  await sb.auth.signOut();
  currentUser = null;
  updateAccountButton();
  closeModal();
  render();
}

function computePeriodStats(daysCount) {
  const todayIso = toIso(new Date());
  const pushupAct = (db.activities || []).find(a => /pompen|push/i.test(a.name));

  let dates = Object.keys(db.days || {});
  if (daysCount !== null) {
    const cutoff = addDays(todayIso, -(daysCount - 1));
    dates = dates.filter(iso => iso >= cutoff && iso <= todayIso);
  }

  let creatineDays = 0;
  let totalPushups = 0;
  let totalKcal = 0;
  let kcalDays = 0;
  let totalMonsterCans = 0;
  let totalCaffeine = 0;

  dates.forEach(iso => {
    const d = db.days[iso];
    if (!d) return;
    if ((d.creatine || 0) >= db.creatineTarget) creatineDays++;
    if (pushupAct) totalPushups += getActivityTotal(d, pushupAct.id);

    const dayKcal = (d.meals || []).reduce((s, m) => s + (m.kcal || 0), 0);
    if (dayKcal > 0) {
      totalKcal += dayKcal;
      kcalDays++;
    }
    totalMonsterCans += (d.monsterLogs || []).length;
    totalCaffeine += (d.monsterLogs || []).reduce((s, m) => s + (m.caffeineMg || 0), 0);
  });

  return {
    daysTracked: dates.length,
    creatineDays,
    totalPushups,
    avgKcal: kcalDays > 0 ? Math.round(totalKcal / kcalDays) : 0,
    totalKcal,
    totalMonsterCans,
    totalCaffeine
  };
}

function buildPublicStats() {
  const todayIso = toIso(new Date());
  const day = getDay(todayIso);
  const totalKcal = (day.meals || []).reduce((s, m) => s + (m.kcal || 0), 0);
  const totalP = Math.round((day.meals || []).reduce((s, m) => s + (m.protein || 0), 0) * 10) / 10;
  const totalC = Math.round((day.meals || []).reduce((s, m) => s + (m.carbs || 0), 0) * 10) / 10;
  const totalF = Math.round((day.meals || []).reduce((s, m) => s + (m.fat || 0), 0) * 10) / 10;

  const creatineDone = (day.creatine || 0) >= db.creatineTarget ? 1 : 0;
  const creatineStreak = getCreatineStreak(todayIso);

  const pushupAct = (db.activities || []).find(a => /pompen|push/i.test(a.name));
  const pushups = pushupAct ? getActivityTotal(day, pushupAct.id) : 0;

  const monsterCans = (day.monsterLogs || []).length;
  const monsterCaffeine = (day.monsterLogs || []).reduce((s, m) => s + (m.caffeineMg || 0), 0);

  const activities = (db.activities || []).map(a => ({
    name: a.name,
    total: getActivityTotal(day, a.id),
    goal: a.goal,
    unit: a.unit,
    streak: getActivityStreak(a, todayIso)
  }));

  const periods = {
    "1m": computePeriodStats(30),
    "3m": computePeriodStats(90),
    "6m": computePeriodStats(180),
    "1y": computePeriodStats(365),
    "lifetime": computePeriodStats(null)
  };

  return {
    todayKcal: totalKcal,
    protein: totalP,
    carbs: totalC,
    fat: totalF,
    creatineDone,
    creatineStreak,
    pushups,
    monsterCans,
    monsterCaffeine,
    activities,
    periods,
    updatedAt: new Date().toISOString()
  };
}

let syncTimer = null;
function scheduleCloudSync() {
  if (!currentUser) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushToCloud, 1200);
}

async function pushToCloud() {
  if (!currentUser) return;
    const payload = {
      id: currentUser.id,
      email: (currentUser.email || "").toLowerCase(),
      display_name: currentUser.user_metadata?.full_name || currentUser.email.split("@")[0],
      avatar_url: currentUser.user_metadata?.avatar_url || "",
      app_data: db,
      public_stats: buildPublicStats(),
      updated_at: new Date().toISOString()
    };
  const { error } = await sb.from("user_profiles").upsert(payload);
  if (error) console.error("Cloud sync fout:", error);
}

async function pullFromCloud() {
  if (!currentUser) return;
  const { data, error } = await sb
    .from("user_profiles")
    .select("app_data")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (error) {
    console.error("Ophalen fout:", error);
    return;
  }
  if (data && data.app_data && Object.keys(data.app_data).length > 0) {
    db = { ...structuredClone(defaultDb), ...data.app_data };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    render();
  } else {
    // Eerste keer inloggen: huidige lokale data meteen naar de cloud zetten
    await pushToCloud();
  }
}

let socialTab = "leaderboard"; // "leaderboard" | "friends"
let socialSort = "pushups";      // "pushups" | "kcal" | "streak"
let socialProfiles = [];

async function openAccountModal(tab = socialTab) {
  socialTab = tab;

  if (!currentUser) {
    document.getElementById("modalRoot").innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
        <div class="modal">
          <h2>Account & Vrienden</h2>
          <p class="sub" style="margin:8px 0 14px;">Log in met Google om je stats veilig in de cloud op te slaan en te vergelijken met je vrienden.</p>
          <div class="btns">
            <button onclick="closeModal()">Sluiten</button>
            <button class="primary" onclick="signInWithGoogle()">Inloggen met Google</button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <div class="row" style="margin-bottom:10px;">
          <h2 style="margin:0;">Vrienden & Leaderboard</h2>
          <button class="small" onclick="closeModal()">✕</button>
        </div>

        <div class="btns" style="margin:0 0 12px;">
          <button id="tabBtnLb" class="${socialTab === "leaderboard" ? "primary" : ""}" onclick="switchSocialTab('leaderboard')">🏆 Leaderboard</button>
          <button id="tabBtnFriends" class="${socialTab === "friends" ? "primary" : ""}" onclick="switchSocialTab('friends')">👥 Vrienden</button>
        </div>

        <div id="socialContent">
          <p class="sub">Stats van vandaag laden...</p>
        </div>

        <div class="btns" style="margin-top:14px; border-top:1px solid var(--border); padding-top:10px;">
          <button class="danger" onclick="signOutGoogle()">Uitloggen</button>
          <button class="primary" onclick="closeModal()">Sluiten</button>
        </div>
      </div>
    </div>
  `;

  // Sync eerst jouw allerlaatste stats naar de cloud
  await pushToCloud();

  // Haal vriendschappen op
  const { data: links } = await sb
    .from("friendships")
    .select("user_id, friend_id");

  const allowedIds = new Set([currentUser.id]);
  (links || []).forEach(l => {
    allowedIds.add(l.user_id);
    allowedIds.add(l.friend_id);
  });

  const { data, error } = await sb
    .from("user_profiles")
    .select("id, display_name, avatar_url, public_stats")
    .in("id", Array.from(allowedIds));

  const contentEl = document.getElementById("socialContent");
  if (!contentEl) return;

  if (error) {
    contentEl.innerHTML = `<p class="sub">Kon gegevens niet laden.</p>`;
    return;
  }

  socialProfiles = data || [];
  renderSocialContent();
}

function switchSocialTab(tab) {
  socialTab = tab;
  document.getElementById("tabBtnLb")?.classList.toggle("primary", tab === "leaderboard");
  document.getElementById("tabBtnFriends")?.classList.toggle("primary", tab === "friends");
  renderSocialContent();
}

function setSocialSort(sortKey) {
  socialSort = sortKey;
  renderSocialContent();
}

let friendPeriod = "today"; // "today" | "1m" | "3m" | "6m" | "1y" | "lifetime"

function renderSocialContent() {
  const el = document.getElementById("socialContent");
  if (!el) return;

  if (socialTab === "leaderboard") {
    const sorted = [...socialProfiles].sort((a, b) => {
      const sa = a.public_stats || {};
      const sbStats = b.public_stats || {};
      if (socialSort === "kcal") return (sbStats.todayKcal || 0) - (sa.todayKcal || 0);
      if (socialSort === "streak") return (sbStats.creatineStreak || 0) - (sa.creatineStreak || 0);
      return (sbStats.pushups || 0) - (sa.pushups || 0);
    });

    el.innerHTML = `
      <div class="chip-row" style="margin-bottom:10px;">
        <button type="button" class="chip" style="flex:0 0 auto; ${socialSort === "pushups" ? "background:var(--primary); color:#12160f;" : ""}" onclick="setSocialSort('pushups')">💪 Push-ups</button>
        <button type="button" class="chip" style="flex:0 0 auto; ${socialSort === "streak" ? "background:var(--primary); color:#12160f;" : ""}" onclick="setSocialSort('streak')">🔥 Creatine streak</button>
        <button type="button" class="chip" style="flex:0 0 auto; ${socialSort === "kcal" ? "background:var(--primary); color:#12160f;" : ""}" onclick="setSocialSort('kcal')">🍽️ Calorieën</button>
      </div>


      <div>
        ${sorted.map((u, i) => {
          const s = u.public_stats || {};
          const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`;
          const mainValue =
            socialSort === "streak"
              ? `🔥 ${s.creatineStreak || 0}d`
              : socialSort === "kcal"
                ? `${s.todayKcal || 0} kcal`
                : `${s.pushups || 0} reps`;

          return `
            <div class="list-item" style="cursor:pointer;" onclick="openFriendProfile('${u.id}', 'today')">
              <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                <strong style="width:24px; text-align:center;">${medal}</strong>
                ${u.avatar_url
                  ? `<img src="${u.avatar_url}" alt="" class="avatar-icon" style="width:32px; height:32px; flex-shrink:0;" />`
                  : `<span style="font-size:22px;">👤</span>`}
                <div style="min-width:0;">
                  <div class="title" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${u.display_name || "Vriend"}${u.id === currentUser.id ? " (jij)" : ""}</div>
                  <div class="sub">${s.pushups || 0} push-ups • Creatine: ${s.creatineDone ? `✓ (${s.creatineStreak || 0}d)` : "✗"} • ${s.todayKcal || 0} kcal</div>
                </div>
              </div>
              <span class="badge" style="margin-left:6px;">${mainValue}</span>
            </div>
          `;
        }).join("") || `<p class="sub">Nog geen stats gevonden.</p>`}
      </div>
    `;
  } else {
    const friends = socialProfiles.filter(u => u.id !== currentUser.id);

    el.innerHTML = `
      <div style="margin-bottom:14px;">
        <div class="sub" style="margin-bottom:6px;">Vriend toevoegen (Google e-mail)</div>
        <div style="display:flex; gap:6px;">
          <input id="friendEmailInput" type="email" placeholder="vriend@gmail.com" style="flex:1;" />
          <button class="small primary" onclick="addFriendByEmail()">+</button>
        </div>
        <div id="friendMsg" class="sub" style="margin-top:4px;"></div>
      </div>

      <div style="border-top:1px solid var(--border); padding-top:10px;">
        <div class="sub" style="margin-bottom:6px;"><strong>Jouw vrienden (${friends.length})</strong> — tik om stats te bekijken</div>
        ${friends.length === 0
          ? `<p class="sub">Je hebt nog geen vrienden toegevoegd.</p>`
          : friends.map(u => {
              const s = u.public_stats || {};
              return `
                <div class="list-item" style="cursor:pointer;" onclick="openFriendProfile('${u.id}', 'today')">
                  <div style="display:flex; align-items:center; gap:10px;">
                    ${u.avatar_url
                      ? `<img src="${u.avatar_url}" alt="" class="avatar-icon" style="width:32px; height:32px;" />`
                      : `<span style="font-size:22px;">👤</span>`}
                    <div>
                      <div class="title">${u.display_name || "Vriend"}</div>
                      <div class="sub">Creatine: ${s.creatineDone ? "✓" : "✗"} • ${s.pushups || 0} push-ups • ${s.todayKcal || 0} kcal</div>
                    </div>
                  </div>
                  <span class="badge">Bekijk ›</span>
                </div>
              `;
            }).join("")}
      </div>
    `;
  }
}

function openFriendProfile(userId, period = friendPeriod) {
  friendPeriod = period;
  const u = socialProfiles.find(x => x.id === userId);
  if (!u) return;
  const s = u.public_stats || {};
  const contentEl = document.getElementById("socialContent");
  if (!contentEl) return;

  const periodTabs = [
    { key: "today", label: "Vandaag" },
    { key: "1m", label: "1M" },
    { key: "3m", label: "3M" },
    { key: "6m", label: "6M" },
    { key: "1y", label: "1J" },
    { key: "lifetime", label: "All" }
  ];

  const chipsHtml = `
    <div class="chip-row" style="margin:8px 0 12px;">
      ${periodTabs.map(p => `
        <span class="chip" style="${friendPeriod === p.key ? "background:var(--primary); color:#12160f;" : ""}" onclick="openFriendProfile('${userId}', '${p.key}')">${p.label}</span>
      `).join("")}
    </div>
  `;

  let bodyHtml = "";
  if (friendPeriod === "today") {
    const acts = s.activities || [];
    const actHtml = acts.length
      ? acts.map(a => {
          const pct = Math.min(100, a.goal ? Math.round((a.total / a.goal) * 100) : 0);
          return `
            <div style="margin-bottom:8px;">
              <div class="row">
                <strong>${a.name} ${a.streak > 0 ? `• 🔥 ${a.streak}d` : ""}</strong>
                <span class="sub">${a.total} / ${a.goal} ${a.unit}</span>
              </div>
              <div class="progress-bar" style="margin:4px 0;"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
          `;
        }).join("")
      : `<p class="sub">Nog geen activiteiten gesynchroniseerd.</p>`;

    bodyHtml = `
      <div class="card" style="margin-bottom:10px;">
        <h2 style="margin-bottom:6px;">Voeding vandaag</h2>
        <div class="row">
          <strong>${s.todayKcal || 0} kcal</strong>
          <span class="sub">E ${s.protein || 0}g • K ${s.carbs || 0}g • V ${s.fat || 0}g</span>
        </div>
      </div>

      <div class="card" style="margin-bottom:10px;">
        <h2 style="margin-bottom:6px;">Monster Energy</h2>
        <div class="row">
          <strong>${s.monsterCans || 0} blikje(s)</strong>
          <span class="sub">${s.monsterCaffeine || 0} mg cafeïne</span>
        </div>
      </div>

      <div class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:8px;">Activiteiten vandaag</h2>
        ${actHtml}
      </div>
    `;
  } else {
    const p = s.periods?.[friendPeriod];
    if (!p) {
      bodyHtml = `<p class="sub">Nog geen ${friendPeriod}-historiek beschikbaar (laat je vriend even de nieuwe app openen).</p>`;
    } else {
      const labelMap = { "1m": "Laatste 30 dagen", "3m": "Laatste 3 maanden", "6m": "Laatste 6 maanden", "1y": "Laatste jaar", "lifetime": "Lifetime totaal" };
      bodyHtml = `
        <div class="card" style="margin-bottom:10px;">
          <h2 style="margin-bottom:8px;">${labelMap[friendPeriod] || friendPeriod}</h2>
          <div class="list-item"><span>Creatine dagen</span><strong>${p.creatineDays || 0} dagen</strong></div>
          <div class="list-item"><span>Totaal push-ups</span><strong>${p.totalPushups || 0} reps</strong></div>
          <div class="list-item"><span>Gem. calorieën / dag</span><strong>${p.avgKcal || 0} kcal</strong></div>
          <div class="list-item"><span>Monster blikjes</span><strong>${p.totalMonsterCans || 0} (${p.totalCaffeine || 0} mg)</strong></div>
          <div class="list-item"><span>Gelogde dagen</span><strong>${p.daysTracked || 0} dagen</strong></div>
        </div>
      `;
    }
  }

  contentEl.innerHTML = `
    <div style="margin-bottom:8px;">
      <button class="small" onclick="renderSocialContent()">← Terug</button>
    </div>

    <div class="card hero" style="margin-bottom:6px;">
      <div style="display:flex; align-items:center; gap:10px;">
        ${u.avatar_url
          ? `<img src="${u.avatar_url}" alt="" class="avatar-icon" style="width:42px; height:42px;" />`
          : `<span style="font-size:28px;">👤</span>`}
        <div>
          <p class="title">${u.display_name || "Vriend"}</p>
          <p class="sub">Creatine vandaag: ${s.creatineDone ? "✓ Klaar" : "Nog open"} • Streak: 🔥 ${s.creatineStreak || 0}d</p>
        </div>
      </div>
    </div>

    ${chipsHtml}
    ${bodyHtml}
  `;
}

// Start auth zodra de pagina laadt
initAuth();

function updateAccountButton() {
  const btn = document.getElementById("accountBtn");
  if (!btn) return;
  if (currentUser) {
    const avatar = currentUser.user_metadata?.avatar_url;
    if (avatar) {
      btn.innerHTML = `<img src="${avatar}" alt="Profiel" class="avatar-icon" />`;
    } else {
      btn.textContent = "🟢";
    }
    btn.title = "Vrienden & Leaderboard";
  } else {
    btn.textContent = "👥";
    btn.title = "Inloggen met Google";
  }
}

async function addFriendByEmail() {
  const input = document.getElementById("friendEmailInput");
  const msg = document.getElementById("friendMsg");
  if (!input || !msg) return;

  const email = input.value.trim().toLowerCase();
  if (!email) {
    msg.textContent = "Vul een e-mailadres in.";
    return;
  }
  if (email === currentUser.email.toLowerCase()) {
    msg.textContent = "Dat ben jijzelf 😉";
    return;
  }

  // Zoek de vriend op in user_profiles
  const { data: friend, error: findErr } = await sb
    .from("user_profiles")
    .select("id, display_name")
    .eq("email", email)
    .maybeSingle();

  if (findErr || !friend) {
    msg.textContent = "Geen gebruiker gevonden (laat je vriend eerst 1x inloggen).";
    return;
  }

  // Voeg de vriendschap toe
  const { error: insertErr } = await sb
    .from("friendships")
    .insert({ user_id: currentUser.id, friend_id: friend.id });

  if (insertErr) {
    msg.textContent = insertErr.code === "23505"
      ? "Deze vriend staat al in je lijst!"
      : "Toevoegen mislukt.";
    return;
  }

  input.value = "";
  openAccountModal(); // Vernieuw het leaderboard
}

/* ---------- Service Worker ---------- */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(console.error);
}

render();
