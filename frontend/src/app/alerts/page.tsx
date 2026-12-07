// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default function AlertsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Workflow Alerts</h1>
        <p className="text-sm text-slate-500">
          Deadline notifications, stalled review warnings, and editorial notices.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
        Connect to <code className="text-slate-800">GET /api/v1/alerts</code> to display active alerts.
      </div>
    </div>
  );
}