"use client";

import { useEffect, useState } from "react";
import { play, setSound, SOUND_EVENT, soundOn } from "@/lib/sound";

/**
 * The speaker in the header. Its look follows `data-audio` on <html>, set before first
 * paint, so it never flashes the wrong state. Turning sound on plays a small chime.
 */
export function SoundToggle() {
  const [on, setOn] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    const sync = () => setOn(soundOn());
    sync();
    window.addEventListener(SOUND_EVENT, sync);
    return () => window.removeEventListener(SOUND_EVENT, sync);
  }, []);

  const toggle = () => {
    const next = !soundOn();
    setSound(next);
    if (next) play("on", { force: true });
  };

  return (
    <button type="button" onClick={toggle} data-sound="none" aria-label="Sound effects" aria-pressed={on} className="icon-btn sound-toggle">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" stroke="none" />
        <path className="sound-wave sound-wave-1" d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />
        <path className="sound-wave sound-wave-2" d="M17.8 7.2a6.8 6.8 0 0 1 0 9.6" />
        <path className="sound-off" d="M16 9.5l5 5M21 9.5l-5 5" />
      </svg>
    </button>
  );
}
