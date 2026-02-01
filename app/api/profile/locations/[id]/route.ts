import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";

// PATCH - Update location
export async function PATCH(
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
      // Handle workers editing their primary location
      if (userRole === "WORKER" && (id === "worker_primary" || id === "primary_from_user")) {
        // Update workers table
        await query(
          `UPDATE workers SET latitude = $1, longitude = $2 WHERE user_id = $3`,
          [lat, lng, userId]
        );
        
        // Update users table
        await query(
          `UPDATE users SET latitude = $1, longitude = $2, city = $3, district = $4, address = $5
           WHERE id = $6`,
          [lat, lng, city || null, district || null, address || null, userId]
        );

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
          }
        });
      }

      // Handle client editing primary_from_user location
      if (id === "primary_from_user") {
        // Update users table directly
        await query(
          `UPDATE users SET latitude = $1, longitude = $2, city = $3, district = $4, address = $5
           WHERE id = $6`,
          [lat, lng, city || null, district || null, address || null, userId]
        );

        return NextResponse.json({
          location: {
            id: 'primary_from_user',
            name: name.trim(),
            address: address || null,
            latitude: lat,
            longitude: lng,
            city: city || null,
            district: district || null,
            is_primary: true,
          }
        });
      }

      // Verify ownership for client locations in client_locations table
      const existing = await query(
        `SELECT id FROM client_locations WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );

      if (existing.length === 0) {
        return NextResponse.json({ error: "Location not found" }, { status: 404 });
      }

      // If setting as primary, unset all other primary locations
      if (is_primary) {
        await query(
          `UPDATE client_locations SET is_primary = FALSE WHERE user_id = $1 AND id != $2`,
          [userId, id]
        );
        
        // Also update users table
        await query(
          `UPDATE users SET latitude = $1, longitude = $2, city = $3, district = $4, address = $5
           WHERE id = $6`,
          [lat, lng, city || null, district || null, address || null, userId]
        );
      }

      await query(
        `UPDATE client_locations
         SET name = $1, address = $2, latitude = $3, longitude = $4, city = $5, district = $6, is_primary = $7
         WHERE id = $8 AND user_id = $9`,
        [name.trim(), address || null, lat, lng, city || null, district || null, is_primary || false, id, userId]
      );

      const updated = await query(
        `SELECT id, name, address, latitude, longitude, city, district, is_primary, created_at
         FROM client_locations
         WHERE id = $1`,
        [id]
      );

      return NextResponse.json({ location: updated[0] });
    } else {
      return NextResponse.json({ error: "Database not available" }, { status: 503 });
    }
  } catch (error) {
    console.error("Error updating location:", error);
    return NextResponse.json(
      { error: "Failed to update location" },
      { status: 500 }
    );
  }
}

// DELETE - Delete location
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const { id } = await params;
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify ownership and check if primary
      const existing = await query<{ is_primary: boolean }>(
        `SELECT is_primary FROM client_locations WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );

      if (existing.length === 0) {
        return NextResponse.json({ error: "Location not found" }, { status: 404 });
      }

      // Don't allow deleting primary location if it's the only one
      if (existing[0].is_primary) {
        const count = await query<{ count: string }>(
          `SELECT COUNT(*) as count FROM client_locations WHERE user_id = $1`,
          [userId]
        );
        if (parseInt(count[0].count) === 1) {
          return NextResponse.json(
            { error: "Cannot delete your only location. Please add another location first." },
            { status: 400 }
          );
        }
      }

      await query(
        `DELETE FROM client_locations WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );

      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ error: "Database not available" }, { status: 503 });
    }
  } catch (error) {
    console.error("Error deleting location:", error);
    return NextResponse.json(
      { error: "Failed to delete location" },
      { status: 500 }
    );
  }
}

