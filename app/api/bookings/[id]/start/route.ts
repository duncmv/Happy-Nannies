import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// POST - Client marks worker arrived (CONFIRMED → IN_PROGRESS)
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

    // Only clients can mark worker as arrived
    if (userRole !== "PARENT") {
      return NextResponse.json(
        { error: "Only clients can mark worker as arrived" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify booking exists, belongs to user, and is in CONFIRMED status
      const bookings = await query<{ id: string; client_id: string; status: string }>(
        "SELECT id, client_id, status FROM bookings WHERE id = $1",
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

      if (booking.status !== "CONFIRMED") {
        return NextResponse.json(
          { error: `Cannot start booking with status: ${booking.status}. Booking must be CONFIRMED.` },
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
        message: "Booking started successfully",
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

      if (booking.status !== "CONFIRMED") {
        return NextResponse.json(
          { error: `Cannot start booking with status: ${booking.status}. Booking must be CONFIRMED.` },
          { status: 400 }
        );
      }

      db.bookings[bookingIndex].status = "IN_PROGRESS";
      db.bookings[bookingIndex].actualStartTime = new Date();

      return NextResponse.json({
        success: true,
        message: "Booking started successfully",
      });
    }
  } catch (error) {
    console.error("Error starting booking:", error);
    return NextResponse.json(
      { error: "Failed to start booking" },
      { status: 500 }
    );
  }
}

