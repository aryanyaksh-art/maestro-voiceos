/** 1 index, 2 middle, 3 ring, 4 pinky (thumb is 1 on piano). */
export type Finger = number;

export type Highlight =
  | { kind: "keys"; keys: { note: string; finger?: Finger }[] }
  | { kind: "frets"; positions: { string: number; fret: number; finger?: Finger }[]; muted: number[] };

export interface Step {
  /** Seconds from the start of the performance. */
  at: number;
  duration: number;
  notes: string[];
  highlight: Highlight;
  /** Spread note onsets by this many seconds, like a strum. */
  strum?: number;
}

export interface Performance {
  id: number;
  title: string;
  caption: string;
  steps: Step[];
  /** Highlight left on screen after the last step finishes. */
  restHighlight?: Highlight;
}

export interface ActivityEntry {
  at: number;
  source: "voice" | "web";
  text: string;
}

export type ServerMessage =
  | { type: "instrument"; id: string }
  | { type: "perform"; performance: Performance }
  | { type: "stop" }
  | { type: "activity"; entry: ActivityEntry };
