# Erix Stundenplan (Android)

The same app as the browser add-on, as a normal Android app. It also has reminders and a home-screen widget.

Unofficial. Not made by or affiliated with your school.

Step-by-step guide on the website: https://stundenplan.severinwehrle.dev/#download/android

## Install (Android 8 or newer)
1. Get `WISS-Stundenplan.apk` onto your phone (Drive, WhatsApp to yourself, USB) and open it.
2. Allow installing apps from that source when Android asks.
3. If Play Protect warns you, tap "More details" and "Install anyway". It only warns because the app isn't from the Play Store.
4. Open **Erix Stundenplan**, tap "Sign in" and sign in with your school account once.

Updates: the app checks for new versions by itself and shows an "Install" button. Your data and login stay.

## Widget
Long-press the home screen, go to Widgets and pick Stundenplan. It shows your current or next lesson with room and teacher.
Long-press the widget > settings to change the style, background, light/dark and transparency.

## Reminders
In Settings > Notifications you can turn on:
- a reminder before each lesson (5 to 30 minutes before)
- a reminder 2 days before an absence has to be excused
- a message when a new grade shows up

Lesson and absence reminders also come when the app is closed. New grades show up once the app refreshes.

## How it works
- The add-on's interface runs inside the app (`app/src/main/assets/web`).
- The app serves it under the extranet's own address (`/__wissapp/`), so requests to the extranet use your login. Your login stays inside this app.
- If your login expired, the app signs you in again in the background. If Microsoft needs you, the top of the app says so and ↻ shows the sign-in.
- Module descriptions from modulbaukasten.ch go through a small proxy inside the app (`/__wissapp/proxy`).
- Your data is stored in the app's private storage and nowhere else.

## Building
You need JDK 17 or newer and the Android SDK (easiest: install Android Studio).
```
python3 build-android-web.py "../chrome addon" .   # copies the add-on into the app
./gradlew assembleRelease                           # app/build/outputs/apk/release/app-release.apk
```

## Signing key
`wiss-stundenplan.jks` and `keystore.properties` sign the app. Android only installs an update over the old app if it was signed with the same key.
Don't share these two files, don't upload them anywhere, and don't lose them. They're excluded in `.gitignore`.
