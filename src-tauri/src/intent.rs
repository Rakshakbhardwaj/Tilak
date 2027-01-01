//! Pure logic for the assistant: no Windows or Tauri code in here, so it is easy to test.
//! Short commands such as "pause", "volume 40" or "open notepad" are understood here
//! and run at once, without waiting for the AI model.

#[derive(Debug, Clone, PartialEq)]
pub enum Act {
    MediaToggle,
    MediaSet(bool), // true = play, false = pause
    MediaNext,
    MediaPrev,
    NowPlaying,
    VolumeSet(u32),
    VolumeDelta(i32),
    Mute(bool),
    OpenApp(String),
    OpenUrl(String),
}

const LEAD: [&str; 12] = [
    "please", "hey", "hi", "okay", "ok", "can", "could", "would", "will", "you", "just", "kindly",
];
const TAIL: [&str; 3] = ["please", "now", "sir"];

fn clean_words(raw: &str) -> Vec<String> {
    let cleaned: String = raw
        .to_lowercase()
        .chars()
        .filter(|c| *c != '\'' && *c != '\u{2019}')
        .map(|c| if c.is_alphanumeric() || " .:/-%".contains(c) { c } else { ' ' })
        .collect();
    cleaned
        .split_whitespace()
        .map(|w| w.trim_end_matches(|c| c == '.' || c == ':').to_string())
        .filter(|w| !w.is_empty())
        .collect()
}

pub fn core_words(raw: &str) -> Vec<String> {
    let mut w = clean_words(raw);
    while w.first().map_or(false, |x| LEAD.contains(&x.as_str())) {
        w.remove(0);
    }
    while w.last().map_or(false, |x| TAIL.contains(&x.as_str())) {
        w.pop();
    }
    w.retain(|x| x != "the" && x != "my" && x != "a");
    w
}

fn looks_like_domain(name: &str) -> bool {
    let host = name.split('/').next().unwrap_or("");
    if !host.contains('.') || host.starts_with('.') {
        return false;
    }
    let tld = host.rsplit('.').next().unwrap_or("");
    tld.len() >= 2
        && tld.chars().all(|c| c.is_ascii_alphabetic())
        && !matches!(tld, "exe" | "txt" | "pdf" | "docx" | "png" | "jpg" | "zip" | "msi" | "bat" | "cmd" | "lnk")
}

/// Returns an action when the whole sentence is a short, clear command. Otherwise None,
/// and the sentence goes to the AI model.
pub fn parse_instant(raw: &str) -> Option<Act> {
    let w = core_words(raw);
    if w.is_empty() || w.len() > 7 {
        return None;
    }
    let s = w.join(" ");

    let hit = match s.as_str() {
        "pause" | "pause music" | "pause song" | "pause playback" | "pause it" | "pause video" | "stop music"
        | "stop playing" | "stop song" | "stop playback" => Some(Act::MediaSet(false)),
        "play" | "resume" | "continue" | "play music" | "resume music" | "resume playback" | "resume song"
        | "unpause" | "play it" | "keep playing" => Some(Act::MediaSet(true)),
        "toggle music" | "toggle playback" | "play pause" | "play/pause" => Some(Act::MediaToggle),
        "next" | "next song" | "next track" | "skip" | "skip song" | "skip track" | "skip this" | "skip this song"
        | "play next" | "play next song" => Some(Act::MediaNext),
        "previous" | "previous song" | "previous track" | "go back" | "last song" | "last track" | "play previous"
        | "previous one" => Some(Act::MediaPrev),
        "mute" | "mute volume" | "mute sound" | "mute audio" | "silence" => Some(Act::Mute(true)),
        "unmute" | "unmute volume" | "unmute sound" | "unmute audio" => Some(Act::Mute(false)),
        "louder" | "volume up" | "turn it up" | "turn up volume" | "turn volume up" | "increase volume"
        | "raise volume" => Some(Act::VolumeDelta(10)),
        "quieter" | "softer" | "volume down" | "turn it down" | "turn down volume" | "turn volume down"
        | "decrease volume" | "lower volume" | "reduce volume" => Some(Act::VolumeDelta(-10)),
        "whats playing" | "what is playing" | "what song is this" | "what is this song" | "now playing"
        | "what song is playing" | "whats this song" => Some(Act::NowPlaying),
        _ => None,
    };
    if hit.is_some() {
        return hit;
    }

    // "set volume to 40", "volume 40%", "volume up by 20", "lower volume to 20"
    if w.iter().any(|x| x == "volume") {
        let n = w.iter().find_map(|x| x.trim_end_matches('%').parse::<u32>().ok());
        if let Some(n) = n {
            let n = n.min(100);
            let to = w.iter().any(|x| x == "to" || x == "at");
            let up = w.iter().any(|x| matches!(x.as_str(), "up" | "increase" | "raise" | "higher"));
            let down = w.iter().any(|x| matches!(x.as_str(), "down" | "decrease" | "lower" | "reduce"));
            return Some(if to {
                Act::VolumeSet(n)
            } else if up {
                Act::VolumeDelta(n as i32)
            } else if down {
                Act::VolumeDelta(-(n as i32))
            } else {
                Act::VolumeSet(n)
            });
        }
    }

    // "open notepad", "launch spotify", "open github.com"
    if (w[0] == "open" || w[0] == "launch") && w.len() >= 2 {
        let mut rest: Vec<&str> = w[1..].iter().map(|x| x.as_str()).collect();
        while rest.last().map_or(false, |x| matches!(*x, "app" | "application" | "program")) {
            rest.pop();
        }
        if rest.is_empty() {
            return None;
        }
        let name = rest.join(" ");
        if name.starts_with("http://") || name.starts_with("https://") {
            return Some(Act::OpenUrl(name));
        }
        if !name.contains(' ') && looks_like_domain(&name) {
            return Some(Act::OpenUrl(format!("https://{name}")));
        }
        return Some(Act::OpenApp(name));
    }
    None
}

/// Picks the best installed app for a spoken name. Returns its index in `names`.
pub fn best_app(query: &str, names: &[String]) -> Option<usize> {
    let q = query.trim().to_lowercase();
    if q.is_empty() {
        return None;
    }
    let toks: Vec<&str> = q.split_whitespace().collect();
    let mut best: Option<(u8, usize, usize)> = None; // (score, name length, index)
    for (i, n) in names.iter().enumerate() {
        let l = n.to_lowercase();
        let score: u8 = if l == q {
            0
        } else if l.starts_with(q.as_str()) {
            1
        } else if l.split(|c: char| !c.is_alphanumeric()).any(|w| w == q.as_str()) {
            2
        } else if l.contains(q.as_str()) {
            3
        } else if toks.iter().all(|t| l.contains(*t)) {
            4
        } else {
            continue;
        };
        let key = (score, l.chars().count(), i);
        if best.map_or(true, |b| key < b) {
            best = Some(key);
        }
    }
    best.map(|b| b.2)
}

/// Well-known websites for "open youtube" when no such app is installed.
pub fn site_for(name: &str) -> Option<&'static str> {
    match name.trim().to_lowercase().as_str() {
        "youtube" => Some("https://www.youtube.com"),
        "gmail" | "mail" => Some("https://mail.google.com"),
        "github" => Some("https://github.com"),
        "google" => Some("https://www.google.com"),
        "maps" | "google maps" => Some("https://maps.google.com"),
        "chatgpt" => Some("https://chatgpt.com"),
        "whatsapp web" => Some("https://web.whatsapp.com"),
        "netflix" => Some("https://www.netflix.com"),
        "spotify web" => Some("https://open.spotify.com"),
        _ => None,
    }
}

/// Only plain web links may be opened.
pub fn valid_url(u: &str) -> bool {
    let l = u.to_lowercase();
    (l.starts_with("http://") || l.starts_with("https://"))
        && u.len() > 9
        && u.len() <= 2000
        && !u.chars().any(|c| c.is_whitespace() || c.is_control())
}

pub fn truncate_chars(s: &str, n: usize) -> String {
    s.chars().take(n).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn media_commands() {
        assert_eq!(parse_instant("Hey, please pause the music!"), Some(Act::MediaSet(false)));
        assert_eq!(parse_instant("can you resume"), Some(Act::MediaSet(true)));
        assert_eq!(parse_instant("Next song please"), Some(Act::MediaNext));
        assert_eq!(parse_instant("go back"), Some(Act::MediaPrev));
        assert_eq!(parse_instant("what's playing?"), Some(Act::NowPlaying));
        assert_eq!(parse_instant("toggle music"), Some(Act::MediaToggle));
    }

    #[test]
    fn volume_commands() {
        assert_eq!(parse_instant("set the volume to 40"), Some(Act::VolumeSet(40)));
        assert_eq!(parse_instant("volume 70%"), Some(Act::VolumeSet(70)));
        assert_eq!(parse_instant("volume up by 20"), Some(Act::VolumeDelta(20)));
        assert_eq!(parse_instant("lower volume to 20"), Some(Act::VolumeSet(20)));
        assert_eq!(parse_instant("turn it down"), Some(Act::VolumeDelta(-10)));
        assert_eq!(parse_instant("volume 500"), Some(Act::VolumeSet(100)));
        assert_eq!(parse_instant("mute"), Some(Act::Mute(true)));
        assert_eq!(parse_instant("unmute the sound"), Some(Act::Mute(false)));
    }

    #[test]
    fn open_commands() {
        assert_eq!(parse_instant("open notepad"), Some(Act::OpenApp("notepad".into())));
        assert_eq!(parse_instant("Launch the calculator app"), Some(Act::OpenApp("calculator".into())));
        assert_eq!(parse_instant("open github.com"), Some(Act::OpenUrl("https://github.com".into())));
        assert_eq!(parse_instant("open notes.txt"), Some(Act::OpenApp("notes.txt".into())));
    }

    #[test]
    fn normal_questions_go_to_the_model() {
        assert_eq!(parse_instant("what is the capital of france"), None);
        assert_eq!(parse_instant("explain how volume knobs work in synthesizers please"), None);
        assert_eq!(parse_instant("play some jazz for my dinner party tonight"), None);
        assert_eq!(parse_instant(""), None);
    }

    #[test]
    fn app_matching() {
        let apps: Vec<String> = ["Notepad", "Notepad++", "Microsoft Edge", "Calculator", "Spotify"]
            .iter()
            .map(|s| s.to_string())
            .collect();
        assert_eq!(best_app("notepad", &apps), Some(0));
        assert_eq!(best_app("edge", &apps), Some(2));
        assert_eq!(best_app("calc", &apps), Some(3));
        assert_eq!(best_app("photoshop", &apps), None);
    }

    #[test]
    fn urls() {
        assert!(valid_url("https://example.com/a?b=1"));
        assert!(!valid_url("file:///C:/Windows/notepad.exe"));
        assert!(!valid_url("javascript:alert(1)"));
        assert!(!valid_url("https://exa mple.com"));
    }
}