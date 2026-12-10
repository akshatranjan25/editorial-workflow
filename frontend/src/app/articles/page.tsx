"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { apiDownload, apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { createClient } from "@/lib/supabase/client";
import type {
  ArticlePage,
  ArticleStatus,
  BulkActionResult,
  Section,
} from "@/lib/editorial-types";

const STATUSES: ArticleStatus[] = [
  "draft",
  "in_review",
  "needs_revision",
  "approved",
  "scheduled",
  "published",
];

interface Filters {
  q: string;
  status: string;
  section_id: string;
  author_email: string;
  sort_by: string;
  sort_dir: string;
}

export default function ArticlesPage() {
  const [filters, setFilters] = useState<Filters>({
    q: "",
    status: "",
    section_id: "",
    author_email: "",
    sort_by: "updated_at",
    sort_dir: "desc",
  });
  const [activeFilters, setActiveFilters] = useState(filters);
  const [sections, setSections] = useState<Section[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [articles, setArticles] = useState<ArticlePage | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [scheduleAt, setScheduleAt] = useState("");
  const [bulkResults, setBulkResults] = useState<BulkActionResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Section[]>("/sections")
      .then(setSections)
      .catch((cause: Error) => setError(cause.message));
    createClient()
      .auth.getUser()
      .then(({ data, error: authError }) => {
        if (authError) setError(authError.message);
        setRole(
          typeof data.user?.app_metadata?.role === "string"
            ? data.user.app_metadata.role
            : null
        );
      })
      .catch((cause: Error) => setError(cause.message));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "10" });
    Object.entries(activeFilters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });

    apiFetch<ArticlePage>(`/articles?${params.toString()}`)
      .then((result) => {
        setArticles(result);
        setError(null);
      })
      .catch((cause: Error) => setError(cause.message))
      .finally(() => setLoading(false));
  }, [activeFilters, page, refreshKey]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setLoading(true);
    setActiveFilters({ ...filters });
  }

  function toggleSelected(articleId: number) {
    setSelected((current) =>
      current.includes(articleId)
        ? current.filter((id) => id !== articleId)
        : [...current, articleId]
    );
  }

  async function runBulkAction(action: "schedule" | "unpublish") {
    setError(null);
    if (selected.length === 0) {
      setError("Select at least one article.");
      return;
    }
    if (action === "schedule" && !scheduleAt) {
      setError("Choose a future schedule time.");
      return;
    }

    try {
      const result = await apiFetch<{
        results: BulkActionResult[];
      }>("/articles/bulk", {
        method: "POST",
        body: JSON.stringify({
          article_ids: selected,
          action,
          ...(action === "schedule"
            ? { scheduled_for: new Date(scheduleAt).toISOString() }
            : {}),
        }),
      });
      setBulkResults(result.results);
      setSelected([]);
      setLoading(true);
      setRefreshKey((key) => key + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The bulk action failed.");
    }
  }

  async function downloadCalendar() {
    try {
      const file = await apiDownload("/calendar/export.csv");
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "calendar.csv";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The CSV download failed.");
    }
  }

  const totalPages = Math.max(
    1,
    Math.ceil((articles?.total ?? 0) / (articles?.page_size ?? 10))
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Articles</h1>
          <p className="text-sm text-slate-500">
            Search, review, and manage the editorial queue.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={downloadCalendar}
            className="btn-secondary"
          >
            Download calendar CSV
          </button>
          {(role === "writer" || role === "editor") && (
            <Link href="/articles/new" className="btn-primary">
              New article
            </Link>
          )}
        </div>
      </header>

      <form
        onSubmit={applyFilters}
        className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3"
      >
        <input
          value={filters.q}
          onChange={(event) => setFilters({ ...filters, q: event.target.value })}
          placeholder="Search title or body"
          aria-label="Search title or body"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={filters.status}
          onChange={(event) => setFilters({ ...filters, status: event.target.value })}
          aria-label="Filter by status"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>{status.replaceAll("_", " ")}</option>
          ))}
        </select>
        <select
          value={filters.section_id}
          onChange={(event) => setFilters({ ...filters, section_id: event.target.value })}
          aria-label="Filter by section"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All sections</option>
          {sections.map((section) => (
            <option key={section.id} value={section.id}>{section.name}</option>
          ))}
        </select>
        <input
          type="email"
          value={filters.author_email}
          onChange={(event) =>
            setFilters({ ...filters, author_email: event.target.value })
          }
          placeholder="Author email"
          aria-label="Filter by author email"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={filters.sort_by}
          onChange={(event) => setFilters({ ...filters, sort_by: event.target.value })}
          aria-label="Sort articles by"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="updated_at">Recently updated</option>
          <option value="status">Status</option>
          <option value="published_at">Published time</option>
        </select>
        <div className="flex gap-2">
          <select
            value={filters.sort_dir}
            onChange={(event) => setFilters({ ...filters, sort_dir: event.target.value })}
            aria-label="Sort direction"
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
          <button
            type="submit"
            className="btn-primary"
          >
            Apply
          </button>
        </div>
      </form>

      {role === "editor" && (
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <p className="mr-auto text-sm text-slate-600">
            {selected.length} selected
          </p>
          <label className="text-xs text-slate-600">
            Schedule for
            <input
              type="datetime-local"
              value={scheduleAt}
              onChange={(event) => setScheduleAt(event.target.value)}
              className="ml-2 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            />
          </label>
          <button
            type="button"
            onClick={() => runBulkAction("schedule")}
            className="btn-secondary"
          >
            Schedule selected
          </button>
          <button
            type="button"
            onClick={() => runBulkAction("unpublish")}
            className="btn-secondary"
          >
            Unpublish selected
          </button>
        </div>
        {bulkResults.length > 0 && (
          <ul className="space-y-1 text-sm" aria-label="Bulk action results">
            {bulkResults.map((result) => (
              <li key={`${result.article_id}-${result.success}`}>
                Article #{result.article_id}:{" "}
                {result.success ? `updated to ${result.status}` : result.reason}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      {error && <p role="alert" className="text-sm text-accent">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p className="p-5 text-sm text-slate-500">Loading articles...</p>
        ) : articles?.items.length ? (
          <>
            <ul className="divide-y divide-slate-100">
              {articles.items.map((article) => (
                <li key={article.id} className="flex items-center gap-3 p-4">
                  <input
                    type="checkbox"
                    checked={selected.includes(article.id)}
                    onChange={() => toggleSelected(article.id)}
                    aria-label={`Select ${article.title}`}
                    className="h-4 w-4"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/articles/${article.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {article.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {article.author_email} | updated{" "}
                      {new Date(article.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                  <StatusBadge status={article.status} />
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
              <span>{articles.total} articles</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current - 1);
                  }}
                  className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40"
                >
                  Previous
                </button>
                <span>Page {page} of {totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current + 1);
                  }}
                  className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="p-5 text-sm text-slate-500">No articles match these filters.</p>
        )}
      </div>
    </div>
  );
}
