import { NextResponse } from "next/server";
import { query } from "@/lib/database";

interface UserRow {
    id: string;
    email: string;
    name: string;
    role: string;
    created_at: Date;
}

export async function GET() {
    try {
        const users = await query<UserRow>(
            'SELECT id, email, name, role, created_at FROM users ORDER BY created_at DESC'
        );

        return NextResponse.json({
            count: users.length,
            users: users.map(user => ({
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                createdAt: user.created_at
            }))
        });
    } catch (error) {
        console.error("Error fetching users:", error);
        return NextResponse.json(
            { error: "Failed to fetch users", details: String(error) },
            { status: 500 }
        );
    }
}

