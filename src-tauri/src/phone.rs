use std::{
    collections::{HashMap, HashSet},
    net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener},
    path::{Path as FsPath, PathBuf},
    process::Command,
    sync::{Arc, Mutex, MutexGuard, OnceLock},
    time::{Duration, Instant},
};

use axum::{
    body::Body,
    extract::{multipart::Field, ConnectInfo, DefaultBodyLimit, Multipart, Path, Query, Request, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    middleware::{self, Next},
    response::{Html, IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use axum_server::tls_rustls::RustlsConfig;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tokio::{fs::OpenOptions, io::AsyncWriteExt};
use tokio_util::io::ReaderStream;

const MAX_UPLOAD: usize = 4 * 1024 * 1024 * 1024; // 4 GB per request

fn es<E: ToString>(e: E) -> String {
    e.to_string()
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

/* ---------- state ---------- */
#[derive(Clone, Serialize)]
pub struct SharedFile {
    id: String,
    name: String,
    size: u64,
    #[serde(skip)]
    path: PathBuf,
}

struct Shared {
    app: AppHandle,
    pin: Mutex<String>,
    tokens: Mutex<HashSet<String>>,
    fails: Mutex<(u32, Option<Instant>)>,
    files: Mutex<Vec<SharedFile>>,
    dir: PathBuf,
}

struct Running {
    handle: axum_server::Handle,
    shared: Arc<Shared>,
    ip: Ipv4Addr,
    port: u16,
}

static SERVER: OnceLock<Mutex<Option<Running>>> = OnceLock::new();
fn server() -> &'static Mutex<Option<Running>> {
    SERVER.get_or_init(|| Mutex::new(None))
}

/* ---------- small helpers ---------- */
fn new_pin() -> String {
    format!("{:06}", rand::random::<u32>() % 1_000_000)
}

fn new_token() -> String {
    rand::random::<[u8; 32]>().iter().map(|b| format!("{:02x}", b)).collect()
}

fn ct_eq(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

fn is_private(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(a) => a.is_private() || a.is_loopback() || a.is_link_local(),
        IpAddr::V6(a) => a.is_loopback() || (a.segments()[0] & 0xfe00) == 0xfc00 || (a.segments()[0] & 0xffc0) == 0xfe80,
    }
}

// Keeps only a safe file name: no folders, no Windows-forbidden characters
fn safe_name(raw: &str) -> String {
    let base = raw.rsplit(|c| c == '/' || c == '\\').next().unwrap_or("");
    let mut n: String = base
        .chars()
        .filter(|c| !c.is_control() && !"<>:\"|?*".contains(*c))
        .collect();
    n = n.trim().trim_matches('.').trim().to_string();
    let stem = n.split('.').next().unwrap_or("").to_uppercase();
    let reserved = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || ((stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.len() == 4
            && stem.chars().last().map_or(false, |c| c.is_ascii_digit()));
    if n.is_empty() {
        n = "file".into();
    }
    if reserved {
        n = format!("_{n}");
    }
    if n.chars().count() > 150 {
        n = n.chars().take(150).collect();
    }
    n
}

// Never overwrites: "photo.jpg", then "photo (1).jpg", and so on
async fn create_unique(dir: &FsPath, name: &str) -> std::io::Result<(tokio::fs::File, PathBuf)> {
    tokio::fs::create_dir_all(dir).await?;
    let p = FsPath::new(name);
    let stem = p.file_stem().and_then(|x| x.to_str()).unwrap_or("file");
    let ext = p.extension().and_then(|x| x.to_str());
    for i in 0..1000 {
        let n = if i == 0 {
            name.to_string()
        } else {
            match ext {
                Some(e) => format!("{stem} ({i}).{e}"),
                None => format!("{stem} ({i})"),
            }
        };
        let path = dir.join(&n);
        match OpenOptions::new().write(true).create_new(true).open(&path).await {
            Ok(f) => return Ok((f, path)),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    }
    Err(std::io::Error::new(std::io::ErrorKind::AlreadyExists, "Too many files with the same name"))
}

fn authed(s: &Shared, h: &HeaderMap, q: Option<&String>) -> bool {
    let t = h
        .get("x-token")
        .and_then(|v| v.to_str().ok())
        .map(|v| v.to_string())
        .or_else(|| q.cloned());
    match t {
        Some(t) => lock(&s.tokens).contains(&t),
        None => false,
    }
}

/* ---------- web server ---------- */
// Local network only, plus safe browser headers on every answer
async fn guard(ConnectInfo(addr): ConnectInfo<SocketAddr>, req: Request, next: Next) -> Response {
    if !is_private(addr.ip()) {
        return (StatusCode::FORBIDDEN, "Local network only").into_response();
    }
    let mut res = next.run(req).await;
    let h = res.headers_mut();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    h.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    h.insert(header::REFERRER_POLICY, HeaderValue::from_static("no-referrer"));
    h.insert(
        header::CONTENT_SECURITY_POLICY,
        HeaderValue::from_static(
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'",
        ),
    );
    res
}

async fn page() -> Html<&'static str> {
    Html(PAGE)
}

#[derive(Deserialize)]
struct LoginReq {
    pin: String,
}

async fn login(State(s): State<Arc<Shared>>, Json(b): Json<LoginReq>) -> Response {
    {
        let f = lock(&s.fails);
        if let Some(until) = f.1 {
            if Instant::now() < until {
                let secs = (until - Instant::now()).as_secs() + 1;
                return (StatusCode::TOO_MANY_REQUESTS, format!("Too many tries. Wait {secs} s.")).into_response();
            }
        }
    }
    let ok = ct_eq(b.pin.trim(), &lock(&s.pin));
    if !ok {
        let mut f = lock(&s.fails);
        f.0 += 1;
        if f.0 >= 5 {
            *f = (0, Some(Instant::now() + Duration::from_secs(60)));
        }
        return (StatusCode::UNAUTHORIZED, "Wrong PIN").into_response();
    }
    *lock(&s.fails) = (0, None);
    let token = new_token();
    {
        let mut t = lock(&s.tokens);
        if t.len() >= 20 {
            t.clear();
        }
        t.insert(token.clone());
    }
    let _ = s.app.emit("phone-connected", ());
    Json(serde_json::json!({ "token": token })).into_response()
}

async fn list_files(State(s): State<Arc<Shared>>, headers: HeaderMap) -> Response {
    if !authed(&s, &headers, None) {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    let files = lock(&s.files).clone();
    Json(files).into_response()
}

async fn download(
    State(s): State<Arc<Shared>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Query(q): Query<HashMap<String, String>>,
) -> Response {
    if !authed(&s, &headers, q.get("t")) {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    let found = lock(&s.files).iter().find(|f| f.id == id).cloned();
    let Some(f) = found else {
        return (StatusCode::NOT_FOUND, "Not shared").into_response();
    };
    let Ok(file) = tokio::fs::File::open(&f.path).await else {
        return (StatusCode::NOT_FOUND, "The file is gone from the PC").into_response();
    };
    let len = file.metadata().await.map(|m| m.len()).unwrap_or(0);
    let ascii: String = f
        .name
        .chars()
        .map(|c| if c.is_ascii() && !c.is_control() && c != '"' && c != '\\' { c } else { '_' })
        .collect();
    let disp = format!("attachment; filename=\"{}\"; filename*=UTF-8''{}", ascii, urlencoding::encode(&f.name));
    let mut res = Response::new(Body::from_stream(ReaderStream::new(file)));
    let h = res.headers_mut();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/octet-stream"));
    h.insert(header::CONTENT_LENGTH, HeaderValue::from(len));
    h.insert(
        header::CONTENT_DISPOSITION,
        HeaderValue::from_str(&disp).unwrap_or(HeaderValue::from_static("attachment")),
    );
    res
}

#[derive(Clone, Serialize)]
struct Rcv {
    name: String,
    path: String,
    size: u64,
}

async fn save_field(s: &Shared, mut field: Field<'_>) -> Result<Option<Rcv>, String> {
    let Some(raw) = field.file_name().map(|n| n.to_string()) else {
        return Ok(None);
    };
    let (mut file, path) = create_unique(&s.dir, &safe_name(&raw)).await.map_err(es)?;
    let mut size = 0u64;
    let res: Result<(), String> = async {
        while let Some(chunk) = field.chunk().await.map_err(es)? {
            size += chunk.len() as u64;
            file.write_all(&chunk).await.map_err(es)?;
        }
        file.flush().await.map_err(es)
    }
    .await;
    drop(file);
    if let Err(e) = res {
        let _ = tokio::fs::remove_file(&path).await; // never keep half a file
        return Err(e);
    }
    let name = path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    Ok(Some(Rcv { name, path: path.to_string_lossy().to_string(), size }))
}

async fn upload(State(s): State<Arc<Shared>>, headers: HeaderMap, mut mp: Multipart) -> Response {
    if !authed(&s, &headers, None) {
        return (StatusCode::UNAUTHORIZED, "Not signed in").into_response();
    }
    let mut saved = 0;
    loop {
        let field = match mp.next_field().await {
            Ok(Some(f)) => f,
            Ok(None) => break,
            Err(e) => return (StatusCode::BAD_REQUEST, e.to_string()).into_response(),
        };
        match save_field(&s, field).await {
            Ok(Some(r)) => {
                saved += 1;
                let _ = s.app.emit("phone-received", r);
            }
            Ok(None) => {}
            Err(e) => return (StatusCode::INTERNAL_SERVER_ERROR, e).into_response(),
        }
    }
    Json(serde_json::json!({ "ok": true, "saved": saved })).into_response()
}

/* ---------- commands ---------- */
#[derive(Serialize)]
pub struct Ip {
    name: String,
    ip: String,
}

#[tauri::command]
pub fn phone_ips() -> Vec<Ip> {
    let mut v = Vec::new();
    if let Ok(list) = local_ip_address::list_afinet_netifas() {
        for (name, ip) in list {
            if let IpAddr::V4(a) = ip {
                if a.is_private() {
                    v.push(Ip { name, ip: a.to_string() });
                }
            }
        }
    }
    // real Wi-Fi and Ethernet first, virtual adapters last
    v.sort_by_key(|i| {
        let l = i.name.to_lowercase();
        ["vethernet", "virtual", "vmware", "vbox", "wsl", "docker", "loopback"].iter().any(|b| l.contains(b))
    });
    v
}

#[derive(Serialize)]
pub struct Status {
    running: bool,
    ip: String,
    port: u16,
    pin: String,
    url: String,
    phones: usize,
    shared: Vec<SharedFile>,
}

fn status_of() -> Status {
    match lock(server()).as_ref() {
        Some(r) => Status {
            running: true,
            ip: r.ip.to_string(),
            port: r.port,
            pin: lock(&r.shared.pin).clone(),
            url: format!("https://{}:{}", r.ip, r.port),
            phones: lock(&r.shared.tokens).len(),
            shared: lock(&r.shared.files).clone(),
        },
        None => Status {
            running: false,
            ip: String::new(),
            port: 0,
            pin: String::new(),
            url: String::new(),
            phones: 0,
            shared: vec![],
        },
    }
}

#[tauri::command]
pub fn phone_status() -> Status {
    status_of()
}

#[tauri::command]
pub async fn phone_start(app: AppHandle, ip: String) -> Result<Status, String> {
    if lock(server()).is_some() {
        return Ok(status_of());
    }
    let ip: Ipv4Addr = ip.parse().map_err(|_| "Bad network address".to_string())?;
    if !ip.is_private() {
        return Err("Pick a home, office or hotspot network address".into());
    }
    let dir = app.path().download_dir().map_err(es)?.join("Tilak Drop");
    std::fs::create_dir_all(&dir).map_err(es)?;

    let mut port = 0u16;
    for p in 8443..8463u16 {
        if TcpListener::bind((ip, p)).is_ok() {
            port = p;
            break;
        }
    }
    if port == 0 {
        return Err("No free port between 8443 and 8462".into());
    }

    let _ = rustls::crypto::ring::default_provider().install_default();
    let ck = rcgen::generate_simple_self_signed(vec![ip.to_string(), "localhost".to_string()]).map_err(es)?;
    let cfg = RustlsConfig::from_pem(ck.cert.pem().into_bytes(), ck.key_pair.serialize_pem().into_bytes())
        .await
        .map_err(es)?;
    
    let shared = Arc::new(Shared {
        app: app.clone(),
        pin: Mutex::new(new_pin()),
        tokens: Mutex::new(HashSet::new()),
        fails: Mutex::new((0, None)),
        files: Mutex::new(Vec::new()),
        dir,
    });

    let router = Router::new()
        .route("/", get(page))
        .route("/api/login", post(login))
        .route("/api/upload", post(upload).layer(DefaultBodyLimit::max(MAX_UPLOAD)))
        .route("/api/files", get(list_files))
        .route("/api/download/:id", get(download))
        .layer(middleware::from_fn(guard))
        .with_state(shared.clone());

    let handle = axum_server::Handle::new();
    let h2 = handle.clone();
    let addr = SocketAddr::new(IpAddr::V4(ip), port);
    tauri::async_runtime::spawn(async move {
        if let Err(e) = axum_server::bind_rustls(addr, cfg)
            .handle(h2)
            .serve(router.into_make_service_with_connect_info::<SocketAddr>())
            .await
        {
            eprintln!("Tilak Drop server stopped: {e}");
        }
    });

    *lock(server()) = Some(Running { handle, shared, ip, port });
    Ok(status_of())
}

#[tauri::command]
pub fn phone_stop() -> Status {
    if let Some(r) = lock(server()).take() {
        r.handle.graceful_shutdown(Some(Duration::from_secs(1)));
    }
    status_of()
}

// New PIN, and every phone that was signed in is signed out
#[tauri::command]
pub fn phone_new_pin() -> Result<Status, String> {
    let sh = lock(server()).as_ref().map(|r| r.shared.clone()).ok_or("Sharing is off")?;
    *lock(&sh.pin) = new_pin();
    lock(&sh.tokens).clear();
    *lock(&sh.fails) = (0, None);
    Ok(status_of())
}

#[tauri::command]
pub fn phone_share(paths: Vec<String>) -> Result<Status, String> {
    let sh = lock(server()).as_ref().map(|r| r.shared.clone()).ok_or("Start sharing first")?;
    {
        let mut files = lock(&sh.files);
        for p in paths {
            let path = PathBuf::from(&p);
            let Ok(m) = std::fs::metadata(&path) else { continue };
            if !path.is_absolute() || !m.is_file() || files.iter().any(|f| f.path == path) {
                continue;
            }
            if files.len() >= 50 {
                break;
            }
            let name = path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "file".into());
            files.push(SharedFile { id: new_token()[..16].to_string(), name, size: m.len(), path });
        }
    }
    Ok(status_of())
}

#[tauri::command]
pub fn phone_unshare(id: String) -> Status {
    if let Some(r) = lock(server()).as_ref() {
        lock(&r.shared.files).retain(|f| f.id != id);
    }
    status_of()
}

#[derive(Serialize)]
pub struct Received {
    name: String,
    path: String,
    size: u64,
    modified: u64,
}

#[tauri::command]
pub fn phone_list(app: AppHandle) -> Result<Vec<Received>, String> {
    let dir = app.path().download_dir().map_err(es)?.join("Tilak Drop");
    let Ok(rd) = std::fs::read_dir(&dir) else { return Ok(vec![]) };
    let mut v: Vec<Received> = rd
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let m = e.metadata().ok()?;
            if !m.is_file() {
                return None;
            }
            let modified = m.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?.as_secs();
            Some(Received {
                name: e.file_name().to_string_lossy().to_string(),
                path: e.path().to_string_lossy().to_string(),
                size: m.len(),
                modified,
            })
        })
        .collect();
    v.sort_by(|a, b| b.modified.cmp(&a.modified));
    v.truncate(30);
    Ok(v)
}

#[tauri::command]
pub fn phone_open_dir(app: AppHandle) -> Result<(), String> {
    let dir = app.path().download_dir().map_err(es)?.join("Tilak Drop");
    std::fs::create_dir_all(&dir).map_err(es)?;
    Command::new("explorer").arg(dir).spawn().map(|_| ()).map_err(es)
}

/* ---------- tests: run with `cargo test` inside src-tauri ---------- */
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_cleaned() {
        assert_eq!(safe_name("../../evil.exe"), "evil.exe");
        assert_eq!(safe_name("C:\\a\\b.txt"), "b.txt");
        assert_eq!(safe_name("CON.txt"), "_CON.txt");
        assert_eq!(safe_name("..."), "file");
        assert_eq!(safe_name("a<b>c?.png"), "abc.png");
    }

    #[test]
    fn only_private_networks() {
        assert!(is_private("192.168.1.5".parse().unwrap()));
        assert!(is_private("10.0.0.2".parse().unwrap()));
        assert!(!is_private("8.8.8.8".parse().unwrap()));
    }

    #[test]
    fn pin_compare() {
        assert!(ct_eq("123456", "123456"));
        assert!(!ct_eq("123456", "123457"));
        assert!(!ct_eq("1234", "123456"));
    }
}

/* ---------- the page your phone opens ---------- */
const PAGE: &str = r##"<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tilak Drop</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0 auto;max-width:520px;padding:22px 18px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#0b0b0e;color:#fff}
h1{font-size:22px;margin:0 0 4px}
.sub{color:#9a9aa5;font-size:13px;margin:0 0 18px}
.card{background:#17171c;border-radius:16px;padding:16px;margin-bottom:14px}
label{display:block;font-size:14px;margin-bottom:8px}
input[type=password]{width:100%;padding:14px;border-radius:12px;border:1px solid #2c2c35;background:#0f0f13;color:#fff;font-size:22px;letter-spacing:6px;text-align:center}
button,.btn{display:inline-block;margin-top:12px;padding:12px 18px;border:0;border-radius:12px;background:#fb923c;color:#000;font-size:15px;font-weight:600;text-decoration:none;cursor:pointer}
.small{margin:0;padding:8px 12px;font-size:13px}
.msg{color:#f87171;font-size:13px;margin-top:10px;min-height:16px}
.muted{color:#9a9aa5;font-size:13px}
.row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #26262d;font-size:14px;word-break:break-all}
.col{display:block}
.bar{height:5px;background:#26262d;border-radius:3px;overflow:hidden;margin:8px 0 4px}
.bar i{display:block;height:100%;width:0;background:#fb923c}
</style></head><body>
<h1>Tilak Drop</h1>
<p class="sub">Private transfer between your phone and your PC</p>

<div id="login" class="card">
  <label for="pin">Enter the PIN shown on your PC</label>
  <input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="------">
  <button id="go">Connect</button>
  <div id="err" class="msg"></div>
</div>

<div id="app" hidden>
  <div class="card">
    <b>Send to PC</b>
    <div class="muted" style="margin-top:4px">Files land in Downloads, Tilak Drop</div>
    <input id="pick" type="file" multiple hidden>
    <button id="choose">Choose files</button>
    <div id="up"></div>
  </div>
  <div class="card">
    <b>From your PC</b>
    <div id="down" style="margin-top:6px"></div>
  </div>
</div>

<script>
var token="",queue=[],busy=false;
var $=function(id){return document.getElementById(id)};
function msg(t){$("err").textContent=t||""}
function size(n){return n<1024?n+" B":n<1048576?Math.round(n/1024)+" KB":n<1073741824?(n/1048576).toFixed(1)+" MB":(n/1073741824).toFixed(1)+" GB"}

$("go").onclick=function(){
  var pin=$("pin").value.trim();
  if(!pin){return msg("Enter the PIN")}
  msg("");
  fetch("/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({pin:pin})})
    .then(function(r){return r.text().then(function(t){return{ok:r.ok,t:t}})})
    .then(function(x){
      if(!x.ok){return msg(x.t||"Could not connect")}
      token=JSON.parse(x.t).token;
      $("login").hidden=true;$("app").hidden=false;
      refresh();setInterval(refresh,4000);
    })
    .catch(function(){msg("Can't reach your PC")});
};
$("pin").addEventListener("keydown",function(e){if(e.key==="Enter"){$("go").click()}});
$("choose").onclick=function(){$("pick").click()};
$("pick").onchange=function(){
  var files=Array.prototype.slice.call(this.files);
  this.value="";
  files.forEach(enqueue);
};

function enqueue(f){
  var row=document.createElement("div");row.className="row col";
  var top=document.createElement("div");top.textContent=f.name+" · "+size(f.size);
  var bar=document.createElement("div");bar.className="bar";
  var fill=document.createElement("i");bar.appendChild(fill);
  var st=document.createElement("div");st.className="muted";st.textContent="Waiting…";
  row.appendChild(top);row.appendChild(bar);row.appendChild(st);
  $("up").insertBefore(row,$("up").firstChild);
  queue.push({f:f,fill:fill,st:st});
  pump();
}
function pump(){
  if(busy||!queue.length){return}
  busy=true;
  var j=queue.shift();
  var fd=new FormData();fd.append("file",j.f,j.f.name);
  var x=new XMLHttpRequest();
  x.open("POST","/api/upload");
  x.setRequestHeader("x-token",token);
  x.upload.onprogress=function(e){
    if(e.lengthComputable){var p=Math.round(e.loaded/e.total*100);j.fill.style.width=p+"%";j.st.textContent=p+"%"}
  };
  x.onload=function(){
    if(x.status===200){j.fill.style.width="100%";j.st.textContent="Sent ✓"}
    else if(x.status===401){j.st.textContent="Signed out. Reload and enter the new PIN."}
    else{j.st.textContent="Failed: "+(x.responseText||x.status)}
    busy=false;pump();
  };
  x.onerror=function(){j.st.textContent="Connection lost";busy=false;pump()};
  j.st.textContent="Sending…";
  x.send(fd);
}

function refresh(){
  fetch("/api/files",{headers:{"x-token":token}})
    .then(function(r){if(r.status===401){location.reload();return null}return r.json()})
    .then(function(list){
      if(!list){return}
      var box=$("down");box.textContent="";
      if(!list.length){
        var s=document.createElement("div");s.className="muted";
        s.textContent="Nothing shared yet. Share a file from Tilak Drop on your PC.";
        box.appendChild(s);return;
      }
      list.forEach(function(f){
        var row=document.createElement("div");row.className="row";
        var n=document.createElement("span");n.textContent=f.name+" · "+size(f.size);
        var a=document.createElement("a");a.className="btn small";a.textContent="Download";
        a.href="/api/download/"+encodeURIComponent(f.id)+"?t="+encodeURIComponent(token);
        a.setAttribute("download",f.name);
        row.appendChild(n);row.appendChild(a);box.appendChild(row);
      });
    })
    .catch(function(){});
}
</script></body></html>"##;