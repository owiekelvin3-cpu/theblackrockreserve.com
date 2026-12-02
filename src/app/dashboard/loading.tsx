export default function DashboardLoading() {
  return (
    <div className="dash-route-skeleton" aria-hidden>
      <div className="h-11 w-48 rounded-xl bg-white/[0.06] mb-5" />
      <div className="h-40 w-full rounded-2xl bg-white/[0.06] mb-4" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="h-24 rounded-2xl bg-white/[0.05]" />
        <div className="h-24 rounded-2xl bg-white/[0.05]" />
        <div className="h-24 rounded-2xl bg-white/[0.05]" />
        <div className="h-24 rounded-2xl bg-white/[0.05]" />
      </div>
      <div className="h-64 w-full rounded-2xl bg-white/[0.05]" />
    </div>
  );
}
