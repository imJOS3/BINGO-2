import { useEffect } from "preact/hooks";
import { motion } from "framer-motion";
import BingoBall from "../game/scenery/structureBall/BingoBall";
import { backdropClose } from "../../utils/modal";

/**
 * Asks before ending the session. Esc or a click on the backdrop cancels.
 * @param {{ isGuest?: boolean, onCancel: () => void, onConfirm: () => void }} props
 */
export default function LogoutConfirmModal({ isGuest = false, onCancel, onConfirm }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onCancel();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-bingo-felt-deep/80 p-4 backdrop-blur-sm"
      onClick={backdropClose(onCancel)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
    >
      <motion.div
        className="bingo-ticket relative w-full max-w-sm overflow-hidden rounded-2xl p-6 text-center shadow-[8px_8px_0_rgba(0,0,0,0.35)]"
        initial={{ scale: 0.9, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 340, damping: 24 }}
      >
        <div className="absolute inset-y-0 left-0 w-2 bg-[var(--bingo-red)]" />
        <div className="mb-3 flex justify-center">
          <BingoBall letter="O" number={75} size="sm" />
        </div>
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-bingo-felt/55">
          Antes de irte
        </p>
        <h2 id="logout-confirm-title" className="mt-1 font-bingo text-2xl text-[var(--bingo-felt)]">
          ¿Seguro que quieres salir?
        </h2>
        <p className="mt-2 text-sm text-bingo-ink/70">
          {isGuest
            ? "Se cerrará tu sesión de invitado en este dispositivo. Para volver tendrás que entrar otra vez con tu nombre."
            : "Se cerrará tu sesión en este dispositivo. Para volver tendrás que iniciar sesión otra vez."}
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            autoFocus
            className="flex-1 rounded-xl border-2 border-bingo-felt/25 px-4 py-2.5 font-semibold text-[var(--bingo-felt)] transition hover:bg-white/50"
          >
            Quedarme
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-xl bg-[var(--bingo-red)] px-4 py-2.5 font-bingo text-sm text-white shadow-[3px_3px_0_#7a1c1c] transition hover:brightness-110"
          >
            Sí, salir
          </button>
        </div>
      </motion.div>
    </div>
  );
}
