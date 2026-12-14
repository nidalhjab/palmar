import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getCurrentAdmin } from "@/server/auth/current";
import { AdminShell } from "@/components/admin/admin-shell";

/**
 * Server-side guard for every admin page. API routes enforce authorization independently.
 */
async function Guard({ children }: { children: ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/adminPalmar/login");
  if (admin.mustChangePassword) redirect("/adminPalmar/change-password");
  return <AdminShell username={admin.username}>{children}</AdminShell>;
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-64 border-e border-border bg-surface lg:block" />
      <div className="flex-1 p-10">
        <div className="skeleton h-9 w-56 rounded" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-28 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}
