import { useEffect, useRef, useState } from "preact/hooks";
import useSoundStore from "../../../../../store/soundStore";
import { MusicIcon, SoundIcon } from "./icons";

/**
 * Button that opens a small popover with two independent switches:
 * background music and sound effects. Each preference is persisted.
 *
 * @param {{ variant?: "full" | "compact" }} props
 */
export default function SoundControls({ variant = "full" }) {
  const musicMuted = useSoundStore((s) => s.musicMuted);
  const sfxMuted = useSoundStore((s) => s.sfxMuted);
  const toggleMusic = useSoundStore((s) => s.toggleMusic);
  const toggleSfx = useSoundStore((s) => s.toggleSfx);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const allMuted = musicMuted && sfxMuted;

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const Switch = ({ label, Icon, muted, onToggle }) => (
    <button
      type="button"
      role="switch"
      aria-checked={!muted}
      aria-label={`${label}: ${muted ? "silenciado" : "activo"}`}
      onClick={onToggle}
      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/10"
    >
      <Icon size={16} muted={muted} className="text-white/85" />
      <span className="flex-1 text-sm font-semibold text-white">{label}</span>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
          muted ? "bg-white/20" : "bg-[var(--bingo-amber)]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
            muted ? "translate-x-0.5" : "translate-x-[1.125rem]"
          }`}
        />
      </span>
    </button>
  );

  return (
    <div ref={ref} className={`relative ${variant === "full" ? "w-full" : ""}`}>
      {variant === "full" ? (
        <button
          type="button"
          title="Música y efectos de sonido"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-left transition hover:bg-white/20"
        >
          <SoundIcon size={16} muted={allMuted} className="text-white/85" />
          <span className="flex-1 text-sm font-bold text-white">Sonido</span>
          <span className="text-[0.65rem] font-semibold text-white/55">
            {allMuted ? "Silenciado" : "Ajustes"}
          </span>
        </button>
      ) : (
        <button
          type="button"
          title="Música y efectos de sonido"
          aria-label="Música y efectos de sonido"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex items-center rounded-xl border border-white/25 bg-black/65 px-2.5 py-2.5 text-white backdrop-blur-sm"
        >
          <SoundIcon size={17} muted={allMuted} />
        </button>
      )}

      {open && (
        <div
          className={`absolute z-[120] w-52 rounded-2xl border border-white/15 bg-[#0d1b26] p-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)] ${
            variant === "full" ? "bottom-full left-0 mb-2" : "bottom-full right-0 mb-2"
          }`}
        >
          <p className="px-2.5 pb-1 pt-1 text-[0.6rem] font-bold uppercase tracking-[0.16em] text-white/45">
            Sonido
          </p>
          <Switch label="Música" Icon={MusicIcon} muted={musicMuted} onToggle={toggleMusic} />
          <Switch label="Efectos" Icon={SoundIcon} muted={sfxMuted} onToggle={toggleSfx} />
        </div>
      )}
    </div>
  );
}
