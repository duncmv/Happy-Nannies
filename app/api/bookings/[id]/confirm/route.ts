import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// POST - Admin confirms booking (PENDING → CONFIRMED)
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can confirm bookings" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify booking exists and is in PENDING status
      const bookings = await query<{ id: string; status: string }>(
        "SELECT id, status FROM bookings WHERE id = $1",
        [id]
      );

      if (bookings.length === 0) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = bookings[0];

      if (booking.status !== "PENDING") {
        return NextResponse.json(
          { error: `Cannot confirm booking with status: ${booking.status}` },
          { status: 400 }
        );
      }

      // Update status to CONFIRMED
      await query(
        "UPDATE bookings SET status = 'CONFIRMED' WHERE id = $1",
        [id]
      );

      return NextResponse.json({
        success: true,
        message: "Booking confirmed successfully",
      });
    } else {
      // Fallback to in-memory database
      const bookingIndex = db.bookings.findIndex(b => b.id === id);
      if (bookingIndex === -1) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = db.bookings[bookingIndex];

      if (booking.status !== "PENDING") {
        return NextResponse.json(
          { error: `Cannot confirm booking with status: ${booking.status}` },
          { status: 400 }
        );
      }

      db.bookings[bookingIndex].status = "CONFIRMED";

      return NextResponse.json({
        success: true,
        message: "Booking confirmed successfully",
      });
    }
  } catch (error) {
    console.error("Error confirming booking:", error);
    return NextResponse.json(
      { error: "Failed to confirm booking" },
      { status: 500 }
    );
  }
}

