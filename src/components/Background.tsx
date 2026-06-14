import { lazy, Suspense, useEffect, useState } from "react";
import { useSettings } from "../store/settings";

// WebGL is heavy — code-split so it never blocks first paint.
const FootballScene = lazy(() => import("./FootballScene"));

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// Renders the 3D football background only when the admin enabled it, the device
// isn't asking for reduced motion, and WebGL is available.
export function Background() {
  const { settings } = useSettings();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!settings.show_3d || prefersReducedMotion()) return setOk(false);
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      setOk(!!gl);
    } catch {
      setOk(false);
    }
  }, [settings.show_3d]);

  if (!ok) return null;
  return (
    <Suspense fallback={null}>
      <FootballScene />
    </Suspense>
  );
}
