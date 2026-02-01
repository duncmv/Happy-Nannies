import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";
import { generateId } from "@/lib/validation";

// POST - Client requests extension (creates new booking)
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

    // Only clients can request extensions
    if (userRole !== "PARENT") {
      return NextResponse.json(
        { error: "Only clients can request extensions" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { newEndTime } = body;

    if (!newEndTime) {
      return NextResponse.json(
        { error: "New end time is required" },
        { status: 400 }
      );
    }

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify original booking exists, belongs to user, and is in IN_PROGRESS or within grace period
      const bookings = await query<{
        id: string;
        client_id: string;
        status: string;
        end_time: Date;
        worker_id: string | null;
        service_id: string;
        type: string;
        child_ids: string[] | null;
        child_count: number;
        client_latitude: number | null;
        client_longitude: number | null;
      }>(
        `SELECT id, client_id, status, end_time, worker_id, service_id, type, 
                child_ids, child_count, client_latitude, client_longitude 
         FROM bookings WHERE id = $1`,
        [id]
      );

      if (bookings.length === 0) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const originalBooking = bookings[0];

      if (originalBooking.client_id !== userId) {
        return NextResponse.json(
          { error: "Not authorized to extend this booking" },
          { status: 403 }
        );
      }

      // Check if booking is IN_PROGRESS
      if (originalBooking.status !== "IN_PROGRESS") {
        return NextResponse.json(
          { error: "Can only extend bookings that are IN_PROGRESS" },
          { status: 400 }
        );
      }

      // Validate it's 30 minutes before end time
      const now = new Date();
      const endTime = new Date(originalBooking.end_time);
      const thirtyMinutesBefore = new Date(endTime.getTime() - 30 * 60 * 1000);

      if (now < thirtyMinutesBefore) {
        return NextResponse.json(
          { error: "Extension is only available 30 minutes before the booking end time" },
          { status: 400 }
        );
      }

      // If newEndTime not provided, default to 1 hour extension
      let newEnd: Date;
      if (newEndTime) {
        newEnd = new Date(newEndTime);
        if (newEnd <= endTime) {
          return NextResponse.json(
            { error: "New end time must be after the original end time" },
            { status: 400 }
          );
        }
      } else {
        // Default to 1 hour extension
        newEnd = new Date(endTime.getTime() + 60 * 60 * 1000);
      }

      // Create new booking for extension
      const extensionId = generateId("bkg");
      const startTime = endTime; // Extension starts when original booking ends
      const totalHours = (newEnd.getTime() - startTime.getTime()) / (1000 * 60 * 60);

      // Calculate pricing (simplified - should use same logic as booking creation)
      const hourlyRate = 20000; // Default rate, should be calculated based on child count
      const subtotal = Math.round(totalHours * hourlyRate);

      await query(
        `INSERT INTO bookings (
          id, client_id, worker_id, service_id, type, start_time, end_time,
          status, total_hours, hourly_rate, subtotal, total_amount,
          child_ids, child_count, client_latitude, client_longitude,
          completion_deadline, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())`,
        [
          extensionId,
          originalBooking.client_id,
          originalBooking.worker_id,
          originalBooking.service_id,
          originalBooking.type,
          startTime.toISOString(),
          newEnd.toISOString(),
          "PENDING", // Extension booking starts as PENDING
          totalHours,
          hourlyRate,
          subtotal,
          subtotal,
          originalBooking.child_ids,
          originalBooking.child_count || 0,
          originalBooking.client_latitude,
          originalBooking.client_longitude,
          new Date(newEnd.getTime() + 30 * 60 * 1000).toISOString(), // completion_deadline
        ]
      );

      return NextResponse.json({
        success: true,
        message: "Extension requested successfully",
        extensionBookingId: extensionId,
      });
    } else {
      // Fallback to in-memory database
      const bookingIndex = db.bookings.findIndex(b => b.id === id);
      if (bookingIndex === -1) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const originalBooking = db.bookings[bookingIndex];

      if (originalBooking.clientId !== userId) {
        return NextResponse.json(
          { error: "Not authorized to extend this booking" },
          { status: 403 }
        );
      }

      // Check grace period
      const now = new Date();
      const gracePeriodEnd = new Date(originalBooking.endTime.getTime() + 30 * 60 * 1000);

      if (
        originalBooking.status !== "IN_PROGRESS" &&
        now > gracePeriodEnd
      ) {
        return NextResponse.json(
          { error: "Can only extend bookings that are IN_PROGRESS or within the 30-minute grace period" },
          { status: 400 }
        );
      }

      const newEnd = new Date(newEndTime);
      if (newEnd <= originalBooking.endTime) {
        return NextResponse.json(
          { error: "New end time must be after the original end time" },
          { status: 400 }
        );
      }

      // Create extension booking
      const totalHours = (newEnd.getTime() - originalBooking.endTime.getTime()) / (1000 * 60 * 60);
      const hourlyRate = 20000;
      const subtotal = Math.round(totalHours * hourlyRate);

      const extensionBooking: typeof originalBooking = {
        ...originalBooking,
        id: generateId("bkg"),
        startTime: originalBooking.endTime,
        endTime: newEnd,
        status: "PENDING",
        totalHours,
        hourlyRate,
        subtotal,
        totalAmount: subtotal,
        completionDeadline: new Date(newEnd.getTime() + 30 * 60 * 1000),
        createdAt: new Date(),
      };

      db.bookings.push(extensionBooking);

      return NextResponse.json({
        success: true,
        message: "Extension requested successfully",
        extensionBookingId: extensionBooking.id,
      });
    }
  } catch (error) {
    console.error("Error requesting extension:", error);
    return NextResponse.json(
      { error: "Failed to request extension" },
      { status: 500 }
    );
  }
}

