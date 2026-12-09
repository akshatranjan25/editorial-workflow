"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { DashboardSummary } from "@/lib/editorial-types";

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardSummary>("/dashboard/summary")
      .then(setSummary)
      .catch((cause: Error) => setError(cause.message));
  }, []);

  if (error) return <p role="alert" className="text-sm text-accent">{error}</p>;
  if (!summary) return <p className="text-sm text-slate-500">Loading dashboard...</p>;

  const stats = [
    { label: "In Review", count: summary.in_review },
    { label: "Scheduled This Week", count: summary.scheduled_this_week },
    { label: "Published This Week", count: summary.published_this_week },
    { label: "Open Drafts", count: summary.open_drafts },
  ];
  const maxWeekly = Math.max(1, ...summary.published_by_week.map((week) => week.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Editorial Dashboard</h1>
        <p className="text-sm text-slate-500">
          Overview of your newsroom queue and publication schedule.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">{stat.label}</p>
            <p className="mt-2 text-3xl font-semibold">{stat.count}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Articles by status</h2>
          <ul className="mt-4 space-y-3">
            {summary.status_breakdown.map((item) => (
              <li key={item.status} className="flex items-center justify-between text-sm">
                <span className="capitalize">{item.status.replaceAll("_", " ")}</span>
                <span className="font-medium">{item.count}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Articles by section</h2>
          {summary.section_breakdown.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No section activity yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {summary.section_breakdown.map((item) => (
                <li key={item.section} className="flex items-center justify-between text-sm">
                  <span>{item.section}</span>
                  <span className="font-medium">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Published articles - last 8 weeks</h2>
        <div className="mt-5 grid h-48 grid-cols-8 items-end gap-3">
          {summary.published_by_week.map((week) => (
            <div key={week.week_start} className="flex h-full flex-col items-center justify-end gap-2">
              <span className="text-xs text-slate-600">{week.count}</span>
              <div
                className="w-full rounded-t bg-accent"
                style={{ height: `${Math.max(4, (week.count / maxWeekly) * 100)}%` }}
                title={`${week.count} published`}
              />
              <span className="text-[10px] text-slate-500">
                {new Date(`${week.week_start}T00:00:00Z`).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
