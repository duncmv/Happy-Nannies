import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { findAvailableWorkers } from "@/lib/matching";

// POST - Check worker availability for a booking
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== "PARENT") {
      return NextResponse.json(
        { error: "Only clients can check availability" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { startTime, endTime, latitude, longitude, serviceType } = body;

    if (!startTime || !endTime || latitude === undefined || longitude === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: startTime, endTime, latitude, longitude" },
        { status: 400 }
      );
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json(
        { error: "Invalid date format" },
        { status: 400 }
      );
    }

    if (start >= end) {
      return NextResponse.json(
        { error: "Start time must be before end time" },
        { status: 400 }
      );
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lng)) {
      return NextResponse.json(
        { error: "Invalid coordinates" },
        { status: 400 }
      );
    }

    // Find available workers
    const result = await findAvailableWorkers(
      start,
      end,
      lat,
      lng,
      serviceType || "childcare"
    );

    // Generate message based on availability
    let message = "";
    if (result.highAvailability) {
      message = "Great news! We have workers available for your booking time. You can proceed with confidence.";
    } else if (result.available > 0) {
      message = `We have ${result.available} worker${result.available > 1 ? 's' : ''} available. While availability is limited, we will do our best to find a suitable worker. If we cannot assign a worker, you will receive a full refund.`;
    } else {
      message = "No workers are currently available for this time slot. We recommend selecting a different time, or you can proceed and we will do our best to find a worker. If we cannot assign one, you will receive a full refund.";
    }

    return NextResponse.json({
      available: result.available,
      highAvailability: result.highAvailability,
      message,
      workers: result.workers.slice(0, 5), // Return top 5 for reference
    });
  } catch (error) {
    console.error("Error checking availability:", error);
    return NextResponse.json(
      { error: "Failed to check availability" },
      { status: 500 }
    );
  }
}

