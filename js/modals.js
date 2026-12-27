function closeModal() {
  document.getElementById("modalRoot").innerHTML = "";
}

function openActivityModal(editId = null) {
  const act = editId ? db.activities.find(a => a.id === editId) : null;
  const subText = act?.subExercises ? act.subExercises.map(s => s.name).join("\n") : "";

  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <div class="modal">
        <h2>${act ? "Activiteit bewerken" : "Nieuwe activiteit"}</h2>
        <div style="display:grid; gap:10px;">
          <div><label>Naam</label><input id="actName" value="${act?.name ?? ""}" placeholder="bv. Shin splints routine" /></div>
          <div class="grid-2">
            <div><label>Dagdoel</label><input id="actGoal" type="number" value="${act?.goal ?? 50}" /></div>
            <div><label>Eenheid</label><input id="actUnit" value="${act?.unit ?? "reps"}" /></div>
          </div>
          <div><label>Snelknoppen (komma's)</label><input id="actInc" value="${act ? act.increments.join(",") : "10,20,25"}" /></div>
          <div>
            <label>Sub-oefeningen (optioneel, 1 per regel)</label>
            <textarea id="actSubs" rows="4" placeholder="Tibialis raises (2×15)
Calf raises (3×12)
Soleus stretch (2×30s)" style="width:100%; padding:9px 10px; border:1px solid var(--border); border-radius:10px; font-size:0.9rem; background:var(--card); color:var(--text); resize:vertical;">${subText}</textarea>
            <p class="sub" style="margin-top:4px;">Vul je hier iets in? Dan wordt de activiteit een afvinklijstje.</p>
          </div>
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
  const unit = document.getElementById("actUnit").value.trim() || "reps";
  const increments = document.getElementById("actInc").value
    .split(",").map(s => parseInt(s.trim())).filter(n => n > 0).slice(0, 3);
  if (!name) return;

  const subsEl = document.getElementById("actSubs");
  const rawSubs = subsEl
    ? subsEl.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    : [];

  const subExercises = rawSubs.map((line, i) => ({
    id: `sub_${i}_${line.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12)}`,
    name: line
  }));

  const goal = subExercises.length > 0
    ? subExercises.length
    : (parseInt(document.getElementById("actGoal").value) || 1);

  const payload = {
    name,
    goal,
    unit: subExercises.length > 0 ? "oef." : unit,
    increments: increments.length ? increments : [1],
    subExercises
  };

  if (editId) {
    const act = db.activities.find(a => a.id === editId);
    if (act) Object.assign(act, payload);
  } else {
    db.activities.push({ id: Date.now(), ...payload });
  }
  closeModal();
  saveDb();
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
