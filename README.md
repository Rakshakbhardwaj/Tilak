<div align="center">

# Tilak

**A floating notch for Windows that opens into 18 everyday tools.**

Built with Rust, Tauri 2, React and SQLite. Private by design: no accounts, no analytics, no cloud.

[![Release](https://img.shields.io/github/v/release/YOUR-USERNAME/tilak?color=fb923c)](https://github.com/YOUR-USERNAME/tilak/releases/latest)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D4)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB)
![Rust](https://img.shields.io/badge/Rust-stable-000000)
![React](https://img.shields.io/badge/React-TypeScript-61DAFB)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[**Download**](https://github.com/rakshakbhardwaj/Tilak/releases/latest) ·
[**Website**](https://rakshakbhardwaj.github.io/Tilak/)

<!-- Add a screenshot or GIF here: docs/hero.png -->
<video src="https://github.com/user-attachments/assets/a16a80c2-e548-4db2-9472-a00cf65a62fc" controls width="760"></video>   
</div>

## What it is

Tilak sits at the top of the screen as a small black notch showing the time and battery. Hover it and it expands into a dashboard with a dock of tools: clipboard history, notes, timers, weather, music controls, screenshots, phone-to-PC file transfer and more. It is a native desktop app with real Windows integrations, not a web page in a frame.

## Features

| Area | Tools |
|---|---|
| **Everyday** | Notes (rich text), Calculator, Reminders, Calendar, Clock with world time, Weather |
| **Focus** | Pomodoro, Countdown, Stopwatch with laps, Water reminders, Message banner |
| **System** | CPU, memory, disk and battery monitor, Quick Settings (volume, brightness, dark mode), Screen Time |
| **Files** | Clipboard history, File Shelf, Screenshot (area, window, full screen), App Launcher |
| **Control** | Control center with real Wi-Fi and Bluetooth switches, Do Not Disturb, volume and brightness |
| **Alerts** | Notification Center with history and an unread badge, optional Windows pop-ups |
| **Connect** | Tilak Drop: send files between phone and PC over your own Wi-Fi |
| **Make it yours** | Custom widgets, 4 themes, edge-light effects, glow control with a live wallpaper preview, animated eyes, dock on any edge with hover-to-open, global shortcut, start with Windows |
| **Music** | Album-art pill beside the notch that expands into a full player on hover |

## How it works

```mermaid
flowchart LR
  UI["React + TypeScript<br/>Zustand, Framer Motion, Tailwind"] -- "invoke / events" --> Core
  subgraph Core["Rust (Tauri 2)"]
    CB["Clipboard watcher"]
    ST["Screen-time tracker"]
    SYS["System, audio, media"]
    DROP["Tilak Drop server<br/>axum + TLS"]
  end
  Core --> WIN["Windows APIs<br/>Win32, WinRT, Core Audio"]
  UI --> DB[("SQLite")]
  DROP -- "HTTPS + PIN" --> PHONE["Phone browser"]
```

- The frontend never touches the system directly. It asks Rust, which talks to Windows.
- Background work (clipboard, screen time, media) runs in Rust threads and pushes events to the UI. Polling only runs while something is showing the data.
- Settings and tool data live in a local SQLite database with versioned migrations.
- The notch window resizes to match its content, so the transparent area never blocks clicks on other apps.

## Engineering highlights

**Security and privacy**
- Tilak Drop runs a local HTTPS server with a certificate generated at start. The private key is never written to disk.
- Phones sign in with a random 6-digit PIN. Five wrong attempts lock logins for 60 seconds, and PIN comparison is constant-time.
- The server accepts only private-network clients, listens on a single chosen address, and is off until you start it.
- Uploaded file names are sanitised: no path traversal, no reserved Windows names, and files are never overwritten.
- Clipboard history skips copies that password managers mark as excluded, and can be paused or wiped.
- Notes are sanitised through an allow-list before rendering. The calculator uses its own parser and never calls `eval`.
- All database access uses parameterised queries.

**Performance**
- Idle-aware screen-time tracking: time stops counting after two minutes without input.
- Shared pollers start on first use and stop when nothing needs them.
- Database writes from sliders and typing are debounced.

**Native integration**
- Clipboard sequence numbers, foreground-window detection, idle time, and Core Audio volume.
- Windows media sessions (title, artwork, seek) via WinRT.
- Real Windows toast notifications, Start Menu apps, registry-based dark mode.
- Wi-Fi and Bluetooth switching through the Windows Radios API, and wallpaper reading for the live preview.

## Tech stack

Tauri 2 · Rust · React · TypeScript · Vite · Tailwind CSS · Framer Motion · Zustand · SQLite · axum · rustls

## Project structure

```
src/
  notch/        notch shell, dock, home dashboard, edge light, eyes
  settings/     settings window, onboarding, privacy
  tools/        one folder per tool (notes, timer, clipboard, ...)
  stores/       Zustand stores
  lib/          database, sync, helpers
src-tauri/src/
  clipboard.rs  screentime.rs  system.rs  media.rs
  shelf.rs      shots.rs       apps.rs    phone.rs    toast.rs
```

## Install

Download `Tilak-Setup.exe` from [Releases](https://github.com/YOUR-USERNAME/tilak/releases/latest). It installs for the current user, so no admin password is needed.

Windows may show "Windows protected your PC" because the installer is not code-signed yet. Choose **More info**, then **Run anyway**.

## Build from source

Requires Rust, Node.js 20+ and the Visual Studio C++ build tools.

```bash
npm install
npm run tauri dev      # development
npm run tauri build    # installer
```

## Privacy

Everything stays on your PC in a local SQLite file. The only network use is Weather (the city you choose) and Tilak Drop (your local Wi-Fi). See **Settings, Privacy** for what Tilak reads and one-click data deletion.

## Known limits

- Notifications from other apps cannot be shown. Windows restricts this for unpackaged apps.
- Dragging files out of the shelf is not supported yet. Use the Copy button, then paste.
- Brightness control works on laptop screens only.
- Calendar holidays are a fixed-date list. Add moving festivals as your own events.

## Roadmap

- [ ] Native drag-out from the File Shelf
- [ ] Notch on the left, right and bottom screen edges
- [x] Signed auto-update
- [ ] Code-signed installer
- [ ] More languages

## License

[MIT](LICENSE) © rakshabhardwaj
