"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import type { Article, ArticlePage } from "@/lib/editorial-types";

export default function ReviewPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadQueue() {
      try {
        const [inReview, needsRevision] = await Promise.all([
          apiFetch<ArticlePage>("/articles?status=in_review&page_size=100"),
          apiFetch<ArticlePage>("/articles?status=needs_revision&page_size=100"),
        ]);
        if (active) {
          setArticles([...inReview.items, ...needsRevision.items]);
          setError(null);
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load review queue.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadQueue();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <header className="newsroom-page-heading">
        <h1 className="text-3xl font-semibold">Review &amp; Diff</h1>
        <p className="mt-1 text-sm text-muted">
          Compare submitted copy with the latest published version and clear editor notes.
        </p>
      </header>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted">Loading review queue...</p>
      ) : articles.length === 0 ? (
        <p className="newsroom-panel p-5 text-sm text-muted">
          The review desk is clear. No stories are waiting for an editor.
        </p>
      ) : (
        <ul className="divide-y divide-hairline border-y border-hairline bg-surface">
          {articles.map((article) => (
            <li
              key={article.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-4"
            >
              <div className="min-w-0">
                <Link
                  href={`/articles/${article.id}`}
                  className="article-title text-xl font-medium hover:text-accent"
                >
                  {article.title}
                </Link>
                <p className="mt-1 font-mono text-xs text-muted">
                  {article.author_email} | Updated {new Date(article.updated_at).toLocaleString()}
                </p>
              </div>
              <StatusBadge status={article.status} />
              <Link href={`/articles/${article.id}`} className="btn-secondary">
                Open review
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
