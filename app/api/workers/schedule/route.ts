import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { WorkerRepository, generateId } from "@/lib/repositories";
import { query } from "@/lib/database";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const worker = await WorkerRepository.findByUserId((session.user as any).id);
    if (!worker) {
      return NextResponse.json({ schedule: [] });
    }

    const rows = await query(
      'SELECT * FROM worker_schedules WHERE worker_id = $1',
      [worker.id]
    );

    const schedule = rows.map((row: any) => ({
      id: row.id,
      workerId: row.worker_id,
      dayOfWeek: row.day_of_week,
      startTime: row.start_time,
      endTime: row.end_time,
      isAvailable: row.is_available,
    }));

    return NextResponse.json({ schedule });
  } catch (error) {
    console.error("Error fetching schedule:", error);
    return NextResponse.json({ error: "Failed to fetch schedule" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { dayOfWeek, startTime, endTime, isAvailable } = body;

    let worker = await WorkerRepository.findByUserId((session.user as any).id);
    
    // Create worker profile if it doesn't exist
    if (!worker) {
      worker = await WorkerRepository.create({
        userId: (session.user as any).id,
        hourlyRate: 15000,
        screeningStatus: "PENDING",
        trainingStatus: "NOT_STARTED",
        hasUniform: false,
        verified: false,
      });
    }

    // Remove existing slot for this day
    await query(
      'DELETE FROM worker_schedules WHERE worker_id = $1 AND day_of_week = $2',
      [worker.id, dayOfWeek]
    );

    // Add new slot
    const id = generateId('sch');
    const rows = await query(
      `INSERT INTO worker_schedules (id, worker_id, day_of_week, start_time, end_time, is_available)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, worker.id, dayOfWeek, startTime, endTime, isAvailable]
    );

    const slot = {
      id: rows[0].id,
      workerId: rows[0].worker_id,
      dayOfWeek: rows[0].day_of_week,
      startTime: rows[0].start_time,
      endTime: rows[0].end_time,
      isAvailable: rows[0].is_available,
    };

    return NextResponse.json({ slot });
  } catch (error) {
    console.error("Error saving schedule:", error);
    return NextResponse.json({ error: "Failed to save schedule" }, { status: 500 });
  }
}
