import { useEffect, useState } from "preact/hooks";
import useSoundStore from "../../store/soundStore";
import { startMusic, stopMusic, unlockAudio } from "../utils/sound";

/** The match route has no background music; everywhere else may. */
const isMatchPath = (path) => String(path || "").startsWith("/playing/");

/**
 * App-level background music controller. Mounted once (outside the router) so
 * navigating does not restart it. Plays the loop on every screen except the
 * live match (home, lobby and the waiting room), and only after the first user
 * gesture unlocks audio and while music is not muted.
 *
 * @param {{ path?: string }} props
 */
export default function AmbientMusic({ path }) {
  const musicMuted = useSoundStore((s) => s.musicMuted);
  const [ready, setReady] = useState(false);

  // Browsers keep audio suspended until the first gesture.
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      setReady(true);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if (ready && !isMatchPath(path) && !musicMuted) startMusic({ muted: false });
    else stopMusic();
  }, [ready, path, musicMuted]);

  useEffect(() => () => stopMusic(), []);

  return null;
}
