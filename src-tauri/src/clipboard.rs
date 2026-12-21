use std::{
    borrow::Cow,
    io::Cursor,
    sync::atomic::{AtomicBool, Ordering},
    thread,
    time::Duration,
};

use arboard::{Clipboard, ImageData};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use tauri::{AppHandle, Emitter};
use windows::core::w;
use windows::Win32::System::DataExchange::{
    GetClipboardSequenceNumber, IsClipboardFormatAvailable, RegisterClipboardFormatW,
};

static PAUSED: AtomicBool = AtomicBool::new(false);

#[derive(Clone, Serialize)]
struct ClipPayload {
    kind: String,
    content: String,
}

// Password managers mark their copies so history tools skip them
fn excluded() -> bool {
    unsafe {
        let a = RegisterClipboardFormatW(w!("ExcludeClipboardContentFromMonitorProcessing"));
        let b = RegisterClipboardFormatW(w!("Clipboard Viewer Ignore"));
        (a != 0 && IsClipboardFormatAvailable(a).is_ok())
            || (b != 0 && IsClipboardFormatAvailable(b).is_ok())
    }
}

fn encode_image(img: ImageData<'_>) -> Option<ClipPayload> {
    let (w, h) = (img.width as u32, img.height as u32);
    if w == 0 || h == 0 || (w as u64) * (h as u64) > 40_000_000 {
        return None;
    }
    let rgba = image::RgbaImage::from_raw(w, h, img.bytes.into_owned())?;
    let dynimg = image::DynamicImage::ImageRgba8(rgba);
    // keep the database small: shrink big images (never enlarge small ones)
    let small = if w > 800 || h > 800 { dynimg.thumbnail(800, 800) } else { dynimg };
    let mut cur = Cursor::new(Vec::new());
    small.write_to(&mut cur, image::ImageFormat::Png).ok()?;
    Some(ClipPayload { kind: "image".into(), content: STANDARD.encode(cur.into_inner()) })
}

fn read_clip() -> Option<ClipPayload> {
    let mut cb = Clipboard::new().ok()?;
    if let Ok(t) = cb.get_text() {
        if !t.trim().is_empty() {
            let content: String = t.chars().take(100_000).collect();
            return Some(ClipPayload { kind: "text".into(), content });
        }
    }
    if let Ok(img) = cb.get_image() {
        return encode_image(img);
    }
    None
}

pub fn start_watcher(app: AppHandle) {
    thread::spawn(move || {
        let mut last = unsafe { GetClipboardSequenceNumber() };
        loop {
            thread::sleep(Duration::from_millis(400));
            let seq = unsafe { GetClipboardSequenceNumber() };
            if seq == last {
                continue;
            }
            if PAUSED.load(Ordering::Relaxed) || excluded() {
                last = seq;
                continue;
            }
            thread::sleep(Duration::from_millis(120)); // apps write several formats in a row
            let mut payload = None;
            for _ in 0..4 {
                payload = read_clip();
                if payload.is_some() {
                    break;
                }
                thread::sleep(Duration::from_millis(120)); // clipboard may be busy
            }
            last = unsafe { GetClipboardSequenceNumber() };
            if let Some(p) = payload {
                let _ = app.emit("clipboard-new", p);
            }
        }
    });
}

#[tauri::command]
pub fn clip_pause(paused: bool) {
    PAUSED.store(paused, Ordering::Relaxed);
}

#[tauri::command]
pub fn clip_copy_text(text: String) -> Result<(), String> {
    Clipboard::new()
        .map_err(|e| e.to_string())?
        .set_text(text)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn clip_copy_image(b64: String) -> Result<(), String> {
    let bytes = STANDARD.decode(b64).map_err(|e| e.to_string())?;
    let img = image::load_from_memory(&bytes).map_err(|e| e.to_string())?.to_rgba8();
    let (w, h) = img.dimensions();
    Clipboard::new()
        .map_err(|e| e.to_string())?
        .set_image(ImageData {
            width: w as usize,
            height: h as usize,
            bytes: Cow::Owned(img.into_raw()),
        })
        .map_err(|e| e.to_string())
}