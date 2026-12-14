import { useState } from "preact/hooks";
import useGameStore from "../../../../../store/gameStore";
import useAuthStore from "../../../../../store/authStore";
import usePresenceStore from "../../../../../store/presenceStore";
import GameMode from "../../scenery/gameData/gameMode";
import { ChevronIcon } from "../../scenery/gameData/icons";
import { getModeLabel } from "../../create/ModePatternPicker";

const STATUS_LABEL = {
  active: "En espera",
  in_progress: "En juego",
  completed: "Entre rondas",
};

export default function TableGameData() {
  const { selectedGame } = useGameStore();
  const { userInfo } = useAuthStore();
  const onlineCount = usePresenceStore((s) => s.onlineCount);
  const [open, setOpen] = useState(false);

  if (!selectedGame) {
    return (
      <p className="rounded-xl bg-white/10 px-3 py-2 text-center text-sm text-white/70">
        Cargando detalles de la mesa...
      </p>
    );
  }

  const isPublic = selectedGame.is_public !== false;
  const isHost =
    userInfo?.id != null &&
    selectedGame.creator_id != null &&
    String(userInfo.id) === String(selectedGame.creator_id);
  const modeLabel = getModeLabel(selectedGame.game_mode_id);
  const statusLabel =
    STATUS_LABEL[selectedGame.game_status] || selectedGame.game_status;

  const copyCode = async () => {
    if (!selectedGame.room_code) return;
    try {
      await navigator.clipboard.writeText(selectedGame.room_code);
    } catch {
      /* ignore */
    }
  };

  const chips = [
    {
      label: "Código",
      value: selectedGame.room_code || "—",
      copyable: Boolean(selectedGame.room_code),
    },
    {
      label: "Estado",
      value: statusLabel,
    },
    {
      label: "Visibilidad",
      value: isPublic ? "Pública" : "Privada",
    },
    ...(!isPublic && isHost && selectedGame.join_key
      ? [{ label: "Clave", value: selectedGame.join_key }]
      : []),
    {
      label: "Jugadores",
      value: Math.max(onlineCount, 1),
    },
  ];

  return (
    <div className="rounded-2xl border border-bingo-felt/20 bg-[var(--bingo-paper)] p-2.5 shadow-[4px_4px_0_rgba(6,40,32,0.3)] sm:p-3">
      <button
        type="button"
        className="flex w-full items-start gap-2 text-left md:pointer-events-none"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="table-game-details"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[0.6rem] font-bold uppercase tracking-[0.2em] text-[var(--bingo-felt-light)]">
            Mesa
          </p>
          <h2 className="truncate font-bingo text-lg leading-none text-[var(--bingo-felt)] sm:text-2xl">
            {selectedGame.game_name || "Partida"}
          </h2>
          <p className={`mt-1 truncate text-[0.7rem] font-semibold text-bingo-felt/60 md:hidden ${open ? "hidden" : ""}`}>
            {[selectedGame.room_code, statusLabel, modeLabel]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-lg border border-bingo-felt/20 bg-bingo-felt/8 px-2 py-1 text-[0.65rem] font-bold uppercase tracking-wide text-[var(--bingo-felt)] md:hidden">
          {open ? "Ocultar" : "Ver"}
          <ChevronIcon size={14} down={!open} />
        </span>
      </button>

      <div
        id="table-game-details"
        className={`mt-2 ${open ? "block" : "hidden"} md:block`}
      >
        <div className="flex items-start gap-2 sm:items-center sm:gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              {chips.map((chip) =>
                chip.copyable ? (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={copyCode}
                    title="Copiar código"
                    className="rounded-md bg-bingo-felt/10 px-2 py-1 text-left"
                  >
                    <span className="block text-[0.55rem] font-bold uppercase tracking-wide text-bingo-felt/55">
                      {chip.label}
                    </span>
                    <span className="font-bingo text-xs tracking-[0.12em] text-[var(--bingo-felt)]">
                      {chip.value}
                    </span>
                  </button>
                ) : (
                  <div
                    key={chip.label}
                    className="rounded-md bg-bingo-felt/8 px-2 py-1"
                  >
                    <span className="block text-[0.55rem] font-bold uppercase tracking-wide text-bingo-felt/55">
                      {chip.label}
                    </span>
                    <span className="text-xs font-semibold text-[var(--bingo-ink)]">
                      {chip.value}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
          <div className="shrink-0">
            <GameMode
              gameModeId={selectedGame.game_mode_id}
              pattern={selectedGame.win_pattern}
              size="sm"
              showLabel={false}
              tone="light"
              className="w-auto gap-1"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
