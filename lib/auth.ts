import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { query, isDatabaseAvailable } from "./database";
import { db } from "./db";
import { validateLogin } from "./validation";

export type UserRole = "PARENT" | "WORKER" | "ADMIN";

interface DatabaseUser {
    id: string;
    email: string;
    name: string;
    password: string;
    role: UserRole;
}

export const authOptions: NextAuthOptions = {
    secret: process.env.NEXTAUTH_SECRET,
    session: {
        strategy: "jwt",
        maxAge: 30 * 24 * 60 * 60, // 30 days
    },
    pages: {
        signIn: "/login",
        signOut: "/login",
    },
    providers: [
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                try {
                    // Server-side validation
                    const validation = validateLogin({
                        email: credentials?.email,
                        password: credentials?.password,
                    });

                    if (!validation.valid) {
                        console.log("Login validation failed:", validation.errors);
                        return null;
                    }

                    const email = credentials!.email.toLowerCase().trim();

                    // Check if PostgreSQL is available
                    const usePostgres = await isDatabaseAvailable();

                    let user: DatabaseUser | null = null;

                    if (usePostgres) {
                        // Query PostgreSQL database
                        const users = await query<DatabaseUser>(
                            "SELECT id, email, name, password, role FROM users WHERE email = $1",
                            [email]
                        );
                        user = users[0] || null;
                    } else {
                        // Fallback to in-memory database
                        const memUser = db.users.find(u => u.email === email);
                        if (memUser) {
                            user = {
                                id: memUser.id,
                                email: memUser.email,
                                name: memUser.name,
                                password: memUser.password,
                                role: memUser.role as UserRole,
                            };
                        }
                    }

                    if (!user) {
                        console.log(`Login failed: User not found - ${email}`);
                        return null;
                    }

                    // Verify password
                    const isPasswordValid = await bcrypt.compare(
                        credentials!.password,
                        user.password
                    );

                    if (!isPasswordValid) {
                        console.log(`Login failed: Invalid password - ${email}`);
                        return null;
                    }

                    console.log(`✅ Login successful: ${email} (${user.role}) [${usePostgres ? 'PostgreSQL' : 'Memory'}]`);

                    return {
                        id: user.id,
                        email: user.email,
                        name: user.name,
                        role: user.role,
                    };
                } catch (error) {
                    console.error("Authentication error:", error);
                    return null;
                }
            },
        }),
    ],
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.role = (user as any).role as UserRole;
                token.id = user.id;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user && token) {
                (session.user as any).id = token.id as string;
                (session.user as any).role = token.role as UserRole;
            }
            return session;
        },
    },
};
