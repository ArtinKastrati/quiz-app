"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { onSoundChange, setSoundEnabled, soundEnabled } from "@/lib/sound";

/** Mute / unmute button; the choice is remembered on this device. */
export function SoundToggle({ showLabel = false }: { showLabel?: boolean }) {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(soundEnabled());
    return onSoundChange(setOn);
  }, []);

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => setSoundEnabled(!on)}
      title={on ? "Mute sounds (M)" : "Turn sounds on (M)"}
      aria-label={on ? "Mute sounds" : "Turn sounds on"}
      aria-pressed={!on}
    >
      {on ? <Volume2 className="h-3.5 w-3.5" aria-hidden /> : <VolumeX className="h-3.5 w-3.5" aria-hidden />}
      {showLabel && <span className="hidden sm:inline">{on ? "Sound on" : "Muted"}</span>}
    </Button>
  );
}
