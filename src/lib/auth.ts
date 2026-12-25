import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  pages: {
    signIn: "/signin",
    // Google sign-in for Mo ID runs on modevz.ca, where this is Ank's
    // sign-in page; it explains the error and offers the other options.
    error: "/devz/ank/signin",
  },
  callbacks: {
    // Only emails Google has verified: Mo ID, the client portal and the
    // Jyxdi admin all trust this email.
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      return (profile as { email_verified?: boolean } | undefined)?.email_verified === true;
    },
  },
};
