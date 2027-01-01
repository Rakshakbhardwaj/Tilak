//! Offline speech for the assistants.
//! A small hidden PowerShell worker uses the Windows voices (the same ones as Narrator).
//! It stays alive between sentences. Barge-in works by stopping the worker's audio at once.

use std::{
    io::{BufRead, BufReader, Write},
    os::windows::process::CommandExt,
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        mpsc::{self, Receiver, Sender},
        Mutex, MutexGuard, OnceLock,
    },
    time::Duration,
};

use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter};

fn es<E: ToString>(e: E) -> String {
    e.to_string()
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

/* ---------- settings ---------- */
#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VCfg {
    enabled: bool,
    tilak_voice: String,
    ultron_voice: String,
    rate_scale: f64,
}

impl Default for VCfg {
    fn default() -> Self {
        VCfg { enabled: true, tilak_voice: "George".into(), ultron_voice: "David".into(), rate_scale: 1.0 }
    }
}

static CFG: OnceLock<Mutex<VCfg>> = OnceLock::new();
fn cfg() -> &'static Mutex<VCfg> {
    CFG.get_or_init(|| Mutex::new(VCfg::default()))
}

/* ---------- shared state ---------- */
// Raised by stop(): queued sentences from an older number are dropped
static EPOCH: AtomicU64 = AtomicU64::new(0);
// Sentences waiting or playing
static PENDING: AtomicU64 = AtomicU64::new(0);
// True while the model is still writing its answer
static STREAMING: AtomicBool = AtomicBool::new(false);
// True while audio is playing
static SPEAKING: AtomicBool = AtomicBool::new(false);
static CHILD: Mutex<Option<Child>> = Mutex::new(None);

enum Cmd {
    Speak { epoch: u64, persona: String, text: String },
    Voices(Sender<Result<Vec<String>, String>>),
    Warm,
}

static TX: OnceLock<Mutex<Sender<Cmd>>> = OnceLock::new();

fn send(app: &AppHandle, cmd: Cmd) {
    let m = TX.get_or_init(|| {
        let (tx, rx) = mpsc::channel();
        let a = app.clone();
        std::thread::spawn(move || worker(rx, a));
        Mutex::new(tx)
    });
    let _ = lock(m).send(cmd);
}

pub fn pending() -> u64 {
    PENDING.load(Ordering::SeqCst)
}

pub fn set_streaming(v: bool) {
    STREAMING.store(v, Ordering::SeqCst);
}

/// Cancels speech right now: current audio stops and queued sentences are dropped.
pub fn stop() {
    EPOCH.fetch_add(1, Ordering::SeqCst);
    STREAMING.store(false, Ordering::SeqCst);
    if SPEAKING.load(Ordering::SeqCst) {
        if let Some(mut c) = lock(&CHILD).take() {
            let _ = c.kill();
            let _ = c.wait();
        }
    }
}

/// Queues one sentence to be spoken in the persona's voice.
pub fn speak(app: &AppHandle, persona: &str, text: &str) {
    if !lock(cfg()).enabled {
        return;
    }
    let t = crate::speech::clean(text);
    if t.is_empty() {
        return;
    }
    PENDING.fetch_add(1, Ordering::SeqCst);
    send(app, Cmd::Speak { epoch: EPOCH.load(Ordering::SeqCst), persona: persona.to_string(), text: t });
}

/* ---------- the worker thread ---------- */
struct Io {
    stdin: ChildStdin,
    out: BufReader<ChildStdout>,
}

fn worker(rx: Receiver<Cmd>, app: AppHandle) {
    let mut io: Option<Io> = None;
    while let Ok(cmd) = rx.recv() {
        match cmd {
            Cmd::Warm => {
                let _ = ensure(&mut io);
            }
            Cmd::Speak { epoch, persona, text } => {
                if epoch == EPOCH.load(Ordering::SeqCst) {
                    speak_one(&app, &mut io, epoch, &persona, &text);
                }
                finish_one(&app);
            }
            Cmd::Voices(reply) => {
                let _ = reply.send(list_voices(&mut io));
            }
        }
    }
}

fn finish_one(app: &AppHandle) {
    let prev = PENDING.fetch_update(Ordering::SeqCst, Ordering::SeqCst, |v| Some(v.saturating_sub(1))).unwrap_or(0);
    if prev <= 1 && !STREAMING.load(Ordering::SeqCst) {
        let _ = app.emit("ai-state", "idle");
    }
}

fn ensure(io: &mut Option<Io>) -> Result<(), String> {
    if io.is_none() {
        *io = Some(spawn_worker()?);
    }
    Ok(())
}

// Reads lines from the worker until one starts with a wanted word. Err means the worker died.
fn read_line(out: &mut BufReader<ChildStdout>) -> Result<String, ()> {
    let mut buf = Vec::new();
    match out.read_until(b'\n', &mut buf) {
        Ok(0) | Err(_) => Err(()),
        Ok(_) => Ok(String::from_utf8_lossy(&buf).trim().to_string()),
    }
}

fn speak_one(app: &AppHandle, io: &mut Option<Io>, epoch: u64, persona: &str, text: &str) {
    let c = lock(cfg()).clone();
    let (voice, base_rate, pitch) =
        if persona == "ultron" { (c.ultron_voice.clone(), 0.90, 0.8) } else { (c.tilak_voice.clone(), 1.0, 1.0) };
    let rate = (base_rate * c.rate_scale).clamp(0.5, 2.0);
    let line = ascii_json(&json!({ "t": "speak", "text": text, "voice": voice, "rate": rate, "pitch": pitch }));

    for attempt in 0..2 {
        if let Err(e) = ensure(io) {
            let _ = app.emit("ai-voice-error", e);
            return;
        }
        let Some(w) = io.as_mut() else { return };
        SPEAKING.store(true, Ordering::SeqCst);
        let mut dead = writeln!(w.stdin, "{line}").and_then(|_| w.stdin.flush()).is_err();
        let mut finished = false;
        while !dead {
            match read_line(&mut w.out) {
                Err(()) => dead = true,
                Ok(l) => {
                    if l == "start" {
                        if epoch == EPOCH.load(Ordering::SeqCst) {
                            let _ = app.emit("ai-state", "speaking");
                        }
                    } else if l == "done" {
                        finished = true;
                        break;
                    } else if let Some(e) = l.strip_prefix("err:") {
                        let _ = app.emit("ai-voice-error", e.trim().to_string());
                        finished = true;
                        break;
                    }
                }
            }
        }
        SPEAKING.store(false, Ordering::SeqCst);
        if finished {
            return;
        }
        // the worker is gone (stopped on purpose, or closed): forget it
        *io = None;
        lock(&CHILD).take();
        if epoch != EPOCH.load(Ordering::SeqCst) {
            let _ = ensure(io); // barge-in: get the next worker ready
            return;
        }
        if attempt == 1 {
            let _ = app.emit("ai-voice-error", "The speech engine stopped unexpectedly.".to_string());
        }
    }
}

fn list_voices(io: &mut Option<Io>) -> Result<Vec<String>, String> {
    ensure(io)?;
    let w = io.as_mut().ok_or_else(|| "No speech engine".to_string())?;
    writeln!(w.stdin, "{{\"t\":\"voices\"}}").and_then(|_| w.stdin.flush()).map_err(es)?;
    loop {
        match read_line(&mut w.out) {
            Err(()) => {
                *io = None;
                return Err("The speech engine stopped.".into());
            }
            Ok(l) => {
                if let Some(j) = l.strip_prefix("voices:") {
                    let v: Value = serde_json::from_str(j).map_err(es)?;
                    return Ok(match v {
                        Value::Array(a) => a.iter().filter_map(|x| x.as_str().map(String::from)).collect(),
                        Value::String(s) => vec![s],
                        _ => vec![],
                    });
                }
                if let Some(e) = l.strip_prefix("err:") {
                    return Err(e.trim().to_string());
                }
            }
        }
    }
}

fn spawn_worker() -> Result<Io, String> {
    let utf16: Vec<u8> = SCRIPT.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
    let enc = STANDARD.encode(utf16);
    let mut child = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", &enc])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .creation_flags(0x08000000)
        .spawn()
        .map_err(es)?;
    let stdin = child.stdin.take().ok_or_else(|| "No input pipe".to_string())?;
    let stdout = child.stdout.take().ok_or_else(|| "No output pipe".to_string())?;
    *lock(&CHILD) = Some(child);
    let mut out = BufReader::new(stdout);
    loop {
        match read_line(&mut out) {
            Err(()) => {
                lock(&CHILD).take();
                return Err("The speech engine didn't start.".into());
            }
            Ok(l) => {
                if l.starts_with("ready:") {
                    return Ok(Io { stdin, out });
                }
            }
        }
    }
}

// Only plain ASCII goes through the pipe, so accents and other languages arrive intact
fn ascii_json(v: &Value) -> String {
    let s = v.to_string();
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        if (c as u32) < 128 {
            o.push(c);
        } else {
            let mut b = [0u16; 2];
            for u in c.encode_utf16(&mut b).iter() {
                o.push_str(&format!("\\u{:04x}", u));
            }
        }
    }
    o
}

/* ---------- commands for the interface ---------- */
#[tauri::command]
pub fn voice_set_config(app: AppHandle, config: VCfg) {
    let on = config.enabled;
    *lock(cfg()) = config;
    if on {
        send(&app, Cmd::Warm); // loads the engine now, so the first sentence is quick
    } else {
        stop();
        if let Some(mut c) = lock(&CHILD).take() {
            let _ = c.kill(); // nothing running while speech is off
            let _ = c.wait();
        }
        let _ = app.emit("ai-state", "idle");
    }
}

#[tauri::command]
pub fn voice_stop(app: AppHandle) {
    stop();
    let _ = app.emit("ai-state", "idle");
}

#[tauri::command]
pub async fn voice_list(app: AppHandle) -> Result<Vec<String>, String> {
    let (tx, rx) = mpsc::channel();
    send(&app, Cmd::Voices(tx));
    let res = tauri::async_runtime::spawn_blocking(move || match rx.recv_timeout(Duration::from_secs(25)) {
        Ok(r) => r,
        Err(_) => Err("The speech engine took too long.".to_string()),
    })
    .await
    .map_err(es)?;
    res
}

#[tauri::command]
pub fn voice_test(app: AppHandle, persona: String) {
    stop();
    let line = if persona == "ultron" {
        "I am Ultron. State your objective."
    } else {
        "Good day. I am Tilak, at your service."
    };
    speak(&app, &persona, line);
}

/* ---------- the worker script (runs inside a hidden PowerShell) ---------- */
const SCRIPT: &str = r##"
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$mode = 'sapi'
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  [void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
  [void][Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  $synth = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::new()
  $mode = 'winrt'
} catch { }

function Use-Sapi {
  Add-Type -AssemblyName System.Speech
  $script:sapi = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $script:mode = 'sapi'
}
if ($mode -eq 'sapi') { Use-Sapi }

function Await($op, $type) {
  $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  [void]$t.Wait(-1)
  $t.Result
}

function Get-Bytes($stream) {
  try {
    $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
    $ms = New-Object System.IO.MemoryStream
    $net.CopyTo($ms)
    return ,$ms.ToArray()
  } catch {
    $n = [uint32]$stream.Size
    $r = [Windows.Storage.Streams.DataReader]::new($stream)
    [void](Await ($r.LoadAsync($n)) ([uint32]))
    $b = New-Object byte[] $n
    $r.ReadBytes($b)
    return ,$b
  }
}

function Say($text, $voice, $rate, $pitch) {
  if ($script:mode -eq 'winrt') {
    if ($voice) {
      $v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like "*$voice*" } | Select-Object -First 1
      if ($v) { $synth.Voice = $v }
    }
    $synth.Options.SpeakingRate = [double]$rate
    $synth.Options.AudioPitch = [double]$pitch
    $stream = Await ($synth.SynthesizeTextToStreamAsync($text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $bytes = Get-Bytes $stream
    $ms = New-Object System.IO.MemoryStream(, $bytes)
    $player = New-Object System.Media.SoundPlayer($ms)
    [Console]::Out.WriteLine('start'); [Console]::Out.Flush()
    $player.PlaySync()
    $player.Dispose(); $ms.Dispose(); $stream.Dispose()
  } else {
    if ($voice) {
      foreach ($v in $sapi.GetInstalledVoices()) {
        if ($v.VoiceInfo.Name -like "*$voice*") { $sapi.SelectVoice($v.VoiceInfo.Name); break }
      }
    }
    $r = [int][math]::Round(([double]$rate - 1.0) * 10)
    if ($r -gt 10) { $r = 10 }
    if ($r -lt -10) { $r = -10 }
    $sapi.Rate = $r
    [Console]::Out.WriteLine('start'); [Console]::Out.Flush()
    $sapi.Speak($text)
  }
}

[Console]::Out.WriteLine("ready:$mode"); [Console]::Out.Flush()
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  try {
    $m = $line | ConvertFrom-Json
    if ($m.t -eq 'voices') {
      if ($script:mode -eq 'winrt') {
        $names = @([Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | ForEach-Object { $_.DisplayName })
      } else {
        $names = @($sapi.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name })
      }
      [Console]::Out.WriteLine('voices:' + (ConvertTo-Json -InputObject $names -Compress))
    } elseif ($m.t -eq 'speak') {
      try {
        Say $m.text $m.voice $m.rate $m.pitch
      } catch {
        if ($script:mode -eq 'winrt') { Use-Sapi; Say $m.text $m.voice $m.rate $m.pitch } else { throw }
      }
      [Console]::Out.WriteLine('done')
    }
  } catch {
    [Console]::Out.WriteLine('err:' + ($_.Exception.Message -replace '[\r\n]+', ' '))
  }
  [Console]::Out.Flush()
}
"##;