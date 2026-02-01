import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";
import { generateId } from "@/lib/validation";

// GET - List payroll entries with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can access payroll data" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const workerId = searchParams.get("workerId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      let queryText = `
        SELECT 
          p.*,
          w.user_id,
          u.name as worker_name,
          u.email as worker_email
        FROM payroll_entries p
        JOIN workers w ON p.worker_id = w.id
        JOIN users u ON w.user_id = u.id
        WHERE 1=1
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (workerId) {
        queryText += ` AND p.worker_id = $${paramIndex}`;
        params.push(workerId);
        paramIndex++;
      }

      if (startDate) {
        queryText += ` AND p.payment_date >= $${paramIndex}`;
        params.push(startDate);
        paramIndex++;
      }

      if (endDate) {
        queryText += ` AND p.payment_date <= $${paramIndex}`;
        params.push(endDate);
        paramIndex++;
      }

      queryText += ` ORDER BY p.payment_date DESC`;

      const entries = await query(queryText, params);

      // Calculate worker earnings from bookings (use subtotal or total_hours * hourly_rate)
      // For period filtering, we'll calculate all earnings and filter on frontend if needed
      const earningsQuery = `
        SELECT 
          w.id as worker_id,
          COALESCE(SUM(
            CASE 
              WHEN b.subtotal IS NOT NULL AND b.subtotal > 0 THEN b.subtotal
              ELSE b.total_hours * b.hourly_rate
            END
          ), 0) as total_earnings
        FROM workers w
        LEFT JOIN bookings b ON b.worker_id = w.id AND b.status = 'COMPLETED'
        ${workerId ? "WHERE w.id = $1" : ""}
        GROUP BY w.id
      `;
      const earnings = await query(earningsQuery, workerId ? [workerId] : []);

      // Calculate total paid per worker
      const paidQuery = `
        SELECT 
          worker_id,
          COALESCE(SUM(amount), 0) as total_paid
        FROM payroll_entries
        ${workerId ? "WHERE worker_id = $1" : ""}
        GROUP BY worker_id
      `;
      const paid = await query(paidQuery, workerId ? [workerId] : []);

      return NextResponse.json({
        entries: entries.map((e: any) => ({
          id: e.id,
          workerId: e.worker_id,
          workerName: e.worker_name,
          workerEmail: e.worker_email,
          amount: e.amount,
          paymentDate: e.payment_date,
          paymentMethod: e.payment_method,
          notes: e.notes,
          createdAt: e.created_at,
        })),
        earnings: earnings.reduce((acc: any, e: any) => {
          acc[e.worker_id] = Number(e.total_earnings) || 0;
          return acc;
        }, {}),
        paid: paid.reduce((acc: any, p: any) => {
          acc[p.worker_id] = Number(p.total_paid) || 0;
          return acc;
        }, {}),
      });
    } else {
      // Fallback to in-memory database
      let entries = db.payrollEntries || [];
      if (workerId) {
        entries = entries.filter(e => e.workerId === workerId);
      }
      if (startDate) {
        entries = entries.filter(e => new Date(e.paymentDate) >= new Date(startDate));
      }
      if (endDate) {
        entries = entries.filter(e => new Date(e.paymentDate) <= new Date(endDate));
      }

      // Calculate earnings from bookings
      const earnings: Record<string, number> = {};
      const paid: Record<string, number> = {};

      db.workers.forEach(worker => {
        if (workerId && worker.id !== workerId) return;
        const workerBookings = db.bookings.filter(
          b => b.workerId === worker.id && b.status === "COMPLETED"
        );
        earnings[worker.id] = workerBookings.reduce(
          (sum, b) => sum + (b.totalHours * (b.hourlyRate || 0)),
          0
        );
        const workerPayments = entries.filter(e => e.workerId === worker.id);
        paid[worker.id] = workerPayments.reduce((sum, p) => sum + p.amount, 0);
      });

      return NextResponse.json({
        entries: entries.map(e => ({
          ...e,
          workerName: db.users.find(u => u.id === db.workers.find(w => w.id === e.workerId)?.userId)?.name || "Unknown",
        })),
        earnings,
        paid,
      });
    }
  } catch (error) {
    console.error("Error fetching payroll entries:", error);
    return NextResponse.json(
      { error: "Failed to fetch payroll entries" },
      { status: 500 }
    );
  }
}

// POST - Record a new payroll payment (admin only)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can record payroll payments" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { workerId, amount, paymentDate, paymentMethod, notes } = body;

    if (!workerId || !amount || !paymentDate || !paymentMethod) {
      return NextResponse.json(
        { error: "Missing required fields: workerId, amount, paymentDate, paymentMethod" },
        { status: 400 }
      );
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than 0" },
        { status: 400 }
      );
    }

    const entryId = generateId("pay");
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify worker exists
      const workers = await query<{ id: string }>(
        "SELECT id FROM workers WHERE id = $1",
        [workerId]
      );

      if (workers.length === 0) {
        return NextResponse.json({ error: "Worker not found" }, { status: 404 });
      }

      await query(
        `INSERT INTO payroll_entries (id, worker_id, amount, payment_date, payment_method, notes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
        [entryId, workerId, amount, paymentDate, paymentMethod, notes || null]
      );

      return NextResponse.json({
        success: true,
        entry: { id: entryId },
        message: "Payroll payment recorded successfully",
      });
    } else {
      // Fallback to in-memory database
      if (!db.payrollEntries) {
        db.payrollEntries = [];
      }

      const entry = {
        id: entryId,
        workerId,
        amount,
        paymentDate: new Date(paymentDate),
        paymentMethod,
        notes: notes || undefined,
        createdAt: new Date(),
      };

      db.payrollEntries.push(entry);

      return NextResponse.json({
        success: true,
        entry,
        message: "Payroll payment recorded successfully",
      });
    }
  } catch (error) {
    console.error("Error recording payroll payment:", error);
    return NextResponse.json(
      { error: "Failed to record payroll payment" },
      { status: 500 }
    );
  }
}

