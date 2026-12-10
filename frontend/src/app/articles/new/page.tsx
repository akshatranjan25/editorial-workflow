"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { Article, Section } from "@/lib/editorial-types";
import { createClient } from "@/lib/supabase/client";

export default function NewArticlePage() {
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data, error: authError }) => {
        if (authError) {
          setError(authError.message);
          setRole(null);
          return;
        }
        setRole(
          data.user?.app_metadata?.role === "editor" ||
            data.user?.app_metadata?.role === "writer"
            ? data.user.app_metadata.role
            : null
        );
      })
      .catch((cause: Error) => {
        setError(cause.message);
        setRole(null);
      });
    apiFetch<Section[]>("/sections")
      .then(setSections)
      .catch((cause: Error) => setError(cause.message));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const article = await apiFetch<Article>("/articles", {
        method: "POST",
        body: JSON.stringify({
          section_id: Number(sectionId),
          title,
          body,
        }),
      });
      router.push(`/articles/${article.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create article.");
      setSaving(false);
    }
  }

  if (role === null) {
    return (
      <div className="space-y-4">
        <Link href="/articles" className="text-sm text-accent hover:underline">
          Back to queue
        </Link>
        <p role="alert" className="newsroom-panel p-5 text-sm text-muted">
          {error ??
            "An editorial role is required to create an article. Ask an admin to set app_metadata.role."}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/articles" className="text-sm text-accent hover:underline">
          Back to articles
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">New article</h1>
      </div>
      <form
        onSubmit={submit}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
      >
        <label className="block text-sm font-medium">
          Section
          <select
            required
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
          >
            <option value="">Select an assigned section</option>
            {sections.map((section) => (
              <option key={section.id} value={section.id}>{section.name}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Title
          <input
            required
            maxLength={255}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="block text-sm font-medium">
          Body
          <textarea
            rows={14}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </label>
        {error && <p role="alert" className="text-sm text-accent">{error}</p>}
        <button
          type="submit"
          disabled={saving || !sectionId}
          className="btn-primary disabled:opacity-50"
        >
          {saving ? "Creating..." : "Create draft"}
        </button>
      </form>
    </div>
  );
}
