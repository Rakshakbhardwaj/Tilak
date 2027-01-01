mod clipboard;
mod screentime;
mod system;
mod shelf;
mod apps;
mod shots;
mod media;
mod phone;
mod toast;
mod radios;
mod wallpaper;
mod assistant;
mod actions;
mod intent;
mod speech;
mod voice;

use std::sync::atomic::{AtomicBool, AtomicI32, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Emitter, LogicalSize, Manager, PhysicalPosition, WebviewWindow,
};
use tauri_plugin_sql::{Migration, MigrationKind};

static LAST_MAX: AtomicBool = AtomicBool::new(false);
static DISPLAY: AtomicI32 = AtomicI32::new(-1);

// Put the window at the top center of the chosen monitor (-1 = primary)
fn place_w(win: &WebviewWindow, index: i32, width_px: i32) {
    let monitors = win.available_monitors().unwrap_or_default();
    let chosen = if index >= 0 { monitors.get(index as usize).cloned() } else { None };
    let mon = chosen.or_else(|| win.primary_monitor().ok().flatten());
    if let Some(m) = mon {
        let x = m.position().x + (m.size().width as i32 - width_px) / 2;
        let _ = win.set_position(PhysicalPosition::new(x, m.position().y));
    }
}

fn place(win: &WebviewWindow, index: i32) {
    let w = win.outer_size().map(|s| s.width as i32).unwrap_or(0);
    place_w(win, index, w);
}

#[tauri::command]
fn place_notch(win: WebviewWindow, index: i32) {
    DISPLAY.store(index, Ordering::Relaxed);
    place(&win, index);
}

// Make the window exactly as big as the notch, so it never blocks clicks
#[tauri::command]
fn resize_notch(win: WebviewWindow, width: f64, height: f64) {
    let _ = win.set_size(LogicalSize::new(width, height));
    let scale = win.scale_factor().unwrap_or(1.0);
    place_w(&win, DISPLAY.load(Ordering::Relaxed), (width * scale).round() as i32);
}

#[tauri::command]
fn list_monitors(win: WebviewWindow) -> Vec<String> {
    win.available_monitors()
        .unwrap_or_default()
        .iter()
        .enumerate()
        .map(|(i, m)| format!("Display {} ({}x{})", i + 1, m.size().width, m.size().height))
        .collect()
}

#[tauri::command]
fn set_notch_visible(win: WebviewWindow, visible: bool) {
    if visible {
        let _ = win.show();
    } else {
        let _ = win.hide();
    }
}

// Cursor position relative to the top-center of the notch window (for the eyes)
#[tauri::command]
fn cursor_offset(win: WebviewWindow) -> Result<(f64, f64), String> {
    let c = win.cursor_position().map_err(|e| e.to_string())?;
    let p = win.outer_position().map_err(|e| e.to_string())?;
    let s = win.outer_size().map_err(|e| e.to_string())?;
    Ok((c.x - (p.x as f64 + s.width as f64 / 2.0), c.y - p.y as f64))
}

// True when another app is maximized or fullscreen (for Smart mode)
#[tauri::command]
fn foreground_maximized() -> bool {
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::RECT;
        use windows::Win32::UI::WindowsAndMessaging::*;
        unsafe {
            let h = GetForegroundWindow();
            if h.is_invalid() {
                return LAST_MAX.load(Ordering::Relaxed);
            }
            // If our own notch has focus, keep the last answer
            let mut pid = 0u32;
            GetWindowThreadProcessId(h, Some(&mut pid));
            if pid == std::process::id() {
                return LAST_MAX.load(Ordering::Relaxed);
            }
            let mut buf = [0u16; 64];
            let n = GetClassNameW(h, &mut buf) as usize;
            let class = String::from_utf16_lossy(&buf[..n]);
            let result = if matches!(class.as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd") {
                false // desktop and taskbar do not count
            } else {
                let mut r = RECT::default();
                let _ = GetWindowRect(h, &mut r);
                let full = r.left <= 0
                    && r.top <= 0
                    && r.right >= GetSystemMetrics(SM_CXSCREEN)
                    && r.bottom >= GetSystemMetrics(SM_CYSCREEN);
                IsZoomed(h).as_bool() || full
            };
            LAST_MAX.store(result, Ordering::Relaxed);
            return result;
        }
    }
    #[cfg(not(windows))]
    {
        false
    }
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

// Opens the Settings window (or brings it to the front if already open)
#[tauri::command]
async fn open_settings(app: tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    let _ = tauri::WebviewWindowBuilder::new(
        &app,
        "settings",
        tauri::WebviewUrl::App("index.html".into()),
    )
    .title("Tilak Settings")
    .inner_size(980.0, 660.0)
    .min_inner_size(820.0, 540.0)
    .center()
    .build();
}

// Main color of the current Windows wallpaper, as "#rrggbb"
#[tauri::command]
fn wallpaper_color() -> Result<String, String> {
    use std::os::windows::process::CommandExt;

    let out = std::process::Command::new("reg")
        .args(["query", r"HKCU\Control Panel\Desktop", "/v", "WallPaper"])
        .creation_flags(0x08000000) // no console window
        .output()
        .map_err(|e| e.to_string())?;
    let text = String::from_utf8_lossy(&out.stdout).to_string();
    let mut path = text
        .lines()
        .find(|l| l.contains("WallPaper"))
        .and_then(|l| l.split("REG_SZ").nth(1))
        .map(|s| s.trim().to_string())
        .unwrap_or_default();

    if path.is_empty() || !std::path::Path::new(&path).exists() {
        let appdata = std::env::var("APPDATA").map_err(|e| e.to_string())?;
        path = format!(r"{}\Microsoft\Windows\Themes\TranscodedWallpaper", appdata);
    }

    let img = image::ImageReader::open(&path)
        .map_err(|e| e.to_string())?
        .with_guessed_format()
        .map_err(|e| e.to_string())?
        .decode()
        .map_err(|e| e.to_string())?
        .thumbnail(48, 48)
        .to_rgb8();

    // average color, giving more weight to colorful pixels
    let (mut r, mut g, mut b, mut w) = (0f64, 0f64, 0f64, 0f64);
    for p in img.pixels() {
        let (pr, pg, pb) = (p[0] as f64, p[1] as f64, p[2] as f64);
        let wt = 1.0 + (pr.max(pg).max(pb) - pr.min(pg).min(pb)) * 2.0;
        r += pr * wt;
        g += pg * wt;
        b += pb * wt;
        w += wt;
    }
    let (mut r, mut g, mut b) = (r / w, g / w, b / w);
    let mx = r.max(g).max(b);
    if mx > 0.0 && mx < 170.0 {
        let k = 170.0 / mx; // brighten so the outline is visible
        r *= k;
        g *= k;
        b *= k;
    }
    Ok(format!("#{:02x}{:02x}{:02x}", r.min(255.0) as u8, g.min(255.0) as u8, b.min(255.0) as u8))
}

const INIT_SQL: &str = "
CREATE TABLE IF NOT EXISTS kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  due_at INTEGER,
  done INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS clipboard (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  content TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS shelf (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT NOT NULL,
  name TEXT NOT NULL,
  added_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS screentime (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  app TEXT NOT NULL,
  seconds INTEGER NOT NULL DEFAULT 0,
  UNIQUE(day, app)
);
";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
        tauri::Builder::default()
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("notch") {
                let _ = w.show();
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))

        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(
                    "sqlite:tilak.db",
                    vec![
                        Migration {
                            version: 1,
                            description: "create_core_tables",
                            sql: INIT_SQL,
                            kind: MigrationKind::Up,
                        },
                        Migration {
                            version: 2,
                            description: "reminders_notified",
                            sql: "ALTER TABLE reminders ADD COLUMN notified INTEGER NOT NULL DEFAULT 0;",
                            kind: MigrationKind::Up,
                        },
                        Migration {
                            version: 3,
                            description: "calendar_events",
                            sql: "CREATE TABLE IF NOT EXISTS events (
                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                    title TEXT NOT NULL,
                                    day TEXT NOT NULL,
                                    start_min INTEGER,
                                    notified INTEGER NOT NULL DEFAULT 0,
                                    created_at INTEGER NOT NULL
                                  );",
                            kind: MigrationKind::Up,
                        },
                        Migration {
                            version: 4,
                            description: "notifications",
                            sql: "CREATE TABLE IF NOT EXISTS notifications (
                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                    text TEXT NOT NULL,
                                    kind TEXT NOT NULL DEFAULT 'info',
                                    created_at INTEGER NOT NULL,
                                    read INTEGER NOT NULL DEFAULT 0
                                  );",
                            kind: MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            place_notch,
            resize_notch,
            list_monitors,
            set_notch_visible,
            cursor_offset,
            foreground_maximized,
            quit_app,
            open_settings,
            wallpaper_color,
            clipboard::clip_pause,
            clipboard::clip_copy_text,
            clipboard::clip_copy_image,
            screentime::screentime_drain,
            screentime::screentime_track,
            system::sys_stats,
            system::power_status,
            system::volume_get,
            system::volume_set,
            system::volume_mute,
            system::brightness_get,
            system::brightness_set,
            system::wifi_ssid,
            system::dark_get,
            system::dark_set,
            system::lock_pc,
            system::open_windows_settings,
            shelf::shelf_stat,
            shelf::file_thumb,
            shelf::open_path,
            shelf::reveal_path,
            shelf::drag_icon,
            apps::apps_list,
            apps::app_launch,
            shots::shot_full,
            shots::shot_window,
            shots::snip_start,
            shots::snip_image,
            shots::snip_ready,
            shots::snip_finish,
            shots::snip_cancel,
            shots::shot_list,
            shots::shot_copy,
            shots::shot_delete,
            shots::shots_open_dir,
            media::media_get,
            media::media_thumb,
            media::media_control,
            media::media_seek,
            phone::phone_ips,
            phone::phone_status,
            phone::phone_start,
            phone::phone_stop,
            phone::phone_new_pin,
            phone::phone_share,
            phone::phone_unshare,
            phone::phone_list,
            phone::phone_open_dir,
            toast::toast,
            shelf::open_data_dir,
            radios::radio_get,
            radios::radio_set,
            wallpaper::wallpaper_image,
            assistant::ai_set_config,
            assistant::ai_set_persona,
            assistant::ai_status,
            assistant::ai_unload_all,
            assistant::ai_cancel,
            assistant::ai_clear,
            assistant::ai_ask,
            assistant::ai_quick,
            voice::voice_set_config,
            voice::voice_stop,
            voice::voice_list,
            voice::voice_test
        ])
        .setup(|app| {
            let win = app.get_webview_window("notch").unwrap();
            place(&win, -1);
            win.show()?;
            clipboard::start_watcher(app.handle().clone());
            screentime::start_tracker();

            // Tray icon: brings the notch back if you hide it
            let show = MenuItem::with_id(app, "show", "Show notch", true, None::<&str>)?;
            let hide = MenuItem::with_id(app, "hide", "Hide notch", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &hide, &quit])?;

            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(|app, ev| match ev.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("notch") {
                            let _ = w.show();
                        }
                        let _ = app.emit("notch-shown", ());
                    }
                    "hide" => {
                        if let Some(w) = app.get_webview_window("notch") {
                            let _ = w.hide();
                        }
                        let _ = app.emit("notch-hidden", ());
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running app");
}