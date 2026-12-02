"use client";

import { useSession } from "next-auth/react";
import EmptyState from "@/components/dashboard/EmptyState";
import DashboardPageLoader from "@/components/dashboard/DashboardPageLoader";
import { useI18n } from "@/components/providers/I18nProvider";

interface DashboardGateProps {
  children: React.ReactNode;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  emptyActionHref?: string;
}

export default function DashboardGate({
  children,
  isLoading,
  isEmpty,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  emptyActionHref,
}: DashboardGateProps) {
  const { t } = useI18n();
  const { status } = useSession();
  const resolvedTitle = emptyTitle ?? t("dashboardExtra.noDataYet");
  const resolvedDescription = emptyDescription ?? t("dashboardExtra.noDataDesc");

  if (status === "loading" || isLoading) {
    return <DashboardPageLoader />;
  }

  if (status === "unauthenticated") {
    return null;
  }

  if (isEmpty) {
    return (
      <EmptyState
        title={resolvedTitle}
        description={resolvedDescription}
        actionLabel={emptyActionLabel}
        actionHref={emptyActionHref}
      />
    );
  }

  return <>{children}</>;
}
