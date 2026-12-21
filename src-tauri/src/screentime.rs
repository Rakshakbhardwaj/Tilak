use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex, OnceLock,
    },
    thread,
    time::Duration,
};

use windows::core::PWSTR;
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::System::SystemInformation::GetTickCount;
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetForegroundWindow, GetWindowThreadProcessId,
};

static TRACK: AtomicBool = AtomicBool::new(true);

fn usage() -> &'static Mutex<HashMap<String, u64>> {
    static U: OnceLock<Mutex<HashMap<String, u64>>> = OnceLock::new();
    U.get_or_init(|| Mutex::new(HashMap::new()))
}

// Seconds since the last key press or mouse move
fn idle_secs() -> u64 {
    unsafe {
        let mut lii = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        let _ = GetLastInputInfo(&mut lii);
        (GetTickCount().wrapping_sub(lii.dwTime) / 1000) as u64
    }
}

// Name of the program (without .exe) that owns the front window
fn foreground_app() -> Option<String> {
    unsafe {
        let h = GetForegroundWindow();
        if h.is_invalid() {
            return None;
        }
        let mut buf = [0u16; 64];
        let n = GetClassNameW(h, &mut buf) as usize;
        let class = String::from_utf16_lossy(&buf[..n]);
        if matches!(class.as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd") {
            return None; // desktop and taskbar do not count
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(h, Some(&mut pid));
        if pid == 0 || pid == std::process::id() {
            return None; // never count Tilak itself
        }
        let proc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut path = [0u16; 520];
        let mut size = path.len() as u32;
        let ok = QueryFullProcessImageNameW(proc, PROCESS_NAME_WIN32, PWSTR(path.as_mut_ptr()), &mut size)
            .is_ok();
        let _ = CloseHandle(proc);
        if !ok {
            return None; // for example an app running as administrator
        }
        let full = String::from_utf16_lossy(&path[..size as usize]);
        let file = full.rsplit('\\').next()?;
        let stem = file
            .strip_suffix(".exe")
            .or_else(|| file.strip_suffix(".EXE"))
            .unwrap_or(file);
        Some(stem.to_string())
    }
}

pub fn start_tracker() {
    thread::spawn(move || {
        loop {
            thread::sleep(Duration::from_secs(1));
            if !TRACK.load(Ordering::Relaxed) || idle_secs() >= 120 {
                continue;
            }
            if let Some(app) = foreground_app() {
                if matches!(app.as_str(), "LockApp" | "LogonUI") {
                    continue;
                }
                if let Ok(mut m) = usage().lock() {
                    *m.entry(app).or_insert(0) += 1;
                }
            }
        }
    });
}

// Returns the seconds counted since the last call, then starts again from zero
#[tauri::command]
pub fn screentime_drain() -> Vec<(String, u64)> {
    usage()
        .lock()
        .map(|mut m| m.drain().collect())
        .unwrap_or_default()
}

#[tauri::command]
pub fn screentime_track(on: bool) {
    TRACK.store(on, Ordering::Relaxed);
}