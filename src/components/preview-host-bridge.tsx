/**
 * Mount once in `__root.tsx` so the Grok preview chrome can drive navigation
 * (and later receive registered routes). Noops when the app is not embedded.
 */

import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";

export function PreviewHostBridge() {
  const router = useRouter();

  useEffect(() => {
    // Loaded only inside a frame: the bridge pulls in zod, which shop visitors never need.
    if (window.parent === window) return;
    let cancelled = false;
    let uninstall: (() => void) | undefined;
    void import("@/lib/preview-host-bridge").then((bridge) => {
      if (cancelled) return;
      uninstall = bridge.installPreviewHostBridge({
        navigate: (path) => {
          router.history.push(path);
        },
        getRoutePaths: () => bridge.collectRoutePathsFromTree(router.routeTree),
      });
    });
    return () => {
      cancelled = true;
      uninstall?.();
    };
  }, [router]);

  return null;
}
