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
        const hasSubs = a.subExercises && a.subExercises.length > 0;
        const doneSubs = getSubDoneList(day, a.id);
        const hasUndo = !hasSubs && (day.activityLogs[a.id] || []).length > 0;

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
            ${hasSubs ? `
                <div style="display:grid; gap:6px; margin-top:8px;">
                ${a.subExercises.map(sub => {
                    const isDone = doneSubs.includes(sub.id);
                    return `
                    <button type="button" onclick="toggleSubExercise(${a.id}, '${sub.id}')" style="display:flex; justify-content:space-between; align-items:center; text-align:left; ${isDone ? "background:var(--primary-soft); color:var(--primary);" : ""}">
                        <span style="${isDone ? "text-decoration:line-through; opacity:0.85;" : ""}">${sub.name}</span>
                        <span>${isDone ? "✓" : "○"}</span>
                    </button>
                    `;
                }).join("")}
                </div>
            ` : `
                <div class="btns">
                ${a.increments.map(i => `<button onclick="logActivity(${a.id}, ${i})">+${i}</button>`).join("")}
                </div>
            `}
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
      const hasSubs = a.subExercises && a.subExercises.length > 0;
      const doneSubs = getSubDoneList(day, a.id);

      return `
        <section class="card">
          <div class="row">
            <div>
              <p class="title">${a.name} ${streak > 0 ? `• 🔥 ${streak}d` : ""}</p>
              <p class="sub">Doel: ${a.goal} ${a.unit} • Vandaag: ${total} ${a.unit}</p>
            </div>
            <button class="small" onclick="openActivityModal(${a.id})">Bewerk</button>
          </div>
          ${hasSubs ? `
            <div style="display:grid; gap:6px; margin-top:8px;">
              ${a.subExercises.map(sub => {
                const isDone = doneSubs.includes(sub.id);
                return `
                  <button type="button" onclick="toggleSubExercise(${a.id}, '${sub.id}')" style="display:flex; justify-content:space-between; align-items:center; text-align:left; ${isDone ? "background:var(--primary-soft); color:var(--primary);" : ""}">
                    <span style="${isDone ? "text-decoration:line-through; opacity:0.85;" : ""}">${sub.name}</span>
                    <span>${isDone ? "✓" : "○"}</span>
                  </button>
                `;
              }).join("")}
            </div>
          ` : `
            <div class="btns">
              ${a.increments.map(i => `<button onclick="logActivity(${a.id}, ${i})">+${i}</button>`).join("")}
            </div>
          `}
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
