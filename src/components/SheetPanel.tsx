import abcjs from "abcjs";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SheetInfo } from "../../shared/protocol.ts";
import { api, callTool } from "@/bridge.ts";
import CountUp from "@/components/CountUp";
import AttractButton from "@/components/kokonutui/attract-button";
import FileUpload from "@/components/kokonutui/file-upload";
import LiquidSlider from "@/components/kokonutui/liquid-slider";

const TEXT_TYPES = ["abc", "txt", "xml", "musicxml"];

async function upload(file: File) {
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const body: Record<string, string> = { filename: file.name, mime: file.type };
  if (TEXT_TYPES.includes(ext)) body.text = await file.text();
  else {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    body.base64 = btoa(binary);
  }
  const res = await api("/api/sheet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const out = (await res.json()) as { ok: boolean; text: string };
  if (!out.ok) throw new Error(out.text);
}

export function SheetView({ sheet, cursor }: { sheet: SheetInfo; cursor?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const visual = useRef<ReturnType<typeof abcjs.renderAbc>[number]>(undefined);
  const lit = useRef<Element[]>([]);

  useEffect(() => {
    if (!host.current) return;
    [visual.current] = abcjs.renderAbc(host.current, sheet.abc, { responsive: "resize", add_classes: true, paddingleft: 0, paddingright: 0, paddingtop: 6, paddingbottom: 6 });
  }, [sheet.abc]);

  useEffect(() => {
    lit.current.forEach((e) => e.classList.remove("playing"));
    lit.current = [];
    if (cursor === undefined || !visual.current) return;
    const el = visual.current.getElementFromChar(cursor) as { abselem?: { elemset?: Element[] } } | null;
    for (const node of el?.abselem?.elemset ?? []) {
      node.classList.add("playing");
      lit.current.push(node);
    }
  }, [cursor]);

  return <div ref={host} className="sheet rounded-xl bg-card p-4" aria-label={`Sheet music for ${sheet.title}`} />;
}

interface Props {
  sheet?: SheetInfo;
  cursor?: number;
  tempo: number;
  onTempo: (bpm: number) => void;
  onPlay: () => void;
  notice?: string;
  setNotice: (s?: string) => void;
}

export function SheetPanel({ sheet, cursor, tempo, onTempo, onPlay, notice, setNotice }: Props) {
  const [query, setQuery] = useState("");
  const [finding, setFinding] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);

  const find = async () => {
    if (!query.trim()) return;
    setFinding(true);
    const r = await callTool("find_song", { name: query.trim() });
    setNotice(r.text.startsWith("Loaded") ? undefined : r.text);
    setFinding(false);
    setQuery("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        {sheet ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl tracking-wide text-brand-light">{sheet.title}</h3>
                <p className="text-sm text-muted-foreground">
                  <CountUp to={sheet.bars} duration={0.8} /> bars · {sheet.meter} · {sheet.key} · from {sheet.source}
                </p>
              </div>
              <AttractButton onClick={onPlay} className="min-h-11 bg-brand! px-6 text-primary-foreground! hover:bg-brand-light!">
                Play it
              </AttractButton>
            </div>
            <SheetView sheet={sheet} cursor={cursor} />
          </>
        ) : (
          <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-border text-center text-muted-foreground">
            <div className="space-y-1 px-6">
              <p className="font-display text-lg text-brand-light">No sheet music yet</p>
              <p className="text-sm">Drop a file, or say “find Drowsy Maggie”.</p>
            </div>
          </div>
        )}
        {notice && (
          <button className="text-left text-sm text-destructive" onClick={() => setNotice(undefined)}>
            {notice}
          </button>
        )}
      </div>

      <aside className="space-y-5">
        <form
          className="flex items-center gap-2 rounded-full border border-border bg-card px-4 focus-within:border-brand"
          onSubmit={(e) => {
            e.preventDefault();
            find();
          }}
        >
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={finding ? "Looking…" : "Find a song or tune"}
            className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </form>

        {sheet && (
          <LiquidSlider label="Tempo" unit="bpm" min={40} max={180} step={5} value={tempo} onValueChange={onTempo} formatValue={(v) => String(v)} />
        )}

        <FileUpload
          key={uploadKey}
          multiple={false}
          maxFiles={1}
          maxFileSize={15 * 1024 * 1024}
          acceptedFileTypes={[".abc", ".txt", ".mid", ".midi", ".xml", ".musicxml", ".pdf", "image/*"]}
          onUpload={async (file, { onProgress }) => {
            onProgress(30);
            try {
              await upload(file);
              setNotice(undefined);
              onProgress(100);
            } catch (e) {
              setNotice(e instanceof Error ? e.message : "Could not read that file.");
            } finally {
              // Reset the drop box so the next file can go straight in.
              setTimeout(() => setUploadKey((k) => k + 1), 900);
            }
          }}
        />
        <p className="text-xs text-muted-foreground">ABC, MIDI, MusicXML, PDF, or a photo of printed music.</p>
      </aside>
    </div>
  );
}
