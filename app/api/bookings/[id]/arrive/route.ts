import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// POST - Worker confirms arrival (CONFIRMED → IN_PROGRESS)
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;

    // Only workers can confirm arrival
    if (userRole !== "WORKER") {
      return NextResponse.json(
        { error: "Only workers can confirm arrival" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Get worker ID
      const workers = await query<{ id: string }>(
        "SELECT id FROM workers WHERE user_id = $1",
        [userId]
      );

      if (workers.length === 0) {
        return NextResponse.json({ error: "Worker profile not found" }, { status: 404 });
      }

      const workerId = workers[0].id;

      // Verify booking exists, is assigned to this worker, and is in CONFIRMED status
      const bookings = await query<{ 
        id: string; 
        worker_id: string | null; 
        status: string;
        client_id: string;
      }>(
        "SELECT id, worker_id, status, client_id FROM bookings WHERE id = $1",
        [id]
      );

      if (bookings.length === 0) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = bookings[0];

      if (!booking.worker_id || booking.worker_id !== workerId) {
        return NextResponse.json(
          { error: "Not authorized to confirm arrival for this booking" },
          { status: 403 }
        );
      }

      if (booking.status !== "CONFIRMED") {
        return NextResponse.json(
          { error: `Cannot confirm arrival for booking with status: ${booking.status}. Booking must be CONFIRMED.` },
          { status: 400 }
        );
      }

      // Update status to IN_PROGRESS and record actual start time
      await query(
        "UPDATE bookings SET status = 'IN_PROGRESS', actual_start_time = NOW() WHERE id = $1",
        [id]
      );

      return NextResponse.json({
        success: true,
        message: "Arrival confirmed successfully",
      });
    } else {
      // Fallback to in-memory database
      const worker = db.workers.find(w => w.userId === userId);
      if (!worker) {
        return NextResponse.json({ error: "Worker profile not found" }, { status: 404 });
      }

      const bookingIndex = db.bookings.findIndex(b => b.id === id);
      if (bookingIndex === -1) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = db.bookings[bookingIndex];

      if (!booking.workerId || booking.workerId !== worker.id) {
        return NextResponse.json(
          { error: "Not authorized to confirm arrival for this booking" },
          { status: 403 }
        );
      }

      if (booking.status !== "CONFIRMED") {
        return NextResponse.json(
          { error: `Cannot confirm arrival for booking with status: ${booking.status}. Booking must be CONFIRMED.` },
          { status: 400 }
        );
      }

      db.bookings[bookingIndex].status = "IN_PROGRESS";
      db.bookings[bookingIndex].actualStartTime = new Date();

      return NextResponse.json({
        success: true,
        message: "Arrival confirmed successfully",
      });
    }
  } catch (error) {
    console.error("Error confirming arrival:", error);
    return NextResponse.json(
      { error: "Failed to confirm arrival" },
      { status: 500 }
    );
  }
}

