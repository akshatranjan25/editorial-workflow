"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export function AuthNav() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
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

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return <span className="text-xs text-slate-400">...</span>;
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="rounded-md bg-slate-900 px-3 py-1.5 text-white hover:bg-slate-800"
      >
        Sign In
      </Link>
    );
  }

  const role =
    (user.user_metadata?.role as string) ||
    (user.email?.startsWith("editor") ? "editor" : "writer");

  return (
    <div className="flex items-center gap-3">
      <span
        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
          role === "editor"
            ? "bg-indigo-100 text-indigo-700"
            : "bg-emerald-100 text-emerald-700"
        }`}
      >
        {role}
      </span>
      <span className="hidden text-xs text-slate-500 sm:inline">{user.email}</span>
      <button
        type="button"
        onClick={handleSignOut}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
      >
        Sign Out
      </button>
    </div>
  );
}
