import { Play, Pause, SkipBack, SkipForward, Music as MusicIcon } from "lucide-react";
import { useMusic, useMusicPoll, sourceName, curPos, fmtPos } from "./musicStore";
import { useSettings } from "../../stores/settingsStore";
import { useNow } from "../../lib/hooks";

function Beat({ on, color }: { on: boolean; color: string }) {
  return (
    <div className="flex h-4 items-end gap-[3px]">
      {Array.from({ length: 5 }).map((_, i) => (
        <span
          key={i}
          className="beat h-4 w-[3px] origin-bottom rounded-full"
          style={{
            background: color,
            transform: on ? undefined : "scaleY(.25)",
            animation: on ? `beat ${0.7 + ((i * 37) % 5) / 10}s ease-in-out ${i * 0.11}s infinite` : "none",
          }}
        />
      ))}
    </div>
  );
}

export default function MusicTool() {
  useMusicPoll(true);
  const { media, fetchedAt, thumb, error, control, seek } = useMusic();
  const color = useSettings((s) => s.musicColor);
  const browsers = useSettings((s) => s.liveBrowserMedia);
  const now = useNow(!!media?.playing, 500);

  if (!media) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 rounded-2xl bg-white/[0.06] text-center text-white/50">
        <MusicIcon size={28} />
        <div className="text-xs">Nothing is playing</div>
        <div className="max-w-[300px] text-[10px] text-white/35">
          Start Spotify or any media player.
          {!browsers && " Browser videos are hidden. Turn on Settings, Live Activities, Show browser media in notch."}
        </div>
        {error && <div className="text-[10px] text-red-400">{error}</div>}
      </div>
    );
  }

  const pos = curPos(media, fetchedAt, now);
  const frac = media.duration_ms > 0 ? pos / media.duration_ms : 0;

  return (
    <div className="flex h-full items-center gap-5 px-2">
      <div className="flex h-[190px] w-[190px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/[0.07] shadow-xl">
        {thumb ? (
          <img src={thumb} alt="" className="h-full w-full object-cover" />
        ) : (
          <MusicIcon size={46} className="text-white/30" />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-white/40">
          <Beat on={media.playing} color={color} />
          {sourceName(media.source)}
        </div>
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold">{media.title || "Unknown title"}</div>
          <div className="truncate text-sm text-white/60">{media.artist || "Unknown artist"}</div>
          {media.album && <div className="truncate text-[11px] text-white/35">{media.album}</div>}
        </div>

        {media.duration_ms > 0 && (
          <div>
            <div
              className="h-2 cursor-pointer rounded-full bg-white/10"
              onClick={(e) => seek((e.nativeEvent.offsetX / e.currentTarget.offsetWidth) * media.duration_ms)}
            >
              <div className="pointer-events-none h-full rounded-full" style={{ width: `${frac * 100}%`, background: color }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/45">
              <span>{fmtPos(pos)}</span>
              <span>{fmtPos(media.duration_ms)}</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button onClick={() => control("prev")} title="Previous" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
            <SkipBack size={15} />
          </button>
          <button
            onClick={() => control("toggle")}
            title={media.playing ? "Pause" : "Play"}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black transition hover:scale-105"
          >
            {media.playing ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
          </button>
          <button onClick={() => control("next")} title="Next" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
            <SkipForward size={15} />
          </button>
        </div>
        {error && <div className="text-[10px] text-red-400">{error}</div>}
      </div>
    </div>
  );
}