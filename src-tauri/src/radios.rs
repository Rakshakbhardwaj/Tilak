use serde::Serialize;
use windows::Devices::Radios::{Radio, RadioKind, RadioState};
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};


fn es<E: ToString>(e: E) -> String {
    e.to_string()
}

fn mta<T, F>(f: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, String> + Send + 'static,
{
    std::thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let r = f();
        CoUninitialize();
        r
    })
    .join()
    .map_err(|_| "radio thread failed".to_string())?
}

#[derive(Serialize)]
pub struct Radios {
    wifi: Option<bool>,
    bluetooth: Option<bool>,
}

#[tauri::command]
pub async fn radio_get() -> Result<Radios, String> {
    mta(|| {
        let list = Radio::GetRadiosAsync().map_err(es)?.join().map_err(es)?;
        let (mut wifi, mut bluetooth) = (None, None);
        for r in list {
            let on = r.State().map_err(es)? == RadioState::On;
            match r.Kind().map_err(es)? {
                RadioKind::WiFi => wifi = Some(on),
                RadioKind::Bluetooth => bluetooth = Some(on),
                _ => {}
            }
        }
        Ok(Radios { wifi, bluetooth })
    })
}

#[tauri::command]
pub async fn radio_set(kind: String, on: bool) -> Result<(), String> {
    mta(move || {
        let _ = Radio::RequestAccessAsync().map_err(es)?.join();
        let want = match kind.as_str() {
            "wifi" => RadioKind::WiFi,
            "bluetooth" => RadioKind::Bluetooth,
            _ => return Err("Unknown radio".into()),
        };
        let state = if on { RadioState::On } else { RadioState::Off };
        let list = Radio::GetRadiosAsync().map_err(es)?.join().map_err(es)?;
        for r in list {
            if r.Kind().map_err(es)? == want {
                r.SetStateAsync(state).map_err(es)?.join().map_err(es)?;
            }
        }
        Ok(())
    })
}