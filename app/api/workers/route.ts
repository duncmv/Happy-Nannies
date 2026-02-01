import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { WorkerRepository, UserRepository } from "@/lib/repositories";
import { query } from "@/lib/database";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const verified = searchParams.get("verified");

    let workers;
    if (verified === "all") {
      workers = await WorkerRepository.findAll();
    } else {
      workers = await WorkerRepository.findVerified();
    }

    // If not using findVerified, enrich with user data
    if (verified === "all") {
      const enrichedWorkers = await Promise.all(
        workers.map(async (worker) => {
          const user = await UserRepository.findById(worker.userId);
          return {
            ...worker,
            user: user ? {
              id: user.id,
              name: user.name,
              email: user.email,
            } : null,
          };
        })
      );
      return NextResponse.json({ workers: enrichedWorkers });
    }

    return NextResponse.json({ workers });
  } catch (error) {
    console.error("Error fetching workers:", error);
    return NextResponse.json(
      { error: "Failed to fetch workers" },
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

    const body = await request.json();
    const {
      specialization,
      hourlyRate,
      latitude,
      longitude,
      serviceRadius,
      nationalId,
      lcLetter,
      educationDetails,
      experienceLevel,
      familyMember1Phone,
      familyMember2Phone,
    } = body;

    const userId = (session.user as any).id;

    // Check if worker profile already exists
    const existingWorker = await WorkerRepository.findByUserId(userId);

    if (existingWorker) {
      // Check if worker has submitted required verification fields
      // Ensure it's a proper boolean (not empty string)
      const hasRequiredFields = !!(nationalId && educationDetails && experienceLevel && familyMember1Phone && familyMember2Phone);

      // Update existing worker
      // If required fields are provided and status is PENDING, move to IN_PROGRESS
      const rows = await query(
        `UPDATE workers 
         SET specialization = COALESCE($1, specialization),
             hourly_rate = COALESCE($2, hourly_rate),
             latitude = COALESCE($3, latitude),
             longitude = COALESCE($4, longitude),
             service_radius = COALESCE($5, service_radius),
             national_id = COALESCE($6, national_id),
             lc_letter_url = COALESCE($7, lc_letter_url),
             education_details = COALESCE($8, education_details),
             experience_level = COALESCE($9, experience_level),
             family_member_1_phone = COALESCE($10, family_member_1_phone),
             family_member_2_phone = COALESCE($11, family_member_2_phone),
             screening_status = CASE 
               WHEN $12 = true AND screening_status = 'PENDING' THEN 'IN_PROGRESS'
               ELSE screening_status
             END
         WHERE id = $13
         RETURNING *`,
        [
          specialization,
          hourlyRate,
          latitude,
          longitude,
          serviceRadius,
          nationalId,
          lcLetter,
          educationDetails,
          experienceLevel,
          familyMember1Phone,
          familyMember2Phone,
          hasRequiredFields,
          existingWorker.id
        ]
      );
      return NextResponse.json({ worker: rows[0] });
    }

    // Check if worker has submitted required verification fields
    // Ensure it's a proper boolean (not empty string)
    const hasRequiredFields = !!(nationalId && educationDetails && experienceLevel && familyMember1Phone && familyMember2Phone);

    // Create new worker profile
    // If required fields are provided, start with IN_PROGRESS, otherwise PENDING
    const worker = await WorkerRepository.create({
      userId,
      specialization,
      hourlyRate: hourlyRate || 15000,
      screeningStatus: hasRequiredFields ? "IN_PROGRESS" : "PENDING",
      trainingStatus: "NOT_STARTED",
      hasUniform: false,
      verified: false,
      latitude,
      longitude,
      serviceRadius,
    });

    // Update with verification fields
    if (nationalId || lcLetter || educationDetails || experienceLevel || familyMember1Phone || familyMember2Phone) {
      await query(
        `UPDATE workers 
         SET national_id = $1,
             lc_letter_url = $2,
             education_details = $3,
             experience_level = $4,
             family_member_1_phone = $5,
             family_member_2_phone = $6,
             screening_status = CASE 
               WHEN $7 = true AND screening_status = 'PENDING' THEN 'IN_PROGRESS'
               ELSE screening_status
             END
         WHERE id = $8`,
        [
          nationalId || null,
          lcLetter || null,
          educationDetails || null,
          experienceLevel || null,
          familyMember1Phone || null,
          familyMember2Phone || null,
          hasRequiredFields,
          worker.id
        ]
      );
    }

    return NextResponse.json({ worker });
  } catch (error) {
    console.error("Error creating worker:", error);
    return NextResponse.json(
      { error: "Failed to create/update worker" },
      { status: 500 }
    );
  }
}
