"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { apiFetch } from "@/lib/api";
import type { PublishAlert } from "@/lib/editorial-types";
import { createClient } from "@/lib/supabase/client";

export function AuthNav() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [alertCount, setAlertCount] = useState(0);
  const [alertError, setAlertError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data, error }) => {
      setUser(data.user ?? null);
      if (error) setAlertError(error.message);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    let active = true;
    const refreshCount = async () => {
      try {
        const alerts = await apiFetch<PublishAlert[]>("/alerts");
        if (active) {
          setAlertCount(alerts.length);
          setAlertError(null);
        }
      } catch (cause) {
        if (active) {
          setAlertError(
            cause instanceof Error ? cause.message : "Could not load alert count."
          );
        }
      }
    };

    refreshCount();
    window.addEventListener("publish-alerts-updated", refreshCount);
    const intervalId = window.setInterval(refreshCount, 60_000);
    return () => {
      active = false;
      window.removeEventListener("publish-alerts-updated", refreshCount);
      window.clearInterval(intervalId);
    };
  }, [user]);

  async function handleSignOut() {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAlertError(error.message);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return <span className="font-mono text-xs text-muted">...</span>;
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="btn-primary"
      >
        Sign In
      </Link>
    );
  }

  const role =
    user.app_metadata?.role === "editor" || user.app_metadata?.role === "writer"
      ? user.app_metadata.role
      : null;

  return (
    <div className="flex items-center gap-3">
      <Link href="/alerts" className="font-ui text-sm text-muted hover:text-ink">
        Alerts
        {alertCount > 0 && (
          <span className="ml-1 border border-hairline bg-paper px-1.5 py-0.5 font-mono text-xs text-ink">
            {alertCount}
          </span>
        )}
      </Link>
      <span className="role-badge" data-role={role ?? "unassigned"}>
        {role ?? "role missing"}
      </span>
      {!role && (
        <span className="text-xs text-accent" role="alert">
          Ask an admin to set app_metadata.role to editor or writer.
        </span>
      )}
      <span className="hidden font-mono text-xs text-muted sm:inline">{user.email}</span>
      <button
        type="button"
        onClick={handleSignOut}
        className="btn-secondary px-3 py-1.5 text-xs"
      >
        Sign Out
      </button>
      {alertError && (
        <span className="sr-only" role="status">{alertError}</span>
      )}
    </div>
  );
}
