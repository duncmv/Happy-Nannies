import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { matchWorkersToBooking } from "@/lib/matching";

// GET - Get recommended workers for a booking
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can access this endpoint" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");

    if (!bookingId) {
      return NextResponse.json(
        { error: "Booking ID is required" },
        { status: 400 }
      );
    }

    // Verify booking exists
    const usePostgres = await isDatabaseAvailable();
    if (usePostgres) {
      const bookings = await query<{ id: string }>(
        "SELECT id FROM bookings WHERE id = $1",
        [bookingId]
      );

      if (bookings.length === 0) {
        return NextResponse.json(
          { error: "Booking not found" },
          { status: 404 }
        );
      }
    }

    // Get recommended workers using matching algorithm
    const recommendedWorkers = await matchWorkersToBooking(bookingId);

    return NextResponse.json({
      bookingId,
      recommendedWorkers,
      count: recommendedWorkers.length,
    });
  } catch (error) {
    console.error("Error matching workers to booking:", error);
    return NextResponse.json(
      { error: "Failed to match workers to booking" },
      { status: 500 }
    );
  }
}

