# Digitales Klassenbuch

Statische Web-App (HTML/CSS/JavaScript ohne Build-Schritt) für GitHub Pages mit Firebase (Authentication + Firestore).
Sie ist für Smartphones optimiert.

| Datei | Zweck |
| --- | --- |
| `index.html` | Lehrkräfte: Klassenliste → Klassenbuch → Eintrag / StVP |
| `admin.html` | Verwaltung: Termine, Klassen, Lehrer, Stoffverteilungspläne, Lehrer-Link |
| `js/config.js` | **Firebase-Konfiguration eintragen** |
| `firestore.rules` | Sicherheitsregeln für Firestore |

Solange in `js/config.js` noch `DEIN_API_KEY` steht, läuft die App im **Demo-Modus**. Dann gibt es Beispieldaten, die nur im eigenen Browser gespeichert werden, und jede Anmeldung im Admin-Bereich funktioniert.

## Funktionsweise

- **Admin** meldet sich mit E-Mail und Passwort an.
- **Lehrkräfte** brauchen kein Konto. Sie öffnen den Link `…/index.html?k=<Schlüssel>`. Die App meldet sie im Hintergrund anonym an und registriert den Schlüssel. Erzeugt der Admin einen neuen Link, wird der alte sofort ungültig.
- **Termine** legt nur der Admin an, einzeln oder als Serie (Wochentage, Zeitraum, Ausnahmen). Ein Termin kann für alle oder nur für bestimmte Klassen gelten. Im Eintragsformular sind nur diese Termine wählbar, auch zukünftige.
- **Ein Eintrag pro Klasse und Termin.** Wer einen Termin wählt, für den es schon einen Eintrag gibt, bearbeitet diesen Eintrag. Löschen darf nur der Admin. Er sieht dafür im Klassenbuch beim Bearbeiten den Button „Löschen“.
- **Bemerkungen** erscheinen im Klassenbuch nur, wenn etwas eingetragen ist.
- **Stoffverteilungsplan:** Der Admin lädt pro Klasse ein PDF hoch (max. 20 MB) und ersetzt es bei Bedarf. Das PDF wird in Teilstücken in Firestore gespeichert. So reicht der kostenlose Spark-Tarif, denn Firebase Storage verlangt inzwischen den Blaze-Tarif. Lehrkräfte sehen den Plan direkt in der App (pdf.js) oder öffnen ihn als PDF.

## Einrichtung

### 1. Firebase-Projekt „Collaboration“

1. Öffne [console.firebase.google.com](https://console.firebase.google.com) und dann das Projekt.
2. **Build → Authentication → Sign-in method:** Aktiviere **E-Mail/Passwort** und **Anonym**.
3. **Authentication → Users → Nutzer hinzufügen:** Lege das Admin-Konto an (E-Mail + Passwort) und kopiere die **Nutzer-UID**.
4. **Build → Firestore Database → Datenbank erstellen.** Wähle als Standort z. B. `europe-west3` (Frankfurt) und den Produktionsmodus.
5. **Firestore → Daten:** Lege die Sammlung `admins` an. Dokument-ID = die kopierte UID, ein beliebiges Feld (z. B. `name: "Schulleitung"`).
6. **Firestore → Regeln:** Ersetze den Inhalt durch `firestore.rules` und klicke auf **Veröffentlichen**.
7. **Projekteinstellungen → Allgemein → Meine Apps → Web-App hinzufügen (`</>`):** Trage die angezeigte `firebaseConfig` in `js/config.js` ein. Diese Werte sind nicht geheim, der Schutz erfolgt über die Regeln.
8. **Authentication → Einstellungen → Autorisierte Domains:** Füge `<benutzername>.github.io` hinzu.

### 2. GitHub Pages

1. Kopiere den Inhalt dieses Ordners in das Repository `teamfsw/collaboration` (ins Hauptverzeichnis) und pushe ihn.
2. **Settings → Pages → Source:** „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.
3. Die App ist danach unter `https://teamfsw.github.io/collaboration/` erreichbar, die Verwaltung unter `…/admin.html`.

### 3. Erste Schritte als Admin

1. `admin.html` öffnen und anmelden.
2. Klassen und Lehrkräfte anlegen, dann Termine (z. B. als Serie für das Schulhalbjahr).
3. Stoffverteilungspläne hochladen.
4. Im Tab **Lehrer-Link** auf „Link erzeugen“ klicken. Den Link oder QR-Code an die Lehrkräfte verteilen.

## Datenmodell (Firestore)

| Sammlung | Dokument-ID | Felder |
| --- | --- | --- |
| `classes` | automatisch | `name`, `order` |
| `teachers` | automatisch | `name` |
| `dates` | `JJJJ-MM-TT` | `classIds` (leer = alle), `note` |
| `entries` | `<klassenId>_<datum>` | `classId`, `date`, `teacherId`, `teacherName`, `quran`, `bildung`, `themen`, `bemerkungen`, `createdAt`, `updatedAt` |
| `plans` | `<klassenId>` | `fileName`, `size`, `chunks`, `version`, `updatedAt`; Untersammlung `chunks` mit Base64-Teilen |
| `secrets/teacher` | – | `key` (nur Admin) |
| `sessions` | Nutzer-UID | `key`, `createdAt` |
| `admins` | Nutzer-UID | nur über die Konsole |

## Lokal testen

```bash
python3 -m http.server 8000
```

Danach `http://localhost:8000/index.html` bzw. `/admin.html` öffnen.
