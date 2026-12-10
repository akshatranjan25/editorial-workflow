"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { StatusBadge } from "@/components/StatusBadge";
import type {
  Article,
  ArticleDetail,
  ArticleRevision,
  TimelineEvent,
} from "@/lib/editorial-types";

interface ArticleEditorProps {
  articleId: number;
}

export function ArticleEditor({ articleId }: ArticleEditorProps) {
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [scheduleAt, setScheduleAt] = useState("");
  const [comment, setComment] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [revisionTitle, setRevisionTitle] = useState("");
  const [revisionBody, setRevisionBody] = useState("");
  const [draftEdits, setDraftEdits] = useState<Record<number, { title: string; body: string }>>({});
  const [revisionScheduleAt, setRevisionScheduleAt] = useState<Record<number, string>>({});
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data, error: authError }) => {
      if (authError) {
        setAuthError(authError.message);
        return;
      }
      setUserId(data.user?.id ?? null);
      setRole((data.user?.app_metadata?.role as string | undefined) ?? null);
    }).catch((cause: Error) => setAuthError(cause.message));
  }, []);

  useEffect(() => {
    apiFetch<ArticleDetail>(`/articles/${articleId}`)
      .then((result) => {
        setArticle(result);
        setTitle(result.title);
        setBody(result.body);
        setRevisionTitle(result.title);
        setRevisionBody(result.body);
        setError(null);
      })
      .catch((cause: Error) => setError(cause.message))
      .finally(() => setLoading(false));
  }, [articleId, refreshKey]);

  async function perform(action: () => Promise<unknown>, message: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(message);
      setLoading(true);
      setRefreshKey((key) => key + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request failed.");
    }
  }

  function transition(
    targetStatus: string,
    scheduled_for?: string,
    transitionComment?: string
  ) {
    return perform(
      () =>
        apiFetch<Article>(`/articles/${articleId}/transition`, {
          method: "POST",
          body: JSON.stringify({
            target_status: targetStatus,
            scheduled_for,
            comment: transitionComment,
          }),
        }),
      `Article updated to ${targetStatus.replaceAll("_", " ")}.`
    );
  }

  async function saveChanges() {
    await perform(
      () =>
        apiFetch<Article>(`/articles/${articleId}`, {
          method: "PATCH",
          body: JSON.stringify({ title, body }),
        }),
      "Article saved."
    );
  }

  async function saveArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveChanges();
  }

  function approveAndPublish() {
    return perform(
      () =>
        apiFetch<Article>(`/articles/${articleId}/approve-publish`, {
          method: "POST",
        }),
      "Approved and published."
    );
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await perform(
      () =>
        apiFetch(`/articles/${articleId}/comments`, {
          method: "POST",
          body: JSON.stringify({ comment }),
        }),
      "Comment added."
    );
    setComment("");
  }

  async function openRevision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await perform(
      () =>
        apiFetch(`/articles/${articleId}/revisions`, {
          method: "POST",
          body: JSON.stringify({ title: revisionTitle, body: revisionBody }),
        }),
      "Draft revision opened."
    );
  }

  async function saveRevision(revision: ArticleRevision) {
    const edit = draftEdits[revision.id] ?? {
      title: revision.title,
      body: revision.body,
    };
    await perform(
      () =>
        apiFetch(`/articles/${articleId}/revisions/${revision.id}`, {
          method: "PATCH",
          body: JSON.stringify(edit),
        }),
      "Draft revision saved."
    );
  }

  function transitionRevision(
    revision: ArticleRevision,
    targetStatus: string,
    scheduled_for?: string,
    transitionComment?: string
  ) {
    return perform(
      () =>
        apiFetch<ArticleRevision>(
          `/articles/${articleId}/revisions/${revision.id}/transition`,
          {
            method: "POST",
            body: JSON.stringify({
              target_status: targetStatus,
              scheduled_for,
              comment: transitionComment,
            }),
          }
        ),
      `Revision updated to ${targetStatus.replaceAll("_", " ")}.`
    );
  }

  if (loading) return <p className="text-sm text-slate-500">Loading article...</p>;
  if (!article) {
    return (
      <p role="alert" className="text-sm text-accent">
        {error ?? authError ?? "Article not found."}
      </p>
    );
  }

  const isEditor = role === "editor";
  const canEdit = isEditor || article.author_id === userId;

  return (
    <div className="space-y-6">
      <header>
        <Link href="/articles" className="text-sm text-accent hover:underline">
          Back to articles
        </Link>
        <p className="mt-2 text-xs font-medium uppercase tracking-wide text-slate-500">
          Section #{article.section_id} | {article.author_email}
        </p>
        <h1 className="mt-1 text-2xl font-semibold">{article.title}</h1>
        <div className="mt-2">
          <StatusBadge status={article.status} />
        </div>
      </header>

      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      {authError && <p role="alert" className="text-sm text-accent">{authError}</p>}
      {notice && <p role="status" className="text-sm text-approved-ink">{notice}</p>}

      {(article.status === "in_review" || article.status === "needs_revision") && (
        <ReviewDiff article={article} />
      )}

      {article.status === "in_review" && isEditor && article.author_id !== userId && (
        <label className="block rounded-lg border border-slate-200 bg-white p-5 text-sm font-medium">
          Editor review note
          <textarea
            rows={3}
            value={reviewNote}
            onChange={(event) => setReviewNote(event.target.value)}
            placeholder="Clarify sourcing, context, or copy edits required."
            className="newsroom-input mt-2 block w-full px-3 py-2"
          />
        </label>
      )}

      {canEdit && article.status !== "published" && (
        <form onSubmit={saveArticle} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Article copy</h2>
          <label className="block text-sm font-medium">
            Title
            <input
              required
              maxLength={255}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="newsroom-input mt-1 block w-full px-3 py-2"
            />
          </label>
          <label className="block text-sm font-medium">
            Body
            <textarea
              rows={10}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              className="newsroom-input mt-1 block w-full px-3 py-2"
            />
          </label>
        </form>
      )}

      {article.status === "published" && canEdit && (
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Open a draft revision</h2>
          <form onSubmit={openRevision} className="space-y-3">
            <label className="block text-sm font-medium">
              Revision title
              <input
                required
                maxLength={255}
                value={revisionTitle}
                onChange={(event) => setRevisionTitle(event.target.value)}
                className="newsroom-input mt-1 block w-full px-3 py-2"
              />
            </label>
            <label className="block text-sm font-medium">
              Revision body
              <textarea
                rows={8}
                value={revisionBody}
                onChange={(event) => setRevisionBody(event.target.value)}
                className="newsroom-input mt-1 block w-full px-3 py-2"
              />
            </label>
            <button type="submit" className="action-button">Open revision</button>
          </form>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Revision history</h2>
        {article.revisions.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No revisions yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {article.revisions.map((revision) => (
              <li key={revision.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    v{revision.revision_number}: {revision.title}
                  </span>
                  {revision.status === "superseded" ? (
                    <span className="status-badge status-superseded">Superseded</span>
                  ) : (
                    <StatusBadge status={revision.status} />
                  )}
                </div>
                {(revision.status === "draft" || revision.status === "needs_revision") && canEdit && (
                  <div className="space-y-2">
                    <input
                      value={(draftEdits[revision.id] ?? revision).title}
                      onChange={(event) =>
                        setDraftEdits({
                          ...draftEdits,
                          [revision.id]: {
                            ...(draftEdits[revision.id] ?? revision),
                            title: event.target.value,
                          },
                        })
                      }
                      aria-label={`Revision ${revision.revision_number} title`}
                      className="newsroom-input block w-full px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={4}
                      value={(draftEdits[revision.id] ?? revision).body}
                      onChange={(event) =>
                        setDraftEdits({
                          ...draftEdits,
                          [revision.id]: {
                            ...(draftEdits[revision.id] ?? revision),
                            body: event.target.value,
                          },
                        })
                      }
                      aria-label={`Revision ${revision.revision_number} body`}
                      className="newsroom-input block w-full px-3 py-2 text-sm"
                    />
                    <button onClick={() => saveRevision(revision)} className="action-button">
                      Save revision
                    </button>
                    <button
                      onClick={() => transitionRevision(revision, "in_review")}
                      className="btn-primary"
                    >
                      Submit revision for review
                    </button>
                  </div>
                )}
                {revision.status === "in_review" &&
                  isEditor &&
                  article.author_id !== userId && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() =>
                          transitionRevision(
                            revision,
                            "needs_revision",
                            undefined,
                            reviewNote || undefined
                          )
                        }
                        className="btn-secondary"
                      >
                        Request revision changes
                      </button>
                      <button
                        onClick={() => transitionRevision(revision, "approved")}
                        className="btn-primary"
                      >
                        Approve revision
                      </button>
                    </div>
                  )}
                {revision.status === "approved" && isEditor && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="font-mono text-xs text-muted">
                      Publish time
                      <input
                        type="datetime-local"
                        value={revisionScheduleAt[revision.id] ?? ""}
                        onChange={(event) =>
                          setRevisionScheduleAt({
                            ...revisionScheduleAt,
                            [revision.id]: event.target.value,
                          })
                        }
                        className="newsroom-input ml-2 px-2 py-1.5 font-ui"
                      />
                    </label>
                    <button
                      onClick={() => {
                        const value = revisionScheduleAt[revision.id];
                        if (value) {
                          void transitionRevision(
                            revision,
                            "scheduled",
                            new Date(value).toISOString()
                          );
                        }
                      }}
                      disabled={!revisionScheduleAt[revision.id]}
                      className="btn-secondary"
                    >
                      Schedule revision
                    </button>
                    <button
                      onClick={() => transitionRevision(revision, "published")}
                      className="btn-primary"
                    >
                      Publish revision now
                    </button>
                  </div>
                )}
                {revision.status === "scheduled" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-muted">
                      Scheduled for{" "}
                      {revision.scheduled_for
                        ? new Date(revision.scheduled_for).toLocaleString()
                        : "a time not recorded"}
                    </p>
                    {isEditor &&
                      revision.scheduled_for !== null &&
                      new Date(revision.scheduled_for) <= new Date() && (
                        <button
                          onClick={() => transitionRevision(revision, "published")}
                          className="btn-primary"
                        >
                          Publish revision
                        </button>
                      )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Comments</h2>
        <form onSubmit={addComment} className="flex flex-col gap-2 sm:flex-row">
          <input
            required
            maxLength={2000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Add an editorial comment"
            className="newsroom-input min-w-0 flex-1 px-3 py-2 text-sm"
          />
          <button type="submit" className="action-button">Add comment</button>
        </form>
      </section>

      <Timeline events={article.timeline} />
      <WorkflowActionBar
        article={article}
        userId={userId}
        isEditor={isEditor}
        canEdit={canEdit}
        scheduleAt={scheduleAt}
        onScheduleAtChange={setScheduleAt}
        onSave={saveChanges}
        onSubmit={() => transition("in_review")}
        onRequestChanges={() =>
          transition("needs_revision", undefined, reviewNote || undefined)
        }
        onApprove={() => transition("approved", undefined, reviewNote || undefined)}
        onApproveAndPublish={approveAndPublish}
        onSchedule={() => {
          if (scheduleAt) {
            return transition("scheduled", new Date(scheduleAt).toISOString());
          }
        }}
        onPublish={() => transition("published")}
        onUnpublish={() => transition("approved")}
      />
    </div>
  );
}

function ReviewDiff({ article }: { article: ArticleDetail }) {
  const baseline =
    article.revisions.find(
      (revision) => revision.id === article.current_revision_id
    ) ??
    article.revisions
      .filter((revision) => revision.status !== "draft")
      .sort((left, right) => right.revision_number - left.revision_number)[0];
  const latestNote = [...article.timeline]
    .reverse()
    .find((event) => event.new_status === "needs_revision" && event.comment);

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="font-semibold">Review &amp; diff</h2>
        <p className="mt-1 text-sm text-muted">
          Compare the submitted copy with the latest published edition.
        </p>
      </div>
      {article.status === "needs_revision" && latestNote?.comment && (
        <blockquote className="border-l-2 border-accent bg-accent-soft p-3 text-sm">
          <p className="font-mono text-xs uppercase tracking-wide text-accent">
            Editor note
          </p>
          <p className="mt-1">{latestNote.comment}</p>
        </blockquote>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="border border-hairline bg-paper p-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-muted">
            {baseline ? `Published version ${baseline.revision_number}` : "Previous edition"}
          </p>
          {baseline ? (
            <>
              <h3
                className={`article-title mt-2 text-xl ${
                  baseline.title !== article.title ? "diff-removed" : ""
                }`}
              >
                {baseline.title}
              </h3>
              <DiffText before={baseline.body} after={article.body} side="before" />
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">
              This is the first submission; no published baseline is available.
            </p>
          )}
        </div>
        <div className="border border-hairline bg-white p-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-accent">
            Current submission
          </p>
          <h3
            className={`article-title mt-2 text-xl ${
              baseline && baseline.title !== article.title ? "diff-added" : ""
            }`}
          >
            {article.title}
          </h3>
          <DiffText before={baseline?.body ?? ""} after={article.body} side="after" />
        </div>
      </div>
    </section>
  );
}

function DiffText({
  before,
  after,
  side,
}: {
  before: string;
  after: string;
  side: "before" | "after";
}) {
  const lines = (side === "before" ? before : after).split("\n");
  const otherLines = (side === "before" ? after : before).split("\n");
  const changed = changedLineIndexes(lines, otherLines);

  return (
    <pre className="mt-3 whitespace-pre-wrap font-ui text-sm leading-6">
      {lines.map((line, index) => (
        <span
          key={`${index}-${line}`}
          className={`block px-1 ${
            changed.has(index)
              ? side === "before"
                ? "diff-removed"
                : "diff-added"
              : ""
          }`}
        >
          {line || " "}
        </span>
      ))}
    </pre>
  );
}

function changedLineIndexes(lines: string[], otherLines: string[]): Set<number> {
  let prefix = 0;
  while (
    prefix < lines.length &&
    prefix < otherLines.length &&
    lines[prefix] === otherLines[prefix]
  ) {
    prefix += 1;
  }

  let lineEnd = lines.length - 1;
  let otherEnd = otherLines.length - 1;
  while (
    lineEnd >= prefix &&
    otherEnd >= prefix &&
    lines[lineEnd] === otherLines[otherEnd]
  ) {
    lineEnd -= 1;
    otherEnd -= 1;
  }

  return new Set(
    Array.from({ length: Math.max(0, lineEnd - prefix + 1) }, (_, index) =>
      prefix + index
    )
  );
}

interface WorkflowActionBarProps {
  article: ArticleDetail;
  userId: string | null;
  isEditor: boolean;
  canEdit: boolean;
  scheduleAt: string;
  onScheduleAtChange: (value: string) => void;
  onSave: () => Promise<void>;
  onSubmit: () => Promise<void>;
  onRequestChanges: () => Promise<void>;
  onApprove: () => Promise<void>;
  onApproveAndPublish: () => Promise<void>;
  onSchedule: () => void;
  onPublish: () => Promise<void>;
  onUnpublish: () => Promise<void>;
}

function WorkflowActionBar({
  article,
  userId,
  isEditor,
  canEdit,
  scheduleAt,
  onScheduleAtChange,
  onSave,
  onSubmit,
  onRequestChanges,
  onApprove,
  onApproveAndPublish,
  onSchedule,
  onPublish,
  onUnpublish,
}: WorkflowActionBarProps) {
  return (
    <footer className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 border border-hairline bg-white p-3">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-wide text-muted">
          Desk action
        </p>
        <StatusBadge status={article.status} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canEdit && !isEditor && (
          article.status === "draft" || article.status === "needs_revision"
        ) && (
          <>
            <button type="button" onClick={onSave} className="btn-secondary">
              Save Draft
            </button>
            <button type="button" onClick={onSubmit} className="btn-primary">
              Submit for Review
            </button>
          </>
        )}
        {canEdit &&
          article.status !== "published" &&
          !(
            !isEditor &&
            (article.status === "draft" || article.status === "needs_revision")
          ) && (
            <button type="button" onClick={onSave} className="btn-secondary">
              Save Changes
            </button>
          )}
        {article.status === "in_review" && isEditor && article.author_id !== userId && (
          <>
            <button type="button" onClick={onRequestChanges} className="btn-secondary">
              Request Changes
            </button>
            <button type="button" onClick={onApprove} className="btn-secondary">
              Approve
            </button>
            <button type="button" onClick={onApproveAndPublish} className="btn-primary">
              Approve &amp; Publish
            </button>
          </>
        )}
        {article.status === "approved" && isEditor && (
          <>
            <label className="font-mono text-xs text-muted">
              Publish time
              <input
                type="datetime-local"
                value={scheduleAt}
                onChange={(event) => onScheduleAtChange(event.target.value)}
                className="newsroom-input ml-2 px-2 py-1.5 font-ui"
              />
            </label>
            <button
              type="button"
              onClick={onSchedule}
              disabled={!scheduleAt}
              className="btn-secondary"
            >
              Schedule
            </button>
            <button type="button" onClick={onPublish} className="btn-primary">
              Publish now
            </button>
          </>
        )}
        {(article.status === "scheduled" || article.status === "published") && isEditor && (
          <>
            {article.status === "scheduled" &&
              article.scheduled_for !== null &&
              new Date(article.scheduled_for) <= new Date() && (
                <button type="button" onClick={onPublish} className="btn-primary">
                  Publish scheduled article
                </button>
              )}
            <button type="button" onClick={onUnpublish} className="btn-secondary">
              Unpublish
            </button>
          </>
        )}
      </div>
    </footer>
  );
}

function Timeline({ events }: { events: TimelineEvent[] }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold">Read-only timeline</h2>
      {events.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No timeline events.</p>
      ) : (
        <ol className="mt-4 space-y-4">
          {events.map((event) => (
            <li key={event.id} className="border-l-2 border-hairline pl-3">
              <p className="text-sm font-medium capitalize">
                {event.event_type.replaceAll("_", " ")}
                {event.old_status && event.new_status && event.old_status !== event.new_status
                  ? `: ${event.old_status} to ${event.new_status}`
                  : ""}
              </p>
              {event.comment && <p className="mt-1 text-sm text-slate-600">{event.comment}</p>}
              <p className="mt-1 text-xs text-slate-500">
                {event.actor_email} | {new Date(event.created_at).toLocaleString()}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
