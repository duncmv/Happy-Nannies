import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// GET single booking
export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const usePostgres = await isDatabaseAvailable();

        if (usePostgres) {
            const bookings = await query(
                `SELECT b.*, s.name as service_name, s.icon as service_icon
         FROM bookings b
         LEFT JOIN services s ON b.service_id = s.id
         WHERE b.id = $1`,
                [id]
            );

            if (bookings.length === 0) {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }

            return NextResponse.json({ booking: bookings[0] });
        } else {
            const booking = db.bookings.find(b => b.id === id);
            if (!booking) {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }
            return NextResponse.json({ booking });
        }
    } catch (error) {
        console.error("Error fetching booking:", error);
        return NextResponse.json(
            { error: "Failed to fetch booking" },
            { status: 500 }
        );
    }
}

// PATCH - Update/Reschedule booking
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const body = await request.json();
        const { startTime, endTime, status, workerId } = body;

        const usePostgres = await isDatabaseAvailable();
        const userId = (session.user as any).id;
        const userRole = (session.user as any).role;

        if (usePostgres) {
            // Verify booking exists and user has permission
            const bookings = await query<{ id: string; client_id: string; status: string }>(
                "SELECT id, client_id, status FROM bookings WHERE id = $1",
                [id]
            );

            if (bookings.length === 0) {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }

            const booking = bookings[0];

            // Check permission - only booking owner or admin can update
            if (booking.client_id !== userId && userRole !== "ADMIN") {
                return NextResponse.json({ error: "Not authorized to modify this booking" }, { status: 403 });
            }

            // Can only reschedule PENDING or CONFIRMED bookings
            if (!["PENDING", "CONFIRMED"].includes(booking.status)) {
                return NextResponse.json({ error: "Cannot reschedule a booking that is not pending or confirmed" }, { status: 400 });
            }

            // Validate new times if provided
            if (startTime && endTime) {
                const newStart = new Date(startTime);
                const newEnd = new Date(endTime);
                const now = new Date();
                const minimumTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now

                if (newStart >= newEnd) {
                    return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
                }

                if (newStart <= minimumTime) {
                    return NextResponse.json({ error: "Booking must be rescheduled at least 30 minutes from now" }, { status: 400 });
                }

                // Calculate new hours
                const totalHours = (newEnd.getTime() - newStart.getTime()) / (1000 * 60 * 60);

                // Update the booking - reset status to PENDING when rescheduling
                await query(
                    `UPDATE bookings 
           SET start_time = $1, end_time = $2, total_hours = $3, status = 'PENDING'
           WHERE id = $4`,
                    [newStart.toISOString(), newEnd.toISOString(), totalHours, id]
                );

                console.log(`✅ Booking rescheduled [PostgreSQL]: ${id} - status reset to PENDING`);
            }

            // Update status if provided
            if (status) {
                await query(
                    "UPDATE bookings SET status = $1 WHERE id = $2",
                    [status, id]
                );
            }

            // Update worker assignment (admin only)
            if (workerId !== undefined && userRole === "ADMIN") {
                // Verify worker exists
                const workers = await query<{ id: string }>(
                    "SELECT id FROM workers WHERE id = $1",
                    [workerId]
                );
                if (workers.length === 0) {
                    return NextResponse.json({ error: "Worker not found" }, { status: 404 });
                }
                await query(
                    "UPDATE bookings SET worker_id = $1 WHERE id = $2",
                    [workerId, id]
                );
            }

            return NextResponse.json({
                success: true,
                message: "Booking updated successfully",
            });
        } else {
            // Fallback to in-memory database
            const bookingIndex = db.bookings.findIndex(b => b.id === id);
            if (bookingIndex === -1) {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }

            const booking = db.bookings[bookingIndex];

            // Check permission
            if (booking.clientId !== userId && userRole !== "ADMIN") {
                return NextResponse.json({ error: "Not authorized to modify this booking" }, { status: 403 });
            }

            // Can only reschedule PENDING or CONFIRMED bookings
            if (!["PENDING", "CONFIRMED"].includes(booking.status)) {
                return NextResponse.json({ error: "Cannot reschedule a booking that is not pending or confirmed" }, { status: 400 });
            }

            // Update times if provided
            if (startTime && endTime) {
                const newStart = new Date(startTime);
                const newEnd = new Date(endTime);
                const now = new Date();
                const minimumTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now

                if (newStart >= newEnd) {
                    return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
                }

                if (newStart <= minimumTime) {
                    return NextResponse.json({ error: "Booking must be rescheduled at least 30 minutes from now" }, { status: 400 });
                }

                const totalHours = (newEnd.getTime() - newStart.getTime()) / (1000 * 60 * 60);

                // Reset status to PENDING when rescheduling
                db.bookings[bookingIndex] = {
                    ...booking,
                    startTime: newStart,
                    endTime: newEnd,
                    totalHours,
                    status: "PENDING",
                };

                console.log(`✅ Booking rescheduled [Memory]: ${id} - status reset to PENDING`);
            }

            // Update status if provided
            if (status) {
                db.bookings[bookingIndex].status = status;
            }

            // Update worker assignment (admin only)
            if (workerId !== undefined && userRole === "ADMIN") {
                const worker = db.workers.find(w => w.id === workerId);
                if (!worker) {
                    return NextResponse.json({ error: "Worker not found" }, { status: 404 });
                }
                db.bookings[bookingIndex].workerId = workerId;
            }

            return NextResponse.json({
                success: true,
                message: "Booking updated successfully",
            });
        }
    } catch (error) {
        console.error("Error updating booking:", error);
        return NextResponse.json(
            { error: "Failed to update booking" },
            { status: 500 }
        );
    }
}

// DELETE booking
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const usePostgres = await isDatabaseAvailable();
        const userId = (session.user as any).id;
        const userRole = (session.user as any).role;

        if (usePostgres) {
            // Verify booking exists and user has permission
            const bookings = await query<{ id: string; client_id: string }>(
                "SELECT id, client_id FROM bookings WHERE id = $1",
                [id]
            );

            if (bookings.length === 0) {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }

            const booking = bookings[0];

            // Only admin can delete, others can only cancel
            if (userRole !== "ADMIN") {
                return NextResponse.json({ error: "Only admins can delete bookings" }, { status: 403 });
            }

            await query("DELETE FROM bookings WHERE id = $1", [id]);

            return NextResponse.json({
                success: true,
                message: "Booking deleted successfully",
            });
        } else {
            // Fallback to in-memory database
            const bookingIndex = db.bookings.findIndex(b => b.id === id);
            if (bookingIndex === -1) {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }

            if (userRole !== "ADMIN") {
                return NextResponse.json({ error: "Only admins can delete bookings" }, { status: 403 });
            }

            db.bookings.splice(bookingIndex, 1);

            return NextResponse.json({
                success: true,
                message: "Booking deleted successfully",
            });
        }
    } catch (error) {
        console.error("Error deleting booking:", error);
        return NextResponse.json(
            { error: "Failed to delete booking" },
            { status: 500 }
        );
    }
}

