import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/database";

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json(
        { error: "Email parameter is required" },
        { status: 400 }
      );
    }

    // Find the user
    const users = await query<any>(
      "SELECT id, email FROM users WHERE email = $1",
      [email]
    );

    if (users.length === 0) {
      return NextResponse.json(
        { error: `User with email ${email} not found` },
        { status: 404 }
      );
    }

    const userId = users[0].id;

    // Find worker profile
    const workers = await query<any>(
      "SELECT id FROM workers WHERE user_id = $1",
      [userId]
    );

    if (workers.length === 0) {
      return NextResponse.json({
        message: "No worker profile found for this user",
        userId,
        email,
      });
    }

    const workerId = workers[0].id;

    // Reset worker profile fields instead of deleting (to preserve bookings)
    await query(
      `UPDATE workers 
       SET specialization = NULL,
           hourly_rate = 15000,
           screening_status = 'PENDING',
           training_status = 'NOT_STARTED',
           has_uniform = false,
           verified = false,
           latitude = NULL,
           longitude = NULL,
           service_radius = 10,
           national_id = NULL,
           lc_letter_url = NULL,
           education_details = NULL,
           experience_level = NULL,
           family_member_1_phone = NULL,
           family_member_2_phone = NULL
       WHERE id = $1`,
      [workerId]
    );

    // Delete worker schedules to allow fresh start
    try {
      await query("DELETE FROM worker_schedules WHERE worker_id = $1", [workerId]);
    } catch (e) {
      // Table might not exist, ignore
    }

    return NextResponse.json({
      message: "Worker profile cleared successfully (reset to default values)",
      userId,
      workerId,
      email,
    });
  } catch (error: any) {
    console.error("Error clearing worker profile:", error);
    return NextResponse.json(
      { error: error.message || "Failed to clear worker profile" },
      { status: 500 }
    );
  }
}

