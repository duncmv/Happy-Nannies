import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { generateId } from "@/lib/validation";

// GET all locations for the user
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;
    const { searchParams } = new URL(request.url);
    const targetUserId = searchParams.get("userId"); // For admin to fetch locations for a specific user

    // Admin can fetch locations for any user, others can only fetch their own
    const finalUserId = userRole === "ADMIN" && targetUserId ? targetUserId : userId;
    const finalUserRole = userRole === "ADMIN" && targetUserId 
      ? await query<{ role: string }>(`SELECT role FROM users WHERE id = $1`, [targetUserId]).then(r => r[0]?.role || "PARENT")
      : userRole;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      if (finalUserRole === "WORKER") {
        // Workers only have primary location stored in workers and users tables
        const workerData = await query(
          `SELECT w.latitude, w.longitude, u.city, u.district, u.address
           FROM workers w
           JOIN users u ON w.user_id = u.id
           WHERE w.user_id = $1`,
          [finalUserId]
        );

        const locations = [];
        if (workerData.length > 0) {
          const worker = workerData[0];
          if (worker && (worker.latitude || worker.city)) {
            locations.push({
              id: 'worker_primary',
              name: 'Primary Location',
              address: worker.address,
              latitude: worker.latitude,
              longitude: worker.longitude,
              city: worker.city,
              district: worker.district,
              is_primary: true,
              created_at: new Date(),
            });
          }
        }

        return NextResponse.json({ locations });
      } else {
        // Clients can have multiple locations
        const locations = await query(
          `SELECT id, name, address, latitude, longitude, city, district, is_primary, created_at
           FROM client_locations
           WHERE user_id = $1
           ORDER BY is_primary DESC, created_at DESC`,
          [finalUserId]
        );

        // Also get primary location from users table if no locations exist
        if (locations.length === 0) {
          const userData = await query(
            `SELECT latitude, longitude, city, district, address
             FROM users
             WHERE id = $1`,
            [finalUserId]
          );

          const user = userData[0];
          if (user && (user.latitude || user.city)) {
            locations.push({
              id: 'primary_from_user',
              name: 'Primary Location',
              address: user.address,
              latitude: user.latitude,
              longitude: user.longitude,
              city: user.city,
              district: user.district,
              is_primary: true,
              created_at: new Date(),
            });
          }
        }

        return NextResponse.json({ locations });
      }
    } else {
      // Fallback to in-memory - would need to implement similar logic
      return NextResponse.json({ locations: [] });
    }
  } catch (error) {
    console.error("Error fetching locations:", error);
    return NextResponse.json(
      { error: "Failed to fetch locations" },
      { status: 500 }
    );
  }
}

// POST - Create new location
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;
    const body = await request.json();
    const { name, address, city, district, latitude, longitude, is_primary } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Location name is required" }, { status: 400 });
    }

    // Ensure coordinates are provided and valid for admin matching
    if (latitude === undefined || longitude === undefined || latitude === null || longitude === null) {
      return NextResponse.json({ error: "Location coordinates (latitude and longitude) are required" }, { status: 400 });
    }

    // Validate coordinates are numbers
    const lat = typeof latitude === 'number' ? latitude : parseFloat(String(latitude));
    const lng = typeof longitude === 'number' ? longitude : parseFloat(String(longitude));
    
    if (isNaN(lat) || isNaN(lng)) {
      return NextResponse.json({ error: "Invalid coordinates. Please select a location on the map." }, { status: 400 });
    }

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // If setting as primary, update appropriate tables
      if (is_primary) {
        if (userRole === "WORKER") {
          // Update workers table for workers
          await query(
            `UPDATE workers SET latitude = $1, longitude = $2
             WHERE user_id = $3`,
            [lat, lng, userId]
          );
        } else {
          // For clients, update client_locations and users table
          await query(
            `UPDATE client_locations SET is_primary = FALSE WHERE user_id = $1`,
            [userId]
          );
        }
        
        // Update users table for all roles
        await query(
          `UPDATE users SET latitude = $1, longitude = $2, city = $3, district = $4, address = $5
           WHERE id = $6`,
          [lat, lng, city || null, district || null, address || null, userId]
        );
      }

      if (userRole === "WORKER") {
        // Workers can only set primary location - just update their location
        // Return the updated location info
        return NextResponse.json({
          location: {
            id: 'worker_primary',
            name: name.trim(),
            address: address || null,
            latitude: lat,
            longitude: lng,
            city: city || null,
            district: district || null,
            is_primary: true,
            created_at: new Date(),
          }
        });
      } else {
        // Clients can create locations in client_locations table
        const locationId = generateId("loc");

        await query(
          `INSERT INTO client_locations (id, user_id, name, address, latitude, longitude, city, district, is_primary, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
          [locationId, userId, name.trim(), address || null, lat, lng, city || null, district || null, is_primary || false]
        );

        const newLocation = await query(
          `SELECT id, name, address, latitude, longitude, city, district, is_primary, created_at
           FROM client_locations
           WHERE id = $1`,
          [locationId]
        );

        return NextResponse.json({ location: newLocation[0] });
      }
    } else {
      return NextResponse.json({ error: "Database not available" }, { status: 503 });
    }
  } catch (error) {
    console.error("Error creating location:", error);
    return NextResponse.json(
      { error: "Failed to create location" },
      { status: 500 }
    );
  }
}

