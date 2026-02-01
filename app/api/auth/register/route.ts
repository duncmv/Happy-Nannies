import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";
import { validateRegistration, sanitizeString, generateId } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, name, role = "PARENT", phone } = body;

    // Server-side validation
    const validation = validateRegistration({ email, password, name, role, phone });

    if (!validation.valid) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.errors },
        { status: 400 }
      );
    }

    // Sanitize inputs
    const sanitizedEmail = email.toLowerCase().trim();
    const sanitizedName = sanitizeString(name);
    const sanitizedPhone = phone ? phone.replace(/\s/g, "") : null;

    // Check if PostgreSQL is available
    const usePostgres = await isDatabaseAvailable();

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = generateId("usr");

    if (usePostgres) {
      // Check if user already exists in PostgreSQL
      const existingUsers = await query<{ id: string }>(
        "SELECT id FROM users WHERE email = $1",
        [sanitizedEmail]
      );

      if (existingUsers.length > 0) {
        return NextResponse.json(
          { error: "A user with this email already exists" },
          { status: 409 }
        );
      }

      // Insert user into PostgreSQL
      await query(
        `INSERT INTO users (id, email, name, password, role, phone, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
        [userId, sanitizedEmail, sanitizedName, hashedPassword, role, sanitizedPhone]
      );

      // If registering as a worker, create worker profile
      if (role === "WORKER") {
        const workerId = generateId("wrk");
        await query(
          `INSERT INTO workers (id, user_id, hourly_rate, screening_status, training_status, has_uniform, verified, created_at)
           VALUES ($1, $2, 15000, 'PENDING', 'NOT_STARTED', false, false, NOW())`,
          [workerId, userId]
        );
      }

      console.log(`✅ User registered [PostgreSQL]: ${sanitizedEmail} (${role})`);
    } else {
      // Fallback to in-memory database
      const existingUser = db.users.find(u => u.email === sanitizedEmail);
      if (existingUser) {
        return NextResponse.json(
          { error: "A user with this email already exists" },
          { status: 409 }
        );
      }

      // Add to in-memory database
      db.users.push({
        id: userId,
        email: sanitizedEmail,
        name: sanitizedName,
        password: hashedPassword,
        role: role as "PARENT" | "WORKER" | "ADMIN",
        phone: sanitizedPhone || undefined,
        createdAt: new Date(),
      });

      // If registering as a worker, create worker profile
      if (role === "WORKER") {
        const workerId = generateId("wrk");
        db.workers.push({
          id: workerId,
          userId: userId,
          hourlyRate: 15000,
          screeningStatus: "PENDING",
          trainingStatus: "NOT_STARTED",
          hasUniform: false,
          verified: false,
          createdAt: new Date(),
        });
      }

      console.log(`✅ User registered [Memory]: ${sanitizedEmail} (${role})`);
    }

    return NextResponse.json({
      message: "User registered successfully",
      user: {
        id: userId,
        email: sanitizedEmail,
        name: sanitizedName,
        role,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);

    // Check for database connection errors
    if ((error as any).code === "ECONNREFUSED") {
      return NextResponse.json(
        { error: "Database connection failed. Please try again later." },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
