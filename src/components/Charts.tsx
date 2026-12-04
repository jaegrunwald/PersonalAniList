"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { barDomain, barTicks, trimBars } from "@/lib/stats";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Colors come from CSS variables in globals.css so light/dark mode both work.
const axis = { fontSize: 12, fill: "var(--text-secondary)" };
const tooltipStyle = {
  contentStyle: {
    background: "var(--surface-raised)",
    border: "1px solid var(--grid)",
    borderRadius: 8,
    color: "var(--foreground)",
  },
  cursor: { fill: "var(--grid)", opacity: 0.4 },
};

type TagRow = { name: string; weighted: number; count: number; avgScore: number };

/**
 * Diverging bars: blue = you rate this genre above your average, red = below.
 * With `param` set ("genre" / "studio"), bars and y-axis labels select a tag via ?param=name.
 * With `trim` set, long lists show the top/bottom rows (plus the selection) behind a "Show all" toggle.
 */
export function TagChart({
  data,
  param,
  selected = null,
  trim,
}: {
  data: TagRow[];
  param?: string;
  selected?: string | null;
  trim?: { top: number; bottom: number };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [showAll, setShowAll] = useState(false);
  const canTrim = trim != null && data.length > trim.top + trim.bottom;
  const shown = canTrim && !showAll ? trimBars(data, trim.top, trim.bottom, selected) : data;
  const domain = barDomain(shown.map((d) => d.weighted));

  // Clicking the selected tag again clears it. URLSearchParams handles spaces and punctuation.
  const hrefFor = (name: string) => {
    if (!param) return pathname;
    const params = new URLSearchParams();
    if (name !== selected) params.set(param, name);
    return `${pathname}${params.size ? `?${params}` : ""}`;
  };
  const select = (name: string) => router.push(hrefFor(name), { scroll: false });

  return (
    <div>
      <ResponsiveContainer width="100%" height={Math.max(160, shown.length * 28 + 40)}>
        <BarChart data={shown} layout="vertical" margin={{ left: 8, right: 24 }}>
          <CartesianGrid horizontal={false} stroke="var(--grid)" />
          <XAxis
            type="number"
            domain={domain}
            ticks={barTicks(domain)}
            allowDataOverflow
            tick={axis}
            tickFormatter={(v: number) => (v === 0 ? "0" : String(v))}
            stroke="var(--grid)"
          />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            interval={0} // every label is a control, so never let Recharts skip one
            stroke="var(--grid)"
            tick={param ? (props) => <TagTick {...props} selected={selected} hrefFor={hrefFor} onSelect={select} /> : axis}
          />
          <ReferenceLine x={0} stroke="var(--text-secondary)" />
          <Tooltip
            {...tooltipStyle}
            labelFormatter={(label) => (param ? `${label} · Click to see shows` : label)}
            formatter={(_v, _n, item) => {
              const d = item.payload as TagRow;
              return [`${d.avgScore.toFixed(1)} avg over ${d.count} shows`, "Your score"];
            }}
          />
          {/* No grow-in animation on clickable charts: each selection re-renders with new props. */}
          <Bar dataKey="weighted" radius={4} barSize={16} isAnimationActive={!param}>
            {shown.map((d) => (
              <Cell
                key={d.name}
                fill={d.weighted >= 0 ? "var(--viz-pos)" : "var(--viz-neg)"}
                fillOpacity={selected && d.name !== selected ? 0.45 : 1}
                cursor={param ? "pointer" : undefined}
                onClick={param ? () => select(d.name) : undefined}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {canTrim && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mt-2 text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          {showAll ? `Show top ${trim.top} and bottom ${trim.bottom}` : `Show all ${data.length}`}
        </button>
      )}
    </div>
  );
}

/**
 * Y-axis label drawn as an SVG link, so each tag is reachable with Tab and Enter
 * (Recharts bars themselves can't take focus). Plain clicks stay client-side.
 */
function TagTick({ x, y, payload, selected, hrefFor, onSelect }: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: unknown };
  selected: string | null;
  hrefFor: (name: string) => string;
  onSelect: (name: string) => void;
}) {
  const name = String(payload?.value ?? "");
  const isSelected = name === selected;
  const label = name.length > 17 ? `${name.slice(0, 16)}…` : name;
  return (
    <a
      href={hrefFor(name)}
      aria-current={isSelected ? "true" : undefined}
      aria-label={`${name}: ${isSelected ? "selected, activate to clear" : "show the shows in this tag"}`}
      className="tag-tick"
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; // let new-tab clicks through
        event.preventDefault();
        onSelect(name);
      }}
    >
      <title>{name}</title>
      <text
        x={Number(x) - 6}
        y={Number(y)}
        dy="0.35em"
        textAnchor="end"
        fontSize={12}
        fontWeight={isSelected ? 600 : 400}
        fill={isSelected ? "var(--foreground)" : "var(--text-secondary)"}
        style={{ cursor: "pointer" }}
      >
        {label}
      </text>
    </a>
  );
}

/** Hours of completed anime per finish month. */
export function TimelineChart({ data }: { data: { month: string; hours: number; shows: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ left: 0, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="month" tick={axis} stroke="var(--grid)" minTickGap={24} />
        <YAxis tick={axis} stroke="var(--grid)" width={40} />
        <Tooltip
          {...tooltipStyle}
          formatter={(_v, _n, item) => {
            const d = item.payload as (typeof data)[number];
            return [`${d.hours.toFixed(1)} h · ${d.shows} shows`, "Completed"];
          }}
        />
        <Bar dataKey="hours" fill="var(--viz-pos)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
