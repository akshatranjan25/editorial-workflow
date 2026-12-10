"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { PublishAlert } from "@/lib/editorial-types";
import { createClient } from "@/lib/supabase/client";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<PublishAlert[]>([]);
  const [isEditor, setIsEditor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data, error: authError }) => {
        if (authError) setError(authError.message);
        setIsEditor(data.user?.app_metadata?.role === "editor");
      });
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchAlerts() {
      try {
        const result = await apiFetch<PublishAlert[]>("/alerts");
        if (active) {
          setAlerts(result);
          setError(null);
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load alerts.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchAlerts();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  async function dismiss(alertId: number) {
    try {
      await apiFetch(`/alerts/${alertId}/dismiss`, { method: "POST" });
      window.dispatchEvent(new Event("publish-alerts-updated"));
      setLoading(true);
      setRefreshKey((key) => key + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not dismiss alert.");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overdue alerts</h1>
          <p className="text-sm text-slate-500">
            Scheduled articles that have passed their publication time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setRefreshKey((key) => key + 1);
          }}
          className="action-button"
        >
          Refresh
        </button>
      </header>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      {loading ? (
        <p className="text-sm text-slate-500">Loading alerts...</p>
      ) : alerts.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">
          No active overdue alerts.
        </p>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="alert-surface flex flex-wrap items-center justify-between gap-3 rounded-lg p-4"
            >
              <div>
                <Link
                  href={`/articles/${alert.article_id}`}
                  className="font-medium text-slate-900 hover:underline"
                >
                  Article #{alert.article_id}
                </Link>
                <p className="mt-1 text-sm text-slate-600">
                  Was scheduled for {new Date(alert.scheduled_for_snapshot).toLocaleString()}
                </p>
              </div>
              {isEditor && (
                <button
                  type="button"
                  onClick={() => dismiss(alert.id)}
                  className="action-button"
                >
                  Dismiss
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
