import { useEffect, useRef, useState } from "react";
import { Send, Square, X, Copy, Check, Brain, Trash2, Volume2, VolumeX } from "lucide-react";
import { useAi } from "./aiStore";
import { useSettings } from "../stores/settingsStore";
import { invoke } from "@tauri-apps/api/core";

const THEME = {
  tilak: { name: "TILAK", color: "#38bdf8" },
  ultron: { name: "ULTRON", color: "#ef4444" },
} as const;

export default function AssistantPanel({
  top,
  width,
  listMax,
  shift,
  onSize,
}: {
  top: number;
  width: number;
  listMax: number;
  shift: number;
  onSize: (h: number) => void;
}) {
  const { persona, state, messages, error, think, ask, quick, clipNote, cancel, clear, switchTo, toggleThink, setOpen } = useAi();  const tilakOn = useSettings((s) => s.tilakEnabled);
  const ultronOn = useSettings((s) => s.ultronEnabled);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const speakOn = useSettings((s) => s.aiSpeak);
  const setS = useSettings((s) => s.set);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onSize(el.offsetHeight));
    ro.observe(el);
    onSize(el.offsetHeight);
    return () => ro.disconnect();
  }, [onSize]);

  const p = persona === "ultron" ? THEME.ultron : THEME.tilak;
  const busy = state === "thinking" || state === "speaking";
  const lastAi = [...messages].reverse().find((m) => m.role === "ai" && m.text);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages, state]);

  const send = () => {
    if (!text.trim() || busy) return;
    ask(text);
    setText("");
  };

  const copy = async () => {
    if (!lastAi) return;
    await navigator.clipboard.writeText(lastAi.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const chips: [string, () => void][] =
  persona === "ultron"
    ? [
        ["Summarize clipboard", () => quick("summarize", "Summarize clipboard")],
        ["Draft reply", () => quick("reply", "Draft a reply to the clipboard")],
        ["Review code", () => quick("fix", "Review the code on my clipboard")],
      ]
    : [
        ["What's playing", () => ask("what's playing")],
        ["Play / pause", () => ask("toggle music")],
        ["Next", () => ask("next song")],
        ["Explain clipboard", () => quick("explain", "Explain the clipboard")],
      ];

  return (
    <div
      ref={root}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="absolute z-30 rounded-[22px] border bg-black/90 p-3 text-white shadow-2xl backdrop-blur-xl transition-[top] duration-300"
      style={{
        top,
        width,
        left: `calc(50% + ${shift}px)`,
        transform: "translateX(-50%)",
        borderColor: `${p.color}55`,
        boxShadow: `0 10px 40px ${p.color}22`,
      }}
    >
      {clipNote && <div className="mb-1 text-[10px] text-emerald-300">Copied to the clipboard ✓</div>}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {chips.map(([label, fn]) => (
          <button
            key={label}
            disabled={busy}
            onClick={fn}
            className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] text-white/70 hover:bg-white/10 disabled:opacity-40"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mb-2 flex items-center gap-2">
        <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-black" style={{ background: p.color }}>
          {p.name}
        </span>
        {tilakOn && ultronOn && (
          <div className="flex rounded-full bg-white/10 p-0.5 text-[10px]">
            {(["tilak", "ultron"] as const).map((id) => (
              <button
                key={id}
                onClick={() => switchTo(id)}
                className={`rounded-full px-2.5 py-0.5 capitalize ${persona === id ? "bg-white text-black" : "text-white/60 hover:text-white"}`}
              >
                {id}
              </button>
            ))}
          </div>
        )}
        <span className="ml-1 text-[10px] text-white/40">
          {state === "thinking" ? "thinking…" : state === "speaking" ? "answering…" : "offline · on this PC"}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => {
              if (speakOn) invoke("voice_stop").catch(() => {});
              setS("aiSpeak", !speakOn);
            }}
            title={speakOn ? "Voice on (click to mute)" : "Voice off (click to turn on)"}
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-white/10"
          >
            {speakOn ? <Volume2 size={12} /> : <VolumeX size={12} />}
          </button>
          {persona === "ultron" && (
            <button onClick={toggleThink} title="Deep thinking (slower)" className={`flex h-6 w-6 items-center justify-center rounded-full ${think ? "bg-white text-black" : "text-white/60 hover:bg-white/10"}`}>
              <Brain size={12} />
            </button>
          )}
          <button onClick={copy} disabled={!lastAi} title="Copy last answer" className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-white/10 disabled:opacity-30">
            {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
          <button onClick={clear} title="Clear conversation" className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-white/10">
            <Trash2 size={12} />
          </button>
          <button onClick={() => setOpen(false)} title="Close (Esc)" className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-red-500/60">
            <X size={13} />
          </button>
        </div>
      </div>

      <div
        ref={list}
        style={{ maxHeight: listMax }}
        className="mb-2 min-h-[44px] space-y-1.5 overflow-y-auto pr-1 text-[12px] leading-snug"
      >
        {messages.length === 0 && !error && (
          <div className="text-white/40">Ask me anything. Try "Ultron, draft a polite follow-up email".</div>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/15 px-3 py-1.5">{m.text}</div>
          ) : (
            <div
              key={m.id}
              className="w-fit max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-md px-3 py-1.5"
              style={{ background: `${(m.persona === "ultron" ? THEME.ultron : THEME.tilak).color}22` }}
            >
              {m.text || (m.live ? <span className="animate-pulse text-white/50">…</span> : "")}
              {m.acts?.map((a, i) => (
                <div key={i} className="mt-1 text-[10px] text-white/50">⚙ {a}</div>
              ))}
            </div>
          )
        )}
        {error && <div className="rounded-xl bg-red-500/20 px-3 py-1.5 text-red-200">{error}</div>}
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={persona === "ultron" ? "Ask Ultron…" : "Ask Tilak…"}
          className="min-w-0 flex-1 rounded-full bg-white/10 px-3.5 py-2 text-[12px] outline-none placeholder:text-white/35 focus:bg-white/15"
        />
        {busy ? (
          <button onClick={cancel} title="Stop" className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black">
            <Square size={12} fill="currentColor" />
          </button>
        ) : (
          <button onClick={send} disabled={!text.trim()} title="Send" className="flex h-8 w-8 items-center justify-center rounded-full text-black disabled:opacity-30" style={{ background: p.color }}>
            <Send size={13} />
          </button>
        )}
      </div>
    </div>
  );
}