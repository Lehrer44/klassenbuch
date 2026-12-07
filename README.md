# Digitales Klassenbuch

Statische Web-App (HTML, CSS, JavaScript, ohne Build-Schritt) für **GitHub Pages** mit **Firebase** (Authentication + Cloud Firestore).
Sie ist für Laptop und Smartphone optimiert.

**➜ Einrichtung Schritt für Schritt: [ANLEITUNG.md](ANLEITUNG.md)**

| Datei | Zweck |
| --- | --- |
| `index.html` | Lehrkräfte: Klassen → Klassenbuch → Eintrag / Stoffverteilungsplan |
| `admin.html` | Verwaltung: Termine, Klassen, Lehrkräfte, Stoffverteilungspläne, Lehrer-Link |
| `js/config.js` | Firebase-Konfiguration und Schulname |
| `firestore.rules` | Sicherheitsregeln für Firestore |
| `js/backend-firebase.js` | Datenzugriff über Firebase |
| `js/backend-demo.js` | Demo-Modus (localStorage), aktiv solange `config.js` Platzhalter enthält |

## Funktionsweise

- **Admin**: Anmeldung mit E-Mail und Passwort. Freigeschaltet über das Dokument `admins/<UID>`.
- **Lehrkräfte**: brauchen kein Konto. Sie öffnen `index.html?k=<Schlüssel>`. Die App meldet sie im Hintergrund anonym an und hinterlegt den Schlüssel in `sessions/<UID>`. Die Regeln vergleichen ihn mit `secrets/teacher`. Ein neuer Link macht alte Zugänge sofort ungültig.
- **Termine**: Nur vom Admin angelegte Termine sind wählbar, auch zukünftige. Ein Termin gilt für alle oder für ausgewählte Klassen.
- **Einträge**: ein Eintrag pro Klasse und Termin (`entries/<klassenId>_<datum>`). Alle Lehrkräfte dürfen alle Einträge bearbeiten, löschen darf nur der Admin. Keine Pflichtfelder. „Bemerkungen“ erscheinen nur, wenn ausgefüllt.
- **Stoffverteilungspläne**: ein PDF pro Klasse (max. 20 MB), Base64-kodiert in Teilstücken in Firestore gespeichert. Dadurch genügt der kostenlose Spark-Tarif ohne Firebase Storage. Die Anzeige erfolgt mit pdf.js.

## Datenmodell (Firestore)

| Sammlung | Dokument-ID | Felder |
| --- | --- | --- |
| `admins` | Nutzer-UID | beliebig (nur über die Konsole) |
| `classes` | automatisch | `name`, `order` |
| `teachers` | automatisch | `name` |
| `dates` | `JJJJ-MM-TT` | `classIds` (leer = alle), `note` |
| `entries` | `<klassenId>_<datum>` | `classId`, `date`, `teacherId`, `teacherName`, `quran`, `bildung`, `themen`, `bemerkungen`, `createdAt`, `updatedAt` |
| `plans` | `<klassenId>` | `fileName`, `size`, `chunks`, `version`, `updatedAt`; Untersammlung `chunks` |
| `secrets` | `teacher` | `key` |
| `sessions` | Nutzer-UID | `key`, `createdAt` |

## Lokal testen

```bash
python3 -m http.server 8000
```

Danach `http://localhost:8000/` bzw. `http://localhost:8000/admin.html` öffnen.
