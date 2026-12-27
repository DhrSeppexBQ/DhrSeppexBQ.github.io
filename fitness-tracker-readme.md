# Fitness Tracker PWA

Een eenvoudige, snelle en mobielvriendelijke Fitness Tracker Progressive Web App (PWA) met automatische cloud-synchronisatie, push-herinneringen en een sociaal leaderboard voor vrienden.

## Functies

* **Dagelijkse tracking:** Creatine, eigen activiteiten (zoals pompen en squats) met streaks.
* **Voeding & Gewicht:** Calorieën en macro's loggen (ontbijt, lunch, avond, snack), lokale voedingsbibliotheek, samengestelde maaltijden en Open Food Facts-zoekfunctie.
* **Monster Energy tracker:** Houd blikjes, cafeïne, suiker en calorieën bij.
* **Statistieken:** Overzicht van de laatste 7 dagen.
* **Cloud Sync & Sociaal Leaderboard:** Automatische back-up via Google-account (Supabase), vrienden toevoegen via e-mailadres en stats vergelijken over **Vandaag, 1M, 3M, 6M, 1J en Lifetime**.
* **Herinneringen:** Optionele dagelijkse meldingen voor creatine en activiteiten.

---

## De app installeren (op je telefoon of pc)

Omdat dit een PWA is, hoef je niets uit een app store te downloaden:

### Android (Chrome)

1. Open de website van de app in **Google Chrome**.
2. Tik rechtsboven op het menu (**⋮**).
3. Kies **App installeren** of **Toevoegen aan startscherm**.
4. Bevestig — de app verschijnt nu als icoon tussen je andere apps.

### iPhone / iPad (Safari)

1. Open de website van de app in **Safari** *(belangrijk: gebruik Safari, niet Chrome)*.
2. Tik onderaan op het **Deel-icoon** (vierkantje met pijltje omhoog).
3. Scroll naar beneden en kies **Zet op beginscherm**.
4. Tik op **Voeg toe**.

### Windows / Mac (Chrome of Edge)

1. Open de website in Chrome of Edge.
2. Klik rechts in de adresbalk op het **installatie-icoontje** (monitor met pijltje).
3. Klik op **Installeren**.

---

## Inloggen & Cloud Sync

1. Open de app.
2. Tik rechtsboven in de header op het **vrienden-icoon (👥)**.
3. Klik op **Inloggen met Google** en kies je Google-account.
4. Na het inloggen:
   * Verandert het icoontje in je Google-profielfoto.
   * Worden al je gegevens automatisch en veilig gesynchroniseerd met de cloud.
   * Kun je de app op meerdere apparaten gebruiken met dezelfde data.

---

## Vrienden toevoegen & Leaderboard gebruiken

1. Tik rechtsboven op je **profielfoto**.
2. Ga naar het tabblad **Vrienden**.
3. Vul het **Google e-mailadres** van je vriend in en tik op **+**.
   * *Let op: je vriend moet eerst zelf minimaal 1 keer ingelogd zijn in de app voordat je hem/haar kunt vinden.*
4. Zodra jullie verbonden zijn, verschijnen jullie in het tabblad **Leaderboard**:
   * Sorteer bovenaan op **Push-ups**, **Creatine streak** of **Calorieën**.
   * Tik op een naam om het **Vriendprofiel** te openen en stats te bekijken voor **Vandaag, 1M, 3M, 6M, 1J** of **All (Lifetime)**.

---

## Herinneringen instellen

1. Tik rechtsboven op het **belletje (🔔)**.
2. Zet **Creatine** en/of **Activiteiten** aan en kies de gewenste tijd.
3. Tik op **Opslaan** en geef je browser toestemming voor meldingen wanneer daarom gevraagd wordt.

---

## Problemen met updaten / oude versie zichtbaar?

Omdat de app offline werkt via een Service Worker, kan je telefoon soms even een oude versie tonen:

* **Op Android (Chrome):** Open de site → tik op het slotje/instellingen-icoon naast de URL → **Cookies en sitegegevens** → **Verwijderen / Resetten**, en open de app opnieuw.
* **Op pc:** Druk op **`Ctrl + Shift + R`** voor een harde refresh.
* *(Je raakt hierdoor geen cloud-data kwijt; even opnieuw inloggen met Google is genoeg.)*