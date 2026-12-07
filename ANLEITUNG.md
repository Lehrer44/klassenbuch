# Anleitung: Digitales Klassenbuch einrichten

Diese Anleitung führt Schritt für Schritt von der Demo-Version zur echten Version:

1. **Teil A**: Dateien herunterladen
2. **Teil B**: Die Anwendung in einem neuen GitHub-Konto veröffentlichen (GitHub Pages)
3. **Teil C**: Eine Firebase-Datenbank anlegen und einrichten
4. **Teil D**: Die Anwendung mit Firebase verbinden
5. **Teil E**: Erste Schritte und Test
6. **Teil F**: Hilfe bei Problemen

Zeitbedarf: etwa 30–45 Minuten. Beides ist kostenlos: GitHub (Free) und Firebase (Spark-Tarif, ohne Kreditkarte).

> **Gibt es SQL-Code für Firebase?**
> Nein. Firebase verwendet die Datenbank **Cloud Firestore**. Das ist keine SQL-Datenbank. Tabellen muss man nicht anlegen: Firestore legt alle Sammlungen automatisch an, sobald die App zum ersten Mal etwas speichert.
> In Firebase spielst du stattdessen die **Sicherheitsregeln** ein, die Datei `firestore.rules`. Sie legen fest, wer was lesen und schreiben darf (siehe Schritt C6). Dazu kommt ein einziger Eintrag von Hand, der dich als Admin freischaltet (Schritt C7).

---

## Teil A – Dateien herunterladen

Du hast die Dateien als ZIP erhalten (`klassenbuch.zip`). Alternativ kannst du sie aus dem Test-Repository herunterladen: Repository öffnen → grüner Button **Code** → **Download ZIP**.

Entpacke die ZIP-Datei. Du erhältst diese Dateien:

```
admin.html          Verwaltung (für die Schulleitung)
index.html          Klassenbuch (für die Lehrkräfte)
css/style.css       Gestaltung
js/config.js        ← hier wird später Firebase eingetragen
js/…                Programmlogik
firestore.rules     ← Sicherheitsregeln für Firebase
ANLEITUNG.md        diese Anleitung
README.md           Kurzbeschreibung
```

---

## Teil B – Neues GitHub-Konto und GitHub Pages

### B1. Repository anlegen

1. Im neuen GitHub-Konto anmelden.
2. Oben rechts auf **+** klicken und **New repository** wählen.
3. **Repository name** eingeben, z. B. `klassenbuch`.
4. **Public** wählen. Im kostenlosen Tarif funktioniert GitHub Pages nur mit öffentlichen Repositories. Das ist unbedenklich: Die Daten liegen in Firebase und sind dort durch die Regeln geschützt, nicht auf GitHub.
5. Unten auf **Create repository** klicken.

### B2. Dateien hochladen

1. Im neuen, leeren Repository auf den Link **uploading an existing file** klicken.
   Alternativ: **Add file → Upload files**.
2. Den **Inhalt** des entpackten Ordners in das Browserfenster ziehen, also `index.html`, `admin.html`, `firestore.rules`, die Ordner `css` und `js` usw. Den Ordner selbst nicht mit hineinziehen.
   **Wichtig:** `index.html` muss direkt im Hauptverzeichnis des Repositories liegen, nicht in einem Unterordner.
3. Unten auf **Commit changes** klicken.
4. Kontrolle: In der Dateiliste des Repositories siehst du jetzt die Ordner `css`, `js` sowie `index.html` und `admin.html`.

> Wenn das Hochladen von Ordnern im Browser nicht klappt: Chrome oder Edge verwenden, oder die Ordner `css` und `js` einzeln hineinziehen.

### B3. GitHub Pages aktivieren

1. Im Repository auf **Settings** gehen, dann links auf **Pages**.
2. Unter **Build and deployment** bei **Source** die Option **Deploy from a branch** wählen.
3. Bei **Branch** `main` und `/ (root)` wählen und auf **Save** klicken.
4. Nach 1–2 Minuten erscheint oben die Adresse, z. B.
   `https://KONTONAME.github.io/klassenbuch/`

**Notiere dir diese Adresse.** Die beiden Seiten der App:

| Seite | Adresse |
| --- | --- |
| Klassenbuch (Lehrkräfte) | `https://KONTONAME.github.io/klassenbuch/` |
| Verwaltung (Admin) | `https://KONTONAME.github.io/klassenbuch/admin.html` |

Die App läuft jetzt noch im **Demo-Modus** (gelber Balken oben). Das ändert sich mit Teil C und D.

---

## Teil C – Firebase einrichten

Am besten verwendest du ein eigenes Google-Konto der Schule, z. B. `klassenbuch.schulname@gmail.com`.

### C1. Firebase-Projekt anlegen

1. [https://console.firebase.google.com](https://console.firebase.google.com) öffnen und mit dem Google-Konto anmelden.
2. Auf **Projekt erstellen** (bzw. **Create a project**) klicken.
3. Einen Projektnamen eingeben, z. B. `Klassenbuch`, und auf **Weiter** klicken.
4. **Google Analytics** deaktivieren, das wird nicht benötigt. Dann auf **Projekt erstellen** klicken.
5. Warten, bis das Projekt fertig ist, und auf **Weiter** klicken.

### C2. Web-App registrieren (liefert die Zugangsdaten)

1. Auf der Projektübersicht auf das Symbol **`</>`** (Web) klicken.
   Falls es nicht zu sehen ist: Zahnrad oben links → **Projekteinstellungen** → ganz unten **Meine Apps** → **App hinzufügen** → **Web**.
2. Einen App-Spitznamen eingeben, z. B. `Klassenbuch Web`.
   **Firebase Hosting** nicht ankreuzen, denn wir nutzen GitHub Pages.
3. Auf **App registrieren** klicken.
4. Es erscheint ein Code-Block, der so aussieht:

   ```js
   const firebaseConfig = {
     apiKey: "AIzaSy…",
     authDomain: "klassenbuch-xxxx.firebaseapp.com",
     projectId: "klassenbuch-xxxx",
     storageBucket: "klassenbuch-xxxx.firebasestorage.app",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abc123…"
   };
   ```

   **Diese sechs Werte kopieren und aufbewahren** (z. B. in einer Textdatei). Sie werden in Teil D gebraucht.
   Diese Werte sind **nicht geheim**. Sie dürfen öffentlich im Code stehen, denn geschützt werden die Daten durch die Sicherheitsregeln.
5. Auf **Weiter zur Konsole** klicken.

> Die Werte findest du jederzeit wieder unter Zahnrad → **Projekteinstellungen** → **Allgemein** → **Meine Apps** → **SDK-Einrichtung und -Konfiguration** → **Konfiguration**.

### C3. Anmeldemethoden aktivieren

1. Links im Menü auf **Build** (bzw. **Entwickeln**) → **Authentication** gehen und auf **Jetzt starten** klicken.
2. Den Reiter **Sign-in method** (Anmeldemethode) öffnen.
3. **E-Mail/Passwort** anklicken, den ersten Schalter auf **Aktivieren** stellen und auf **Speichern** klicken.
   Den Schalter „E-Mail-Link“ ausgeschaltet lassen.
4. **Neuer Anbieter** wählen, dann **Anonym**, auf **Aktivieren** stellen und **Speichern**.

Danach müssen beide Methoden als **Aktiviert** angezeigt werden:

| Anbieter | Wofür |
| --- | --- |
| E-Mail/Passwort | Anmeldung der Schulleitung in der Verwaltung |
| Anonym | Lehrkräfte – sie brauchen kein Konto, nur den Link |

### C4. Admin-Konto anlegen

1. In **Authentication** den Reiter **Users** (Nutzer) öffnen.
2. Auf **Nutzer hinzufügen** klicken.
3. Die E-Mail-Adresse und ein sicheres Passwort für die Schulleitung eingeben und auf **Nutzer hinzufügen** klicken.
4. In der Liste erscheint der neue Nutzer. In der Spalte **Nutzer-UID** steht eine lange Zeichenfolge, z. B. `Xy3kP9qL2mN8...`.
   **Die UID kopieren.** Wenn du mit der Maus über die Zeile fährst, erscheint ein Kopier-Symbol.

> Mehrere Admins? Für jede Person einen Nutzer anlegen und Schritt C7 für jede UID wiederholen.

### C5. Firestore-Datenbank erstellen

1. Links auf **Build** → **Firestore Database** gehen und auf **Datenbank erstellen** klicken.
2. **Datenbank-ID**: `(default)` lassen.
3. **Standort**: einen Standort in Europa wählen, z. B. **`eur3 (europe-west)`** oder **`europe-west3 (Frankfurt)`**.
   **Achtung:** Der Standort kann später nicht mehr geändert werden.
4. Auf **Weiter** klicken und **Im Produktionsmodus starten** wählen.
5. Auf **Erstellen** klicken.

### C6. Sicherheitsregeln einspielen (statt SQL)

1. In **Firestore Database** den Reiter **Regeln** öffnen.
2. Den gesamten vorhandenen Text im Editor löschen.
3. Die Datei **`firestore.rules`** aus dem entpackten Ordner mit einem Texteditor öffnen (z. B. Editor/Notepad oder TextEdit). Den **gesamten Inhalt** kopieren und in den Editor in Firebase einfügen.
   Der Inhalt steht auch unten im **Anhang** dieser Anleitung.
4. Auf **Veröffentlichen** klicken.

Die Regeln bewirken:

- **Admins** (Schritt C7) dürfen alles: Klassen, Lehrkräfte, Termine und Pläne verwalten sowie den Lehrer-Link erzeugen.
- **Lehrkräfte mit gültigem Link** dürfen alles lesen sowie Einträge anlegen und bearbeiten, aber nur für angelegte Termine.
- **Alle anderen** haben keinen Zugriff.

### C7. Dich als Admin freischalten (einziger manueller Datenbank-Eintrag)

1. In **Firestore Database** den Reiter **Daten** öffnen.
2. Auf **+ Sammlung starten** klicken.
3. **Sammlungs-ID** `admins` eingeben (genau so, klein geschrieben) und auf **Weiter** klicken.
4. **Dokument-ID**: die in C4 kopierte **Nutzer-UID** einfügen.
   Nicht auf „Automatische ID“ klicken.
5. Ein Feld anlegen:
   - **Feld:** `name`
   - **Typ:** `string`
   - **Wert:** z. B. `Schulleitung`
6. Auf **Speichern** klicken.

Mehr musst du in der Datenbank nicht von Hand anlegen. Alles andere entsteht automatisch über die Verwaltungsseite.

### C8. Domain freigeben (empfohlen)

1. Auf **Authentication** → Reiter **Einstellungen** → **Autorisierte Domains** gehen.
2. Auf **Domain hinzufügen** klicken und `KONTONAME.github.io` eintragen, also nur die Domain ohne `https://` und ohne `/klassenbuch`.
3. Auf **Hinzufügen** klicken.

---

## Teil D – App mit Firebase verbinden

Die Datei `js/config.js` bearbeitest du direkt auf GitHub:

1. Im Repository auf den Ordner **js** und dann auf **config.js** klicken.
2. Rechts oben auf das **Stift-Symbol** (Edit this file) klicken.
3. Die Platzhalter durch die Werte aus Schritt C2 ersetzen. **Nur die Werte in den Anführungszeichen tauschen**, den Rest unverändert lassen:

   **Vorher:**
   ```js
   export const firebaseConfig = {
     apiKey: 'DEIN_API_KEY',
     authDomain: 'DEIN_PROJEKT.firebaseapp.com',
     projectId: 'DEIN_PROJEKT',
     storageBucket: 'DEIN_PROJEKT.appspot.com',
     messagingSenderId: '000000000000',
     appId: '1:000000000000:web:0000000000000000'
   };

   export const appTitle = 'Collaboration';
   ```

   **Nachher (Beispiel):**
   ```js
   export const firebaseConfig = {
     apiKey: 'AIzaSyB1x…dein-echter-Wert…',
     authDomain: 'klassenbuch-xxxx.firebaseapp.com',
     projectId: 'klassenbuch-xxxx',
     storageBucket: 'klassenbuch-xxxx.firebasestorage.app',
     messagingSenderId: '123456789012',
     appId: '1:123456789012:web:abc123def456'
   };

   export const appTitle = 'Name der Schule';
   ```

   - `export const` am Anfang muss stehen bleiben.
   - `appTitle` ist der Name, der oben im Klassenbuch steht. Diesen Namen kannst du frei wählen.
4. Unten bzw. oben rechts auf **Commit changes…** und dann erneut auf **Commit changes** klicken.
5. 1–2 Minuten warten, bis GitHub Pages die neue Version veröffentlicht hat.

Woran du erkennst, dass es geklappt hat: Der **gelbe Demo-Balken ist verschwunden.**

---

## Teil E – Erste Schritte und Test

### E1. Als Admin anmelden und Grunddaten anlegen

1. `https://KONTONAME.github.io/klassenbuch/admin.html` öffnen.
2. Mit der E-Mail und dem Passwort aus C4 anmelden.
3. In dieser Reihenfolge einrichten:
   1. **Klassen**: alle Klassen anlegen (z. B. „Klasse 1a“) und bei Bedarf mit den Pfeilen sortieren.
   2. **Lehrkräfte**: alle Namen anlegen (z. B. „Frau Yilmaz“).
   3. **Termine**: am einfachsten über **Terminserie anlegen**. Zeitraum (z. B. ein Schulhalbjahr) und Wochentage wählen, Ferientage als Ausnahmen eintragen.
   4. **Stoffverteilungspläne**: für jede Klasse das PDF hochladen (max. 20 MB).
   5. **Lehrer-Link**: auf **Link erzeugen** klicken.

### E2. Link an die Lehrkräfte verteilen

Im Bereich **Lehrer-Link** findest du:

- den Link zum **Kopieren**, z. B. für WhatsApp, Signal oder E-Mail,
- einen **QR-Code** zum Ausdrucken oder Abfotografieren.

Die Lehrkräfte öffnen den Link einmal. Danach merkt sich ihr Browser den Zugang. Am Smartphone lohnt sich **„Zum Home-Bildschirm hinzufügen“**, dann öffnet sich das Klassenbuch wie eine App.

> **Neuen Link erzeugen** macht den alten Link sofort ungültig, z. B. wenn eine Lehrkraft die Schule verlässt. Danach müssen alle den neuen Link erhalten.

### E3. Testen

1. Den Lehrer-Link am Smartphone öffnen, eine Klasse wählen und einen Eintrag anlegen.
2. Den Link am Laptop öffnen: Der Eintrag muss dort ebenfalls erscheinen.
3. **StVP** öffnen: Der hochgeladene Plan muss angezeigt werden.
4. In der Firebase-Konsole unter **Firestore Database → Daten** sind jetzt die automatisch angelegten Sammlungen zu sehen:

| Sammlung | Inhalt |
| --- | --- |
| `admins` | freigeschaltete Admins (von Hand angelegt) |
| `classes` | Klassen |
| `teachers` | Lehrkräfte |
| `dates` | Termine |
| `entries` | Klassenbucheinträge |
| `plans` | Stoffverteilungspläne (PDFs in Teilstücken) |
| `secrets` | aktueller Schlüssel des Lehrer-Links |
| `sessions` | Geräte, die den Lehrer-Link geöffnet haben |

---

## Teil F – Hilfe bei Problemen

| Problem | Lösung |
| --- | --- |
| Gelber **Demo-Balken** ist noch da | `js/config.js` wurde nicht richtig gespeichert, oder GitHub Pages ist noch nicht fertig. 2 Minuten warten, dann die Seite neu laden (am PC mit Strg + F5). |
| Seite bleibt weiß bzw. lädt endlos | Wahrscheinlich ein Tippfehler in `config.js`, z. B. ein fehlendes Komma oder Anführungszeichen. Mit dem Beispiel in Teil D vergleichen. |
| „E-Mail oder Passwort ist falsch“ | Daten aus C4 prüfen. Das Passwort lässt sich in **Authentication → Users** über die drei Punkte zurücksetzen. |
| „Dieses Konto ist nicht als Admin freigeschaltet“ | Schritt C7 prüfen: Die Sammlung muss genau `admins` heißen und die Dokument-ID genau der Nutzer-UID entsprechen, ohne Leerzeichen. |
| „Keine Berechtigung“ in der Verwaltung | Die Regeln aus C6 wurden nicht veröffentlicht oder nicht vollständig kopiert. |
| Lehrkräfte sehen „Dieser Link ist nicht mehr gültig“ | Es wurde ein neuer Link erzeugt, oder es gibt noch gar keinen. In der Verwaltung unter **Lehrer-Link** den aktuellen Link verteilen. |
| Lehrkräfte sehen „Kein Zugang“ | Die Seite wurde ohne Link geöffnet. Bitte den Link aus der Verwaltung verwenden. |
| Fehler „auth/operation-not-allowed“ | Eine Anmeldemethode ist nicht aktiviert (Schritt C3, vor allem **Anonym**). |
| Beim Eintrag gibt es keine Termine | In der Verwaltung unter **Termine** Termine anlegen. Gilt ein Termin nur für bestimmte Klassen, prüfen, ob die Klasse angehakt ist. |
| PDF-Upload bricht ab | Die Datei ist größer als 20 MB. Das PDF verkleinern, z. B. mit „PDF komprimieren“. |

---

## Gut zu wissen

- **Kosten:** Der kostenlose Spark-Tarif reicht für eine Schule. Er umfasst 1 GB Speicher, 50.000 Lesevorgänge und 20.000 Schreibvorgänge pro Tag. Eine Kreditkarte ist nicht nötig.
- **Datenschutz:** Gespeichert werden Namen der Lehrkräfte und Unterrichtsinhalte. In die Bemerkungen sollten **keine personenbezogenen Daten von Schülerinnen und Schülern** eingetragen werden, z. B. Namen mit Noten oder Verhalten. Firebase ist ein Dienst von Google. Durch den Standort in Europa (C5) liegen die Daten in der EU.
- **Wer den Lehrer-Link hat, kann Einträge schreiben.** Gib ihn daher nur an Lehrkräfte weiter. Wenn der Link in falsche Hände gerät: in der Verwaltung **Neuen Link erzeugen**.
- **Spätere Änderungen an der App:** Geänderte Dateien wie in B2 erneut hochladen. Gleichnamige Dateien werden ersetzt. **`js/config.js` dabei nicht überschreiben**, sonst sind die Firebase-Werte weg.

---

## Anhang – Inhalt von `firestore.rules`

Diesen Text in Schritt C6 vollständig in den Regel-Editor kopieren:

```
rules_version = '2';

// Sicherheitsregeln für das digitale Klassenbuch.
// Admin  = per E-Mail/Passwort angemeldet UND Dokument admins/<UID> existiert (in der Konsole anlegen).
// Lehrer = anonym angemeldet UND sessions/<UID>.key stimmt mit dem aktuellen Link-Schlüssel überein.
service cloud.firestore {
  match /databases/{db}/documents {

    function signedIn() { return request.auth != null; }
    function isAdmin() {
      return signedIn() && exists(/databases/$(db)/documents/admins/$(request.auth.uid));
    }
    function teacherKey() { return get(/databases/$(db)/documents/secrets/teacher).data.key; }
    function isTeacher() {
      return signedIn()
        && get(/databases/$(db)/documents/sessions/$(request.auth.uid)).data.key == teacherKey();
    }
    function canRead() { return isAdmin() || isTeacher(); }
    function shortText(d, f) { return !(f in d) || (d[f] is string && d[f].size() <= 4000); }

    match /admins/{uid} {
      allow read: if signedIn() && request.auth.uid == uid;
      allow write: if false; // nur über die Firebase-Konsole
    }

    // Link-Schlüssel – nur der Admin darf ihn sehen und ändern.
    match /secrets/{id} {
      allow read, write: if isAdmin();
    }

    // Wer den richtigen Schlüssel kennt, darf sich als Lehrkraft registrieren.
    match /sessions/{uid} {
      allow read: if signedIn() && request.auth.uid == uid;
      allow create, update: if signedIn() && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['key', 'createdAt'])
        && request.resource.data.key == teacherKey();
      allow delete: if isAdmin();
    }

    match /classes/{id}  { allow read: if canRead(); allow write: if isAdmin(); }
    match /teachers/{id} { allow read: if canRead(); allow write: if isAdmin(); }
    match /dates/{id}    { allow read: if canRead(); allow write: if isAdmin(); }

    match /plans/{classId} {
      allow read: if canRead();
      allow write: if isAdmin();
      match /chunks/{chunkId} {
        allow read: if canRead();
        allow write: if isAdmin();
      }
    }

    // Klassenbucheinträge: ID = <klassenId>_<datum>, Datum muss ein angelegter Termin sein.
    match /entries/{entryId} {
      allow read: if canRead();
      allow create, update: if canRead()
        && request.resource.data.keys().hasOnly(['classId', 'date', 'teacherId', 'teacherName',
             'quran', 'bildung', 'themen', 'bemerkungen', 'createdAt', 'updatedAt'])
        && request.resource.data.classId is string
        && request.resource.data.date is string
        && entryId == request.resource.data.classId + '_' + request.resource.data.date
        && exists(/databases/$(db)/documents/dates/$(request.resource.data.date))
        && exists(/databases/$(db)/documents/classes/$(request.resource.data.classId))
        && shortText(request.resource.data, 'quran')
        && shortText(request.resource.data, 'bildung')
        && shortText(request.resource.data, 'themen')
        && shortText(request.resource.data, 'bemerkungen')
        && shortText(request.resource.data, 'teacherName');
      allow delete: if isAdmin();
    }
  }
}
```
