import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";
import { generateId } from "@/lib/validation";

// GET - List reviews with filters
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");
    const reviewerId = searchParams.get("reviewerId");
    const revieweeId = searchParams.get("revieweeId");
    const reviewType = searchParams.get("reviewType");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      let queryText = `
        SELECT 
          r.id,
          r.booking_id,
          r.reviewer_id,
          r.reviewee_id,
          r.reviewer_role,
          r.reviewee_role,
          r.review_type,
          r.rating,
          r.comment,
          r.tags,
          r.created_at,
          r.updated_at,
          reviewer.name as reviewer_name,
          reviewee.name as reviewee_name,
          s.name as service_name,
          s.icon as service_icon
        FROM reviews r
        LEFT JOIN users reviewer ON r.reviewer_id = reviewer.id
        LEFT JOIN users reviewee ON r.reviewee_id = reviewee.id
        LEFT JOIN bookings b ON r.booking_id = b.id
        LEFT JOIN services s ON b.service_id = s.id
        WHERE 1=1
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (bookingId) {
        queryText += ` AND r.booking_id = $${paramIndex}`;
        params.push(bookingId);
        paramIndex++;
      }
      if (reviewerId) {
        queryText += ` AND r.reviewer_id = $${paramIndex}`;
        params.push(reviewerId);
        paramIndex++;
      }
      if (revieweeId) {
        queryText += ` AND r.reviewee_id = $${paramIndex}`;
        params.push(revieweeId);
        paramIndex++;
      }
      if (reviewType) {
        queryText += ` AND r.review_type = $${paramIndex}`;
        params.push(reviewType);
        paramIndex++;
      }
      if (startDate) {
        queryText += ` AND r.created_at >= $${paramIndex}`;
        params.push(startDate);
        paramIndex++;
      }
      if (endDate) {
        queryText += ` AND r.created_at <= $${paramIndex}`;
        params.push(endDate);
        paramIndex++;
      }

      queryText += " ORDER BY r.created_at DESC";

      const reviews = await query(queryText, params);
      
      // Transform to camelCase and include names
      const transformedReviews = reviews.map((r: any) => ({
        id: r.id,
        bookingId: r.booking_id,
        reviewerId: r.reviewer_id,
        revieweeId: r.reviewee_id,
        reviewerRole: r.reviewer_role,
        revieweeRole: r.reviewee_role,
        reviewType: r.review_type,
        rating: r.rating != null ? (typeof r.rating === 'string' ? parseInt(r.rating, 10) : Math.floor(Number(r.rating))) : 0,
        comment: r.comment,
        tags: r.tags || [],
        createdAt: r.created_at,
        reviewer: r.reviewer_name ? { name: r.reviewer_name } : null,
        reviewee: r.reviewee_name ? { name: r.reviewee_name } : null,
        booking: r.service_name ? {
          service: {
            name: r.service_name,
            icon: r.service_icon,
          }
        } : null,
      }));
      
      return NextResponse.json({ reviews: transformedReviews });
    } else {
      let reviews = db.reviews;

      if (bookingId) {
        reviews = reviews.filter(r => r.bookingId === bookingId);
      }
      if (reviewerId) {
        reviews = reviews.filter(r => r.reviewerId === reviewerId);
      }
      if (revieweeId) {
        reviews = reviews.filter(r => r.revieweeId === revieweeId);
      }
      if (reviewType) {
        reviews = reviews.filter(r => r.reviewType === reviewType);
      }
      if (startDate) {
        reviews = reviews.filter(r => new Date(r.createdAt) >= new Date(startDate));
      }
      if (endDate) {
        reviews = reviews.filter(r => new Date(r.createdAt) <= new Date(endDate));
      }

      // Add reviewer and reviewee names
      const reviewsWithNames = reviews.map(review => {
        const reviewer = db.users.find(u => u.id === review.reviewerId);
        const reviewee = db.users.find(u => u.id === review.revieweeId);
        const booking = db.bookings.find(b => b.id === review.bookingId);
        const service = booking ? db.services.find(s => s.id === booking.serviceId) : null;

        return {
          ...review,
          reviewer: reviewer ? { name: reviewer.name } : null,
          reviewee: reviewee ? { name: reviewee.name } : null,
          booking: service ? {
            service: {
              name: service.name,
              icon: service.icon,
            }
          } : null,
        };
      });

      return NextResponse.json({ reviews: reviewsWithNames });
    }
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json(
      { error: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}

// POST - Create review
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;
    const body = await request.json();
    const {
      bookingId,
      rating,
      comment,
      reviewType,
      tags,
    } = body;

    if (!bookingId || !rating || !reviewType) {
      return NextResponse.json(
        { error: "Booking ID, rating, and review type are required" },
        { status: 400 }
      );
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Rating must be between 1 and 5" },
        { status: 400 }
      );
    }

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify booking exists and is COMPLETED
      const bookings = await query<{
        id: string;
        status: string;
        client_id: string;
        worker_id: string | null;
      }>(
        `SELECT id, status, client_id, worker_id FROM bookings WHERE id = $1`,
        [bookingId]
      );

      if (bookings.length === 0) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const booking = bookings[0];

      if (booking.status !== "COMPLETED") {
        return NextResponse.json(
          { error: "Can only review completed bookings" },
          { status: 400 }
        );
      }

      // Determine reviewee based on review type
      let revieweeId: string;
      let revieweeRole: string;
      let workerId: string | null = null;

      if (reviewType === "CLIENT_TO_WORKER") {
        if (userRole !== "PARENT" || booking.client_id !== userId) {
          return NextResponse.json(
            { error: "Only booking client can review worker" },
            { status: 403 }
          );
        }
        if (!booking.worker_id) {
          return NextResponse.json(
            { error: "Booking has no assigned worker" },
            { status: 400 }
          );
        }
        // Get worker's user_id
        const workers = await query<{ user_id: string }>(
          "SELECT user_id FROM workers WHERE id = $1",
          [booking.worker_id]
        );
        if (workers.length === 0) {
          return NextResponse.json({ error: "Worker not found" }, { status: 404 });
        }
        revieweeId = workers[0].user_id;
        revieweeRole = "WORKER";
        workerId = booking.worker_id;
      } else if (reviewType === "WORKER_TO_CLIENT") {
        if (userRole !== "WORKER") {
          return NextResponse.json(
            { error: "Only workers can review clients" },
            { status: 403 }
          );
        }
        // Verify worker is assigned to this booking
        const workers = await query<{ id: string; user_id: string }>(
          "SELECT id, user_id FROM workers WHERE user_id = $1",
          [userId]
        );
        if (workers.length === 0 || workers[0].id !== booking.worker_id) {
          return NextResponse.json(
            { error: "Not authorized to review this booking" },
            { status: 403 }
          );
        }
        revieweeId = booking.client_id;
        revieweeRole = "PARENT";
        workerId = workers[0].id;
      } else {
        return NextResponse.json(
          { error: "Invalid review type" },
          { status: 400 }
        );
      }

      // Check if review already exists
      const existing = await query(
        `SELECT id FROM reviews 
         WHERE booking_id = $1 AND reviewer_id = $2 AND review_type = $3`,
        [bookingId, userId, reviewType]
      );

      if (existing.length > 0) {
        return NextResponse.json(
          { error: "Review already exists for this booking" },
          { status: 400 }
        );
      }

      // Validate tags if provided
      const allowedClientToWorkerTags = ["Punctual", "Professional", "Caring", "Reliable", "Communicative", "Patient"];
      const allowedWorkerToClientTags = ["Respectful", "Clear Instructions", "Prompt Payment", "Flexible", "Appreciative"];
      
      let validTags: string[] = [];
      if (tags && Array.isArray(tags)) {
        const allowedTags = reviewType === "CLIENT_TO_WORKER" 
          ? allowedClientToWorkerTags 
          : allowedWorkerToClientTags;
        validTags = tags.filter((tag: string) => allowedTags.includes(tag));
      }

      // Create review
      const reviewId = generateId("rev");
      await query(
        `INSERT INTO reviews (
          id, booking_id, reviewer_id, reviewee_id, reviewer_role, reviewee_role,
          review_type, worker_id, rating, comment, tags, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())`,
        [
          reviewId,
          bookingId,
          userId,
          revieweeId,
          userRole,
          revieweeRole,
          reviewType,
          workerId,
          rating,
          comment || null,
          validTags.length > 0 ? validTags : null,
        ]
      );

      // Recalculate average rating for the reviewee
      const avgRatingResult = await query<{ avg: number }>(
        `SELECT COALESCE(AVG(rating), 0) as avg 
         FROM reviews 
         WHERE reviewee_id = $1`,
        [revieweeId]
      );
      
      const averageRating = avgRatingResult[0]?.avg ? parseFloat(avgRatingResult[0].avg.toFixed(2)) : null;
      
      // Update the reviewee's average rating
      await query(
        `UPDATE users 
         SET average_rating = $1 
         WHERE id = $2`,
        [averageRating, revieweeId]
      );

      return NextResponse.json({
        review: { id: reviewId },
        message: "Review created successfully",
      });
    } else {
      // Fallback to in-memory database
      const booking = db.bookings.find(b => b.id === bookingId);
      if (!booking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      if (booking.status !== "COMPLETED") {
        return NextResponse.json(
          { error: "Can only review completed bookings" },
          { status: 400 }
        );
      }

      // Determine reviewee
      let revieweeId: string;
      let revieweeRole: string;
      let workerId: string | null = null;

      if (reviewType === "CLIENT_TO_WORKER") {
        if (userRole !== "PARENT" || booking.clientId !== userId) {
          return NextResponse.json(
            { error: "Only booking client can review worker" },
            { status: 403 }
          );
        }
        if (!booking.workerId) {
          return NextResponse.json(
            { error: "Booking has no assigned worker" },
            { status: 400 }
          );
        }
        const worker = db.workers.find(w => w.id === booking.workerId);
        if (!worker) {
          return NextResponse.json({ error: "Worker not found" }, { status: 404 });
        }
        revieweeId = worker.userId;
        revieweeRole = "WORKER";
        workerId = worker.id;
      } else if (reviewType === "WORKER_TO_CLIENT") {
        if (userRole !== "WORKER") {
          return NextResponse.json(
            { error: "Only workers can review clients" },
            { status: 403 }
          );
        }
        const worker = db.workers.find(w => w.userId === userId);
        if (!worker || worker.id !== booking.workerId) {
          return NextResponse.json(
            { error: "Not authorized to review this booking" },
            { status: 403 }
          );
        }
        revieweeId = booking.clientId;
        revieweeRole = "PARENT";
        workerId = worker.id;
      } else {
        return NextResponse.json(
          { error: "Invalid review type" },
          { status: 400 }
        );
      }

      // Check if review already exists
      const existing = db.reviews.find(
        r => r.bookingId === bookingId && r.reviewerId === userId && r.reviewType === reviewType
      );

      if (existing) {
        return NextResponse.json(
          { error: "Review already exists for this booking" },
          { status: 400 }
        );
      }

      const review = {
        id: generateId("rev"),
        bookingId,
        reviewerId: userId,
        revieweeId,
        reviewerRole: userRole as "PARENT" | "WORKER",
        revieweeRole: revieweeRole as "PARENT" | "WORKER",
        reviewType: reviewType as "CLIENT_TO_WORKER" | "WORKER_TO_CLIENT",
        workerId: workerId || undefined,
        rating,
        comment,
        createdAt: new Date(),
      };

      db.reviews.push(review);

      // Recalculate average rating for the reviewee (in-memory database)
      const revieweeReviews = db.reviews.filter(r => r.revieweeId === revieweeId);
      const totalRating = revieweeReviews.reduce((sum, r) => sum + r.rating, 0);
      const avgRating = revieweeReviews.length > 0 ? totalRating / revieweeReviews.length : null;
      
      // Update the reviewee's average rating in users
      const revieweeUser = db.users.find(u => u.id === revieweeId);
      if (revieweeUser) {
        revieweeUser.averageRating = avgRating ? parseFloat(avgRating.toFixed(2)) : null;
      }

      return NextResponse.json({
        review,
        message: "Review created successfully",
      });
    }
  } catch (error) {
    console.error("Error creating review:", error);
    return NextResponse.json(
      { error: "Failed to create review" },
      { status: 500 }
    );
  }
}

