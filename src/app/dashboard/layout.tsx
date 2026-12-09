import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { DashboardShell } from "@/components/DashboardShell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Second line of defence (the middleware already redirects logged-out visitors).
  const session = await getSession();
  if (!session) redirect("/login");
  return <DashboardShell user={{ name: session.name, email: session.email }}>{children}</DashboardShell>;
}
