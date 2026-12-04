import type { ReactNode } from "react";
import type { Entry } from "@/lib/types";

export function LoadingPanel({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <p className="text-muted">{label}</p>
    </div>
  );
}

export function SectionTabs({ tabs }: { tabs: { id: string; label: string }[] }) {
  return (
    <nav aria-label="Profile sections" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={`#${tab.id}`}
          className="shrink-0 border-b-2 border-transparent px-3 py-2 text-sm text-muted hover:border-line hover:text-foreground"
        >
          {tab.label}
        </a>
      ))}
    </nav>
  );
}

export function Section({ title, hint, children, id }: { title: string; hint?: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-xl border border-line p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="mb-4 mt-1 text-sm text-muted">{hint}</p>}
      {!hint && <div className="mb-4" />}
      {children}
    </section>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-line p-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

/** A show with its poster and a right-aligned detail (scores, diffs…). */
export function ShowRow({ entry, detail }: { entry: Entry; detail: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      {entry.picture ? (
        // eslint-disable-next-line @next/next/no-img-element -- small remote thumbnails, no need for next/image config
        <img src={entry.picture} alt="" width={32} height={45} className="h-[45px] w-8 rounded object-cover" />
      ) : (
        <div className="h-[45px] w-8 rounded bg-line" />
      )}
      <a
        href={`https://myanimelist.net/anime/${entry.animeId}`}
        target="_blank"
        rel="noreferrer"
        className="flex-1 truncate hover:underline"
      >
        {entry.title}
      </a>
      <span className="shrink-0 text-sm tabular-nums text-muted">{detail}</span>
    </li>
  );
}

export const signed = (n: number, digits = 1) => `${n > 0 ? "+" : ""}${n.toFixed(digits)}`;
