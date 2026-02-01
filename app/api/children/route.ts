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
    const targetUserId = searchParams.get("userId"); // For admin to fetch children for a specific user

    // Admin can fetch children for any user, others can only fetch their own
    const finalUserId = role === "ADMIN" && targetUserId ? targetUserId : userId;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const children = await query(
        `SELECT * FROM children WHERE user_id = $1 ORDER BY created_at DESC`,
        [finalUserId]
      );

      // Map database fields (snake_case) to frontend fields (camelCase)
      const mappedChildren = children.map((child: any) => ({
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
      }));

      return NextResponse.json({ children: mappedChildren });
    } else {
      const children = db.children.filter(c => c.userId === finalUserId);
      return NextResponse.json({ children });
    }
  } catch (error) {
    console.error("Error fetching children:", error);
    return NextResponse.json(
      { error: "Failed to fetch children" },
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
      name,
      dateOfBirth,
      gender,
      height,
      weight,
      nickname,
      allergies,
      medicalConditions,
      medicareNumber,
      favoriteFoods,
      leastFavoriteFoods,
      favoriteActivities,
      eatingHabits,
      sleepingHabits,
      daycareHistory,
      notes,
    } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Child name is required" },
        { status: 400 }
      );
    }

    const childId = generateId("chd");
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      await query(
        `INSERT INTO children (
          id, user_id, name, date_of_birth, gender, height, weight, nickname,
          allergies, medical_conditions, medicare_number, favorite_foods,
          least_favorite_foods, favorite_activities, eating_habits,
          sleeping_habits, daycare_history, notes, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, NOW())`,
        [
          childId,
          userId,
          name,
          dateOfBirth || null,
          gender || null,
          height || null,
          weight || null,
          nickname || null,
          allergies || null,
          medicalConditions || null,
          medicareNumber || null,
          favoriteFoods || null,
          leastFavoriteFoods || null,
          favoriteActivities || null,
          eatingHabits ? JSON.stringify(eatingHabits) : null,
          sleepingHabits ? JSON.stringify(sleepingHabits) : null,
          daycareHistory ? JSON.stringify(daycareHistory) : null,
          notes || null,
        ]
      );

      return NextResponse.json({
        child: { id: childId, name },
        message: "Child added successfully",
      });
    } else {
      const child = {
        id: childId,
        userId,
        name,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
        gender,
        height,
        weight,
        nickname,
        allergies,
        medicalConditions,
        medicareNumber,
        favoriteFoods,
        leastFavoriteFoods,
        favoriteActivities,
        eatingHabits,
        sleepingHabits,
        daycareHistory,
        notes,
        createdAt: new Date(),
      };

      db.children.push(child);
      return NextResponse.json({
        child,
        message: "Child added successfully",
      });
    }
  } catch (error) {
    console.error("Error creating child:", error);
    return NextResponse.json(
      { error: "Failed to create child" },
      { status: 500 }
    );
  }
}

