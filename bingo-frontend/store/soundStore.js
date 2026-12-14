import { create } from "zustand";
import { readMusicMuted, readSfxMuted, writeMusicMuted, writeSfxMuted } from "../src/utils/sound";

const useSoundStore = create((set, get) => ({
  sfxMuted: readSfxMuted(),
  musicMuted: readMusicMuted(),

  toggleSfx: () => {
    const sfxMuted = !get().sfxMuted;
    writeSfxMuted(sfxMuted);
    set({ sfxMuted });
  },

  toggleMusic: () => {
    const musicMuted = !get().musicMuted;
    writeMusicMuted(musicMuted);
    set({ musicMuted });
  },
}));

export default useSoundStore;
