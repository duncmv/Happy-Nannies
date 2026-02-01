import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";

// #region agent log
fetch('http://127.0.0.1:7243/ingest/8e888556-9418-4442-85d2-d0e8347eb7de', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ location: 'api/auth/[...nextauth]/route.ts:4', message: 'NextAuth route loaded successfully', data: { hasAuthOptions: !!authOptions }, timestamp: Date.now(), sessionId: 'debug-session', hypothesisId: 'H1-H4' }) }).catch(() => { });
// #endregion

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
