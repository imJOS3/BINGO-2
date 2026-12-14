import { create } from "zustand";
import { readMuted, writeMuted } from "../src/utils/sound";

const useSoundStore = create((set, get) => ({
  muted: readMuted(),

  toggleMuted: () => {
    const muted = !get().muted;
    writeMuted(muted);
    set({ muted });
  },
}));

export default useSoundStore;
