import { redirect } from "next/navigation";

// The middleware sends logged-out visitors from /dashboard to /login.
export default function Home() {
  redirect("/dashboard");
}
