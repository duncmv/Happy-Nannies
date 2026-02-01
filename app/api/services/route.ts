import { NextResponse } from "next/server";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

interface ServiceRow {
  id: string;
  name: string;
  type: string;
  description: string;
  base_rate: number;
  night_rate: number;
  icon: string;
  available: boolean;
}

export async function GET() {
  try {
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const services = await query<ServiceRow>(`
        SELECT id, name, type, description, base_rate, night_rate, icon, available
        FROM services
        ORDER BY 
          CASE WHEN available = true THEN 0 ELSE 1 END,
          name
      `);

      // Transform to camelCase for frontend
      const transformedServices = services.map(s => ({
        id: s.id,
        name: s.name,
        type: s.type,
        description: s.description,
        baseRate: Number(s.base_rate),
        nightRate: Number(s.night_rate),
        icon: s.icon,
        available: s.available,
      }));

      return NextResponse.json({ services: transformedServices });
    } else {
      // Fallback to in-memory database
      return NextResponse.json({ services: db.services });
    }
  } catch (error) {
    console.error("Error fetching services:", error);
    // Return in-memory services as fallback
    return NextResponse.json({ services: db.services });
  }
}
