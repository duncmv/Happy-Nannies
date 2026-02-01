import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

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
    const userId = (session.user as any).id;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const children = await query(
        `SELECT * FROM children WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );

      if (children.length === 0) {
        return NextResponse.json({ error: "Child not found" }, { status: 404 });
      }

      const child = children[0];
      
      // Parse JSON fields and map to camelCase
      const mappedChild = {
        id: child.id,
        name: child.name,
        dateOfBirth: child.date_of_birth || null,
        gender: child.gender || null,
        nickname: child.nickname || null,
        allergies: child.allergies || null,
        medicalConditions: child.medical_conditions || null,
        favoriteFoods: child.favorite_foods || null,
        leastFavoriteFoods: child.least_favorite_foods || null,
        favoriteActivities: child.favorite_activities || null,
        eatingHabits: child.eating_habits ? (typeof child.eating_habits === 'string' 
          ? JSON.parse(child.eating_habits) 
          : child.eating_habits) : null,
        sleepingHabits: child.sleeping_habits ? (typeof child.sleeping_habits === 'string'
          ? JSON.parse(child.sleeping_habits)
          : child.sleeping_habits) : null,
        daycareHistory: child.daycare_history ? (typeof child.daycare_history === 'string'
          ? JSON.parse(child.daycare_history)
          : child.daycare_history) : null,
        notes: child.notes || null,
      };

      return NextResponse.json({ child: mappedChild });
    } else {
      const child = db.children.find(
        c => c.id === id && c.userId === userId
      );
      if (!child) {
        return NextResponse.json({ error: "Child not found" }, { status: 404 });
      }
      return NextResponse.json({ child });
    }
  } catch (error) {
    console.error("Error fetching child:", error);
    return NextResponse.json(
      { error: "Failed to fetch child" },
      { status: 500 }
    );
  }
}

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
      // Verify child belongs to user
      const existing = await query(
        `SELECT id FROM children WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );

      if (existing.length === 0) {
        return NextResponse.json({ error: "Child not found" }, { status: 404 });
      }

      // Build update query dynamically
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      const fields = {
        name: body.name,
        date_of_birth: body.dateOfBirth,
        gender: body.gender,
        height: body.height,
        weight: body.weight,
        nickname: body.nickname,
        allergies: body.allergies,
        medical_conditions: body.medicalConditions,
        medicare_number: body.medicareNumber,
        favorite_foods: body.favoriteFoods,
        least_favorite_foods: body.leastFavoriteFoods,
        favorite_activities: body.favoriteActivities,
        eating_habits: body.eatingHabits ? JSON.stringify(body.eatingHabits) : null,
        sleeping_habits: body.sleepingHabits ? JSON.stringify(body.sleepingHabits) : null,
        daycare_history: body.daycareHistory ? JSON.stringify(body.daycareHistory) : null,
        notes: body.notes,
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
        `UPDATE children SET ${updates.join(", ")} WHERE id = $${paramIndex} AND user_id = $${paramIndex + 1}`,
        values
      );

      return NextResponse.json({
        success: true,
        message: "Child updated successfully",
      });
    } else {
      const childIndex = db.children.findIndex(
        c => c.id === id && c.userId === userId
      );

      if (childIndex === -1) {
        return NextResponse.json({ error: "Child not found" }, { status: 404 });
      }

      db.children[childIndex] = {
        ...db.children[childIndex],
        ...(body.name && { name: body.name }),
        ...(body.dateOfBirth && { dateOfBirth: new Date(body.dateOfBirth) }),
        ...(body.gender !== undefined && { gender: body.gender }),
        ...(body.height !== undefined && { height: body.height }),
        ...(body.weight !== undefined && { weight: body.weight }),
        ...(body.nickname !== undefined && { nickname: body.nickname }),
        ...(body.allergies !== undefined && { allergies: body.allergies }),
        ...(body.medicalConditions !== undefined && { medicalConditions: body.medicalConditions }),
        ...(body.medicareNumber !== undefined && { medicareNumber: body.medicareNumber }),
        ...(body.favoriteFoods !== undefined && { favoriteFoods: body.favoriteFoods }),
        ...(body.leastFavoriteFoods !== undefined && { leastFavoriteFoods: body.leastFavoriteFoods }),
        ...(body.favoriteActivities !== undefined && { favoriteActivities: body.favoriteActivities }),
        ...(body.eatingHabits !== undefined && { eatingHabits: body.eatingHabits }),
        ...(body.sleepingHabits !== undefined && { sleepingHabits: body.sleepingHabits }),
        ...(body.daycareHistory !== undefined && { daycareHistory: body.daycareHistory }),
        ...(body.notes !== undefined && { notes: body.notes }),
      };

      return NextResponse.json({
        success: true,
        message: "Child updated successfully",
      });
    }
  } catch (error) {
    console.error("Error updating child:", error);
    return NextResponse.json(
      { error: "Failed to update child" },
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
        `DELETE FROM children WHERE id = $1 AND user_id = $2 RETURNING id`,
        [id, userId]
      );

      if (result.length === 0) {
        return NextResponse.json({ error: "Child not found" }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        message: "Child deleted successfully",
      });
    } else {
      const childIndex = db.children.findIndex(
        c => c.id === id && c.userId === userId
      );

      if (childIndex === -1) {
        return NextResponse.json({ error: "Child not found" }, { status: 404 });
      }

      db.children.splice(childIndex, 1);
      return NextResponse.json({
        success: true,
        message: "Child deleted successfully",
      });
    }
  } catch (error) {
    console.error("Error deleting child:", error);
    return NextResponse.json(
      { error: "Failed to delete child" },
      { status: 500 }
    );
  }
}

