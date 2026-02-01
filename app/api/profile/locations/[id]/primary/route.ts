import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";

// POST - Set location as primary
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;
    const { id } = await params;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      let location: any[] = [];

      // Handle primary_from_user location (from users table)
      if (id === "primary_from_user") {
        location = await query<{
          latitude: number | null;
          longitude: number | null;
          city: string | null;
          district: string | null;
          address: string | null;
        }>(
          `SELECT latitude, longitude, city, district, address
           FROM users
           WHERE id = $1`,
          [userId]
        );
        
        // Just update - it's already primary, but we can refresh the data
        return NextResponse.json({ success: true });
      }

      // For client_locations entries
      location = await query<{
        id: string;
        latitude: number | null;
        longitude: number | null;
        city: string | null;
        district: string | null;
        address: string | null;
      }>(
        `SELECT id, latitude, longitude, city, district, address
         FROM client_locations
         WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );

      if (location.length === 0) {
        return NextResponse.json({ error: "Location not found" }, { status: 404 });
      }

      const loc = location[0];

      // Unset all other primary locations (only for clients)
      if (userRole === "PARENT") {
        await query(
          `UPDATE client_locations SET is_primary = FALSE WHERE user_id = $1`,
          [userId]
        );
      }

      // Set this one as primary (only for client locations in client_locations table)
      if (id !== "worker_primary" && id !== "primary_from_user") {
        await query(
          `UPDATE client_locations SET is_primary = TRUE WHERE id = $1 AND user_id = $2`,
          [id, userId]
        );
      }

      // Update users table with primary location
      await query(
        `UPDATE users SET latitude = $1, longitude = $2, city = $3, district = $4, address = $5
         WHERE id = $6`,
        [loc.latitude, loc.longitude, loc.city, loc.district, loc.address, userId]
      );

      // Also update workers table if user is a worker
      if (userRole === "WORKER") {
        await query(
          `UPDATE workers SET latitude = $1, longitude = $2 WHERE user_id = $3`,
          [loc.latitude, loc.longitude, userId]
        );
      }

      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ error: "Database not available" }, { status: 503 });
    }
  } catch (error) {
    console.error("Error setting primary location:", error);
    return NextResponse.json(
      { error: "Failed to set primary location" },
      { status: 500 }
    );
  }
}

