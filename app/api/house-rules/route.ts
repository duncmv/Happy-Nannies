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
    const targetUserId = searchParams.get("userId"); // For admin to fetch house rules for a specific user

    // Admin can fetch house rules for any user, others can only fetch their own
    const finalUserId = role === "ADMIN" && targetUserId ? targetUserId : userId;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const rules = await query(
        `SELECT * FROM house_rules WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
        [finalUserId]
      );

      if (rules.length === 0) {
        return NextResponse.json({ houseRules: null });
      }

      const houseRules = rules[0];
      // Parse JSON fields
      if (houseRules.rules) {
        houseRules.rules = typeof houseRules.rules === 'string'
          ? JSON.parse(houseRules.rules)
          : houseRules.rules;
      }
      if (houseRules.food_preferences) {
        houseRules.food_preferences = typeof houseRules.food_preferences === 'string'
          ? JSON.parse(houseRules.food_preferences)
          : houseRules.food_preferences;
      }
      if (houseRules.routines) {
        houseRules.routines = typeof houseRules.routines === 'string'
          ? JSON.parse(houseRules.routines)
          : houseRules.routines;
      }
      if (houseRules.reminders) {
        houseRules.reminders = typeof houseRules.reminders === 'string'
          ? JSON.parse(houseRules.reminders)
          : houseRules.reminders;
      }

      return NextResponse.json({ houseRules });
    } else {
      const houseRules = db.houseRules.find(r => r.userId === finalUserId);
      return NextResponse.json({ houseRules: houseRules || null });
    }
  } catch (error) {
    console.error("Error fetching house rules:", error);
    return NextResponse.json(
      { error: "Failed to fetch house rules" },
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
    const { rules, foodPreferences, routines, reminders, wifiPassword } = body;

    const rulesId = generateId("hrl");
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Check if house rules already exist for this user
      const existing = await query(
        `SELECT id FROM house_rules WHERE user_id = $1`,
        [userId]
      );

      if (existing.length > 0) {
        // Update existing
        await query(
          `UPDATE house_rules SET
            rules = $1,
            food_preferences = $2,
            routines = $3,
            reminders = $4,
            wifi_password = $5,
            updated_at = NOW()
          WHERE user_id = $6`,
          [
            rules ? JSON.stringify(rules) : null,
            foodPreferences ? JSON.stringify(foodPreferences) : null,
            routines ? JSON.stringify(routines) : null,
            reminders ? JSON.stringify(reminders) : null,
            wifiPassword || null,
            userId,
          ]
        );

        return NextResponse.json({
          success: true,
          message: "House rules updated successfully",
        });
      } else {
        // Create new
        await query(
          `INSERT INTO house_rules (
            id, user_id, rules, food_preferences, routines, reminders, wifi_password, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
          [
            rulesId,
            userId,
            rules ? JSON.stringify(rules) : null,
            foodPreferences ? JSON.stringify(foodPreferences) : null,
            routines ? JSON.stringify(routines) : null,
            reminders ? JSON.stringify(reminders) : null,
            wifiPassword || null,
          ]
        );

        return NextResponse.json({
          houseRules: { id: rulesId },
          message: "House rules created successfully",
        });
      }
    } else {
      const existingIndex = db.houseRules.findIndex(r => r.userId === userId);

      const houseRules = {
        id: rulesId,
        userId,
        rules,
        foodPreferences,
        routines,
        reminders,
        wifiPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      if (existingIndex !== -1) {
        db.houseRules[existingIndex] = houseRules;
        return NextResponse.json({
          success: true,
          message: "House rules updated successfully",
        });
      } else {
        db.houseRules.push(houseRules);
        return NextResponse.json({
          houseRules,
          message: "House rules created successfully",
        });
      }
    }
  } catch (error) {
    console.error("Error creating/updating house rules:", error);
    return NextResponse.json(
      { error: "Failed to save house rules" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const body = await request.json();
    const { rules, foodPreferences, routines, reminders, wifiPassword } = body;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const existing = await query(
        `SELECT id FROM house_rules WHERE user_id = $1`,
        [userId]
      );

      if (existing.length === 0) {
        return NextResponse.json(
          { error: "House rules not found. Use POST to create." },
          { status: 404 }
        );
      }

      // Build update query
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (rules !== undefined) {
        updates.push(`rules = $${paramIndex}`);
        values.push(rules ? JSON.stringify(rules) : null);
        paramIndex++;
      }
      if (foodPreferences !== undefined) {
        updates.push(`food_preferences = $${paramIndex}`);
        values.push(foodPreferences ? JSON.stringify(foodPreferences) : null);
        paramIndex++;
      }
      if (routines !== undefined) {
        updates.push(`routines = $${paramIndex}`);
        values.push(routines ? JSON.stringify(routines) : null);
        paramIndex++;
      }
      if (reminders !== undefined) {
        updates.push(`reminders = $${paramIndex}`);
        values.push(reminders ? JSON.stringify(reminders) : null);
        paramIndex++;
      }
      if (wifiPassword !== undefined) {
        updates.push(`wifi_password = $${paramIndex}`);
        values.push(wifiPassword || null);
        paramIndex++;
      }

      if (updates.length === 0) {
        return NextResponse.json({ error: "No fields to update" }, { status: 400 });
      }

      updates.push(`updated_at = NOW()`);
      values.push(userId);

      await query(
        `UPDATE house_rules SET ${updates.join(", ")} WHERE user_id = $${paramIndex}`,
        values
      );

      return NextResponse.json({
        success: true,
        message: "House rules updated successfully",
      });
    } else {
      const existingIndex = db.houseRules.findIndex(r => r.userId === userId);

      if (existingIndex === -1) {
        return NextResponse.json(
          { error: "House rules not found. Use POST to create." },
          { status: 404 }
        );
      }

      db.houseRules[existingIndex] = {
        ...db.houseRules[existingIndex],
        ...(rules !== undefined && { rules }),
        ...(foodPreferences !== undefined && { foodPreferences }),
        ...(routines !== undefined && { routines }),
        ...(reminders !== undefined && { reminders }),
        ...(wifiPassword !== undefined && { wifiPassword }),
        updatedAt: new Date(),
      };

      return NextResponse.json({
        success: true,
        message: "House rules updated successfully",
      });
    }
  } catch (error) {
    console.error("Error updating house rules:", error);
    return NextResponse.json(
      { error: "Failed to update house rules" },
      { status: 500 }
    );
  }
}

