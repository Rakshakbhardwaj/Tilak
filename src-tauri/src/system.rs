use std::{
    os::windows::process::CommandExt,
    process::Command,
    sync::{Mutex, OnceLock},
};

use serde::Serialize;
use sysinfo::{Disks, System};
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
};
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
use windows::Win32::System::Shutdown::LockWorkStation;

const NO_WINDOW: u32 = 0x08000000;

/* ---------- helpers ---------- */
fn run(cmd: &str, args: &[&str]) -> Result<String, String> {
    let out = Command::new(cmd)
        .args(args)
        .creation_flags(NO_WINDOW)
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&out.stdout).to_string())
}

fn ps(script: &str) -> Result<String, String> {
    run(
        "powershell",
        &["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
    )
}




/* ---------- CPU, RAM, disk ---------- */

#[derive(Serialize)]
pub struct Sys {
    cpu: f32,
    ram_used: u64,
    ram_total: u64,
    disk_used: u64,
    disk_total: u64,
    cpu_name: String,
    cores: usize,
    uptime: u64,
}

static SYS: OnceLock<Mutex<System>> = OnceLock::new();

#[tauri::command]
pub fn sys_stats() -> Sys {
    let m = SYS.get_or_init(|| {
        Mutex::new(
            System::new_all().expect("Failed to initialize system information")
        )
    });

    let mut sys = m.lock().unwrap_or_else(|e| e.into_inner());

    sys.refresh_cpu_usage();
    sys.refresh_memory();

    // Disk information
    let drive = std::env::var("SystemDrive")
        .unwrap_or_else(|_| "C:".to_string());

    let mut total = 0u64;
    let mut free = 0u64;

    if let Ok(disks) = Disks::new_with_refreshed_list() {
        for d in &disks {
            let mount = d.mount_point().to_string_lossy();

            if mount.eq_ignore_ascii_case(&format!("{}\\", drive)) {
                total = d.total_space();
                free = d.available_space();
                break;
            }
        }
    }

    Sys {
        cpu: sys.global_cpu_usage(),
        ram_used: sys.used_memory(),
        ram_total: sys.total_memory(),

        disk_used: total.saturating_sub(free),
        disk_total: total,

        cpu_name: sys.cpus()
            .first()
            .map(|c| c.brand().trim().to_string())
            .unwrap_or_default(),

        cores: sys.cpus().len(),

        uptime: System::uptime().unwrap_or(0),
    }
}
    



/* ---------- battery ---------- */
#[derive(Serialize)]
pub struct Power {
    has_battery: bool,
    percent: u32,
    ac: bool,
    charging: bool,
    secs_left: Option<u32>,
}

#[tauri::command]
pub fn power_status() -> Power {
    unsafe {
        let mut s = SYSTEM_POWER_STATUS::default();
        let _ = GetSystemPowerStatus(&mut s);
        let has = (s.BatteryFlag & 128) == 0 && s.BatteryLifePercent != 255;
        Power {
            has_battery: has,
            percent: if has { s.BatteryLifePercent as u32 } else { 0 },
            ac: s.ACLineStatus == 1,
            charging: (s.BatteryFlag & 8) != 0,
            secs_left: if s.BatteryLifeTime == u32::MAX { None } else { Some(s.BatteryLifeTime) },
        }
    }
}

/* ---------- volume (Windows Core Audio) ---------- */
#[derive(Serialize)]
pub struct Vol {
    level: u32,
    muted: bool,
}

// COM works best on a fresh thread, so each call uses its own short one
fn with_volume<T, F>(f: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce(&IAudioEndpointVolume) -> windows::core::Result<T> + Send + 'static,
{
    std::thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let r: windows::core::Result<T> = (|| {
            let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let dev = en.GetDefaultAudioEndpoint(eRender, eConsole)?;
            let vol: IAudioEndpointVolume = dev.Activate(CLSCTX_ALL, None)?;
            f(&vol)
        })();
        CoUninitialize();
        r.map_err(|e| e.to_string())
    })
    .join()
    .map_err(|_| "audio thread failed".to_string())?
}

#[tauri::command]
pub async fn volume_get() -> Result<Vol, String> {
    with_volume(|v| unsafe {
        Ok(Vol {
            level: (v.GetMasterVolumeLevelScalar()? * 100.0).round() as u32,
            muted: v.GetMute()?.as_bool(),
        })
    })
}

#[tauri::command]
pub async fn volume_set(level: u32) -> Result<(), String> {
    let level = level.min(100);
    with_volume(move |v| unsafe {
        v.SetMasterVolumeLevelScalar(level as f32 / 100.0, std::ptr::null())?;
        if level > 0 {
            v.SetMute(false, std::ptr::null())?;
        }
        Ok(())
    })
}

#[tauri::command]
pub async fn volume_mute(muted: bool) -> Result<(), String> {
    with_volume(move |v| unsafe { v.SetMute(muted, std::ptr::null()) })
}

/* ---------- brightness (laptop screens) ---------- */
#[tauri::command]
pub async fn brightness_get() -> Result<u32, String> {
    let o = ps("(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1).CurrentBrightness")?;
    o.trim()
        .parse()
        .map_err(|_| "Brightness control is not available on this display".to_string())
}

#[tauri::command]
pub async fn brightness_set(level: u32) -> Result<(), String> {
    let l = level.min(100);
    ps(&format!(
        "Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{{Timeout=[uint32]1;Brightness=[byte]{l}}}"
    ))
    .map(|_| ())
}

/* ---------- Wi-Fi name ---------- */
#[tauri::command]
pub async fn wifi_ssid() -> Option<String> {
    let o = run("netsh", &["wlan", "show", "interfaces"]).ok()?;
    o.lines()
        .map(str::trim)
        .find(|l| l.starts_with("SSID")) // "BSSID" starts with B, so it is skipped
        .and_then(|l| l.split_once(':'))
        .map(|(_, v)| v.trim().to_string())
        .filter(|s| !s.is_empty())
}

/* ---------- dark mode ---------- */
const PERS: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";

#[tauri::command]
pub async fn dark_get() -> bool {
    run("reg", &["query", PERS, "/v", "AppsUseLightTheme"])
        .map(|o| o.split_whitespace().last() == Some("0x0"))
        .unwrap_or(false)
}

#[tauri::command]
pub async fn dark_set(dark: bool) -> Result<(), String> {
    let v = if dark { "0" } else { "1" };
    for name in ["AppsUseLightTheme", "SystemUsesLightTheme"] {
        run("reg", &["add", PERS, "/v", name, "/t", "REG_DWORD", "/d", v, "/f"])?;
    }
    Ok(())
}

/* ---------- lock and Windows settings pages ---------- */
#[tauri::command]
pub fn lock_pc() {
    unsafe {
        let _ = LockWorkStation();
    }
}

// Only "ms-settings:" links are allowed
#[tauri::command]
pub async fn open_windows_settings(page: String) -> Result<(), String> {
    let ok = page.starts_with("ms-settings:")
        && page.chars().all(|c| c.is_ascii_alphanumeric() || c == ':' || c == '-');
    if !ok {
        return Err("Not allowed".into());
    }
    run("cmd", &["/C", "start", "", &page]).map(|_| ())
}