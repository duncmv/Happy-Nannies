import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { calculateDistance, isWithinServiceRadius } from "@/lib/location";
import { query } from "@/lib/database";
import { WorkerRepository, UserRepository } from "@/lib/repositories";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const latitude = searchParams.get("latitude");
    const longitude = searchParams.get("longitude");
    const serviceType = searchParams.get("serviceType");
    const maxDistance = searchParams.get("maxDistance"); // in km

    if (!latitude || !longitude) {
      return NextResponse.json(
        { error: "Latitude and longitude are required" },
        { status: 400 }
      );
    }

    const clientLat = parseFloat(latitude);
    const clientLon = parseFloat(longitude);

    // Get all verified workers with uniforms
    const rows = await query<any>(
      `SELECT w.*, u.name, u.email, u.phone, u.city, u.district
       FROM workers w
       JOIN users u ON w.user_id = u.id
       WHERE w.verified = true 
         AND w.has_uniform = true 
         AND w.latitude IS NOT NULL 
         AND w.longitude IS NOT NULL 
         AND w.service_radius IS NOT NULL`
    );

    const workers = await Promise.all(
      rows.map(async (row: any) => {
        const worker = {
          id: row.id,
          userId: row.user_id,
          specialization: row.specialization,
          hourlyRate: parseInt(row.hourly_rate),
          screeningStatus: row.screening_status,
          trainingStatus: row.training_status,
          hasUniform: row.has_uniform,
          verified: row.verified,
          latitude: row.latitude ? parseFloat(row.latitude) : undefined,
          longitude: row.longitude ? parseFloat(row.longitude) : undefined,
          serviceRadius: row.service_radius,
          user: {
            name: row.name,
            email: row.email,
            phone: row.phone,
            city: row.city,
            district: row.district,
          },
        };
        return worker;
      })
    );

    // Calculate distances and filter by service radius
    const workersWithDistance = workers
      .map((worker) => {
        if (!worker.latitude || !worker.longitude || !worker.serviceRadius) {
          return null;
        }

        const distance = calculateDistance(
          clientLat,
          clientLon,
          worker.latitude,
          worker.longitude
        );

        const withinRadius = isWithinServiceRadius(
          worker.latitude,
          worker.longitude,
          clientLat,
          clientLon,
          worker.serviceRadius
        );

        return {
          ...worker,
          distance,
          withinRadius,
        };
      })
      .filter((worker) => worker !== null && worker.withinRadius)
      .filter((worker) => {
        if (maxDistance) {
          return worker!.distance <= parseFloat(maxDistance);
        }
        return true;
      })
      .sort((a, b) => a!.distance - b!.distance)
      .map((worker) => ({
        ...worker!,
        distance: worker!.distance,
      }));

    return NextResponse.json(workersWithDistance);
  } catch (error) {
    console.error("Error matching workers by location:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
