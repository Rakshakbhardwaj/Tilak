//! Things the assistant is allowed to do on this PC.
//! Each action reuses the same code as the matching Tilak tool.

use serde_json::{json, Value};
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

use crate::intent::{best_app, site_for, valid_url, Act};

fn es<E: ToString>(e: E) -> String {
    e.to_string()
}

/// Runs one action and returns a short sentence describing what happened.
pub async fn run(app: &AppHandle, act: &Act, browsers: bool) -> Result<String, String> {
    match act {
        Act::MediaToggle => {
            crate::media::media_control("toggle".into(), browsers)
                .await
                .map_err(|_| "No media player is open.".to_string())?;
            Ok("Done.".into())
        }
        Act::MediaSet(want) => {
            let Some(m) = now_playing(browsers).await? else {
                return Err("No media player is open.".into());
            };
            let playing = m["playing"].as_bool().unwrap_or(false);
            if playing == *want {
                return Ok(if playing { "It's already playing." } else { "It's already paused." }.into());
            }
            crate::media::media_control("toggle".into(), browsers).await?;
            Ok(if *want { "Playing." } else { "Paused." }.into())
        }
        Act::MediaNext => {
            crate::media::media_control("next".into(), browsers)
                .await
                .map_err(|_| "No media player is open.".to_string())?;
            Ok("Skipped to the next track.".into())
        }
        Act::MediaPrev => {
            crate::media::media_control("prev".into(), browsers)
                .await
                .map_err(|_| "No media player is open.".to_string())?;
            Ok("Went back to the previous track.".into())
        }
        Act::NowPlaying => match now_playing(browsers).await? {
            None => Ok("Nothing is playing right now.".into()),
            Some(m) => {
                let title = m["title"].as_str().unwrap_or("Unknown title");
                let artist = m["artist"].as_str().unwrap_or("");
                let state = if m["playing"].as_bool().unwrap_or(false) { "Playing" } else { "Paused" };
                Ok(if artist.is_empty() {
                    format!("{state}: {title}.")
                } else {
                    format!("{state}: {title} by {artist}.")
                })
            }
        },
        Act::VolumeSet(n) => {
            let n = (*n).min(100);
            crate::system::volume_set(n).await?;
            Ok(format!("Volume set to {n}%."))
        }
        Act::VolumeDelta(d) => {
            let v = serde_json::to_value(crate::system::volume_get().await?).map_err(es)?;
            let cur = v["level"].as_i64().unwrap_or(50);
            let new = (cur + *d as i64).clamp(0, 100) as u32;
            crate::system::volume_set(new).await?;
            Ok(format!("Volume {} to {new}%.", if *d >= 0 { "raised" } else { "lowered" }))
        }
        Act::Mute(m) => {
            crate::system::volume_mute(*m).await?;
            Ok(if *m { "Muted." } else { "Unmuted." }.into())
        }
        Act::OpenUrl(u) => open_url(app, u),
        Act::OpenApp(name) => {
            let raw = crate::apps::apps_list().await?;
            let v: Value = serde_json::from_str(raw.trim()).map_err(es)?;
            let arr: Vec<Value> = if v.is_array() { v.as_array().cloned().unwrap_or_default() } else { vec![v] };
            let list: Vec<(String, String)> = arr
                .iter()
                .filter_map(|a| Some((a["Name"].as_str()?.to_string(), a["AppID"].as_str()?.to_string())))
                .collect();
            let names: Vec<String> = list.iter().map(|x| x.0.clone()).collect();
            if let Some(i) = best_app(name, &names) {
                crate::apps::app_launch(list[i].1.clone())?;
                return Ok(format!("Opening {}.", list[i].0));
            }
            if let Some(site) = site_for(name) {
                open_url(app, site)?;
                return Ok(format!("Opening {name} in your browser."));
            }
            Err(format!("I couldn't find an app called \"{name}\"."))
        }
    }
}

fn open_url(app: &AppHandle, url: &str) -> Result<String, String> {
    if !valid_url(url) {
        return Err("That doesn't look like a web address I can open.".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(es)?;
    Ok("Opening the link.".into())
}

async fn now_playing(browsers: bool) -> Result<Option<Value>, String> {
    let m = crate::media::media_get(browsers).await?;
    Ok(m.map(|m| serde_json::to_value(m).unwrap_or(Value::Null)))
}

/* ---------- clipboard ---------- */
pub fn clip_read() -> Result<String, String> {
    let mut c = arboard::Clipboard::new().map_err(es)?;
    let t = c.get_text().map_err(|_| "The clipboard has no text.".to_string())?;
    if t.trim().is_empty() {
        return Err("The clipboard has no text.".into());
    }
    Ok(t)
}

pub fn clip_write(text: &str) -> Result<(), String> {
    arboard::Clipboard::new().map_err(es)?.set_text(text.to_string()).map_err(es)
}

/* ---------- tools offered to the AI model ---------- */
fn tool(name: &str, desc: &str, props: Value, required: &[&str]) -> Value {
    json!({
        "type": "function",
        "function": {
            "name": name,
            "description": desc,
            "parameters": { "type": "object", "properties": props, "required": required }
        }
    })
}

pub fn tool_defs() -> Value {
    json!([
        tool(
            "media_control",
            "Play, pause, skip or go back on the current media player",
            json!({ "action": { "type": "string", "enum": ["play", "pause", "play_pause", "next", "previous"] } }),
            &["action"]
        ),
        tool("get_now_playing", "Say which song or video is playing right now", json!({}), &[]),
        tool(
            "set_volume",
            "Set the system volume to a level from 0 to 100",
            json!({ "level": { "type": "integer", "minimum": 0, "maximum": 100 } }),
            &["level"]
        ),
        tool(
            "change_volume",
            "Make the system volume louder (positive) or quieter (negative) by an amount",
            json!({ "delta": { "type": "integer", "minimum": -100, "maximum": 100 } }),
            &["delta"]
        ),
        tool("mute", "Mute or unmute the system sound", json!({ "muted": { "type": "boolean" } }), &["muted"]),
        tool("open_app", "Open an installed Windows app by name", json!({ "name": { "type": "string" } }), &["name"]),
        tool("open_url", "Open a web address in the browser", json!({ "url": { "type": "string" } }), &["url"]),
        tool("read_clipboard", "Read the text the user last copied", json!({}), &[]),
        tool(
            "write_clipboard",
            "Put text on the clipboard, for example a drafted email reply",
            json!({ "text": { "type": "string" } }),
            &["text"]
        ),
    ])
}

fn num(v: &Value) -> Option<f64> {
    v.as_f64().or_else(|| v.as_str().and_then(|s| s.trim().trim_end_matches('%').parse().ok()))
}

fn flag(v: &Value) -> Option<bool> {
    v.as_bool().or_else(|| match v.as_str()?.to_lowercase().as_str() {
        "true" | "yes" | "on" => Some(true),
        "false" | "no" | "off" => Some(false),
        _ => None,
    })
}

/// Turns a tool call from the model into an action. Models sometimes send numbers as text.
pub fn call_to_act(name: &str, args: &Value) -> Result<Act, String> {
    match name {
        "media_control" => match args["action"].as_str().unwrap_or("").to_lowercase().as_str() {
            "play" => Ok(Act::MediaSet(true)),
            "pause" => Ok(Act::MediaSet(false)),
            "play_pause" => Ok(Act::MediaToggle),
            "next" => Ok(Act::MediaNext),
            "previous" | "prev" => Ok(Act::MediaPrev),
            other => Err(format!("Unknown media action '{other}'.")),
        },
        "get_now_playing" => Ok(Act::NowPlaying),
        "set_volume" => num(&args["level"])
            .map(|n| Act::VolumeSet(n.clamp(0.0, 100.0) as u32))
            .ok_or_else(|| "set_volume needs a level from 0 to 100.".into()),
        "change_volume" => num(&args["delta"])
            .map(|n| Act::VolumeDelta(n.clamp(-100.0, 100.0) as i32))
            .ok_or_else(|| "change_volume needs a number.".into()),
        "mute" => flag(&args["muted"]).map(Act::Mute).ok_or_else(|| "mute needs true or false.".into()),
        "open_app" => args["name"]
            .as_str()
            .filter(|s| !s.trim().is_empty())
            .map(|s| Act::OpenApp(s.trim().to_string()))
            .ok_or_else(|| "open_app needs a name.".into()),
        "open_url" => args["url"]
            .as_str()
            .filter(|s| !s.trim().is_empty())
            .map(|s| Act::OpenUrl(s.trim().to_string()))
            .ok_or_else(|| "open_url needs a web address.".into()),
        other => Err(format!("Unknown tool '{other}'.")),
    }
}