import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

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
    const userId = (session.user as any).id;
    const body = await request.json();
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify contact belongs to user
      const existing = await query(
        `SELECT id FROM emergency_contacts WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );

      if (existing.length === 0) {
        return NextResponse.json({ error: "Contact not found" }, { status: 404 });
      }

      // If setting as primary, unset other primary contacts
      if (body.isPrimaryEmergency) {
        await query(
          `UPDATE emergency_contacts SET is_primary_emergency = FALSE WHERE user_id = $1 AND id != $2`,
          [userId, id]
        );
      }

      // Build update query
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      const fields = {
        name: body.name,
        relationship: body.relationship,
        phone: body.phone,
        email: body.email,
        is_doctor: body.isDoctor,
        is_primary_emergency: body.isPrimaryEmergency,
        child_id: body.childId,
      };

      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined) {
          updates.push(`${key} = $${paramIndex}`);
          values.push(value);
          paramIndex++;
        }
      }

      if (updates.length === 0) {
        return NextResponse.json({ error: "No fields to update" }, { status: 400 });
      }

      values.push(id, userId);
      await query(
        `UPDATE emergency_contacts SET ${updates.join(", ")} WHERE id = $${paramIndex} AND user_id = $${paramIndex + 1}`,
        values
      );

      return NextResponse.json({
        success: true,
        message: "Emergency contact updated successfully",
      });
    } else {
      const contactIndex = db.emergencyContacts.findIndex(
        c => c.id === id && c.userId === userId
      );

      if (contactIndex === -1) {
        return NextResponse.json({ error: "Contact not found" }, { status: 404 });
      }

      // If setting as primary, unset other primary contacts
      if (body.isPrimaryEmergency) {
        db.emergencyContacts.forEach(c => {
          if (c.userId === userId && c.id !== id) {
            c.isPrimaryEmergency = false;
          }
        });
      }

      db.emergencyContacts[contactIndex] = {
        ...db.emergencyContacts[contactIndex],
        ...(body.name && { name: body.name }),
        ...(body.relationship !== undefined && { relationship: body.relationship }),
        ...(body.phone && { phone: body.phone }),
        ...(body.email !== undefined && { email: body.email }),
        ...(body.isDoctor !== undefined && { isDoctor: body.isDoctor }),
        ...(body.isPrimaryEmergency !== undefined && { isPrimaryEmergency: body.isPrimaryEmergency }),
        ...(body.childId !== undefined && { childId: body.childId }),
      };

      return NextResponse.json({
        success: true,
        message: "Emergency contact updated successfully",
      });
    }
  } catch (error) {
    console.error("Error updating emergency contact:", error);
    return NextResponse.json(
      { error: "Failed to update emergency contact" },
      { status: 500 }
    );
  }
}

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
    const userId = (session.user as any).id;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const result = await query(
        `DELETE FROM emergency_contacts WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, userId]
      );

      if (result.length === 0) {
        return NextResponse.json({ error: "Contact not found" }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        message: "Emergency contact deleted successfully",
      });
    } else {
      const contactIndex = db.emergencyContacts.findIndex(
        c => c.id === id && c.userId === userId
      );

      if (contactIndex === -1) {
        return NextResponse.json({ error: "Contact not found" }, { status: 404 });
      }

      db.emergencyContacts.splice(contactIndex, 1);
      return NextResponse.json({
        success: true,
        message: "Emergency contact deleted successfully",
      });
    }
  } catch (error) {
    console.error("Error deleting emergency contact:", error);
    return NextResponse.json(
      { error: "Failed to delete emergency contact" },
      { status: 500 }
    );
  }
}

