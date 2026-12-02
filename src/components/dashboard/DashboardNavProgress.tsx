"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import AppIconMark from "@/components/ui/AppIconMark";
import { useI18n } from "@/components/providers/I18nProvider";

function isDashboardInternalHref(href: string, currentPath: string) {
  try {
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin) return false;
    if (!url.pathname.startsWith("/dashboard")) return false;
    const next = `${url.pathname}${url.search}`;
    const here = `${currentPath}${window.location.search}`;
    return next !== here;
  } catch {
    return false;
  }
}

export default function DashboardNavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const hideTimer = useRef<number>(0);
  const tickTimer = useRef<number>(0);
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const start = useCallback(() => {
    window.clearTimeout(hideTimer.current);
    window.clearInterval(tickTimer.current);
    setActive(true);
    setProgress(14);
    tickTimer.current = window.setInterval(() => {
      setProgress((value) => {
        if (value >= 86) return value;
        return value + Math.max(1.2, (88 - value) * 0.08);
      });
    }, 180);
  }, []);

  const finish = useCallback(() => {
    window.clearInterval(tickTimer.current);
    setProgress(100);
    hideTimer.current = window.setTimeout(() => {
      setActive(false);
      setProgress(0);
    }, 280);
  }, []);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      if (isDashboardInternalHref(href, pathname)) start();
    };

    document.addEventListener("click", onPointer, true);
    return () => document.removeEventListener("click", onPointer, true);
  }, [pathname, start]);

  useEffect(() => {
    finish();
    return () => {
      window.clearTimeout(hideTimer.current);
      window.clearInterval(tickTimer.current);
    };
  }, [routeKey, finish]);

  useEffect(() => {
    if (!active) return;
    const maxWait = window.setTimeout(finish, 8000);
    return () => window.clearTimeout(maxWait);
  }, [active, finish]);

  if (!active) return null;

  return (
    <div className="dash-nav-progress" aria-live="polite" aria-busy="true">
      <div className="dash-nav-progress-bar" style={{ width: `${progress}%` }} />
      <div className="dash-nav-progress-veil">
        <div className="dash-nav-progress-card">
          <div className="dash-nav-progress-mark">
            <AppIconMark size={36} />
          </div>
          <p className="dash-nav-progress-label">{t("dashboardExtra.loadingSection")}</p>
        </div>
      </div>
    </div>
  );
}
