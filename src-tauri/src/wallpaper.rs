use std::{io::Cursor, os::windows::process::CommandExt, process::Command};

use base64::{engine::general_purpose::STANDARD, Engine as _};

fn es<E: ToString>(e: E) -> String {
    e.to_string()
}

// Reads HKCU\Control Panel\Desktop\WallPaper, falls back to Windows' cached copy
fn wallpaper_path() -> Result<String, String> {
    let out = Command::new("reg")
        .args(["query", r"HKCU\Control Panel\Desktop", "/v", "WallPaper"])
        .creation_flags(0x08000000)
        .output()
        .map_err(es)?;
    let text = String::from_utf8_lossy(&out.stdout).to_string();
    let p = text
        .lines()
        .find(|l| l.contains("WallPaper"))
        .and_then(|l| l.split("REG_SZ").nth(1))
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    if !p.is_empty() && std::path::Path::new(&p).exists() {
        return Ok(p);
    }
    let appdata = std::env::var("APPDATA").map_err(es)?;
    Ok(format!(r"{}\Microsoft\Windows\Themes\TranscodedWallpaper", appdata))
}

// Returns a small JPEG as a data URL (no file-access permissions needed)
#[tauri::command]
pub async fn wallpaper_image() -> Result<String, String> {
    let path = wallpaper_path()?;
    let img = image::ImageReader::open(&path)
        .map_err(es)?
        .with_guessed_format()
        .map_err(es)?
        .decode()
        .map_err(es)?
        .thumbnail(1280, 800)
        .to_rgb8();
    let mut cur = Cursor::new(Vec::new());
    image::DynamicImage::ImageRgb8(img)
        .write_to(&mut cur, image::ImageFormat::Jpeg)
        .map_err(es)?;
    Ok(format!("data:image/jpeg;base64,{}", STANDARD.encode(cur.into_inner())))
}