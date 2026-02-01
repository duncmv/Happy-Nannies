"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

interface Review {
  id: string;
  bookingId: string;
  reviewerId: string;
  revieweeId: string;
  reviewerRole: string;
  revieweeRole: string;
  reviewType: string;
  rating: number;
  comment?: string;
  tags?: string[];
  createdAt: string;
  reviewer?: { name: string };
  reviewee?: { name: string };
  booking?: { service?: { name: string } };
}

export default function AdminReviewsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const role = (session?.user as any)?.role;

  useEffect(() => {
    if (session && role !== "ADMIN") {
      router.push("/dashboard");
    }
  }, [session, role, router]);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterRating, setFilterRating] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedReview, setExpandedReview] = useState<string | null>(null);
  const itemsPerPage = 10;

  useEffect(() => {
    if (role === "ADMIN") {
      fetchReviews();
    }
  }, [role, startDate, endDate]);

  const fetchReviews = async () => {
    try {
      let url = "/api/reviews";
      const params = new URLSearchParams();
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);
      if (params.toString()) url += `?${params.toString()}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const reviewsData = data.reviews || [];
        setReviews(reviewsData);
      }
    } catch (error) {
      console.error("Error fetching reviews:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredReviews = reviews.filter(review => {
    if (filterRating !== "all" && review.rating !== parseInt(filterRating)) return false;
    if (filterType !== "all" && review.reviewType !== filterType) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesReviewer = review.reviewer?.name?.toLowerCase().includes(query);
      const matchesReviewee = review.reviewee?.name?.toLowerCase().includes(query);
      if (!matchesReviewer && !matchesReviewee) return false;
    }
    return true;
  });

  // Pagination
  const totalPages = Math.ceil(filteredReviews.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedReviews = filteredReviews.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterRating, filterType, searchQuery]);

  const renderStars = (rating: number | string | undefined) => {
    // Convert to number and ensure it's valid
    let numRating: number;
    if (rating === null || rating === undefined) {
      numRating = 0;
    } else if (typeof rating === 'string') {
      numRating = parseInt(rating, 10);
      if (isNaN(numRating)) numRating = 0;
    } else if (typeof rating === 'number') {
      numRating = rating;
    } else {
      numRating = 0;
    }
    
    // Ensure rating is between 1 and 5
    const validRating = Math.max(0, Math.min(5, Math.floor(numRating)));
    
    return Array.from({ length: 5 }, (_, i) => {
      const isFilled = i < validRating;
      return (
        <span 
          key={i} 
          className={isFilled ? "text-[var(--color-butter)]" : "text-gray-300"}
          style={{ opacity: isFilled ? 1 : 0.3 }}
        >
          ⭐
        </span>
      );
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[var(--color-warm-brown)]">Loading reviews...</p>
        </div>
      </div>
    );
  }

  if (role !== "ADMIN") {
    return null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
          ⭐ Reviews Management
        </h1>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          View and manage all reviews from clients and workers
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-[var(--color-peach)] space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <input
            type="text"
            placeholder="Search by reviewer or reviewee name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
          />
          <div className="flex gap-2">
            <input
              type="date"
              placeholder="Start Date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
            />
            <input
              type="date"
              placeholder="End Date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
            />
            {(startDate || endDate) && (
              <button
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                }}
                className="px-4 py-2 bg-[var(--color-peach)] text-[var(--color-warm-brown)] rounded-xl hover:bg-[var(--color-blush)] transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={filterRating}
            onChange={(e) => setFilterRating(e.target.value)}
            className="px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
          >
            <option value="all">All Types</option>
            <option value="CLIENT_TO_WORKER">Client to Worker</option>
            <option value="WORKER_TO_CLIENT">Worker to Client</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      {paginatedReviews.length > 0 ? (
        <div className="space-y-4">
          {paginatedReviews.map((review) => (
            <div
              key={review.id}
              className="glass rounded-2xl p-6 hover:shadow-xl transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-12 h-12 bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] rounded-xl flex items-center justify-center text-2xl">
                      {review.reviewType === "CLIENT_TO_WORKER" ? "👨‍👩‍👧" : "👩‍💼"}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[var(--color-warm-brown)]">
                        {review.reviewer?.name || `User ${review.reviewerId?.substring(0, 8)}`} → {review.reviewee?.name || `User ${review.revieweeId?.substring(0, 8)}`}
                      </h3>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                        {review.reviewType === "CLIENT_TO_WORKER" ? "Client reviewing Worker" : "Worker reviewing Client"}
                        {review.booking?.service?.name && ` • ${review.booking.service.name}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mb-3">
                    <div className="flex items-center gap-1">
                      {renderStars(Number(review.rating))}
                    </div>
                    <span className="text-sm text-[var(--color-warm-brown)] opacity-70">
                      ({review.rating}/5) • {review.createdAt ? new Date(review.createdAt).toLocaleDateString() : "N/A"}
                    </span>
                  </div>
                  <div className="bg-[var(--color-cream)] rounded-lg p-3 mb-3">
                    <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-1">Review:</p>
                    {review.comment ? (
                      <p className="text-sm text-[var(--color-warm-brown)]">
                        {expandedReview === review.id || review.comment.length < 200
                          ? review.comment
                          : `${review.comment.substring(0, 200)}...`}
                        {review.comment.length > 200 && expandedReview !== review.id && (
                          <button
                            onClick={() => setExpandedReview(review.id)}
                            className="text-[var(--color-coral)] hover:underline ml-2"
                          >
                            Read more
                          </button>
                        )}
                      </p>
                    ) : (
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-50 italic">No comment provided</p>
                    )}
                  </div>
                  {review.tags && review.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {review.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 bg-[var(--color-peach)] text-[var(--color-warm-brown)] rounded-lg text-xs"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`badge ${
                    review.reviewType === "CLIENT_TO_WORKER"
                      ? "bg-[var(--color-mint)] text-[var(--color-forest)]"
                      : "bg-[var(--color-butter)] text-[var(--color-warm-brown)]"
                  } text-xs`}>
                    {review.reviewType === "CLIENT_TO_WORKER" ? "C→W" : "W→C"}
                  </span>
                  <a
                    href={`/admin/bookings`}
                    className="text-xs text-[var(--color-coral)] hover:underline"
                  >
                    View Booking
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="glass rounded-2xl p-12 text-center">
          <div className="w-24 h-24 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-5xl mx-auto mb-6">
            ⭐
          </div>
          <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
            No Reviews Found
          </h3>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            {searchQuery || filterRating !== "all" || filterType !== "all"
              ? "No reviews match your filters."
              : "No reviews have been submitted yet."}
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="px-3 py-1 rounded-lg bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
            if (page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)) {
              return (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`px-3 py-1 rounded-lg ${currentPage === page ? "bg-[var(--color-coral)] text-white" : "bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"}`}
                >
                  {page}
                </button>
              );
            } else if (page === currentPage - 2 || page === currentPage + 2) {
              return <span key={page} className="px-3 py-1 text-[var(--color-warm-brown)]">...</span>;
            }
            return null;
          })}
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="px-3 py-1 rounded-lg bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
      {filteredReviews.length > 0 && (
        <p className="text-sm text-[var(--color-warm-brown)] opacity-70 text-center">
          Showing {startIndex + 1} - {Math.min(endIndex, filteredReviews.length)} of {filteredReviews.length} reviews
        </p>
      )}
    </div>
  );
}

