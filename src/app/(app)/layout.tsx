import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";

export default async function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto min-h-screen max-w-lg">
      <main className="safe-bottom px-4 pt-5">{children}</main>
      <BottomNav />
    </div>
  );
}
