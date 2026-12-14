import { useEffect, useRef, useState } from "preact/hooks";
import useSoundStore from "../../../../../store/soundStore";
import { MusicIcon, SoundIcon } from "./icons";

const PANEL_W = 224; // px — matches the fixed panel width below.

/**
 * Button that opens a small popover with two independent switches:
 * background music and sound effects. Each preference is persisted.
 *
 * The panel is positioned with `fixed` coordinates anchored to the trigger so
 * it is never clipped by an ancestor's `overflow` (the sidebar scrolls and the
 * table stage hides overflow).
 *
 * @param {{ variant?: "full" | "compact" }} props
 */
export default function SoundControls({ variant = "full" }) {
  const musicMuted = useSoundStore((s) => s.musicMuted);
  const sfxMuted = useSoundStore((s) => s.sfxMuted);
  const toggleMusic = useSoundStore((s) => s.toggleMusic);
  const toggleSfx = useSoundStore((s) => s.toggleSfx);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, bottom: 0 });
  const ref = useRef(null);
  const triggerRef = useRef(null);

  const allMuted = musicMuted && sfxMuted;

  useEffect(() => {
    if (!open) return;

    const reposition = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const desiredLeft = variant === "compact" ? r.right - PANEL_W : r.left;
      const left = Math.max(8, Math.min(desiredLeft, window.innerWidth - PANEL_W - 8));
      setPos({ left, bottom: Math.max(8, window.innerHeight - r.top + 8) });
    };
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, variant]);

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
    <div ref={ref} className={variant === "full" ? "w-full" : ""}>
      {variant === "full" ? (
        <button
          ref={triggerRef}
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
          ref={triggerRef}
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
          role="menu"
          style={{
            position: "fixed",
            left: `${pos.left}px`,
            bottom: `${pos.bottom}px`,
            width: `${PANEL_W}px`,
          }}
          className="z-[200] rounded-2xl border border-white/15 bg-[#0d1b26] p-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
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
