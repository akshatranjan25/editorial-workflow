"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { Section, SectionAssignment } from "@/lib/editorial-types";
import { createClient } from "@/lib/supabase/client";

interface SectionWithAssignments {
  section: Section;
  assignments: SectionAssignment[];
}

export default function SectionsPage() {
  const [sections, setSections] = useState<SectionWithAssignments[]>([]);
  const [isEditor, setIsEditor] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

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
    async function fetchSections() {
      try {
        const records = await apiFetch<Section[]>("/sections?include_archived=true");
        const withAssignments = await Promise.all(
          records.map(async (section) => ({
            section,
            assignments: await apiFetch<SectionAssignment[]>(
              `/sections/${section.id}/assignments`
            ),
          }))
        );
        if (active) setSections(withAssignments);
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load sections.");
        }
      }
    }
    fetchSections();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  async function createSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await apiFetch<Section>("/sections", {
        method: "POST",
        body: JSON.stringify({ name, slug, description: description || null }),
      });
      setName("");
      setSlug("");
      setDescription("");
      setRefreshKey((key) => key + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create section.");
    }
  }

  async function updateSection(sectionId: number, action: "archive" | "restore") {
    setError(null);
    try {
      await apiFetch(`/sections/${sectionId}/${action}`, { method: "POST" });
      setRefreshKey((key) => key + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not ${action} section.`);
    }
  }

  async function editSection(
    sectionId: number,
    updates: Pick<Section, "name" | "slug" | "description">
  ) {
    setError(null);
    try {
      await apiFetch<Section>(`/sections/${sectionId}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      setRefreshKey((key) => key + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update section.");
      throw cause;
    }
  }

  async function assignWriter(
    sectionId: number,
    writerId: string,
    writerEmail: string
  ) {
    await apiFetch(`/sections/${sectionId}/assignments`, {
      method: "POST",
      body: JSON.stringify({ writer_id: writerId, writer_email: writerEmail }),
    });
    setRefreshKey((key) => key + 1);
  }

  async function removeWriter(sectionId: number, writerId: string) {
    await apiFetch(`/sections/${sectionId}/assignments/${encodeURIComponent(writerId)}`, {
      method: "DELETE",
    });
    setRefreshKey((key) => key + 1);
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Sections</h1>
        <p className="text-sm text-slate-500">
          Manage editorial desks and writer access.
        </p>
      </header>

      {error && <p role="alert" className="text-sm text-accent">{error}</p>}

      {isEditor && (
        <form
          onSubmit={createSection}
          className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4"
        >
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Section name"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            placeholder="section-slug"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Description (optional)"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="btn-primary">Create section</button>
        </form>
      )}

      <div className="space-y-3">
        {sections.map(({ section, assignments }) => (
          <SectionCard
            key={section.id}
            section={section}
            assignments={assignments}
            isEditor={isEditor}
            onArchive={updateSection}
            onEdit={editSection}
            onAssign={assignWriter}
            onRemove={removeWriter}
            onError={setError}
          />
        ))}
        {sections.length === 0 && (
          <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">
            No sections are available to your account.
          </p>
        )}
      </div>
    </div>
  );
}

interface SectionCardProps {
  section: Section;
  assignments: SectionAssignment[];
  isEditor: boolean;
  onArchive: (sectionId: number, action: "archive" | "restore") => Promise<void>;
  onEdit: (
    sectionId: number,
    updates: Pick<Section, "name" | "slug" | "description">
  ) => Promise<void>;
  onAssign: (sectionId: number, writerId: string, writerEmail: string) => Promise<void>;
  onRemove: (sectionId: number, writerId: string) => Promise<void>;
  onError: (message: string | null) => void;
}

function SectionCard({
  section,
  assignments,
  isEditor,
  onArchive,
  onEdit,
  onAssign,
  onRemove,
  onError,
}: SectionCardProps) {
  const [writerId, setWriterId] = useState("");
  const [writerEmail, setWriterEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(section.name);
  const [slug, setSlug] = useState(section.slug);
  const [description, setDescription] = useState(section.description ?? "");

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onError(null);
    try {
      await onEdit(section.id, { name, slug, description: description || null });
      setEditing(false);
    } catch {
      // The parent surfaces the API error.
    }
  }

  async function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onError(null);
    try {
      await onAssign(section.id, writerId, writerEmail);
      setWriterId("");
      setWriterEmail("");
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : "Could not assign writer.");
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">
            <Link
              href={`/sections/${section.id}`}
              className="hover:text-accent hover:underline"
            >
              {section.name}
            </Link>
          </h2>
          <p className="text-xs text-slate-500">
            {section.slug}{section.description ? ` | ${section.description}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {section.is_archived && (
            <span className="status-badge status-archived">
              Archived
            </span>
          )}
          {isEditor && (
            <>
              <button
                type="button"
                onClick={() => setEditing((current) => !current)}
                className="action-button"
              >
                {editing ? "Cancel edit" : "Edit"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onArchive(section.id, section.is_archived ? "restore" : "archive")
                }
                className="action-button"
              >
                {section.is_archived ? "Restore" : "Archive"}
              </button>
            </>
          )}
        </div>
      </div>

      {editing && isEditor && (
        <form onSubmit={submitEdit} className="mt-4 grid gap-2 sm:grid-cols-2">
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label={`Edit ${section.name} name`}
            className="newsroom-input px-3 py-2 text-sm"
          />
          <input
            required
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            aria-label={`Edit ${section.name} slug`}
            className="newsroom-input px-3 py-2 text-sm"
          />
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-label={`Edit ${section.name} description`}
            className="newsroom-input px-3 py-2 text-sm sm:col-span-2"
          />
          <button type="submit" className="btn-primary sm:col-span-2">
            Save section
          </button>
        </form>
      )}

      <div className="mt-4">
        <h3 className="text-sm font-medium">Assigned writers</h3>
        {assignments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No writers assigned.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {assignments.map((assignment) => (
              <li
                key={assignment.id}
                className="flex items-center justify-between text-sm"
              >
                <span>{assignment.writer_email}</span>
                {isEditor && (
                  <button
                    type="button"
                    onClick={() =>
                      onRemove(section.id, assignment.writer_id).catch((cause: Error) =>
                        onError(cause.message)
                      )
                    }
                    className="text-xs text-accent hover:underline"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {isEditor && (
        <form onSubmit={submitAssignment} className="mt-4 flex flex-wrap gap-2">
          <input
            required
            value={writerId}
            onChange={(event) => setWriterId(event.target.value)}
            placeholder="Writer Supabase user ID"
            className="min-w-52 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            value={writerEmail}
            onChange={(event) => setWriterEmail(event.target.value)}
            placeholder="Writer email"
            className="min-w-52 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="action-button">Assign writer</button>
        </form>
      )}
    </section>
  );
}
