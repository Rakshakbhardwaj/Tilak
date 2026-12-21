use std::{os::windows::process::CommandExt, process::Command};

const NO_WINDOW: u32 = 0x08000000;

// Every app in the Start Menu (classic and Store apps) as JSON: [{"Name":..,"AppID":..}]
#[tauri::command]
pub async fn apps_list() -> Result<String, String> {
    let script = "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; Get-StartApps | Sort-Object Name | ConvertTo-Json -Compress";
    let out = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script])
        .creation_flags(NO_WINDOW)
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

#[tauri::command]
pub fn app_launch(id: String) -> Result<(), String> {
    let bad = id.is_empty()
        || id.len() > 400
        || id.contains('"')
        || id.contains('%')
        || id.contains('/')
        || id.contains("..")
        || id.chars().any(|c| c.is_control());
    if bad {
        return Err("Not allowed".into());
    }
    Command::new("explorer")
        .arg(format!("shell:AppsFolder\\{}", id))
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}