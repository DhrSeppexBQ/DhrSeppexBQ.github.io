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
    const localTheme = db.theme;
    const localDark = db.darkMode;
    db = { ...structuredClone(defaultDb), ...data.app_data };
    if (localTheme) {
      db.theme = localTheme;
      db.darkMode = localDark;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    render();
  } else {
    await pushToCloud();
  }

}

let socialTab = "leaderboard"; // "leaderboard" | "friends"
let socialSort = "pushups";      // "pushups" | "kcal" | "streak"
let socialProfiles = [];
let friendPeriod = "today";      // "today" | "1m" | "3m" | "6m" | "1y" | "lifetime"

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
