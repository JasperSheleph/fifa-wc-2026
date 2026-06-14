import { useState } from "react";
import { getFlag } from "../lib/flags";

// Renders a country flag image with emoji fallback (and nothing for placeholders).
export function Flag({ team, fifaCode, className = "h-4 w-6" }: { team: string; fifaCode?: string | null; className?: string }) {
  const [errored, setErrored] = useState(false);
  const info = getFlag(team, fifaCode);
  if (!info) return <span className={`${className} inline-block rounded-sm bg-white/5`} />;
  if (errored) return <span className="text-base leading-none">{info.emoji}</span>;
  return (
    <img
      src={info.url}
      srcSet={`${info.url} 1x, ${info.url2x} 2x`}
      alt=""
      loading="lazy"
      onError={() => setErrored(true)}
      className={`${className} inline-block rounded-sm object-cover shadow-sm`}
    />
  );
}
