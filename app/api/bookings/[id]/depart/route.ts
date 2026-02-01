import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// POST - Worker confirms departure (IN_PROGRESS → COMPLETED)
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

    // Only workers can confirm departure
    if (userRole !== "WORKER") {
      return NextResponse.json(
        { error: "Only workers can confirm departure" },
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

      // Verify booking exists, is assigned to this worker, and is in IN_PROGRESS status
      const bookings = await query<{ 
        id: string; 
        worker_id: string | null; 
        status: string;
        end_time: Date;
        completion_deadline: Date | null;
        late_completion_fee: number;
      }>(
        "SELECT id, worker_id, status, end_time, completion_deadline, late_completion_fee FROM bookings WHERE id = $1",
        [id]
      );

      if (bookings.length === 0) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = bookings[0];

      if (!booking.worker_id || booking.worker_id !== workerId) {
        return NextResponse.json(
          { error: "Not authorized to confirm departure for this booking" },
          { status: 403 }
        );
      }

      if (booking.status !== "IN_PROGRESS") {
        return NextResponse.json(
          { error: `Cannot confirm departure for booking with status: ${booking.status}. Booking must be IN_PROGRESS.` },
          { status: 400 }
        );
      }

      // Check if within grace period (30 minutes after end_time)
      const now = new Date();
      const endTime = new Date(booking.end_time);
      const gracePeriodEnd = new Date(endTime.getTime() + 30 * 60 * 1000); // 30 minutes

      let lateFee = 0;
      if (now > gracePeriodEnd) {
        // Calculate late fee if departure is after grace period
        lateFee = booking.late_completion_fee || 10000; // UGX 10,000 default
      }

      // Update status to COMPLETED, record actual end time, and update late fee if applicable
      await query(
        `UPDATE bookings 
         SET status = 'COMPLETED', 
             actual_end_time = NOW(),
             late_completion_fee = $1
         WHERE id = $2`,
        [lateFee, id]
      );

      return NextResponse.json({
        success: true,
        message: "Departure confirmed successfully. Booking completed.",
        lateFee: lateFee > 0 ? lateFee : undefined,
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
          { error: "Not authorized to confirm departure for this booking" },
          { status: 403 }
        );
      }

      if (booking.status !== "IN_PROGRESS") {
        return NextResponse.json(
          { error: `Cannot confirm departure for booking with status: ${booking.status}. Booking must be IN_PROGRESS.` },
          { status: 400 }
        );
      }

      // Check grace period
      const now = new Date();
      const gracePeriodEnd = new Date(booking.endTime.getTime() + 30 * 60 * 1000);

      let lateFee = 0;
      if (now > gracePeriodEnd) {
        lateFee = booking.lateCompletionFee || 10000;
      }

      db.bookings[bookingIndex].status = "COMPLETED";
      db.bookings[bookingIndex].actualEndTime = now;
      db.bookings[bookingIndex].lateCompletionFee = lateFee;

      return NextResponse.json({
        success: true,
        message: "Departure confirmed successfully. Booking completed.",
        lateFee: lateFee > 0 ? lateFee : undefined,
      });
    }
  } catch (error) {
    console.error("Error confirming departure:", error);
    return NextResponse.json(
      { error: "Failed to confirm departure" },
      { status: 500 }
    );
  }
}

