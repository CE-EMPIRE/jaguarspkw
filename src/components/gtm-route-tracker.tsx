import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  getGtmId,
  pushDataLayer,
  resolveGtmPageSection,
  sanitizeGtmPagePath,
} from "@/lib/gtm";

/**
 * Invisible SPA route tracker & delegated LINE `@880beqva` click listener.
 * Renders nothing (`null`) so layout and DOM structure remain 100% unchanged.
 */
export function GtmRouteTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!getGtmId()) return;
    const safePath = sanitizeGtmPagePath(pathname, searchStr);
    const timer = window.setTimeout(() => {
      if (lastTrackedPathRef.current === safePath) return;
      lastTrackedPathRef.current = safePath;
      pushDataLayer("page_view", {
        page_path: safePath,
        page_title: document.title,
        page_section: resolveGtmPageSection(pathname),
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname, searchStr]);

  useEffect(() => {
    if (!getGtmId()) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const href = anchor.getAttribute("href") ?? "";
      if (/line\.me\//i.test(href) || /880beqva/i.test(href)) {
        pushDataLayer("click_line_contact", { link_target: "@880beqva" });
      }
    };
    document.addEventListener("click", onDocClick, true);
    return () => document.removeEventListener("click", onDocClick, true);
  }, []);

  return null;
}
