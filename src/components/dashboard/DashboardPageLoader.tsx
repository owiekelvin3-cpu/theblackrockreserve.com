"use client";

import AppIconMark from "@/components/ui/AppIconMark";
import { useI18n } from "@/components/providers/I18nProvider";

export default function DashboardPageLoader({ label }: { label?: string }) {
  const { t } = useI18n();

  return (
    <div className="dash-route-loading" role="status" aria-live="polite">
      <div className="dash-route-loading-card">
        <div className="dash-route-loading-ring">
          <AppIconMark size={40} />
        </div>
        <span className="dash-route-loading-label">{label ?? t("dashboardExtra.loadingSection")}</span>
        <span className="dash-route-loading-track">
          <span className="dash-route-loading-fill" />
        </span>
      </div>
    </div>
  );
}
