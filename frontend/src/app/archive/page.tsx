"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import type { ArticlePage } from "@/lib/editorial-types";

export default function PublishedArchivePage() {
  const [page, setPage] = useState(1);
  const [archive, setArchive] = useState<ArticlePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadArchive() {
      try {
        const result = await apiFetch<ArticlePage>(
          `/articles?status=published&page=${page}&page_size=20&sort_by=published_at&sort_dir=desc`
        );
        if (active) {
          setArchive(result);
          setError(null);
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load archive.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadArchive();
    return () => {
      active = false;
    };
  }, [page]);

  const pageCount = Math.max(1, Math.ceil((archive?.total ?? 0) / 20));

  return (
    <div className="space-y-6">
      <header className="newsroom-page-heading">
        <h1 className="text-3xl font-semibold">Published Archive</h1>
        <p className="mt-1 text-sm text-muted">
          Live stories, bylines, and revision history from the publication desk.
        </p>
      </header>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted">Loading published stories...</p>
      ) : archive?.items.length ? (
        <div className="newsroom-panel divide-y divide-hairline">
          {archive.items.map((article) => (
            <article key={article.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
              <div className="min-w-0 flex-1">
                <Link
                  href={`/articles/${article.id}`}
                  className="article-title text-2xl font-medium hover:text-accent"
                >
                  {article.title}
                </Link>
                <p className="mt-2 text-sm leading-6 text-muted">
                  {article.body.slice(0, 240)}
                  {article.body.length > 240 ? "..." : ""}
                </p>
                <p className="mt-3 font-mono text-xs text-muted">
                  By {article.author_email} | Published{" "}
                  {article.published_at
                    ? new Date(article.published_at).toLocaleDateString()
                    : "date unavailable"}
                </p>
              </div>
              <StatusBadge status={article.status} />
            </article>
          ))}
          <div className="flex items-center justify-between p-4 text-sm">
            <span className="font-mono text-xs text-muted">{archive.total} published stories</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current - 1);
                }}
                className="btn-secondary disabled:opacity-50"
              >
                Previous
              </button>
              <span className="font-mono text-xs text-muted">{page} / {pageCount}</span>
              <button
                type="button"
                disabled={page >= pageCount}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current + 1);
                }}
                className="btn-secondary disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="newsroom-panel p-5 text-sm text-muted">
          No published stories are visible to your account yet.
        </p>
      )}
    </div>
  );
}
