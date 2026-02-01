import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { BookingRepository, WorkerRepository, ServiceRepository } from "@/lib/repositories";
import { query } from "@/lib/database";
import { UserRepository } from "@/lib/repositories";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    let queryStr = `
      SELECT b.*, s.name as service_name, s.icon as service_icon, u.name as client_name, u.email as client_email
      FROM bookings b
      LEFT JOIN services s ON b.service_id = s.id
      LEFT JOIN users u ON b.client_id = u.id
      WHERE b.refund_status != 'NONE'
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (status) {
      queryStr += ` AND b.refund_status = $${paramIndex++}`;
      params.push(status);
    }

    // Only admins can see all refunds
    if ((session.user as any)?.role !== "ADMIN") {
      if ((session.user as any)?.role === "PARENT") {
        queryStr += ` AND b.client_id = $${paramIndex++}`;
        params.push((session.user as any).id);
      } else if ((session.user as any)?.role === "WORKER") {
        const worker = await WorkerRepository.findByUserId((session.user as any).id);
        if (worker) {
          queryStr += ` AND b.worker_id = $${paramIndex++}`;
          params.push(worker.id);
        } else {
          return NextResponse.json([]);
        }
      }
    }

    queryStr += ` ORDER BY b.created_at DESC`;

    const rows = await query<any>(queryStr, params);

    const bookings = rows.map((row: any) => ({
      id: row.id,
      clientId: row.client_id,
      workerId: row.worker_id,
      serviceId: row.service_id,
      status: row.status,
      refundStatus: row.refund_status,
      client: {
        name: row.client_name,
        email: row.client_email,
      },
      service: row.service_name ? {
        id: row.service_id,
        name: row.service_name,
        icon: row.service_icon,
      } : null,
    }));

    return NextResponse.json(bookings);
  } catch (error) {
    console.error("Error fetching refunds:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { bookingId, action } = body; // action: "request", "approve", "reject"

    if (!bookingId || !action) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const booking = await BookingRepository.findById(bookingId);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Check permissions
    if (action === "request") {
      // Only client can request refund
      if ((session.user as any)?.role !== "PARENT" || booking.clientId !== (session.user as any).id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      if (booking.status !== "CANCELLED") {
        return NextResponse.json(
          { error: "Only cancelled bookings can request refunds" },
          { status: 400 }
        );
      }
    } else if (action === "approve" || action === "reject") {
      // Only admin can approve/reject
      if ((session.user as any)?.role !== "ADMIN") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    let refundStatus: string;
    if (action === "request") {
      refundStatus = "REQUESTED";
    } else if (action === "approve") {
      refundStatus = "APPROVED";
    } else if (action === "reject") {
      refundStatus = "REJECTED";
    } else if (action === "process") {
      refundStatus = "PROCESSED";
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const rows = await query<any>(
      `UPDATE bookings SET refund_status = $1 WHERE id = $2 RETURNING *`,
      [refundStatus, bookingId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const updatedBooking = rows[0];
    const client = await UserRepository.findById(updatedBooking.client_id);
    const service = await ServiceRepository.findById(updatedBooking.service_id);

    return NextResponse.json({
      id: updatedBooking.id,
      clientId: updatedBooking.client_id,
      workerId: updatedBooking.worker_id,
      serviceId: updatedBooking.service_id,
      status: updatedBooking.status,
      refundStatus: updatedBooking.refund_status,
      client: client ? {
        name: client.name,
        email: client.email,
      } : null,
      service: service || null,
    });
  } catch (error) {
    console.error("Error processing refund:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
