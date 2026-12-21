
use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session,
    GlobalSystemMediaTransportControlsSessionManager as Manager,
};
use windows::Storage::Streams::DataReader;
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

fn es<E: ToString>(e: E) -> String {
    e.to_string()
}

// WinRT calls run best on a fresh multi-threaded COM thread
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
    .map_err(|_| "media thread failed".to_string())?
}

fn is_browser(id: &str) -> bool {
    let l = id.to_lowercase();
    ["chrome", "edge", "firefox", "brave", "opera", "vivaldi"]
        .iter()
        .any(|b| l.contains(b))
}

fn is_playing(s: &Session) -> bool {
    s.GetPlaybackInfo()
        .and_then(|p| p.PlaybackStatus())
        .map(|st| st.0 == 4)
        .unwrap_or(false)
}

// The session that is playing, otherwise the first one allowed
fn pick(browsers: bool) -> Result<Option<Session>, String> {
    let mgr = Manager::RequestAsync()
        .map_err(es)?
        .join()
        .map_err(es)?;

    let list = mgr.GetSessions().map_err(es)?;
    let mut best: Option<Session> = None;

    for s in list {
        let id = s.SourceAppUserModelId()
            .map(|h| h.to_string_lossy())
            .unwrap_or_default();

        if !browsers && is_browser(&id) {
            continue;
        }

        if is_playing(&s) {
            return Ok(Some(s));
        }

        if best.is_none() {
            best = Some(s);
        }
    }

    Ok(best)
}

fn now_ticks() -> i64 {
    // 100-nanosecond units since 1601
    let ns = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);

    (ns / 100) as i64 + 116_444_736_000_000_000
}

#[derive(Serialize)]
pub struct Media {
    title: String,
    artist: String,
    album: String,
    source: String,
    playing: bool,
    position_ms: u64,
    duration_ms: u64,
}

#[tauri::command]
pub async fn media_get(browsers: bool) -> Result<Option<Media>, String> {
    mta(move || {
        let Some(s) = pick(browsers)? else {
            return Ok(None);
        };

        let props = s.TryGetMediaPropertiesAsync()
            .map_err(es)?
            .join()
            .map_err(es)?;

        let title = props.Title()
            .map(|h| h.to_string_lossy())
            .unwrap_or_default();

        let artist = props.Artist()
            .map(|h| h.to_string_lossy())
            .unwrap_or_default();

        let album = props.AlbumTitle()
            .map(|h| h.to_string_lossy())
            .unwrap_or_default();

        if title.is_empty() && artist.is_empty() {
            return Ok(None);
        }

        let source = s.SourceAppUserModelId()
            .map(|h| h.to_string_lossy())
            .unwrap_or_default();

        let playing = is_playing(&s);

        let (mut pos, mut dur) = (0i64, 0i64);

        if let Ok(t) = s.GetTimelineProperties() {
            let start = t.StartTime().map(|d| d.duration).unwrap_or(0);
            let end = t.EndTime().map(|d| d.duration).unwrap_or(0);
            let p = t.Position().map(|d| d.duration).unwrap_or(0);
            let upd = t.LastUpdatedTime()
                .map(|d| d.universal_time)
                .unwrap_or(0);

            dur = (end - start).max(0);
            pos = (p - start).max(0);

            if playing && upd > 0 {
                pos += (now_ticks() - upd).max(0);
            }

            if dur > 0 {
                pos = pos.min(dur);
            }
        }

        Ok(Some(Media {
            title,
            artist,
            album,
            source,
            playing,
            position_ms: (pos / 10_000) as u64,
            duration_ms: (dur / 10_000) as u64,
        }))
    })
}

// Album art as a data URL
#[tauri::command]
pub async fn media_thumb(browsers: bool) -> Result<Option<String>, String> {
    mta(move || {
        let Some(s) = pick(browsers)? else {
            return Ok(None);
        };

        let props = s.TryGetMediaPropertiesAsync()
            .map_err(es)?
            .join()
            .map_err(es)?;

        let Ok(r) = props.Thumbnail() else {
            return Ok(None);
        };

        let stream = r.OpenReadAsync()
            .map_err(es)?
            .join()
            .map_err(es)?;

        let size = stream.Size().map_err(es)?;

        if size == 0 || size > 5_000_000 {
            return Ok(None);
        }

        let mime = stream.ContentType()
            .map(|h| h.to_string_lossy())
            .unwrap_or_else(|_| "image/jpeg".into());

        let reader = DataReader::CreateDataReader(&stream).map_err(es)?;

        reader.LoadAsync(size as u32)
            .map_err(es)?
            .join()
            .map_err(es)?;

        let mut buf = vec![0u8; size as usize];

        reader.ReadBytes(&mut buf).map_err(es)?;

        Ok(Some(format!(
            "data:{};base64,{}",
            mime,
            STANDARD.encode(buf)
        )))
    })
}

#[tauri::command]
pub async fn media_control(action: String, browsers: bool) -> Result<(), String> {
    mta(move || {
        let Some(s) = pick(browsers)? else {
            return Err("Nothing is playing".into());
        };

        match action.as_str() {
            "toggle" => {
                s.TryTogglePlayPauseAsync()
                    .map_err(es)?
                    .join()
                    .map_err(es)?;
            }
            "next" => {
                s.TrySkipNextAsync()
                    .map_err(es)?
                    .join()
                    .map_err(es)?;
            }
            "prev" => {
                s.TrySkipPreviousAsync()
                    .map_err(es)?
                    .join()
                    .map_err(es)?;
            }
            _ => return Err("Unknown action".into()),
        }

        Ok(())
    })
}

#[tauri::command]
pub async fn media_seek(ms: u64, browsers: bool) -> Result<(), String> {
    mta(move || {
        let Some(s) = pick(browsers)? else {
            return Err("Nothing is playing".into());
        };

        let start = s.GetTimelineProperties()
            .ok()
            .and_then(|t| t.StartTime().ok())
            .map(|d| d.duration)
            .unwrap_or(0);

        s.TryChangePlaybackPositionAsync(start + (ms as i64) * 10_000)
            .map_err(es)?
            .join()
            .map_err(es)?;

        Ok(())
    })
}
