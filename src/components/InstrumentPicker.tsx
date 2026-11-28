import { Camera, ChevronDown, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { instrumentsByFamily, POPULAR, searchInstruments } from "../../shared/instruments.ts";
import { cn } from "@/lib/utils";

interface Props {
  onPick: (name: string) => void;
  onScan: () => void;
  notice?: string;
}

const pill = "inline-flex min-h-11 items-center rounded-full border border-border bg-card/70 px-5 text-sm transition-colors duration-150 hover:border-brand";

export function InstrumentPicker({ onPick, onScan, notice }: Props) {
  const [query, setQuery] = useState("");
  const [browse, setBrowse] = useState(false);
  const results = searchInstruments(query);

  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center pt-10 text-center">
      <p className="text-[11px] uppercase tracking-[0.55em] text-muted-foreground">Welcome</p>
      <h1 className="brand-text mt-3 font-display text-5xl leading-tight tracking-wide md:text-6xl">What are you playing?</h1>
      <p className="mt-4 text-base text-foreground/80">Scan your instrument with the camera, or search for it.</p>

      <button onClick={onScan} className="mt-8 inline-flex min-h-14 items-center gap-3 rounded-full bg-brand px-8 text-base font-semibold text-primary-foreground shadow-[0_0_40px_rgba(212,175,106,0.25)] transition-transform duration-150 active:scale-95">
        <Camera className="size-5" aria-hidden /> Scan with camera
      </button>

      <p className="my-5 text-[11px] uppercase tracking-[0.4em] text-muted-foreground">or</p>

      <div className="relative w-full max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (results[0]) onPick(results[0].id);
            else if (query.trim()) onPick(query.trim());
          }}
          className="flex items-center gap-3 rounded-full border border-border bg-card/70 px-5 backdrop-blur focus-within:border-brand"
        >
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: violin, flute, trumpet…" aria-label="Search for an instrument" className="h-12 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground" />
        </form>
        <AnimatePresence>
          {query.trim() && (
            <motion.ul
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-border bg-card text-left shadow-2xl"
            >
              {results.length ? (
                results.map((d) => (
                  <li key={d.id}>
                    <button onClick={() => onPick(d.id)} className="flex min-h-11 w-full items-center justify-between px-5 text-sm transition-colors hover:bg-accent">
                      {d.name}
                      <span className="text-xs text-muted-foreground">{d.family}</span>
                    </button>
                  </li>
                ))
              ) : (
                <li className="px-5 py-3 text-sm text-muted-foreground">No instrument called “{query}” yet. Try browsing below.</li>
              )}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {POPULAR.map((d) => (
          <button key={d.id} onClick={() => onPick(d.id)} className={pill}>
            {d.name}
          </button>
        ))}
      </div>

      {notice && <p className="mt-4 text-sm text-destructive">{notice}</p>}

      <button onClick={() => setBrowse((b) => !b)} aria-expanded={browse} className="mt-8 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-brand-light">
        Browse all instruments <ChevronDown className={cn("size-4 transition-transform duration-150", browse && "rotate-180")} aria-hidden />
      </button>

      <AnimatePresence initial={false}>
        {browse && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="w-full overflow-hidden">
            <div className="space-y-5 pb-4 pt-3 text-left">
              {instrumentsByFamily().map((g) => (
                <div key={g.family}>
                  <h3 className="mb-2 text-[11px] uppercase tracking-[0.3em] text-muted-foreground">{g.family}</h3>
                  <div className="flex flex-wrap gap-2">
                    {g.instruments.map((d) => (
                      <button key={d.id} onClick={() => onPick(d.id)} className={pill}>
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
