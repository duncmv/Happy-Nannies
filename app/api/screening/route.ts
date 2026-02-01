import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { query } from "@/lib/database";
import { WorkerRepository, UserRepository } from "@/lib/repositories";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const workerId = searchParams.get("workerId");

    let queryStr = `
      SELECT w.*, u.name, u.email, u.phone
      FROM workers w
      JOIN users u ON w.user_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (status) {
      queryStr += ` AND w.screening_status = $${paramIndex++}`;
      params.push(status);
    }
    if (workerId) {
      queryStr += ` AND w.id = $${paramIndex++}`;
      params.push(workerId);
    }

    queryStr += ` ORDER BY w.created_at DESC`;

    const rows = await query<any>(queryStr, params);

    const screenings = await Promise.all(
      rows.map(async (row: any) => {
        const worker = await WorkerRepository.findById(row.id);
        return {
          id: row.id,
          workerId: row.id,
          status: row.screening_status,
          notes: row.rejection_reason || null,
          worker: {
            id: row.id,
            user: {
              name: row.name,
              email: row.email,
              phone: row.phone,
            },
          },
        };
      })
    );

    return NextResponse.json(screenings);
  } catch (error) {
    console.error("Error fetching screenings:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { workerId, status, notes } = body;

    if (!workerId || !status) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Update worker screening status
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    updates.push(`screening_status = $${paramIndex++}`);
    values.push(status);

    if (notes) {
      updates.push(`rejection_reason = $${paramIndex++}`);
      values.push(notes);
    } else if (status !== "REJECTED") {
      updates.push(`rejection_reason = $${paramIndex++}`);
      values.push(null);
    }

    values.push(workerId);
    const rows = await query<any>(
      `UPDATE workers SET ${updates.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Worker not found" }, { status: 404 });
    }

    const worker = await WorkerRepository.findById(workerId);
    if (!worker) {
      return NextResponse.json({ error: "Worker not found" }, { status: 404 });
    }

    const user = await UserRepository.findById(worker.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const screening = {
      id: workerId,
      workerId: workerId,
      status: status,
      notes: notes || null,
      worker: {
        id: workerId,
        user: {
          name: user.name,
          email: user.email,
        },
      },
    };

    return NextResponse.json(screening, { status: 201 });
  } catch (error) {
    console.error("Error creating/updating screening:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
