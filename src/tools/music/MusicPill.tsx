import { Music } from "lucide-react";
import { useMusic } from "./musicStore";

export default function MusicPill({ left, onEnter, onLeave }: { left: string; onEnter: () => void; onLeave: () => void }) {
  const { media, thumb } = useMusic();
  return (
    <div
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      title={media ? `${media.title} · ${media.artist}` : "Now playing"}
      className="absolute top-0 flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden border border-white/10 bg-[#111111] shadow-lg transition hover:scale-105"
      style={{ left, borderRadius: 10 }}
    >
      {thumb ? <img src={thumb} alt="" draggable={false} className="h-full w-full object-cover" /> : <Music size={14} className="text-white/50" />}
      {media?.playing && (
        <span className="absolute bottom-[3px] right-[3px] flex h-3 items-end gap-[1.5px] rounded bg-black/60 px-[2px]">
          {[0, 1, 2].map((i) => (
            <i key={i} className="beat h-2.5 w-[2px] origin-bottom rounded-full bg-white" style={{ animation: `beat ${0.6 + i * 0.15}s ease-in-out ${i * 0.1}s infinite` }} />
          ))}
        </span>
      )}
    </div>
  );
}