use std::{io::Cursor, os::windows::process::CommandExt, path::Path, process::Command};

use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;

#[derive(Serialize)]
pub struct Stat {
    exists: bool,
    size: u64,
    is_dir: bool,
}

#[tauri::command]
pub fn shelf_stat(paths: Vec<String>) -> Vec<Stat> {
    paths
        .iter()
        .map(|p| match std::fs::metadata(p) {
            Ok(m) => Stat { exists: true, size: m.len(), is_dir: m.is_dir() },
            Err(_) => Stat { exists: false, size: 0, is_dir: false },
        })
        .collect()
}

// Small preview (96 px) for picture files
#[tauri::command]
pub async fn file_thumb(path: String) -> Option<String> {
    let ext = Path::new(&path).extension()?.to_string_lossy().to_lowercase();
    if !matches!(ext.as_str(), "png" | "jpg" | "jpeg" | "bmp") {
        return None;
    }
    if std::fs::metadata(&path).ok()?.len() > 25_000_000 {
        return None;
    }
    let img = image::open(&path).ok()?.thumbnail(96, 96);
    let mut cur = Cursor::new(Vec::new());
    img.write_to(&mut cur, image::ImageFormat::Png).ok()?;
    Some(STANDARD.encode(cur.into_inner()))
}

fn checked(path: &str) -> Result<(), String> {
    let p = Path::new(path);
    if p.is_absolute() && p.exists() {
        Ok(())
    } else {
        Err("File not found".into())
    }
}

// Same as double-clicking the file in Explorer
#[tauri::command]
pub fn open_path(path: String) -> Result<(), String> {
    checked(&path)?;
    Command::new("explorer").arg(&path).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn reveal_path(path: String) -> Result<(), String> {
    checked(&path)?;
    Command::new("explorer")
        .raw_arg(format!("/select,\"{}\"", path))
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

// A small picture shown under the mouse while dragging files out
#[tauri::command]
pub fn drag_icon() -> Result<String, String> {
    let p = std::env::temp_dir().join("tilak-drag.png");
    if !p.exists() {
        let img = image::RgbaImage::from_fn(40, 40, |x, y| {
            let edge = x < 2 || y < 2 || x > 37 || y > 37;
            if edge {
                image::Rgba([255, 255, 255, 220])
            } else {
                image::Rgba([251, 146, 60, 200])
            }
        });
        img.save(&p).map_err(|e| e.to_string())?;
    }
    Ok(p.to_string_lossy().to_string())
}
#[tauri::command]
pub fn open_data_dir(app: tauri::AppHandle) -> Result<(), String> {
    use tauri::Manager;
    let d = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Command::new("explorer").arg(d).spawn().map(|_| ()).map_err(|e| e.to_string())
}