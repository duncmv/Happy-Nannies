import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";
import { generateId } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const role = (session.user as any).role;
    const { searchParams } = new URL(request.url);
    const targetUserId = searchParams.get("userId"); // For admin to fetch emergency contacts for a specific user

    // Admin can fetch emergency contacts for any user, others can only fetch their own
    const finalUserId = role === "ADMIN" && targetUserId ? targetUserId : userId;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const contacts = await query(
        `SELECT * FROM emergency_contacts WHERE user_id = $1 ORDER BY is_primary_emergency DESC, created_at DESC`,
        [finalUserId]
      );

      return NextResponse.json({ contacts });
    } else {
      const contacts = db.emergencyContacts.filter(c => c.userId === finalUserId);
      return NextResponse.json({ contacts });
    }
  } catch (error) {
    console.error("Error fetching emergency contacts:", error);
    return NextResponse.json(
      { error: "Failed to fetch emergency contacts" },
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

    const userId = (session.user as any).id;
    const body = await request.json();
    const {
      childId,
      name,
      relationship,
      phone,
      email,
      isDoctor,
      isPrimaryEmergency,
    } = body;

    if (!name || !phone) {
      return NextResponse.json(
        { error: "Name and phone are required" },
        { status: 400 }
      );
    }

    const contactId = generateId("emc");
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // If setting as primary, unset other primary contacts
      if (isPrimaryEmergency) {
        await query(
          `UPDATE emergency_contacts SET is_primary_emergency = FALSE WHERE user_id = $1`,
          [userId]
        );
      }

      await query(
        `INSERT INTO emergency_contacts (
          id, user_id, child_id, name, relationship, phone, email,
          is_doctor, is_primary_emergency, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
        [
          contactId,
          userId,
          childId || null,
          name,
          relationship || null,
          phone,
          email || null,
          isDoctor || false,
          isPrimaryEmergency || false,
        ]
      );

      return NextResponse.json({
        contact: { id: contactId, name },
        message: "Emergency contact added successfully",
      });
    } else {
      // If setting as primary, unset other primary contacts
      if (isPrimaryEmergency) {
        db.emergencyContacts.forEach(c => {
          if (c.userId === userId) {
            c.isPrimaryEmergency = false;
          }
        });
      }

      const contact = {
        id: contactId,
        userId,
        childId,
        name,
        relationship,
        phone,
        email,
        isDoctor: isDoctor || false,
        isPrimaryEmergency: isPrimaryEmergency || false,
        createdAt: new Date(),
      };

      db.emergencyContacts.push(contact);
      return NextResponse.json({
        contact,
        message: "Emergency contact added successfully",
      });
    }
  } catch (error) {
    console.error("Error creating emergency contact:", error);
    return NextResponse.json(
      { error: "Failed to create emergency contact" },
      { status: 500 }
    );
  }
}

