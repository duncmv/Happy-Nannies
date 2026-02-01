import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// POST - Client completes booking (IN_PROGRESS → COMPLETED)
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

    // Only clients can complete bookings
    if (userRole !== "PARENT") {
      return NextResponse.json(
        { error: "Only clients can complete bookings" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify booking exists, belongs to user, and is in IN_PROGRESS status
      const bookings = await query<{
        id: string;
        client_id: string;
        status: string;
        end_time: Date;
        completion_deadline: Date | null;
        late_completion_fee: number;
      }>(
        "SELECT id, client_id, status, end_time, completion_deadline, late_completion_fee FROM bookings WHERE id = $1",
        [id]
      );

      if (bookings.length === 0) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = bookings[0];

      if (booking.client_id !== userId) {
        return NextResponse.json(
          { error: "Not authorized to modify this booking" },
          { status: 403 }
        );
      }

      if (booking.status !== "IN_PROGRESS") {
        return NextResponse.json(
          { error: `Cannot complete booking with status: ${booking.status}. Booking must be IN_PROGRESS.` },
          { status: 400 }
        );
      }

      // Check if within grace period (30 minutes after end_time)
      const now = new Date();
      const endTime = new Date(booking.end_time);
      const gracePeriodEnd = new Date(endTime.getTime() + 30 * 60 * 1000); // 30 minutes

      let lateFee = 0;
      if (now > gracePeriodEnd) {
        // Calculate late fee (e.g., 10% of total amount per hour after grace period)
        // For now, we'll set a fixed late fee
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
        message: "Booking completed successfully",
        lateFee: lateFee > 0 ? lateFee : undefined,
      });
    } else {
      // Fallback to in-memory database
      const bookingIndex = db.bookings.findIndex(b => b.id === id);
      if (bookingIndex === -1) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = db.bookings[bookingIndex];

      if (booking.clientId !== userId) {
        return NextResponse.json(
          { error: "Not authorized to modify this booking" },
          { status: 403 }
        );
      }

      if (booking.status !== "IN_PROGRESS") {
        return NextResponse.json(
          { error: `Cannot complete booking with status: ${booking.status}. Booking must be IN_PROGRESS.` },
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
        message: "Booking completed successfully",
        lateFee: lateFee > 0 ? lateFee : undefined,
      });
    }
  } catch (error) {
    console.error("Error completing booking:", error);
    return NextResponse.json(
      { error: "Failed to complete booking" },
      { status: 500 }
    );
  }
}

