# Flatpak (test build)

The Linux desktop app as a Flatpak, for testing only. It is not on Flathub and has no automatic updates.

- App ID: `dev.severinwehrle.stundenplan.Erix`
- Built from source, without internet: the Rust crates are listed in `cargo-sources.json`
- The app's own updater stays off (like the `.deb`/`.rpm`). "Mit dem Computer starten" in the tray menu goes through the desktop's Background portal (`gdbus` call in `set_autostart` in main.rs); the desktop may ask once. It starts with `--hidden`, so only the tray icon appears.
- Data lives in `~/.var/app/dev.severinwehrle.stundenplan.Erix/`, so people who switch from the `.deb`/`.rpm` sign in once again.

| File | What |
|---|---|
| `dev.severinwehrle.stundenplan.Erix.yml` | Build recipe (GNOME 51 runtime, Rust + Node 24 SDK extensions; Tauri needs Rust 1.90 or newer, GNOME 48 only has 1.89) |
| `dev.severinwehrle.stundenplan.Erix.metainfo.xml` | Store page: texts, screenshots (from `docs/screenshots/`), releases |
| `dev.severinwehrle.stundenplan.Erix.desktop` | App menu entry |
| `cargo-sources.json` | All Rust crates with checksums. Made by `scripts/flatpak-cargo-sources.py` |

## Test build

GitHub › Actions › **Flatpak test build** › Run workflow (it also runs when these files change). It builds this checkout and attaches `erix-stundenplan.flatpak` to the run. On a Linux computer:

```
flatpak install --user erix-stundenplan.flatpak
flatpak run dev.severinwehrle.stundenplan.Erix
```

## Not for Flathub

Decided on 30.11.2026: the app is not submitted to Flathub. Its [generative AI policy](https://docs.flathub.org/docs/for-app-authors/requirements) forbids AI-generated or AI-assisted manifests, and AI may not open the pull request or write its texts. The manifest here was written with AI, so don't submit it. A submission would need a new manifest written without AI and a disclosure of the AI-written parts of the app.

If `Cargo.lock` changes, run `python3 scripts/flatpak-cargo-sources.py` so the test build keeps working.
