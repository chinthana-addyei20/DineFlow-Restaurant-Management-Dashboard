"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { Field } from "@/components/Field";
import { apiRequest, ApiError } from "@/lib/api";
import { signupSchema, fieldErrors } from "@/lib/validation";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError("");

    const parsed = signupSchema.safeParse({ name, email, password });
    const found = parsed.success ? {} : fieldErrors(parsed.error);
    // "Confirm password" is a browser-only check; the API never needs it.
    if (!found.password && password !== confirm) found.confirm = "Passwords do not match";
    if (Object.keys(found).length > 0 || !parsed.success) {
      setErrors(found);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      await apiRequest("/api/auth/signup", { method: "POST", body: JSON.stringify(parsed.data) });
      router.push("/dashboard"); // signup also logs the user in
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.fields ?? {});
        setFormError(error.fields ? "" : error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Set up DineFlow in a minute. No payment details needed."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-orange-800 underline underline-offset-2">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {formError}
          </div>
        )}
        <Field label="Full name" name="name" autoComplete="name" value={name}
          onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} error={errors.email} placeholder="you@restaurant.com" />
        <Field label="Password" name="password" type="password" autoComplete="new-password" value={password}
          onChange={(e) => setPassword(e.target.value)} error={errors.password}
          hint="At least 8 characters, with a letter and a number." />
        <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" value={confirm}
          onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-orange-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Creating account…" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}
