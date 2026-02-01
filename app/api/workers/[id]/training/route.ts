import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// PATCH - Update worker training status (admin only)
export async function PATCH(
  request: NextRequest,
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
        { error: "Only admins can update training status" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { trainingStatus } = body;

    if (!trainingStatus) {
      return NextResponse.json(
        { error: "Training status is required" },
        { status: 400 }
      );
    }

    if (!["NOT_STARTED", "IN_PROGRESS", "COMPLETED"].includes(trainingStatus)) {
      return NextResponse.json(
        { error: "Invalid training status" },
        { status: 400 }
      );
    }

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify worker exists
      const workers = await query<{ id: string }>(
        "SELECT id FROM workers WHERE id = $1",
        [id]
      );

      if (workers.length === 0) {
        return NextResponse.json({ error: "Worker not found" }, { status: 404 });
      }

      // Update training status
      await query(
        "UPDATE workers SET training_status = $1 WHERE id = $2",
        [trainingStatus, id]
      );

      return NextResponse.json({
        success: true,
        message: "Training status updated successfully",
      });
    } else {
      // Fallback to in-memory database
      const workerIndex = db.workers.findIndex(w => w.id === id);
      if (workerIndex === -1) {
        return NextResponse.json({ error: "Worker not found" }, { status: 404 });
      }

      db.workers[workerIndex].trainingStatus = trainingStatus as "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

      return NextResponse.json({
        success: true,
        message: "Training status updated successfully",
      });
    }
  } catch (error) {
    console.error("Error updating training status:", error);
    return NextResponse.json(
      { error: "Failed to update training status" },
      { status: 500 }
    );
  }
}

