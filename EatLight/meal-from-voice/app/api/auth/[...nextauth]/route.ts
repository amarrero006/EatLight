// app/api/auth/[...nextauth]/route.ts
export const runtime = "nodejs";
import NextAuth from "next-auth";
import { authOptions } from "@/auth";

// v4: NextAuth returns a handler function
const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
