use std::{
    borrow::Cow,
    io::Cursor,
    os::windows::process::CommandExt,
    path::{Path, PathBuf},
    process::Command,
    sync::atomic::{AtomicBool, Ordering},
    thread,
    time::Duration,
};

use arboard::{Clipboard, ImageData};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder,
};
use windows::Win32::Foundation::RECT;
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetForegroundWindow, GetSystemMetrics, GetWindowRect, GetWindowThreadProcessId,
    IsIconic, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
};

const NO_WINDOW: u32 = 0x08000000;
static COPY: AtomicBool = AtomicBool::new(true);

fn es<E: ToString>(e: E) -> String {
    e.to_string()
}

fn snip_file() -> PathBuf {
    std::env::temp_dir().join("tilak-snip.png")
}

fn shots_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app.path().picture_dir().map_err(es)?.join("Tilak Screenshots");
    std::fs::create_dir_all(&d).map_err(es)?;
    Ok(d)
}

fn new_path(app: &AppHandle) -> Result<PathBuf, String> {
    let name = format!("Screenshot {}.png", chrono::Local::now().format("%Y-%m-%d %H.%M.%S-%3f"));
    Ok(shots_dir(app)?.join(name))
}

// Only files inside our screenshot folder may be touched
fn inside(app: &AppHandle, path: &str) -> Result<PathBuf, String> {
    let d = shots_dir(app)?.canonicalize().map_err(es)?;
    let p = Path::new(path).canonicalize().map_err(es)?;
    if p.starts_with(&d) {
        Ok(p)
    } else {
        Err("Not a Tilak screenshot".into())
    }
}

/* ---------- capture (Windows PowerShell + System.Drawing) ---------- */
fn capture_rect(x: i32, y: i32, w: i32, h: i32, out: &Path) -> Result<(), String> {
    if w < 1 || h < 1 {
        return Err("Nothing to capture".into());
    }
    let path = out.to_string_lossy().replace('\'', "''");
    let script = format!(
        r#"$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public class TkDpi {{ [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }}'
[void][TkDpi]::SetProcessDPIAware()
$b = New-Object System.Drawing.Bitmap({w},{h})
$g = [System.Drawing.Graphics]::FromImage($b)
$g.CopyFromScreen({x},{y},0,0,$b.Size)
$g.Dispose()
$b.Save('{path}',[System.Drawing.Imaging.ImageFormat]::Png)
$b.Dispose()"#
    );
    let out = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &script])
        .creation_flags(NO_WINDOW)
        .output()
        .map_err(es)?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    Ok(())
}

fn copy_png(path: &Path) -> Result<(), String> {
    let img = image::open(path).map_err(es)?.to_rgba8();
    let (w, h) = img.dimensions();
    Clipboard::new()
        .map_err(es)?
        .set_image(ImageData { width: w as usize, height: h as usize, bytes: Cow::Owned(img.into_raw()) })
        .map_err(es)
}

#[derive(Clone, Serialize)]
struct Saved {
    path: String,
    copied: bool,
}

fn done(app: &AppHandle, path: &Path, copy: bool) {
    let copied = copy && copy_png(path).is_ok();
    let _ = app.emit("screenshot-saved", Saved { path: path.to_string_lossy().to_string(), copied });
}

fn hide_notch(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("notch") {
        let _ = w.hide();
    }
    thread::sleep(Duration::from_millis(280)); // let Windows redraw without the notch
}

fn show_notch(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("notch") {
        let _ = w.show();
    }
}

/* ---------- full screen (all monitors) ---------- */
#[tauri::command]
pub async fn shot_full(app: AppHandle, copy: bool) -> Result<String, String> {
    let path = new_path(&app)?;
    hide_notch(&app);
    let (x, y, w, h) = unsafe {
        (
            GetSystemMetrics(SM_XVIRTUALSCREEN),
            GetSystemMetrics(SM_YVIRTUALSCREEN),
            GetSystemMetrics(SM_CXVIRTUALSCREEN),
            GetSystemMetrics(SM_CYVIRTUALSCREEN),
        )
    };
    let res = capture_rect(x, y, w, h, &path);
    show_notch(&app);
    res?;
    done(&app, &path, copy);
    Ok(path.to_string_lossy().to_string())
}

/* ---------- the window you were just using ---------- */
fn foreground_rect() -> Result<(i32, i32, i32, i32), String> {
    unsafe {
        let h = GetForegroundWindow();
        if h.is_invalid() {
            return Err("No window in front".into());
        }
        let mut buf = [0u16; 64];
        let n = GetClassNameW(h, &mut buf) as usize;
        let class = String::from_utf16_lossy(&buf[..n]);
        if matches!(class.as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd") {
            return Err("Click the window you want to capture first".into());
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(h, Some(&mut pid));
        if pid == std::process::id() {
            return Err("Click the window you want to capture first".into());
        }
        if IsIconic(h).as_bool() {
            return Err("That window is minimized".into());
        }
        let mut r = RECT::default();
        let dwm = DwmGetWindowAttribute(
            h,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut r as *mut RECT as *mut _,
            std::mem::size_of::<RECT>() as u32,
        );
        if dwm.is_err() {
            GetWindowRect(h, &mut r).map_err(es)?;
        }
        let (w, hh) = (r.right - r.left, r.bottom - r.top);
        if w < 2 || hh < 2 {
            return Err("Nothing to capture".into());
        }
        Ok((r.left, r.top, w, hh))
    }
}

#[tauri::command]
pub async fn shot_window(app: AppHandle, copy: bool) -> Result<String, String> {
    let path = new_path(&app)?;
    hide_notch(&app); // Windows then puts the window you were using back in front
    let res = foreground_rect().and_then(|(x, y, w, h)| capture_rect(x, y, w, h, &path));
    show_notch(&app);
    res?;
    done(&app, &path, copy);
    Ok(path.to_string_lossy().to_string())
}

/* ---------- area: frozen screen + selection overlay ---------- */
#[derive(Serialize)]
pub struct SnipImg {
    b64: String,
    w: u32,
    h: u32,
}

#[tauri::command]
pub async fn snip_start(app: AppHandle, copy: bool) -> Result<(), String> {
    COPY.store(copy, Ordering::Relaxed);
    let notch = app.get_webview_window("notch").ok_or("Notch window not found")?;
    // the monitor the notch lives on
    let mon = match notch.current_monitor().map_err(es)? {
        Some(m) => m,
        None => notch.primary_monitor().map_err(es)?.ok_or("No monitor found")?,
    };
    let (p, s) = (*mon.position(), *mon.size());

    hide_notch(&app);
    if let Err(e) = capture_rect(p.x, p.y, s.width as i32, s.height as i32, &snip_file()) {
        show_notch(&app);
        return Err(e);
    }

    if let Some(old) = app.get_webview_window("snip") {
        let _ = old.destroy();
    }
    let win = WebviewWindowBuilder::new(&app, "snip", WebviewUrl::App("index.html".into()))
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false)
        .visible(false)
        .build()
        .map_err(|e| {
            show_notch(&app);
            e.to_string()
        })?;
    let _ = win.set_position(PhysicalPosition::new(p.x, p.y));
    let _ = win.set_size(PhysicalSize::new(s.width, s.height));
    Ok(())
}

#[tauri::command]
pub async fn snip_image() -> Result<SnipImg, String> {
    let img = image::open(snip_file()).map_err(es)?.to_rgb8();
    let (w, h) = img.dimensions();
    let mut cur = Cursor::new(Vec::new());
    image::DynamicImage::ImageRgb8(img)
        .write_to(&mut cur, image::ImageFormat::Jpeg)
        .map_err(es)?;
    Ok(SnipImg { b64: STANDARD.encode(cur.into_inner()), w, h })
}

#[tauri::command]
pub fn snip_ready(app: AppHandle) {
    if let Some(w) = app.get_webview_window("snip") {
        let _ = w.show();
        let _ = w.set_always_on_top(true);
        let _ = w.set_focus();
    }
}

fn close_snip(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("snip") {
        let _ = w.destroy();
    }
    let _ = std::fs::remove_file(snip_file());
    show_notch(app);
}

#[tauri::command]
pub async fn snip_cancel(app: AppHandle) {
    close_snip(&app);
}

#[tauri::command]
pub async fn snip_finish(app: AppHandle, x: f64, y: f64, w: f64, h: f64) -> Result<(), String> {
    let res = (|| -> Result<(), String> {
        let img = image::open(snip_file()).map_err(es)?.to_rgba8();
        let (iw, ih) = img.dimensions();
        let x0 = (x.max(0.0) as u32).min(iw.saturating_sub(1));
        let y0 = (y.max(0.0) as u32).min(ih.saturating_sub(1));
        let w0 = (w.max(0.0) as u32).min(iw - x0);
        let h0 = (h.max(0.0) as u32).min(ih - y0);
        if w0 < 4 || h0 < 4 {
            return Err("Selection too small".into());
        }
        let crop = image::imageops::crop_imm(&img, x0, y0, w0, h0).to_image();
        let path = new_path(&app)?;
        crop.save(&path).map_err(es)?;
        done(&app, &path, COPY.load(Ordering::Relaxed));
        Ok(())
    })();
    close_snip(&app);
    res
}

/* ---------- recent screenshots ---------- */
#[derive(Serialize)]
pub struct Shot {
    name: String,
    path: String,
    modified: u64,
}

#[tauri::command]
pub fn shot_list(app: AppHandle) -> Result<Vec<Shot>, String> {
    let dir = shots_dir(&app)?;
    let mut v: Vec<Shot> = std::fs::read_dir(dir)
        .map_err(es)?
        .filter_map(|e| e.ok())
        .filter(|e| e.path().extension().map(|x| x.eq_ignore_ascii_case("png")).unwrap_or(false))
        .filter_map(|e| {
            let m = e.metadata().ok()?;
            let modified = m.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?.as_secs();
            Some(Shot {
                name: e.file_name().to_string_lossy().to_string(),
                path: e.path().to_string_lossy().to_string(),
                modified,
            })
        })
        .collect();
    v.sort_by(|a, b| b.modified.cmp(&a.modified));
    v.truncate(12);
    Ok(v)
}

#[tauri::command]
pub fn shot_copy(app: AppHandle, path: String) -> Result<(), String> {
    copy_png(&inside(&app, &path)?)
}

#[tauri::command]
pub fn shot_delete(app: AppHandle, path: String) -> Result<(), String> {
    std::fs::remove_file(inside(&app, &path)?).map_err(es)
}

#[tauri::command]
pub fn shots_open_dir(app: AppHandle) -> Result<(), String> {
    let d = shots_dir(&app)?;
    Command::new("explorer").arg(d).spawn().map(|_| ()).map_err(es)
}