import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { calculateDistance } from "@/lib/location";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const lat1 = searchParams.get("lat1");
    const lon1 = searchParams.get("lon1");
    const lat2 = searchParams.get("lat2");
    const lon2 = searchParams.get("lon2");

    if (!lat1 || !lon1 || !lat2 || !lon2) {
      return NextResponse.json(
        { error: "All coordinates are required" },
        { status: 400 }
      );
    }

    const distance = calculateDistance(
      parseFloat(lat1),
      parseFloat(lon1),
      parseFloat(lat2),
      parseFloat(lon2)
    );

    return NextResponse.json({ distance, unit: "km" });
  } catch (error) {
    console.error("Error calculating distance:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
