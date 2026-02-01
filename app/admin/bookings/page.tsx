"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import DatePicker from "@/components/DatePicker";

interface Booking {
  id: string;
  status: string;
  startTime: string;
  endTime: string;
  totalHours?: number;
  totalDays?: number;
  hourlyRate?: number;
  totalAmount?: number;
  service?: { id: string; name: string; icon: string };
  worker?: { id: string; name: string; phone?: string; email?: string };
  client?: { id: string; name: string; email: string; phone?: string; address?: string };
  children?: Array<{ id: string; name: string; dateOfBirth?: string; gender?: string }>;
  clientLatitude?: number;
  clientLongitude?: number;
  clientAddress?: string;
  bookingGroupId?: string;
  actualStartTime?: string;
  actualEndTime?: string;
}

interface Review {
  id: string;
  bookingId: string;
  reviewerId: string;
  revieweeId: string;
  reviewerName?: string;
  revieweeName?: string;
  rating: number;
  comment?: string;
  reviewType: string;
  tags?: string[];
  createdAt: string;
}

interface RecommendedWorker {
  workerId: string;
  userId: string;
  name: string;
  distance: number;
  rating?: number;
  specialization?: string;
}

export default function AdminBookingsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const role = (session?.user as any)?.role;

  // Redirect if not admin
  useEffect(() => {
    if (session && role !== "ADMIN") {
      router.push("/dashboard");
    }
  }, [session, role, router]);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [recommendedWorkers, setRecommendedWorkers] = useState<RecommendedWorker[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showGrouped, setShowGrouped] = useState(false);
  const [bookingReviews, setBookingReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const itemsPerPage = 10;

  useEffect(() => {
    if (role === "ADMIN") {
      fetchBookings();
    }
  }, [role, startDate, endDate]);

  // Fetch reviews when booking details modal opens
  useEffect(() => {
    if (showDetailsModal && selectedBooking) {
      const fetchReviews = async () => {
        setLoadingReviews(true);
        try {
          const res = await fetch(`/api/reviews?bookingId=${selectedBooking.id}`);
          if (res.ok) {
            const data = await res.json();
            setBookingReviews(data.reviews || []);
          }
        } catch (error) {
          console.error("Error fetching reviews:", error);
        } finally {
          setLoadingReviews(false);
        }
      };
      fetchReviews();
    } else {
      setBookingReviews([]);
    }
  }, [showDetailsModal, selectedBooking?.id]);

  const fetchBookings = async () => {
    try {
      let url = "/api/bookings";
      const params = new URLSearchParams();
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);
      if (params.toString()) url += `?${params.toString()}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setBookings(data.bookings || []);
      }
    } catch (error) {
      console.error("Error fetching bookings:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (bookingId: string) => {
    setConfirmingId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/confirm`, {
        method: "POST",
      });
      if (res.ok) {
        setBookings(bookings.map(b =>
          b.id === bookingId ? { ...b, status: "CONFIRMED" } : b
        ));
        alert("Booking confirmed successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to confirm booking");
      }
    } catch (error) {
      console.error("Error confirming booking:", error);
      alert("Failed to confirm booking");
    } finally {
      setConfirmingId(null);
    }
  };

  const handleAssignWorker = async (bookingId: string) => {
    setAssigningId(bookingId);
    try {
      const res = await fetch(`/api/admin/match-workers?bookingId=${bookingId}`);
      if (res.ok) {
        const data = await res.json();
        setRecommendedWorkers(data.recommendedWorkers || []);
        setSelectedBooking(bookings.find(b => b.id === bookingId) || null);
        setShowAssignModal(true);
      } else {
        alert("Failed to fetch recommended workers");
      }
    } catch (error) {
      console.error("Error fetching recommended workers:", error);
      alert("Failed to fetch recommended workers");
    } finally {
      setAssigningId(null);
    }
  };

  const assignWorkerToBooking = async (workerId: string) => {
    if (!selectedBooking) return;

    try {
      const res = await fetch(`/api/bookings/${selectedBooking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workerId, status: "CONFIRMED" }),
      });

      if (res.ok) {
        setBookings(bookings.map(b =>
          b.id === selectedBooking.id ? { 
            ...b, 
            worker: { id: workerId, name: recommendedWorkers.find(w => w.workerId === workerId)?.name || "Worker" },
            status: "CONFIRMED"
          } : b
        ));
        setShowAssignModal(false);
        setSelectedBooking(null);
        setRecommendedWorkers([]);
        alert("Worker assigned and booking confirmed successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to assign worker");
      }
    } catch (error) {
      console.error("Error assigning worker:", error);
      alert("Failed to assign worker");
    }
  };

  const handleCancel = async (bookingId: string) => {
    if (!confirm("Are you sure you want to cancel this booking?")) return;

    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CANCELLED" }),
      });

      if (res.ok) {
        setBookings(bookings.map(b =>
          b.id === bookingId ? { ...b, status: "CANCELLED" } : b
        ));
        alert("Booking cancelled successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to cancel booking");
      }
    } catch (error) {
      console.error("Error cancelling booking:", error);
      alert("Failed to cancel booking");
    }
  };

  // Group bookings by bookingGroupId
  const groupedBookings = bookings.reduce((acc, booking) => {
    if (booking.bookingGroupId) {
      if (!acc[booking.bookingGroupId]) {
        acc[booking.bookingGroupId] = [];
      }
      acc[booking.bookingGroupId].push(booking);
    } else {
      acc[booking.id] = [booking];
    }
    return acc;
  }, {} as Record<string, Booking[]>);

  const filteredBookings = bookings.filter(booking => {
    if (filter !== "all" && booking.status !== filter) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesClient = booking.client?.name?.toLowerCase().includes(query);
      const matchesWorker = booking.worker?.name?.toLowerCase().includes(query);
      const matchesService = booking.service?.name?.toLowerCase().includes(query);
      if (!matchesClient && !matchesWorker && !matchesService) return false;
    }
    return true;
  });

  // Pagination
  const totalPages = Math.ceil(filteredBookings.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedBookings = filteredBookings.slice(startIndex, endIndex);

  // Reset to page 1 when filter/search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "PENDING": return "bg-[var(--color-butter)] text-[var(--color-warm-brown)]";
      case "CONFIRMED": return "bg-[var(--color-mint)] text-[var(--color-forest)]";
      case "IN_PROGRESS": return "bg-[var(--color-coral)] text-white";
      case "COMPLETED": return "bg-[var(--color-forest)] text-white";
      case "CANCELLED": return "bg-[var(--color-terracotta)] text-white";
      default: return "bg-gray-200 text-gray-700";
    }
  };

  const formatStatusText = (status: string) => {
    switch (status) {
      case "PENDING": return "Pending";
      case "CONFIRMED": return "Confirmed";
      case "IN_PROGRESS": return "In Progress";
      case "COMPLETED": return "Completed";
      case "CANCELLED": return "Cancelled";
      default: return status;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[var(--color-warm-brown)]">Loading bookings...</p>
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
          📋 All Bookings
        </h1>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Manage all bookings across the platform
        </p>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-2xl p-4 border border-[var(--color-peach)] space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <input
            type="text"
            placeholder="Search by client, worker, or service..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
          />
          <div className="flex gap-2">
            <DatePicker
              placeholder="Start Date"
              value={startDate}
              onChange={(date) => setStartDate(date)}
              className=""
            />
            <DatePicker
              placeholder="End Date"
              value={endDate}
              onChange={(date) => setEndDate(date)}
              className=""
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
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-[var(--color-warm-brown)]">
            <input
              type="checkbox"
              checked={showGrouped}
              onChange={(e) => setShowGrouped(e.target.checked)}
              className="w-4 h-4 accent-[var(--color-coral)]"
            />
            Show Grouped Bookings
          </label>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 flex-wrap">
        {["all", "PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
              filter === status
                ? "bg-[var(--color-soft-navy)] text-white"
                : "bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)] border border-[var(--color-peach)]"
            }`}
          >
            {status.charAt(0) + status.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Bookings Table */}
      {paginatedBookings.length > 0 ? (
        <div className="bg-white rounded-xl border border-[var(--color-peach)] overflow-hidden">
          <div className="overflow-y-auto max-h-[700px]">
            <table className="w-full table-fixed">
              <thead className="bg-[var(--color-cream)] sticky top-0 z-10">
                <tr>
                  <th className="w-[15%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Service</th>
                  <th className="w-[15%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Client</th>
                  <th className="w-[15%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Worker</th>
                  <th className="w-[15%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Date & Time</th>
                  <th className="w-[8%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Duration</th>
                  <th className="w-[10%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Amount</th>
                  <th className="w-[10%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Status</th>
                  <th className="w-[12%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-peach)]">
                {paginatedBookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-[var(--color-cream)] transition-colors">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{booking.service?.icon || "📋"}</span>
                        <span className="text-sm text-[var(--color-warm-brown)] font-medium truncate">
                          {booking.service?.name || "Service"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                      <div>
                        <p className="font-medium truncate">{booking.client?.name || "N/A"}</p>
                        <p className="text-xs opacity-70 truncate">{booking.client?.email || ""}</p>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                      {booking.worker?.name ? (
                        <div>
                          <p className="font-medium truncate">{booking.worker.name}</p>
                          <p className="text-xs opacity-70 truncate">{booking.worker.phone || booking.worker.email || ""}</p>
                        </div>
                      ) : (
                        <span className="text-xs opacity-50">Not assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                      <div>
                        <p className="truncate">
                          {new Date(booking.startTime).toLocaleDateString()}
                        </p>
                        <p className="text-xs opacity-70">
                          {new Date(booking.startTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                      {booking.totalHours ? `${Math.round(booking.totalHours)}hrs` : "0hrs"}
                    </td>
                    <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                      UGX {booking.totalAmount?.toLocaleString() || "0"}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1.5">
                        <span className={`badge ${getStatusColor(booking.status)} !text-[10px] !px-2 !py-1 !leading-tight whitespace-nowrap`}>
                          {formatStatusText(booking.status)}
                        </span>
                        {booking.bookingGroupId && (
                          <span className="text-[10px] bg-[var(--color-peach)] px-2 py-0.5 rounded-full text-[var(--color-warm-brown)] font-medium inline-block w-fit">
                            Grouped
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBooking(booking);
                            setShowDetailsModal(true);
                          }}
                          className="text-[var(--color-coral)] text-xs font-medium hover:underline text-left"
                        >
                          View
                        </button>
                        {booking.status === "PENDING" && !booking.worker && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAssignWorker(booking.id);
                            }}
                            disabled={assigningId === booking.id}
                            className="text-[10px] px-2 py-0.5 bg-[var(--color-coral)] text-white rounded disabled:opacity-50"
                          >
                            {assigningId === booking.id ? "Loading..." : "Assign"}
                          </button>
                        )}
                        {["PENDING", "CONFIRMED"].includes(booking.status) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCancel(booking.id);
                            }}
                            className="text-[10px] px-2 py-0.5 bg-[var(--color-terracotta)] text-white rounded"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="glass rounded-2xl p-12 text-center">
          <div className="w-24 h-24 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-5xl mx-auto mb-6">
            📭
          </div>
          <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
            No Bookings Found
          </h3>
          <p className="text-[var(--color-warm-brown)] opacity-70 mb-6 max-w-md mx-auto">
            {filter === "all"
              ? "No bookings have been created yet."
              : `No ${filter.toLowerCase()} bookings at the moment.`}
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
      {filteredBookings.length > 0 && (
        <p className="text-sm text-[var(--color-warm-brown)] opacity-70 text-center">
          Showing {startIndex + 1} - {Math.min(endIndex, filteredBookings.length)} of {filteredBookings.length} bookings
        </p>
      )}

      {/* Assign Worker Modal */}
      {showAssignModal && selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                Assign Worker
              </h3>
              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setSelectedBooking(null);
                  setRecommendedWorkers([]);
                }}
                className="w-10 h-10 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-blush)] transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="mb-4 p-4 bg-[var(--color-cream)] rounded-xl">
              <p className="text-sm text-[var(--color-warm-brown)]">
                <strong>Service:</strong> {selectedBooking.service?.name}
              </p>
              <p className="text-sm text-[var(--color-warm-brown)]">
                <strong>Date:</strong> {new Date(selectedBooking.startTime).toLocaleDateString()} at{" "}
                {new Date(selectedBooking.startTime).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>

            {recommendedWorkers.length > 0 ? (
              <div className="space-y-3">
                <h4 className="font-bold text-[var(--color-warm-brown)]">Recommended Workers:</h4>
                {recommendedWorkers.map((worker) => (
                  <div
                    key={worker.workerId}
                    className="flex items-center justify-between p-4 bg-[var(--color-cream)] rounded-xl hover:bg-[var(--color-peach)] transition-colors"
                  >
                    <div>
                      <p className="font-medium text-[var(--color-warm-brown)]">{worker.name}</p>
                      <div className="flex gap-4 text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                        <span>📍 {worker.distance.toFixed(1)} km away</span>
                        {worker.rating && <span>⭐ {worker.rating.toFixed(1)}</span>}
                        {worker.specialization && <span>🎯 {worker.specialization}</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => assignWorkerToBooking(worker.workerId)}
                      className="px-4 py-2 bg-[var(--color-coral)] text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity"
                    >
                      Assign
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--color-warm-brown)] opacity-70">
                No recommended workers available for this booking.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {showDetailsModal && selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-3xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                Booking Details
              </h3>
              <button
                onClick={() => {
                  setShowDetailsModal(false);
                  setSelectedBooking(null);
                  setBookingReviews([]);
                }}
                className="w-10 h-10 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-blush)] transition-colors"
              >
                ✕
              </button>
            </div>


            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Client Information</h4>
                <div className="space-y-2 text-sm">
                  <p><strong>Name:</strong> {selectedBooking.client?.name || "N/A"}</p>
                  <p><strong>Email:</strong> {selectedBooking.client?.email || "N/A"}</p>
                  <p><strong>Phone:</strong> {selectedBooking.client?.phone || "N/A"}</p>
                  {selectedBooking.clientAddress && (
                    <p><strong>Address:</strong> {selectedBooking.clientAddress}</p>
                  )}
                </div>
              </div>

              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Worker Information</h4>
                <div className="space-y-2 text-sm">
                  {selectedBooking.worker ? (
                    <>
                      <p><strong>Name:</strong> {selectedBooking.worker.name}</p>
                      <p><strong>Phone:</strong> {selectedBooking.worker.phone || "N/A"}</p>
                      <p><strong>Email:</strong> {selectedBooking.worker.email || "N/A"}</p>
                      {selectedBooking.actualStartTime && (
                        <p><strong>Arrived At:</strong> {new Date(selectedBooking.actualStartTime).toLocaleString([], {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}</p>
                      )}
                      {selectedBooking.actualEndTime && (
                        <p><strong>Departed At:</strong> {new Date(selectedBooking.actualEndTime).toLocaleString([], {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-[var(--color-warm-brown)] opacity-70">No worker assigned</p>
                  )}
                </div>
              </div>

              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Service Details</h4>
                <div className="space-y-2 text-sm">
                  <p><strong>Service:</strong> {selectedBooking.service?.name || "N/A"}</p>
                  <p><strong>Date:</strong> {new Date(selectedBooking.startTime).toLocaleDateString()}</p>
                  <p><strong>Time:</strong> {new Date(selectedBooking.startTime).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })} - {new Date(selectedBooking.endTime).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}</p>
                  <p><strong>Duration:</strong> {selectedBooking.totalHours || 0} hours</p>
                </div>
              </div>

              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Pricing</h4>
                <div className="space-y-2 text-sm">
                  <p><strong>Hourly Rate:</strong> UGX {selectedBooking.hourlyRate?.toLocaleString() || "0"}</p>
                  <p><strong>Total Amount:</strong> UGX {selectedBooking.totalAmount?.toLocaleString() || "0"}</p>
                  <p><strong>Status:</strong> <span className={`badge ${getStatusColor(selectedBooking.status)} text-xs`}>
                    {formatStatusText(selectedBooking.status)}
                  </span></p>
                </div>
              </div>

              {selectedBooking.children && selectedBooking.children.length > 0 && (
                <div className="bg-[var(--color-cream)] rounded-xl p-4 md:col-span-2">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Children</h4>
                  <div className="space-y-2">
                    {selectedBooking.children.map((child) => (
                      <div key={child.id} className="text-sm">
                        <p><strong>{child.name}</strong> {child.gender && `(${child.gender})`}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedBooking.clientLatitude && selectedBooking.clientLongitude && (
                <div className="bg-[var(--color-cream)] rounded-xl p-4 md:col-span-2">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Location</h4>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${selectedBooking.clientLatitude},${selectedBooking.clientLongitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--color-coral)] hover:underline text-sm"
                  >
                    Open in Google Maps 🗺️
                  </a>
                </div>
              )}

              {/* Reviews Section */}
              <div className="bg-[var(--color-cream)] rounded-xl p-4 md:col-span-2">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Reviews</h4>
                {loadingReviews ? (
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Loading reviews...</p>
                ) : bookingReviews.length > 0 ? (
                  <div className="space-y-4">
                    {bookingReviews.map((review) => (
                      <div key={review.id} className="bg-white rounded-lg p-4 border border-[var(--color-peach)]">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="font-medium text-[var(--color-warm-brown)] text-sm">
                              {review.reviewType === "CLIENT_TO_WORKER" 
                                ? `${review.reviewerName || "Client"} → ${review.revieweeName || "Worker"}`
                                : `${review.reviewerName || "Worker"} → ${review.revieweeName || "Client"}`
                              }
                            </p>
                            <div className="flex items-center gap-1 mt-1">
                              {[...Array(5)].map((_, i) => (
                                <span key={i} className={i < review.rating ? "text-yellow-400" : "text-gray-300"}>
                                  ★
                                </span>
                              ))}
                            </div>
                          </div>
                          <span className="text-xs text-[var(--color-warm-brown)] opacity-70">
                            {new Date(review.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        {review.comment && (
                          <p className="text-sm text-[var(--color-warm-brown)] mt-2">{review.comment}</p>
                        )}
                        {review.tags && review.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {review.tags.map((tag, idx) => (
                              <span key={idx} className="text-[10px] bg-[var(--color-peach)] px-2 py-0.5 rounded-full text-[var(--color-warm-brown)]">
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No reviews yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
