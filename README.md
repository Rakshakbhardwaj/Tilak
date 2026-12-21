# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
# Tilak

A floating notch for Windows 10/11 that opens into 18 everyday tools.
Everything stays on your PC.

## Features

- Clipboard history, Notes, Calculator, Timers (Pomodoro, countdown, stopwatch, water)
- Reminders, Calendar, Clock, Weather
- Music controls, Screen Time, System monitor, Quick Settings
- File Shelf, Screenshot, App Launcher, Message banner, Custom widgets
- Tilak Drop: send files between phone and PC over your own Wi-Fi (HTTPS + PIN)
- Edge-light effects, themes, eye animations, global shortcut, start with Windows

## Download

Get `Tilak-Setup.exe` from the [Releases](../../releases) page.

Windows may show "Windows protected your PC" because the installer is not
code-signed yet. Choose **More info**, then **Run anyway**.

## Privacy

No accounts, no analytics, no tracking. Data is stored in a local SQLite file.
The only network use is Weather (your chosen city) and Tilak Drop (local Wi-Fi only).
See Settings, Privacy.

## Known limits

- Notifications from other apps are not shown (Windows restricts this for unpackaged apps).
- Dragging files out of the shelf is not supported yet. Use the Copy button, then paste.
- Brightness control works on laptop screens only.

## Build from source

Requires Rust, Node.js 20+, and the Visual Studio C++ build tools.

```
npm install
npm run tauri dev
npm run tauri build
```

## License

MIT