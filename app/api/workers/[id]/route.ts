import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { WorkerRepository, UserRepository } from "@/lib/repositories";
import { query } from "@/lib/database";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const worker = await WorkerRepository.findById(id);
    if (!worker) {
      return NextResponse.json({ error: "Worker not found" }, { status: 404 });
    }

    // Fetch user details
    const user = await UserRepository.findById(worker.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...worker,
      user: {
        name: user.name,
        email: user.email,
        phone: user.phone,
        city: user.city,
        district: user.district,
      },
    });
  } catch (error) {
    console.error("Error fetching worker:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { verified, hasUniform, hourlyRate, serviceRadius } = body;

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (verified !== undefined) {
      updates.push(`verified = $${paramIndex++}`);
      values.push(verified);
    }
    if (hasUniform !== undefined) {
      updates.push(`has_uniform = $${paramIndex++}`);
      values.push(hasUniform);
    }
    if (hourlyRate !== undefined) {
      updates.push(`hourly_rate = $${paramIndex++}`);
      values.push(parseFloat(hourlyRate));
    }
    if (serviceRadius !== undefined) {
      updates.push(`service_radius = $${paramIndex++}`);
      values.push(parseFloat(serviceRadius));
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    values.push(id);
    const rows = await query<any>(
      `UPDATE workers SET ${updates.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Worker not found" }, { status: 404 });
    }

    const worker = await WorkerRepository.findById(id);
    if (!worker) {
      return NextResponse.json({ error: "Worker not found" }, { status: 404 });
    }

    // Fetch user details
    const user = await UserRepository.findById(worker.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...worker,
      user: {
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    console.error("Error updating worker:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
