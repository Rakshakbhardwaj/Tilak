import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import QRCode from "qrcode";
import { Smartphone, Wifi, Square, KeyRound, FolderOpen, ExternalLink, X, Plus, File as FileIcon } from "lucide-react";
import { usePhone, fmtSize } from "./phoneStore";
import { useShelf } from "../shelf/shelfStore";
import { Seg } from "../../settings/ui";

function Qr({ text }: { text: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let on = true;
    QRCode.toDataURL(text, { margin: 1, width: 260, errorCorrectionLevel: "M" })
      .then((u) => on && setSrc(u))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [text]);
  return src ? (
    <img src={src} alt="QR code that opens Tilak Drop on your phone" className="h-[128px] w-[128px] rounded-xl bg-white p-1" />
  ) : (
    <div className="h-[128px] w-[128px]" />
  );
}

export default function PhoneTool() {
  const p = usePhone();
  const shelf = useShelf();
  const [ip, setIp] = useState("");
  const [tab, setTab] = useState<"in" | "out">("in");
  const [picker, setPicker] = useState(false);
  const [confirmPin, setConfirmPin] = useState(false);
  const st = p.status;

  useEffect(() => {
    p.refresh();
    p.loadRecent();
    if (!shelf.loaded) shelf.load();
    const id = setInterval(p.refresh, 3000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!ip && p.ips[0]) setIp(p.ips[0].ip);
  }, [p.ips, ip]);
  useEffect(() => {
    if (!confirmPin) return;
    const id = setTimeout(() => setConfirmPin(false), 3000);
    return () => clearTimeout(id);
  }, [confirmPin]);

  const sharable = shelf.items.slice(0, 30);

  return (
    <div className="flex h-full gap-2">
      {/* ---------- connect card ---------- */}
      <div className="flex w-[42%] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl bg-white/[0.06] p-3 text-center">
        {!st.running ? (
          <>
            <Smartphone size={30} className="text-[var(--accent)]" />
            <div className="text-[13px] font-semibold">Phone ⇄ PC</div>
            <div className="text-[10px] leading-snug text-white/50">
              Send files over your own Wi-Fi. Nothing goes through the internet. Sharing is off until you start it.
            </div>
            {p.ips.length > 1 && (
              <select
                value={ip}
                onChange={(e) => setIp(e.target.value)}
                className="w-full rounded-lg bg-white/10 px-2 py-1.5 text-[11px] outline-none"
              >
                {p.ips.map((i) => (
                  <option key={i.ip} value={i.ip} className="bg-neutral-900">
                    {i.name} · {i.ip}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={() => p.start(ip)}
              disabled={!ip || p.busy}
              className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 text-[12px] font-semibold text-black disabled:opacity-40"
            >
              <Wifi size={13} /> {p.busy ? "Starting…" : "Start sharing"}
            </button>
            {p.ips.length === 0 && (
              <div className="text-[10px] text-amber-300">No Wi-Fi or LAN connection found. Connect to a network first.</div>
            )}
          </>
        ) : (
          <>
            <Qr text={st.url} />
            <div className="select-all break-all font-mono text-[10px] text-white/55">{st.url}</div>
            <div>
              <div className="text-[9px] uppercase tracking-wider text-white/40">PIN</div>
              <div className="font-mono text-[26px] font-semibold leading-none tracking-[0.25em]">{st.pin}</div>
            </div>
            <div className="text-[10px] text-white/45">
              {st.phones > 0 ? `${st.phones} phone${st.phones === 1 ? "" : "s"} signed in` : "Waiting for a phone…"}
            </div>
            <div className="flex items-center gap-1.5">
              {confirmPin ? (
                <button
                  onClick={() => {
                    p.newPin();
                    setConfirmPin(false);
                  }}
                  className="rounded-full bg-red-500/80 px-3 py-1 text-[10px] hover:bg-red-500"
                >
                  Sign out phones?
                </button>
              ) : (
                <button onClick={() => setConfirmPin(true)} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[10px] hover:bg-white/20">
                  <KeyRound size={10} /> New PIN
                </button>
              )}
              <button onClick={p.stop} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[10px] hover:bg-red-500/40">
                <Square size={10} /> Stop
              </button>
            </div>
          </>
        )}
        {p.error && <div className="text-[10px] text-red-400">{p.error}</div>}
      </div>

      {/* ---------- files ---------- */}
      <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-white/[0.06] p-2.5">
        <div className="mb-2 flex items-center justify-between">
          <Seg
            value={tab}
            onChange={setTab}
            options={[
              { v: "in", label: "From phone" },
              { v: "out", label: "To phone" },
            ]}
          />
          {tab === "in" && (
            <button onClick={() => invoke("phone_open_dir").catch(() => {})} className="flex items-center gap-1 text-[10px] text-white/50 hover:text-white">
              <FolderOpen size={11} /> Open folder
            </button>
          )}
        </div>

        {tab === "in" ? (
          <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
            {p.recent.map((r) => (
              <div key={r.path} className="group flex items-center gap-2 rounded-lg px-1.5 py-1.5 hover:bg-white/[0.06]">
                <FileIcon size={14} className="shrink-0 text-white/50" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px]">{r.name}</div>
                  <div className="text-[9px] text-white/40">
                    {fmtSize(r.size)} · {new Date(r.modified * 1000).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                <button title="Open" onClick={() => invoke("open_path", { path: r.path }).catch(() => {})} className="flex h-5 w-5 items-center justify-center rounded hover:bg-white/15">
                  <ExternalLink size={11} />
                </button>
                <button title="Show in folder" onClick={() => invoke("reveal_path", { path: r.path }).catch(() => {})} className="flex h-5 w-5 items-center justify-center rounded hover:bg-white/15">
                  <FolderOpen size={11} />
                </button>
              </div>
            ))}
            {p.recent.length === 0 && (
              <div className="pt-8 text-center text-[11px] text-white/40">
                Files you send from your phone show up here
              </div>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-1.5">
            {!st.running ? (
              <div className="pt-8 text-center text-[11px] text-white/40">Start sharing first</div>
            ) : (
              <>
                <button
                  onClick={() => setPicker((v) => !v)}
                  className="flex w-fit items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[10px] hover:bg-white/20"
                >
                  <Plus size={11} /> Share from File Shelf
                </button>
                {picker && (
                  <div className="max-h-[110px] space-y-0.5 overflow-y-auto rounded-xl bg-black/40 p-1">
                    {sharable.map((it) => (
                      <button
                        key={it.id}
                        onClick={() => p.share([it.path])}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-[11px] hover:bg-white/10"
                      >
                        <FileIcon size={12} className="text-white/50" />
                        <span className="min-w-0 flex-1 truncate">{it.name}</span>
                        <Plus size={11} className="text-[var(--accent)]" />
                      </button>
                    ))}
                    {sharable.length === 0 && (
                      <div className="p-2 text-center text-[10px] text-white/40">
                        Your File Shelf is empty. Drag files onto the notch first.
                      </div>
                    )}
                  </div>
                )}
                <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
                  {st.shared.map((f) => (
                    <div key={f.id} className="group flex items-center gap-2 rounded-lg px-1.5 py-1.5 hover:bg-white/[0.06]">
                      <FileIcon size={14} className="shrink-0 text-white/50" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px]">{f.name}</div>
                        <div className="text-[9px] text-white/40">{fmtSize(f.size)}</div>
                      </div>
                      <button title="Stop sharing" onClick={() => p.unshare(f.id)} className="flex h-5 w-5 items-center justify-center rounded hover:bg-red-500/30">
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                  {st.shared.length === 0 && !picker && (
                    <div className="pt-6 text-center text-[11px] text-white/40">Share a file and it appears on your phone</div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {st.running && (
          <div className="mt-1.5 text-[9px] leading-snug text-white/35">
            Scan the QR code with your phone camera. If the browser says the connection is not private, choose Advanced, then Continue. The certificate is made on this PC.
          </div>
        )}
      </div>
    </div>
  );
}