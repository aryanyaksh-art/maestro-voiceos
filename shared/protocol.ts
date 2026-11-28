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
  /** Character offset in the sheet's ABC text, used to move the cursor on the printed music. */
  sheetChar?: number;
  /** Bar number in the sheet this step belongs to. */
  bar?: number;
}

export interface Performance {
  id: number;
  title: string;
  caption: string;
  steps: Step[];
  /** Highlight left on screen after the last step finishes. */
  restHighlight?: Highlight;
  /** Set when this performance plays the loaded sheet. */
  sheetId?: number;
}

export interface SheetInfo {
  id: number;
  title: string;
  abc: string;
  source: string;
  /** Quarter notes per minute. */
  qpm: number;
  meter: string;
  key: string;
  bars: number;
  /** Octaves the sheet was moved so it fits the current instrument. */
  shifted: number;
}

export interface ActivityEntry {
  at: number;
  source: "voice" | "web";
  text: string;
}

export type ServerMessage =
  | { type: "instrument"; id: string }
  | { type: "perform"; performance: Performance }
  | { type: "sheet"; sheet: SheetInfo }
  | { type: "stop" }
  | { type: "activity"; entry: ActivityEntry };
