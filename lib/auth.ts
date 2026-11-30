import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GitHubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { createUser, findUserByAccount, findUserByEmail, linkAccount, markEmailVerified } from "./db";
import { verifyPassword } from "./password";

export const oauthEnabled = {
  google: !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
  github: !!(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET),
};

/** GitHub's profile email may be unverified; ask the API which addresses are verified. */
async function githubVerifiedEmail(accessToken: string | undefined): Promise<string | null> {
  if (!accessToken) return null;
  const res = await fetch("https://api.github.com/user/emails", {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json", "User-Agent": "leetcode75-tracker" },
  });
  if (!res.ok) return null;
  const emails = (await res.json()) as { email: string; primary: boolean; verified: boolean }[];
  const pick = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified);
  return pick?.email ?? null;
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    ...(oauthEnabled.google
      ? [GoogleProvider({ clientId: process.env.AUTH_GOOGLE_ID!, clientSecret: process.env.AUTH_GOOGLE_SECRET! })]
      : []),
    ...(oauthEnabled.github
      ? [GitHubProvider({ clientId: process.env.AUTH_GITHUB_ID!, clientSecret: process.env.AUTH_GITHUB_SECRET! })]
      : []),
    CredentialsProvider({
      id: "credentials",
      name: "Email",
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(creds) {
        const email = creds?.email?.trim().toLowerCase();
        const password = creds?.password ?? "";
        if (!email || !password) return null;
        const user = await findUserByEmail(email);
        const ok = await verifyPassword(password, user?.passwordHash ?? null);
        if (!user || !ok) return null;
        return { id: String(user.id), name: user.name, email: user.email, image: user.image };
      },
    }),
  ],
  callbacks: {
    /** For OAuth: find the linked account, or link/create a user by verified email. */
    async signIn({ account, profile, user }) {
      if (!account || account.provider === "credentials") return true;
      if (await findUserByAccount(account.provider, account.providerAccountId)) return true;

      let email: string | null = null;
      if (account.provider === "google") {
        const p = profile as { email?: string; email_verified?: boolean } | undefined;
        email = p?.email_verified ? p.email ?? null : null;
      } else if (account.provider === "github") {
        email = await githubVerifiedEmail(account.access_token);
      }
      if (!email) return "/login?error=EmailUnverified";

      let existing = await findUserByEmail(email);
      if (!existing) {
        existing =
          (await createUser({ name: user.name ?? null, email, emailVerified: true, passwordHash: null, image: user.image ?? null })) ??
          (await findUserByEmail(email)); // lost a race with a concurrent sign-up
        if (!existing) return "/login?error=OAuthCreateAccount";
      } else {
        // The provider proves ownership of this email. If the account was created with a password by
        // someone who never proved they own the address, that password can't be trusted — drop it.
        await markEmailVerified(existing.id, {
          dropPassword: !existing.emailVerified && !!existing.passwordHash,
          name: user.name,
          image: user.image,
        });
      }
      await linkAccount(existing.id, account.provider, account.providerAccountId);
      return true;
    },
    async jwt({ token, account, user }) {
      if (account && user) {
        if (account.provider === "credentials") token.uid = Number(user.id);
        else {
          const u = await findUserByAccount(account.provider, account.providerAccountId);
          if (u) {
            token.uid = u.id;
            token.name = u.name ?? token.name;
            token.email = u.email;
          }
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.id = token.uid as number;
      return session;
    },
  },
};

/** Returns the signed-in user's id, or null. Use in every route handler. */
export async function currentUserId(): Promise<number | null> {
  const s = await getServerSession(authOptions);
  const id = s?.user?.id;
  return typeof id === "number" && Number.isInteger(id) ? id : null;
}
