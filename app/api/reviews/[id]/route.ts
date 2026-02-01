import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { query, isDatabaseAvailable } from "@/lib/database";
import { db } from "@/lib/db";

// GET - Get single review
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
    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      const reviews = await query(
        "SELECT * FROM reviews WHERE id = $1",
        [id]
      );

      if (reviews.length === 0) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
      }

      return NextResponse.json({ review: reviews[0] });
    } else {
      const review = db.reviews.find(r => r.id === id);
      if (!review) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
      }
      return NextResponse.json({ review });
    }
  } catch (error) {
    console.error("Error fetching review:", error);
    return NextResponse.json(
      { error: "Failed to fetch review" },
      { status: 500 }
    );
  }
}

// PATCH - Update review (within time limit)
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
    const { id } = await params;
    const body = await request.json();
    const { rating, comment } = body;

    const usePostgres = await isDatabaseAvailable();

    if (usePostgres) {
      // Verify review exists and belongs to user
      const reviews = await query<{
        id: string;
        reviewer_id: string;
        created_at: Date;
      }>(
        "SELECT id, reviewer_id, created_at FROM reviews WHERE id = $1",
        [id]
      );

      if (reviews.length === 0) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
      }

      const review = reviews[0];

      if (review.reviewer_id !== userId) {
        return NextResponse.json(
          { error: "Not authorized to update this review" },
          { status: 403 }
        );
      }

      // Check time limit (7 days)
      const createdAt = new Date(review.created_at);
      const now = new Date();
      const daysSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);

      if (daysSinceCreation > 7) {
        return NextResponse.json(
          { error: "Review can only be updated within 7 days of creation" },
          { status: 400 }
        );
      }

      // Update review
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (rating !== undefined) {
        if (rating < 1 || rating > 5) {
          return NextResponse.json(
            { error: "Rating must be between 1 and 5" },
            { status: 400 }
          );
        }
        updates.push(`rating = $${paramIndex}`);
        values.push(rating);
        paramIndex++;
      }

      if (comment !== undefined) {
        updates.push(`comment = $${paramIndex}`);
        values.push(comment);
        paramIndex++;
      }

      if (updates.length === 0) {
        return NextResponse.json({ error: "No fields to update" }, { status: 400 });
      }

      updates.push(`updated_at = NOW()`);
      values.push(id);

      await query(
        `UPDATE reviews SET ${updates.join(", ")} WHERE id = $${paramIndex}`,
        values
      );

      return NextResponse.json({
        success: true,
        message: "Review updated successfully",
      });
    } else {
      // Fallback to in-memory database
      const reviewIndex = db.reviews.findIndex(r => r.id === id);
      if (reviewIndex === -1) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
      }

      const review = db.reviews[reviewIndex];

      if (review.reviewerId !== userId) {
        return NextResponse.json(
          { error: "Not authorized to update this review" },
          { status: 403 }
        );
      }

      // Check time limit
      const daysSinceCreation = (Date.now() - review.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceCreation > 7) {
        return NextResponse.json(
          { error: "Review can only be updated within 7 days of creation" },
          { status: 400 }
        );
      }

      if (rating !== undefined) {
        if (rating < 1 || rating > 5) {
          return NextResponse.json(
            { error: "Rating must be between 1 and 5" },
            { status: 400 }
          );
        }
        db.reviews[reviewIndex].rating = rating;
      }

      if (comment !== undefined) {
        db.reviews[reviewIndex].comment = comment;
      }

      return NextResponse.json({
        success: true,
        message: "Review updated successfully",
      });
    }
  } catch (error) {
    console.error("Error updating review:", error);
    return NextResponse.json(
      { error: "Failed to update review" },
      { status: 500 }
    );
  }
}

// DELETE - Delete review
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
      // Verify review exists and belongs to user
      const reviews = await query<{ id: string; reviewer_id: string }>(
        "SELECT id, reviewer_id FROM reviews WHERE id = $1",
        [id]
      );

      if (reviews.length === 0) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
      }

      if (reviews[0].reviewer_id !== userId) {
        return NextResponse.json(
          { error: "Not authorized to delete this review" },
          { status: 403 }
        );
      }

      await query("DELETE FROM reviews WHERE id = $1", [id]);

      return NextResponse.json({
        success: true,
        message: "Review deleted successfully",
      });
    } else {
      // Fallback to in-memory database
      const reviewIndex = db.reviews.findIndex(r => r.id === id);
      if (reviewIndex === -1) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
      }

      if (db.reviews[reviewIndex].reviewerId !== userId) {
        return NextResponse.json(
          { error: "Not authorized to delete this review" },
          { status: 403 }
        );
      }

      db.reviews.splice(reviewIndex, 1);

      return NextResponse.json({
        success: true,
        message: "Review deleted successfully",
      });
    }
  } catch (error) {
    console.error("Error deleting review:", error);
    return NextResponse.json(
      { error: "Failed to delete review" },
      { status: 500 }
    );
  }
}

