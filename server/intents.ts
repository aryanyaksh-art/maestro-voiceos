import { resolveInstrument } from "../shared/instruments.ts";
import { normalizeChord } from "../shared/theory.ts";
import type { ToolCall } from "./gemini.ts";

/**
 * Instant understanding for the everyday commands, so most requests never wait on a language model.
 * Returns undefined when a sentence isn't clearly one of these, and the caller asks Gemini instead.
 */

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, twenty: 20,
};

const num = (s?: string) => (s === undefined ? undefined : /^\d+$/.test(s) ? Number(s) : NUMBER_WORDS[s.toLowerCase()]);
const NUM = "\\d+|" + Object.keys(NUMBER_WORDS).join("|");
const ARTICLE = "(?:the |a |an |my |some )?";

const SCALE_TYPES = "major pentatonic|minor pentatonic|harmonic minor|natural minor|pentatonic|chromatic|mixolydian|dorian|blues|major|minor";
const NOTE = "[a-g](?:\\s*(?:sharp|flat|#|b(?![a-z])))?";

function clean(text: string) {
  return text
    .trim()
    .replace(/^(?:hey |ok |okay |um+,? |uh+,? |please |can you |could you |would you |trebly,? )+/i, "")
    .replace(/[.!?]+$/g, "")
    .replace(/\s+please$/i, "")
    .trim();
}

function single(raw: string): ToolCall[] | undefined {
  const t = clean(raw);
  let m: RegExpMatchArray | null;

  if (/^(?:stop|pause|hush|shush|be quiet|quiet|cancel)(?: it| that| playing| the music)?$/i.test(t)) return [{ name: "stop", args: {} }];
  if (/^stop practic(?:e|ing)$/i.test(t) || /^(?:end|finish) (?:the )?practice$/i.test(t)) return [{ name: "stop_practice", args: {} }];

  if (/^how (?:did|am|was) i (?:do|doing)\b|^what did i (?:get|do) wrong|^where did i (?:mess|go wrong|slip)|^how was that/i.test(t)) return [{ name: "what_did_i_get_wrong", args: {} }];
  if (/^(?:scan|look at|check out)(?: my| the)?(?: instrument| guitar| ukulele| violin| piano)?$|^what(?:'s| is) (?:this|that)(?: instrument)?$|^what instrument is this$/i.test(t)) return [{ name: "scan_instrument", args: {} }];
  if (/^what(?:'s| is) (?:loaded|the song|the sheet music|this song)\b|^tell me about (?:the|this) (?:song|sheet)/i.test(t)) return [{ name: "sheet_info", args: {} }];

  // practice, optionally with a bar range
  if ((m = t.match(new RegExp(`^(?:(?:let me|i want to|i wanna|let's|lets|start|begin|i'd like to) )?(?:practi[sc]e)(?: (?:this|it|the song))?(?: (?:the )?(?:first )?bars? (${NUM})(?: (?:to|through|-|and) (${NUM}))?)?$`, "i")))) {
    const args: Record<string, unknown> = {};
    if (num(m[1]) !== undefined) args.from_bar = num(m[1]);
    if (num(m[2]) !== undefined) args.to_bar = num(m[2]);
    return [{ name: "start_practice", args }];
  }
  if ((m = t.match(/^(?:let me )?practi[sc]e (?:the )?first (\w+) bars$/i)) && num(m[1])) return [{ name: "start_practice", args: { from_bar: 1, to_bar: num(m[1]) } }];
  if (/^listen to me(?: play)?$|^hear me play$/i.test(t)) return [{ name: "start_practice", args: {} }];

  // explain a bar
  if ((m = t.match(new RegExp(`^(?:explain|show me|teach me|help me with|what(?:'s| is) in|how (?:do i|to|should i) play|walk me through)(?: me)? (?:the )?(?:bar|measure) (${NUM})$`, "i"))) && num(m[1]) !== undefined) {
    return [{ name: "explain_bar", args: { bar: num(m[1]) } }];
  }

  // play the loaded sheet
  if (/^play(?: it| the song| the sheet| the sheet music| the music| this| that| the tune)?(?: again)?$/i.test(t) || /^(?:start|begin) (?:the )?(?:song|playing)$/i.test(t)) return [{ name: "play_sheet", args: {} }];
  if ((m = t.match(new RegExp(`^play (?:it |the song |the sheet )?(?:from )?bars? (${NUM}) (?:to|through|-) (${NUM})$`, "i")))) return [{ name: "play_sheet", args: { from_bar: num(m[1]), to_bar: num(m[2]) } }];
  if ((m = t.match(new RegExp(`^play (?:it |the song |the sheet )?from bar (${NUM})$`, "i")))) return [{ name: "play_sheet", args: { from_bar: num(m[1]) } }];

  // find a song (optionally "and play it")
  if ((m = t.match(/^(?:find|look up|search for|get|load|pull up) (?:me )?(?:the )?(?:song |tune )?(.+?)(?: and (?:then )?play (?:it|that))?$/i)) && !resolveInstrument(m[1])) {
    const calls: ToolCall[] = [{ name: "find_song", args: { name: m[1].trim() } }];
    if (/ and (?:then )?play (?:it|that)$/i.test(t)) calls.push({ name: "play_sheet", args: {} });
    return calls;
  }

  // scales: "C major scale", "teach me the A minor pentatonic scale slowly"
  if ((m = t.match(new RegExp(`^(?:(?:teach me|show me|play|give me|how (?:do i|to) play|what(?:'s| is)) )?${ARTICLE}(${NOTE}) (${SCALE_TYPES})(?: scale)?(?: (slow(?:ly|er)?))?$`, "i"))) && /scale|pentatonic|blues|dorian|mixolydian|chromatic/i.test(t)) {
    const args: Record<string, unknown> = { root: m[1].replace(/\s+/g, "").replace(/sharp/i, "#").replace(/flat/i, "b").replace(/^./, (c) => c.toUpperCase()), type: m[2].toLowerCase() };
    if (m[3]) args.bpm = 70;
    return [{ name: "show_scale", args }];
  }

  // chords: "show me a G chord", "how do I play A minor", "C7"
  if ((m = t.match(/^(?:(?:how (?:do i|to|can i) play|show me|play|what(?:'s| is)|give me|teach me|finger|where(?:'s| is)) )?(?:the |a |an )?(.+?)(?: chord)?$/i))) {
    const looksLikeChord = /\bchord\b/i.test(t) || /^(?:how (?:do i|to|can i) play|show me|what(?:'s| is)) /i.test(t) || /^[a-g](?:#|b)?(?:m|maj7|m7|7|dim|aug|sus[24])?$/i.test(t);
    const name = looksLikeChord ? normalizeChord(m[1]) : undefined;
    if (name) return [{ name: "show_chord", args: { chord: name } }];
  }

  // instruments: "I want to play the violin", "switch to cello", "play piano"
  if ((m = t.match(new RegExp(`^(?:i (?:want|would like|wanna|'d like) to (?:play|learn)|let'?s (?:play|try|use)|switch to|change to|go (?:back )?to|use|pick|choose|select|open|load|play) ${ARTICLE}(.+)$`, "i")))) {
    const def = resolveInstrument(m[1]);
    if (def) return [{ name: "pick_instrument", args: { instrument: def.id } }];
  }

  return undefined;
}

/** Understands one command, or several joined with "and" / "then". */
export function localIntent(text: string): ToolCall[] | undefined {
  const whole = single(text);
  if (whole) return whole;
  const parts = clean(text).split(/\s*(?:,|;|\band then\b|\bthen\b|\band\b)\s*/i).filter(Boolean);
  if (parts.length < 2 || parts.length > 4) return undefined;
  const calls: ToolCall[] = [];
  for (const p of parts) {
    const c = single(p);
    if (!c) return undefined;
    calls.push(...c);
  }
  return calls;
}
