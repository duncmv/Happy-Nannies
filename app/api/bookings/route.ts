import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";
import { validateBooking, generateId } from "@/lib/validation";

interface BookingRow {
  id: string;
  client_id: string;
  worker_id: string | null;
  service_id: string;
  type: string;
  start_time: string;
  end_time: string;
  status: string;
  total_hours: number;
  total_days: number;
  hourly_rate: number;
  rate_type: string;
  subtotal: number;
  full_day_discount: number;
  multi_day_discount: number;
  last_minute_fee: number;
  total_amount: number;
  refund_status: string;
  booking_group_id?: string;
  child_ids?: string[] | null;
  client_latitude?: number | null;
  client_longitude?: number | null;
  service_name?: string;
  service_icon?: string;
  worker_name?: string;
  worker_phone?: string;
  worker_email?: string;
  client_name?: string;
  client_phone?: string;
  client_address?: string;
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const role = (session.user as any).role;
    const usePostgres = await isDatabaseAvailable();

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    const workerId = searchParams.get("workerId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    if (usePostgres) {
      let bookings: BookingRow[];

      if (role === "ADMIN") {
        // Build query with optional filters for admin
        let queryText = `
          SELECT 
            b.*,
            s.name as service_name,
            s.icon as service_icon,
            u.name as worker_name,
            u.phone as worker_phone,
            u.email as worker_email,
            c.name as client_name,
            c.phone as client_phone,
            c.address as client_address
          FROM bookings b
          LEFT JOIN services s ON b.service_id = s.id
          LEFT JOIN workers w ON b.worker_id = w.id
          LEFT JOIN users u ON w.user_id = u.id
          LEFT JOIN users c ON b.client_id = c.id
          WHERE 1=1
        `;
        const params: any[] = [];
        let paramIndex = 1;

        if (clientId) {
          queryText += ` AND b.client_id = $${paramIndex}`;
          params.push(clientId);
          paramIndex++;
        }

        if (workerId) {
          queryText += ` AND b.worker_id = $${paramIndex}`;
          params.push(workerId);
          paramIndex++;
        }

        if (startDate) {
          queryText += ` AND b.start_time >= $${paramIndex}`;
          params.push(startDate);
          paramIndex++;
        }

        if (endDate) {
          queryText += ` AND b.end_time <= $${paramIndex}`;
          params.push(endDate);
          paramIndex++;
        }

        queryText += ` ORDER BY b.created_at DESC`;

        bookings = await query<BookingRow>(queryText, params);
      } else if (role === "WORKER") {
        const workers = await query<{ id: string }>(
          "SELECT id FROM workers WHERE user_id = $1",
          [userId]
        );
        const workerId = workers[0]?.id;

        bookings = workerId
          ? await query<BookingRow>(`
              SELECT 
                b.*,
                s.name as service_name,
                s.icon as service_icon,
                u.name as worker_name,
                u.phone as worker_phone,
                u.email as worker_email,
                c.name as client_name,
                c.phone as client_phone,
                c.address as client_address
              FROM bookings b
              LEFT JOIN services s ON b.service_id = s.id
              LEFT JOIN workers w ON b.worker_id = w.id
              LEFT JOIN users u ON w.user_id = u.id
              LEFT JOIN users c ON b.client_id = c.id
              WHERE b.worker_id = $1
              ORDER BY b.created_at DESC
            `, [workerId])
          : [];
      } else {
        bookings = await query<BookingRow>(`
          SELECT 
            b.*,
            s.name as service_name,
            s.icon as service_icon,
            u.name as worker_name,
            u.phone as worker_phone,
            u.email as worker_email,
            c.name as client_name,
            c.phone as client_phone,
            c.address as client_address
          FROM bookings b
          LEFT JOIN services s ON b.service_id = s.id
          LEFT JOIN workers w ON b.worker_id = w.id
          LEFT JOIN users u ON w.user_id = u.id
          LEFT JOIN users c ON b.client_id = c.id
          WHERE b.client_id = $1
          ORDER BY b.created_at DESC
        `, [userId]);
      }

      // Transform to camelCase for frontend
      const transformedBookings = await Promise.all(bookings.map(async (b) => {
        // Fetch child details if childIds exist
        let children: any[] = [];
        if (b.child_ids && b.child_ids.length > 0) {
          try {
            const childPromises = b.child_ids.map(async (childId: string) => {
              const childRes = await query<any>(
                "SELECT id, name, date_of_birth, gender FROM children WHERE id = $1",
                [childId]
              );
              return childRes[0] || null;
            });
            const childResults = await Promise.all(childPromises);
            children = childResults.filter(c => c !== null).map(c => ({
              id: c.id,
              name: c.name,
              dateOfBirth: c.date_of_birth,
              gender: c.gender,
            }));
          } catch (error) {
            console.error("Error fetching children:", error);
          }
        }

        // Fetch house rules and emergency contacts for workers
        let houseRules: any = null;
        let emergencyContacts: any[] = [];
        if (role === "WORKER" && b.client_id) {
          try {
            const [rulesRes, contactsRes] = await Promise.all([
              query<any>("SELECT rules, food_preferences, routines, reminders, wifi_password FROM house_rules WHERE user_id = $1", [b.client_id]),
              query<any>("SELECT name, relationship, phone, email, is_doctor, is_primary_emergency FROM emergency_contacts WHERE user_id = $1", [b.client_id]),
            ]);
            if (rulesRes.length > 0) {
              houseRules = {
                rules: rulesRes[0].rules,
                foodPreferences: rulesRes[0].food_preferences,
                routines: rulesRes[0].routines,
                reminders: rulesRes[0].reminders,
                wifiPassword: rulesRes[0].wifi_password,
              };
            }
            emergencyContacts = contactsRes.map(c => ({
              name: c.name,
              relationship: c.relationship,
              phone: c.phone,
              email: c.email,
              isDoctor: c.is_doctor,
              isPrimaryEmergency: c.is_primary_emergency,
            }));
          } catch (error) {
            console.error("Error fetching house rules/contacts:", error);
          }
        }

        return {
          id: b.id,
          clientId: b.client_id,
          workerId: b.worker_id,
          serviceId: b.service_id,
          type: b.type,
          startTime: b.start_time,
          endTime: b.end_time,
          status: b.status,
          totalHours: b.total_hours,
          totalDays: b.total_days,
          hourlyRate: b.hourly_rate,
          rateType: b.rate_type,
          subtotal: b.subtotal,
          fullDayDiscount: b.full_day_discount,
          multiDayDiscount: b.multi_day_discount,
          lastMinuteFee: b.last_minute_fee,
          totalAmount: b.total_amount,
          refundStatus: b.refund_status,
          bookingGroupId: (b as any).booking_group_id || undefined,
          childIds: b.child_ids || [],
          children: children,
          clientLatitude: b.client_latitude,
          clientLongitude: b.client_longitude,
          clientAddress: b.client_address,
          actualStartTime: (b as any).actual_start_time || undefined,
          actualEndTime: (b as any).actual_end_time || undefined,
          service: b.service_name ? {
            id: b.service_id,
            name: b.service_name,
            icon: b.service_icon,
          } : null,
          worker: b.worker_name ? {
            id: b.worker_id,
            name: b.worker_name,
            phone: b.worker_phone,
            email: b.worker_email,
          } : null,
          client: b.client_name ? {
            id: b.client_id,
            name: b.client_name,
            phone: b.client_phone,
          } : null,
          clientName: b.client_name || undefined,
          houseRules: houseRules,
          emergencyContacts: emergencyContacts,
        };
      }));

      return NextResponse.json({ bookings: transformedBookings });
    } else {
      // Fallback to in-memory database
      let bookings;
      if (role === "ADMIN") {
        bookings = db.bookings;
      } else if (role === "WORKER") {
        const worker = db.workers.find(w => w.userId === userId);
        bookings = db.bookings.filter(b => b.workerId === worker?.id);
      } else {
        bookings = db.bookings.filter(b => b.clientId === userId);
      }

      // Enrich with service, worker, and client data
      const enrichedBookings = bookings.map(booking => {
        const service = db.services.find(s => s.id === booking.serviceId);
        const worker = booking.workerId ? db.workers.find(w => w.id === booking.workerId) : null;
        const workerUser = worker ? db.users.find(u => u.id === worker.userId) : null;
        const clientUser = db.users.find(u => u.id === booking.clientId);

        return {
          ...booking,
          service: service ? { id: service.id, name: service.name, icon: service.icon } : null,
          worker: workerUser ? { id: worker!.id, name: workerUser.name } : null,
          client: clientUser ? { id: clientUser.id, name: clientUser.name } : null,
          clientName: clientUser?.name,
        };
      });

      return NextResponse.json({ bookings: enrichedBookings });
    }
  } catch (error) {
    console.error("Error fetching bookings:", error);
    return NextResponse.json(
      { error: "Failed to fetch bookings" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      serviceId,
      workerId,
      startTime,
      endTime,
      totalDays = 1,
      rateType = "standard",
      hourlyRate,
      subtotal,
      fullDayDiscount = 0,
      multiDayDiscount = 0,
      lastMinuteFee = 0,
      totalAmount,
      latitude,
      longitude,
      locationName,
      locationAddress,
      locationCity,
      locationDistrict,
      childIds,
      childCount = 0,
      bookingGroupId,
    } = body;

    // Server-side validation
    const validation = validateBooking({ serviceId, startTime, endTime, totalDays });
    if (!validation.valid) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.errors },
        { status: 400 }
      );
    }

    const userId = (session.user as any).id;
    const bookingId = generateId("bkg");
    const start = new Date(startTime);
    const end = new Date(endTime);
    const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);

    // Check if booking is last-minute (within 30 minutes instead of 3 hours)
    const now = new Date();
    const timeUntilStart = start.getTime() - now.getTime();
    const isLastMinute = timeUntilStart < 30 * 60 * 1000; // 30 minutes

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Check service exists in PostgreSQL
      const services = await query<{ id: string; type: string; available: boolean }>(
        "SELECT id, type, available FROM services WHERE id = $1",
        [serviceId]
      );

      if (services.length === 0) {
        return NextResponse.json({ error: "Service not found" }, { status: 404 });
      }

      if (!services[0].available) {
        return NextResponse.json({ error: "Service not yet available" }, { status: 400 });
      }

      const service = services[0];

      // Calculate completion deadline (end_time + 30 minutes)
      const completionDeadline = new Date(end.getTime() + 30 * 60 * 1000);

      // Insert booking into PostgreSQL
      await query(`
        INSERT INTO bookings (
          id, client_id, worker_id, service_id, type, start_time, end_time,
          status, total_hours, total_days, hourly_rate, rate_type,
          subtotal, full_day_discount, multi_day_discount, last_minute_fee,
          total_amount, refund_status, client_latitude, client_longitude,
          child_ids, child_count, completion_deadline, booking_group_id, created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          'PENDING', $8, $9, $10, $11,
          $12, $13, $14, $15,
          $16, 'NONE', $17, $18,
          $19, $20, $21, $22, NOW()
        )
      `, [
        bookingId,
        userId,
        workerId || null,
        serviceId,
        service.type,
        start.toISOString(),
        end.toISOString(),
        hours,
        totalDays,
        hourlyRate,
        rateType,
        subtotal,
        fullDayDiscount,
        multiDayDiscount,
        isLastMinute ? (lastMinuteFee || 10000) : 0,
        totalAmount,
        latitude || null,
        longitude || null,
        childIds && childIds.length > 0 ? childIds : null,
        childCount || 0,
        completionDeadline.toISOString(),
        bookingGroupId || null,
      ]);

      console.log(`✅ Booking created [PostgreSQL]: ${bookingId}`);
    } else {
      // Fallback to in-memory database
      const service = db.services.find(s => s.id === serviceId);
      if (!service) {
        return NextResponse.json({ error: "Service not found" }, { status: 404 });
      }

      if (!service.available) {
        return NextResponse.json({ error: "Service not yet available" }, { status: 400 });
      }

      const completionDeadline = new Date(end.getTime() + 30 * 60 * 1000);

      const booking = {
        id: bookingId,
        clientId: userId,
        workerId: workerId || undefined,
        serviceId,
        type: service.type,
        startTime: start,
        endTime: end,
        status: "PENDING" as const,
        totalHours: hours,
        totalDays,
        hourlyRate,
        rateType: rateType as "standard" | "night" | "last-minute",
        subtotal,
        fullDayDiscount,
        multiDayDiscount,
        lastMinuteFee: isLastMinute ? (lastMinuteFee || 10000) : 0,
        totalAmount,
        refundStatus: "NONE" as const,
        clientLatitude: latitude,
        clientLongitude: longitude,
        childIds: childIds && childIds.length > 0 ? childIds : undefined,
        childCount: childCount || 0,
        completionDeadline,
        bookingGroupId: bookingGroupId || undefined,
        createdAt: new Date(),
      };

      db.bookings.push(booking);
      console.log(`✅ Booking created [Memory]: ${bookingId}`);
    }

    return NextResponse.json({
      booking: {
        id: bookingId,
        clientId: userId,
        serviceId,
        status: "PENDING",
        totalAmount,
      },
      message: "Booking created successfully",
    });
  } catch (error) {
    console.error("Error creating booking:", error);
    return NextResponse.json(
      { error: "Failed to create booking" },
      { status: 500 }
    );
  }
}
