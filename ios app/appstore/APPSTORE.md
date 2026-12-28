# App Store Connect: Erix Stundenplan (iOS)

Everything you need to fill in on App Store Connect, field by field. German (primary language,
the students are in Switzerland) plus English as a second localisation. The character limits
Apple enforces are in brackets; every text here fits.

Screenshots: `appstore/screenshots/de/` (7 PNGs, **1206 × 2622 px**).
Header image: `appstore/screenshots/header.png` (**5244 × 2950 px**).
Rebuild both any time with `python3 appstore/make_screens.py`.

---

## 1. App Information

| Field | Value |
|---|---|
| Name (30) | **Erix Stundenplan (inoffiziell)** |
| Subtitle (30) – DE | **Lektionen, Noten & Prüfungen** |
| Subtitle (30) – EN | **Classes, grades & exams** |
| Bundle ID | `dandev.Wiss-Stundenplan` |
| Primary language | German (Switzerland) – or German if CH isn't offered |
| Primary category | **Education** |
| Secondary category | **Productivity** |
| Content rights | **Yes, it contains, shows, or accesses third-party content, and I have the necessary rights** – the app loads the student's own data from the school extranet and public module info from modulbaukasten.ch |
| Age rating | **4+** – answer "None" to everything; "Unrestricted Web Access": **No** (the app only opens the school extranet and its sign-in; other links open in Safari view) |

## 2. Pricing and Availability

- Price: **Free**, no in-app purchases.
- Availability: **Switzerland** is enough (the school is in Switzerland). Add Germany/Austria/Liechtenstein only if you want.

## 3. App Privacy (the "nutrition label")

Answer **"Yes, we collect data"** only because of the optional device sync; everything else stays on the phone.

| Data type | Collected? | Linked to the user? | Tracking? | Purpose |
|---|---|---|---|---|
| Other User Content (notes, homework, exam corrections, requested absences, chosen settings – only when the user turns on device sync) | Yes | **No** | No | App Functionality |

Not collected: name, e-mail, password, grades/timetable on a server, location, identifiers,
usage data, diagnostics. School data comes from the school extranet and is stored only on the device
(passwords are never read: sign-in happens on the official school / Microsoft pages).

- **Privacy Policy URL:** `https://github.com/Nicolas-Wehrle/Wiss-Stundenplan/blob/main/PRIVACY-de.md`
  (covers the iPhone app too)
- **Support URL:** `https://github.com/Nicolas-Wehrle/Wiss-Stundenplan/issues`
- **Marketing URL (optional):** `https://stundenplan.severinwehrle.dev`

## 4. Texts for the next version (German)

### Promotional Text (170) – can be changed any time without a review
> Neu: Hausaufgaben, Erinnerungen an Prüfungen und eine Prognose für deine Schlussnote. Und du erfährst, wenn sich eine Lektion ändert.

### Description (4000)
```
Dein ganzer Schulalltag in einer App. Erix Stundenplan zeigt dir Lektionen, Prüfungen, Noten, Absenzen und freie Räume übersichtlich auf deinem iPhone.

Du meldest dich einfach mit deinem Schulkonto auf der offiziellen Anmeldeseite an. Dein Passwort liest oder speichert die App nie.

STUNDENPLAN
• Die laufende Lektion mit Raum, Lehrperson und Restzeit auf einen Blick
• Wochenansicht mit allen Lektionen – Zwischenprüfungen sind markiert
• Was als Nächstes kommt, ohne zu suchen

PRÜFUNGEN
• Countdown bis zur nächsten Prüfung
• Alle Termine mit Datum, Zeit, Raum und Modul
• Prüfungen der nächsten 7 und 30 Tage auf einen Blick
• Erinnerung vor jeder Prüfung

HAUSAUFGABEN
• Trage Hausaufgaben direkt bei der Lektion ein und hake sie ab
• Erinnerung, bevor sie fällig sind

NOTEN
• Dein Schnitt, deine Bestnote, abgeschlossene Module und ungenügende Noten
• Diagramm mit deinem Verlauf – tippe auf einen Punkt für Modul, Note und Datum
• Alle Modulnoten in einer klaren Liste
• Prognose für die Schlussnote (Informatiker/in EFZ)

ABSENZEN
• Offene Absenzen und wie viele Tage du noch zum Entschuldigen hast
• Anwesenheit als übersichtliches Kalenderraster
• Erinnerung, bevor die Frist abläuft
• Markiere Absenzen als beantragt, dann ist klar, was noch offen ist

FREIE RÄUME
• Sieh, welche Zimmer jetzt oder zu jeder anderen Uhrzeit frei sind
• Ideal für Gruppenarbeiten und Lernen zwischen den Lektionen

WIDGETS UND ERINNERUNGEN
• Widget für den Homescreen mit der nächsten Lektion
• Kleine Widgets für den Sperrbildschirm: Ring mit Restzeit, Lektion mit Raum oder eine Zeile über der Uhr
• Erinnerungen vor Lektionen und vor Absenz-Fristen, auch wenn die App geschlossen ist
• Mitteilung bei neuen Noten und geänderten Lektionen, sobald die App neue Daten lädt

DEIN STIL
• 9 Stile, jeder mit eigenem Aufbau, und eigene Themes
• Hell, dunkel oder automatisch – mit deiner eigenen Akzentfarbe
• Deutsch und Englisch

PRIVAT
• Deine Schuldaten bleiben auf deinem iPhone
• Keine Werbung, kein Tracking, kein Konto bei uns
• Optionale Synchronisation zwischen Geräten – standardmässig aus

Noch kein Konto zur Hand? Mit dem Demokonto probierst du alle Funktionen mit fiktiven Daten aus.

Erix Stundenplan ist ein inoffizielles Schülerprojekt (Open Source auf GitHub). Es ist nicht von deiner Schule.
```

### Keywords (100) – comma, no spaces, words from the name are already indexed
```
Schule,Noten,Prüfung,Absenzen,Lektion,Raum,Berufsschule,Informatik,Lehre,Extranet,Widget,Schnitt
```

### What's New in This Version (4000)
```
• Neuer Name: Erix Stundenplan. Deine Daten und Einstellungen bleiben.
• Hausaufgaben mit Erinnerung
• Erinnerung vor Prüfungen
• Prognose für deine Schlussnote (Informatiker/in EFZ)
• Absenzen als beantragt markieren
• Stundenplan als Kalenderdatei exportieren
• Mitteilung, wenn sich heute oder in den nächsten 3 Tagen eine Lektion ändert, wegfällt oder dazukommt
• Eigene Themes: Eine CSS-Datei ändert das ganze Aussehen
• Die Anmeldung springt nicht mehr von selbst auf. Tippe auf ↻, wenn du dich neu anmelden musst.
• Klare Meldung bei fehlendem Internet oder schlechter Verbindung
• Viele kleine Verbesserungen
```

### Copyright
`2026 Severin Wehrle, Danylo Kovalenko`

## 5. English localisation (add "English (U.K.)" or "English (U.S.)")

**Promotional Text**
> New: homework, exam reminders and a forecast of your final grade. And you find out when a lesson changes.

**Description**
```
Your whole school day in one app. Erix Stundenplan shows your lessons, exams, grades, absences and free rooms clearly on your iPhone.

Just sign in with your school account on the official sign-in page. The app never reads or stores your password.

TIMETABLE
• The current lesson with room, teacher and time left at a glance
• Week view with every lesson – interim exams are marked
• What's next, without searching

EXAMS
• Countdown to your next exam
• Every date with time, room and module
• Exams in the next 7 and 30 days at a glance
• A reminder before every exam

HOMEWORK
• Add homework right at the lesson and tick it off
• A reminder before it is due

GRADES
• Your average, best grade, finished modules and failing grades
• Chart of your progress – tap a point for module, grade and date
• All module grades in one clear list
• Forecast of the final grade (IT apprenticeship, Informatiker/in EFZ)

ABSENCES
• Open absences and how many days you have left to excuse them
• Attendance as a clear calendar grid
• A reminder before the deadline passes
• Mark absences as requested, so you can see what is still to do

FREE ROOMS
• See which rooms are free now or at any other time
• Perfect for group work and studying between lessons

WIDGETS AND REMINDERS
• Home Screen widget with your next lesson
• Small Lock Screen widgets: ring with time left, lesson with room, or one line above the clock
• Reminders before lessons and absence deadlines, even when the app is closed
• Notifications for new grades and changed lessons, whenever the app loads new data

YOUR STYLE
• 9 styles, each with its own layout, and custom themes
• Light, dark or automatic – with your own accent colour
• German and English

PRIVATE
• Your school data stays on your iPhone
• No ads, no tracking, no account with us
• Optional sync between devices – off by default

No account at hand? Try every feature with fictional data in the demo account.

Erix Stundenplan is an unofficial student project (open source on GitHub). It is not made by your school.
```

**Keywords**
```
school,timetable,schedule,grades,exams,absences,room,lesson,student,widget,vocational,IT,apprentice
```

**What's New**
```
• New name: Erix Stundenplan. Your data and settings stay.
• Homework with reminders
• Reminders before exams
• Forecast of your final grade (Informatiker/in EFZ)
• Mark absences as requested
• Export your timetable as a calendar file
• Notification when a lesson today or in the next 3 days changes, is removed or added
• Custom themes: one CSS file changes the whole look
• The sign-in no longer pops up by itself. Tap ↻ when you need to sign in again.
• Clear message when there is no internet or a bad connection
• Many small improvements
```

## 6. App Review Information

- **Sign-in required:** Yes → but **don't** give a school account. Write this in *Notes* instead:

```
The app is for students of a Swiss vocational school. Real data needs a school account,
which we cannot share. Please use the built-in demo account instead:

1. Open the app. Tap "Verstanden" on the privacy page (English: switch the language at the top, then "Got it").
2. Tap "Demokonto testen" (English: "Try demo account").
3. All features now work with fictional data: Woche (timetable), Prüfungen (exams),
   Noten (grades), Absenzen (absences), Räume (free rooms), Settings › Stil (9 styles).
4. Widgets: add "Stundenplan" to the Home Screen and "Stundenplan – Sperrbildschirm" to the
   Lock Screen – they show the next demo lesson.
5. Notifications: Settings › Benachrichtigungen › "Erlauben", then "Test".

Native features: WidgetKit Home and Lock Screen widgets, local notifications scheduled with
UNUserNotificationCenter (lesson reminders, absence deadlines, new grades), Keychain storage,
share sheet for downloads. Sign-in happens on the official school/Microsoft pages; the app never
sees the password. The project is open source:
https://github.com/Nicolas-Wehrle/Wiss-Stundenplan
```

- Contact: your name, phone and e-mail (only Apple sees them).

## 7. Things that can get the app rejected – check before you submit

1. **Guideline 4.2 (minimum functionality / "just a website")** – the app shows the school
   website's data. The review notes above list the native features (widgets, notifications);
   keep them in.
2. **Guideline 5.2 (names of others):** no school name in the name, texts or pictures, and always say
   that the app is unofficial.
3. **Privacy policy** must cover the iOS app (it does).
4. **Build number** must be new for every upload (`update-web.sh` now raises it).
