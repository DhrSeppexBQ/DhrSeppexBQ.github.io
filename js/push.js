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

  try {
    if (db.reminders.creatineEnabled || db.reminders.activitiesEnabled) {
      await subscribeToPush();
    } else {
      await syncPushPreferences(true);
    }
  } catch (err) {
    console.error("Push sync fout:", err);
    alert("Tijden lokaal opgeslagen, maar push-sync gaf een fout: " + err.message);
  } finally {
    closeModal();
  }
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
