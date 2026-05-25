import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import VerifyEmailClient from "./verify-email-client";

export default async function VerifyEmailPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return redirect("/auth/sign-in");
  }

  if (session.user.emailVerified) {
    return redirect("/home");
  }

  return <VerifyEmailClient email={session.user.email} />;
}
