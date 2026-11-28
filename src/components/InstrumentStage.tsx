import { useEffect, useState } from "react";
import { Note } from "tonal";
import { brassFingering, describeFingering } from "../../shared/brass.ts";
import type { InstrumentDef } from "../../shared/instruments.ts";
import type { Highlight } from "../../shared/protocol.ts";
import { Fretboard } from "./Fretboard.tsx";
import { CoiledBrass, Trombone, Trumpet, WindIllustration } from "./instruments/Illustrations.tsx";
import { Keyboard } from "./Keyboard.tsx";

interface Props {
  inst: InstrumentDef;
  highlight?: Highlight;
  onPlay: (note: string) => void;
}

/** Draws the instrument itself, in the way each kind is actually played. */
export function InstrumentStage({ inst, highlight, onPlay }: Props) {
  const [manual, setManual] = useState<string>();
  useEffect(() => setManual(undefined), [highlight]);

  const play = (note: string) => {
    setManual(note);
    onPlay(note);
  };
  const lit = highlight?.kind === "keys" && highlight.keys.length === 1 ? highlight.keys[0].note : undefined;
  const current = manual ?? lit;

  if (inst.view === "fretboard") {
    return (
      <>
        <Fretboard inst={inst} highlight={highlight} onPlay={onPlay} />
        <Legend>
          {inst.fretless
            ? "No frets on a violin-family neck: each mark is a semitone, and your finger finds the spot. Numbers are fingers: 1 index · 2 middle · 3 ring · 4 pinky. Tap the neck to play."
            : "Numbers are fingers: 1 index · 2 middle · 3 ring · 4 pinky. ○ open string, × don't play. Tap the fretboard to play."}
        </Legend>
      </>
    );
  }

  if (inst.view === "valves" || inst.view === "slide") {
    const fingering = current ? brassFingering(inst, Note.midi(current) ?? 0) : undefined;
    const valves = fingering?.kind === "valves" ? fingering.valves : [];
    return (
      <>
        {inst.view === "slide" ? (
          <Trombone position={fingering?.kind === "slide" ? fingering.position : undefined} className="mx-auto w-full max-w-2xl" />
        ) : inst.id === "french_horn" ? (
          <CoiledBrass kind="horn" pressed={valves} className="mx-auto w-full max-w-2xl" />
        ) : inst.id === "tuba" ? (
          <CoiledBrass kind="tuba" pressed={valves} className="mx-auto w-full max-w-2xl" />
        ) : (
          <Trumpet pressed={valves} className="mx-auto w-full max-w-2xl" />
        )}
        <p className="mt-1 text-center font-display text-2xl text-brand" aria-live="polite">
          {current ? `${Note.pitchClass(current)} · ${fingering ? describeFingering(fingering) : "out of range"}` : "Pick a note to see the fingering"}
        </p>
        <div className="mt-4">
          <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={play} variant="compact" />
        </div>
        <Legend>Tap a note to hear it and see which {inst.view === "slide" ? "slide position" : "valves"} to use. These are the notes as they sound.</Legend>
      </>
    );
  }

  if (inst.view === "winds") {
    return (
      <>
        <WindIllustration shape={inst.windShape ?? "flute"} />
        <div className="mt-4">
          <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={play} variant="compact" />
        </div>
        <Legend>Tap a note to hear the {inst.name.toLowerCase()}. Fingering charts for woodwinds are coming soon.</Legend>
      </>
    );
  }

  if (inst.view === "bars") {
    return (
      <>
        <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={play} variant="bars" tone={inst.tone} />
        <Legend>Tap a bar to strike it, or use your keyboard (A W S E D…).</Legend>
      </>
    );
  }

  return (
    <>
      <Keyboard baseOctave={inst.baseOctave} highlight={highlight} onPlay={play} />
      <Legend>
        {inst.id === "piano" ? "Numbers are fingers: 1 thumb · 2 index · 3 middle · 4 ring · 5 pinky. Click keys or type A W S E D…" : "Click keys or type A W S E D…"}
      </Legend>
    </>
  );
}

function Legend({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 text-center text-xs text-muted-foreground">{children}</p>;
}
