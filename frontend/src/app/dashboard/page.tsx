// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default function DashboardPage() {
  const stats = [
    { label: "Drafts", count: 0 },
    { label: "In Review", count: 0 },
    { label: "Approved", count: 0 },
    { label: "Active Alerts", count: 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Editorial Dashboard</h1>
        <p className="text-sm text-slate-500">
          Overview of active stories, desk queues, and deadline alerts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm font-medium text-slate-500">{stat.label}</p>
            <p className="mt-2 text-3xl font-semibold">{stat.count}</p>
          </div>
        ))}
      </div>
    </div>
  );
}