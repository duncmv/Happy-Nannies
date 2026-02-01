import { NextResponse } from "next/server";
import { initializeDatabase, seedDemoData } from "@/lib/database";

// Initialize database and seed demo data
// Only accessible in development or with admin key
export async function POST(request: Request) {
    try {
        // Check for admin key in production
        if (process.env.NODE_ENV === "production") {
            const authHeader = request.headers.get("authorization");
            const adminKey = process.env.DB_INIT_KEY;

            if (!adminKey || authHeader !== `Bearer ${adminKey}`) {
                return NextResponse.json(
                    { error: "Unauthorized" },
                    { status: 401 }
                );
            }
        }

        console.log("🚀 Starting database initialization...");

        // Initialize schema
        await initializeDatabase();

        // Seed demo data
        await seedDemoData();

        return NextResponse.json({
            success: true,
            message: "Database initialized and seeded successfully",
            demoAccounts: {
                admin: { email: "admin@happynanny.ug", password: "admin123" },
                parents: [
                    { email: "sarah@example.com", password: "parent123" },
                    { email: "john@example.com", password: "parent123" },
                ],
                workers: [
                    { email: "grace@example.com", password: "worker123" },
                    { email: "peter@example.com", password: "worker123" },
                    { email: "mary@example.com", password: "worker123" },
                ],
            },
        });
    } catch (error) {
        console.error("Database initialization error:", error);
        return NextResponse.json(
            {
                error: "Failed to initialize database",
                details: (error as Error).message,
            },
            { status: 500 }
        );
    }
}

// Health check / status
export async function GET() {
    try {
        const { query } = await import("@/lib/database");

        // Simple query to check connection
        const result = await query<{ now: string }>("SELECT NOW() as now");

        // Count records
        const users = await query<{ count: string }>("SELECT COUNT(*) as count FROM users");
        const services = await query<{ count: string }>("SELECT COUNT(*) as count FROM services");
        const bookings = await query<{ count: string }>("SELECT COUNT(*) as count FROM bookings");

        return NextResponse.json({
            status: "connected",
            timestamp: result[0].now,
            counts: {
                users: parseInt(users[0].count),
                services: parseInt(services[0].count),
                bookings: parseInt(bookings[0].count),
            },
        });
    } catch (error) {
        return NextResponse.json({
            status: "disconnected",
            error: (error as Error).message,
        }, { status: 503 });
    }
}
