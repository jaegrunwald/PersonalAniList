import Link from "next/link";

const tabs = [
  { label: "Overview", segment: "" },
  { label: "Takes", segment: "takes" },
  { label: "Genres", segment: "genres" },
  { label: "Studios", segment: "studios" },
  { label: "Timeline", segment: "timeline" },
  { label: "Drop rates", segment: "drops" },
];

export function ProfileTabs({ username, active }: { username: string; active: string }) {
  return (
    <nav aria-label="Profile pages" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => {
        const href = tab.segment ? `/u/${username}/${tab.segment}` : `/u/${username}`;
        const isActive = active === tab.segment;
        return (
          <Link
            key={tab.segment}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm transition-colors ${
              isActive
                ? "border-foreground font-medium text-foreground"
                : "border-transparent text-muted hover:border-line hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
