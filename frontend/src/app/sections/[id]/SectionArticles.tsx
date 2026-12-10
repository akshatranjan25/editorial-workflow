"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import type { ArticlePage, Section } from "@/lib/editorial-types";

export function SectionArticles({ sectionId }: { sectionId: number }) {
  const [section, setSection] = useState<Section | null>(null);
  const [articles, setArticles] = useState<ArticlePage | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isSafeInteger(sectionId) || sectionId < 1) return;

    Promise.all([
      apiFetch<Section[]>("/sections?include_archived=true"),
      apiFetch<ArticlePage>(`/articles?section_id=${sectionId}&page=${page}&page_size=25`),
    ])
      .then(([sections, result]) => {
        const found = sections.find((item) => item.id === sectionId);
        if (!found) {
          setError("Section not found or unavailable to your account.");
          return;
        }
        setSection(found);
        setArticles(result);
        setError(null);
      })
      .catch((cause: Error) => setError(cause.message));
  }, [page, sectionId]);

  if (!Number.isSafeInteger(sectionId) || sectionId < 1) {
    return <p role="alert" className="text-sm text-accent">Section not found.</p>;
  }
  if (error) return <p role="alert" className="text-sm text-accent">{error}</p>;
  if (!section || !articles) {
    return <p className="text-sm text-muted">Loading section articles...</p>;
  }

  const totalPages = Math.max(1, Math.ceil(articles.total / articles.page_size));

  return (
    <div className="space-y-5">
      <header className="newsroom-page-heading">
        <Link href="/sections" className="text-sm text-accent hover:underline">
          Back to sections
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{section.name}</h1>
        {section.description && <p className="mt-1 text-sm text-muted">{section.description}</p>}
        <p className="mt-2 font-mono text-xs text-muted">
          {articles.total} {articles.total === 1 ? "article" : "articles"}
          {section.is_archived ? " · archived section" : ""}
        </p>
      </header>

      <section className="newsroom-panel divide-y divide-hairline">
        {articles.items.map((article) => (
          <article key={article.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <Link
                href={`/articles/${article.id}`}
                className="article-title text-lg hover:text-accent"
              >
                {article.title}
              </Link>
              <p className="mt-1 text-xs text-muted">
                {article.author_email} · updated{" "}
                {new Date(article.updated_at).toLocaleDateString()}
              </p>
            </div>
            <StatusBadge status={article.status} />
          </article>
        ))}
        {articles.items.length === 0 && (
          <p className="p-5 text-sm text-muted">No articles in this section yet.</p>
        )}
        {articles.total > articles.page_size && (
          <div className="flex items-center justify-between p-4 text-sm">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="btn-secondary disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="btn-secondary disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
