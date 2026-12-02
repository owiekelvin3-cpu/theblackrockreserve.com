"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { beginDashboardNavigation, subscribeDashboardNavigation } from "@/lib/dashboard-nav";

function shouldTrackHref(href: string, currentPath: string) {
  try {
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin) return false;
    if (!url.pathname.startsWith("/dashboard")) return false;
    return url.pathname !== currentPath;
  } catch {
    return false;
  }
}

export default function DashboardNavProgress() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const pendingRef = useRef(false);
  const startedOnRef = useRef(pathname);
  const tickRef = useRef(0);
  const hideRef = useRef(0);

  useEffect(() => {
    const start = () => {
      window.clearInterval(tickRef.current);
      window.clearTimeout(hideRef.current);
      pendingRef.current = true;
      startedOnRef.current = pathname;
      setVisible(true);
      setProgress(18);
      tickRef.current = window.setInterval(() => {
        setProgress((value) => (value >= 82 ? value : value + Math.max(0.8, (84 - value) * 0.07)));
      }, 160);
    };

    const unsubscribe = subscribeDashboardNavigation(start);

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      const href = anchor.getAttribute("href");
      if (!href || !shouldTrackHref(href, pathname)) return;
      beginDashboardNavigation();
    };

    document.addEventListener("click", onClick, true);
    return () => {
      unsubscribe();
      document.removeEventListener("click", onClick, true);
    };
  }, [pathname]);

  useEffect(() => {
    if (!pendingRef.current) return;
    if (pathname === startedOnRef.current) return;

    pendingRef.current = false;
    window.clearInterval(tickRef.current);
    setProgress(100);
    hideRef.current = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);

    return () => window.clearTimeout(hideRef.current);
  }, [pathname]);

  useEffect(() => {
    if (!visible) return;
    const maxWait = window.setTimeout(() => {
      pendingRef.current = false;
      window.clearInterval(tickRef.current);
      setVisible(false);
      setProgress(0);
    }, 8000);
    return () => window.clearTimeout(maxWait);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="dash-nav-progress" aria-hidden>
      <div className="dash-nav-progress-bar" style={{ width: `${Math.min(progress, 100)}%` }} />
    </div>
  );
}
