import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions, oauthEnabled } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  CredentialsSignin: "Wrong email or password.",
  EmailUnverified: "Your provider didn't return a verified email address.",
  OAuthAccountNotLinked: "This email is already linked to another sign-in method.",
  OAuthCreateAccount: "Couldn't create your account. Please try again.",
  AccessDenied: "Sign-in was cancelled or denied.",
};

export default async function LoginPage({ searchParams }: { searchParams: { error?: string; callbackUrl?: string } }) {
  if (await getServerSession(authOptions)) redirect("/");
  const error = searchParams.error ? ERRORS[searchParams.error] ?? "Sign-in failed. Please try again." : null;
  const callbackUrl = searchParams.callbackUrl?.startsWith("/") ? searchParams.callbackUrl : "/";
  return <LoginForm providers={oauthEnabled} initialError={error} callbackUrl={callbackUrl} />;
}
