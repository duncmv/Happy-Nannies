"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

interface Booking {
  id: string;
  status: string;
  startTime: string;
  endTime: string;
  totalHours?: number;
  totalDays?: number;
  hourlyRate?: number;
  rateType?: string;
  subtotal?: number;
  fullDayDiscount?: number;
  multiDayDiscount?: number;
  lastMinuteFee?: number;
  totalAmount?: number;
  refundStatus: string;
  service?: { id: string; name: string; icon: string };
  worker?: { id: string; name: string; phone?: string; email?: string };
  client?: { id: string; name: string; phone?: string };
  clientName?: string;
  children?: Array<{ id: string; name: string; dateOfBirth?: string; gender?: string }>;
  childIds?: string[];
  clientLatitude?: number;
  clientLongitude?: number;
  clientAddress?: string;
  houseRules?: { rules?: any; foodPreferences?: any; routines?: any; reminders?: any; wifiPassword?: string };
  emergencyContacts?: Array<{ name: string; relationship?: string; phone: string; email?: string; isDoctor?: boolean; isPrimaryEmergency?: boolean }>;
}

export default function BookingsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const role = (session?.user as any)?.role;

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reviewStatuses, setReviewStatuses] = useState<Record<string, { clientReviewed: boolean; workerReviewed: boolean }>>({});
  const [currentPage, setCurrentPage] = useState(1);

  // Reschedule modal state
  const [rescheduleBooking, setRescheduleBooking] = useState<Booking | null>(null);
  const [newDate, setNewDate] = useState<string>("");
  const [newStartTime, setNewStartTime] = useState<string>("");
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const timeGridRef = useRef<HTMLDivElement>(null);
  const [changingStatus, setChangingStatus] = useState<string | null>(null);

  // Extension request modal state
  const [extensionBooking, setExtensionBooking] = useState<Booking | null>(null);
  const [extensionEndTime, setExtensionEndTime] = useState<string>("");
  const [requestingExtension, setRequestingExtension] = useState(false);
  const [extensionError, setExtensionError] = useState<string | null>(null);

  // Review modal state
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewType, setReviewType] = useState<"CLIENT_TO_WORKER" | "WORKER_TO_CLIENT" | null>(null);

  // Review tags
  const CLIENT_TO_WORKER_TAGS = ["Punctual", "Professional", "Caring", "Reliable", "Communicative", "Patient"];
  const WORKER_TO_CLIENT_TAGS = ["Respectful", "Clear Instructions", "Prompt Payment", "Flexible", "Appreciative"];

  const fetchBookings = async () => {
    try {
      const res = await fetch("/api/bookings");
      if (res.ok) {
        const data = await res.json();
        setBookings(data.bookings || []);
        
        // Fetch review statuses for completed bookings
        const completedBookings = (data.bookings || []).filter((b: Booking) => b.status === "COMPLETED");
        if (completedBookings.length > 0 && session?.user) {
          const userId = (session.user as any)?.id;
          const reviewStatusMap: Record<string, { clientReviewed: boolean; workerReviewed: boolean }> = {};
          
          for (const booking of completedBookings) {
            try {
              const reviewRes = await fetch(`/api/reviews?bookingId=${booking.id}`);
              if (reviewRes.ok) {
                const reviewData = await reviewRes.json();
                const reviews = reviewData.reviews || [];
                
                reviewStatusMap[booking.id] = {
                  clientReviewed: reviews.some((r: any) => r.reviewer_id === userId && r.review_type === "CLIENT_TO_WORKER"),
                  workerReviewed: reviews.some((r: any) => r.reviewer_id === userId && r.review_type === "WORKER_TO_CLIENT"),
                };
              }
            } catch (error) {
              console.error(`Error fetching reviews for booking ${booking.id}:`, error);
            }
          }
          
          setReviewStatuses(reviewStatusMap);
        }
      }
    } catch (error) {
      console.error("Error fetching bookings:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    // In a real app, this would call an API endpoint
    await new Promise(resolve => setTimeout(resolve, 1000));
    setBookings(bookings.map(b =>
      b.id === bookingId ? { ...b, status: "CANCELLED", refundStatus: "REQUESTED" } : b
    ));
    setCancellingId(null);
  };

  const handleStartBooking = async (bookingId: string) => {
    setChangingStatus(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/start`, {
        method: "POST",
      });
      if (res.ok) {
        setBookings(bookings.map(b =>
          b.id === bookingId ? { ...b, status: "IN_PROGRESS" } : b
        ));
      } else {
        const data = await res.json();
        alert(data.error || "Failed to start booking");
      }
    } catch (error) {
      console.error("Error starting booking:", error);
      alert("Failed to start booking");
    } finally {
      setChangingStatus(null);
    }
  };

  const handleCompleteBooking = async (bookingId: string) => {
    setChangingStatus(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/complete`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setBookings(bookings.map(b =>
          b.id === bookingId ? { ...b, status: "COMPLETED" } : b
        ));
        if (data.lateFee) {
          alert(`Booking completed. Late completion fee: UGX ${data.lateFee.toLocaleString()}`);
        }
      } else {
        const data = await res.json();
        alert(data.error || "Failed to complete booking");
      }
    } catch (error) {
      console.error("Error completing booking:", error);
      alert("Failed to complete booking");
    } finally {
      setChangingStatus(null);
    }
  };

  const handleWorkerArrive = async (bookingId: string) => {
    setChangingStatus(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/arrive`, {
        method: "POST",
      });
      if (res.ok) {
        setBookings(bookings.map(b =>
          b.id === bookingId ? { ...b, status: "IN_PROGRESS" } : b
        ));
      } else {
        const data = await res.json();
        alert(data.error || "Failed to confirm arrival");
      }
    } catch (error) {
      console.error("Error confirming arrival:", error);
      alert("Failed to confirm arrival");
    } finally {
      setChangingStatus(null);
    }
  };

  const handleWorkerDepart = async (bookingId: string) => {
    setChangingStatus(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/depart`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setBookings(bookings.map(b =>
          b.id === bookingId ? { ...b, status: "COMPLETED" } : b
        ));
        if (data.lateFee) {
          alert(`Departure confirmed. Booking completed. Late fee: UGX ${data.lateFee.toLocaleString()}`);
        } else {
          alert("Departure confirmed. Booking completed successfully.");
        }
      } else {
        const data = await res.json();
        alert(data.error || "Failed to confirm departure");
      }
    } catch (error) {
      console.error("Error confirming departure:", error);
      alert("Failed to confirm departure");
    } finally {
      setChangingStatus(null);
    }
  };

  const handleRequestExtension = async () => {
    if (!extensionBooking) {
      setExtensionError("Booking not found");
      return;
    }

    setRequestingExtension(true);
    setExtensionError(null);

    try {
      // If extensionEndTime is set, use it; otherwise default to 1 hour
      const endTime = new Date(extensionBooking.endTime);
      const newEndTime = extensionEndTime 
        ? new Date(extensionEndTime).toISOString()
        : new Date(endTime.getTime() + 60 * 60 * 1000).toISOString();

      const res = await fetch(`/api/bookings/${extensionBooking.id}/extend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newEndTime: newEndTime,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        alert("Extension requested successfully! A new booking has been created.");
        setExtensionBooking(null);
        setExtensionEndTime("");
        fetchBookings();
      } else {
        const data = await res.json();
        setExtensionError(data.error || "Failed to request extension");
      }
    } catch (error) {
      console.error("Error requesting extension:", error);
      setExtensionError("Failed to request extension");
    } finally {
      setRequestingExtension(false);
    }
  };

  const handleConfirmReturnOnTime = () => {
    // Just close the modal - client confirms they'll return on time
    setExtensionBooking(null);
    setExtensionEndTime("");
    setExtensionError(null);
  };

  const handleSubmitReview = async () => {
    if (!reviewBooking || !reviewType || reviewRating === 0) {
      alert("Please provide a rating");
      return;
    }

    setSubmittingReview(true);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: reviewBooking.id,
          rating: reviewRating,
          comment: reviewComment,
          reviewType,
          tags: reviewTags,
        }),
      });

      if (res.ok) {
        // Update review status
        if (reviewBooking) {
          setReviewStatuses(prev => ({
            ...prev,
            [reviewBooking.id]: {
              ...prev[reviewBooking.id],
              [reviewType === "CLIENT_TO_WORKER" ? "clientReviewed" : "workerReviewed"]: true,
            },
          }));
        }
        
        // Close modal silently
        setReviewBooking(null);
        setReviewRating(0);
        setReviewComment("");
        setReviewTags([]);
        setReviewType(null);
      } else {
        const data = await res.json();
        alert(data.error || "Failed to submit review");
      }
    } catch (error) {
      console.error("Error submitting review:", error);
      alert("Failed to submit review");
    } finally {
      setSubmittingReview(false);
    }
  };

  const openRescheduleModal = (booking: Booking) => {
    setRescheduleBooking(booking);
    // Pre-fill with current booking date/time
    const startDate = new Date(booking.startTime);
    setNewDate(startDate.toISOString().split('T')[0]);
    setNewStartTime(startDate.toTimeString().slice(0, 5));
    setRescheduleError(null);
  };

  const handleReschedule = async () => {
    if (!rescheduleBooking || !newDate || !newStartTime) {
      setRescheduleError("Please select a new date and time");
      return;
    }

    // Validate the new date is at least 30 minutes from now
    const newStartDateTime = new Date(`${newDate}T${newStartTime}`);
    const now = new Date();
    const minimumTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
    
    if (newStartDateTime <= minimumTime) {
      const minutesRemaining = Math.ceil((minimumTime.getTime() - newStartDateTime.getTime()) / (1000 * 60));
      setRescheduleError(`Booking must be rescheduled at least 30 minutes from now. Please select a time at least ${minutesRemaining} minutes later.`);
      return;
    }

    setRescheduling(true);
    setRescheduleError(null);

    try {
      // Calculate new end time based on original duration
      const originalStart = new Date(rescheduleBooking.startTime);
      const originalEnd = new Date(rescheduleBooking.endTime);
      const duration = originalEnd.getTime() - originalStart.getTime();
      const newEndDateTime = new Date(newStartDateTime.getTime() + duration);

      const res = await fetch(`/api/bookings/${rescheduleBooking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: newStartDateTime.toISOString(),
          endTime: newEndDateTime.toISOString(),
        }),
      });

      if (res.ok) {
        // Update local state - reset status to PENDING
        setBookings(bookings.map(b =>
          b.id === rescheduleBooking.id
            ? { ...b, startTime: newStartDateTime.toISOString(), endTime: newEndDateTime.toISOString(), status: "PENDING" }
            : b
        ));
        setRescheduleBooking(null);
      } else {
        const data = await res.json();
        setRescheduleError(data.error || "Failed to reschedule booking");
      }
    } catch (error) {
      console.error("Reschedule error:", error);
      setRescheduleError("An error occurred. Please try again.");
    } finally {
      setRescheduling(false);
    }
  };

  // Generate time slots
  const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 6; hour <= 22; hour++) {
      for (let min = 0; min < 60; min += 30) {
        const timeStr = `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
        const displayTime = new Date(`2000-01-01T${timeStr}`).toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });
        slots.push({ value: timeStr, label: displayTime });
      }
    }
    return slots;
  };

  const timeSlots = generateTimeSlots();

  const getStatusColor = (status: string) => {
    switch (status) {
      case "PENDING": return "badge-pending";
      case "CONFIRMED": return "badge-confirmed";
      case "IN_PROGRESS": return "bg-[var(--color-soft-navy)] text-white";
      case "COMPLETED": return "badge-completed";
      case "CANCELLED": return "badge-cancelled";
      default: return "bg-gray-100 text-gray-600";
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

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatTimeRange = (startTime: string, endTime: string) => {
    return `${formatTime(startTime)} - ${formatTime(endTime)}`;
  };

  const formatDuration = (booking: Booking) => {
    const hours = booking.totalHours || 0;
    const days = booking.totalDays || 1;

    if (days > 1) {
      return `${hours}h/day × ${days} days`;
    }
    return `${hours} hours`;
  };

  const filteredBookings = filter === "all"
    ? bookings
    : bookings.filter(b => b.status === filter);

  // Pagination settings: 5 for clients, 10 for workers
  const itemsPerPage = role === "PARENT" ? 5 : 10;
  const totalPages = Math.ceil(filteredBookings.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedBookings = filteredBookings.slice(startIndex, endIndex);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  const upcomingCount = bookings.filter(b => ["PENDING", "CONFIRMED"].includes(b.status)).length;
  const completedCount = bookings.filter(b => b.status === "COMPLETED").length;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="glass rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--color-butter)] to-[var(--color-peach)] rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/2"></div>
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
              {role === "WORKER" ? "My Assignments" : "My Bookings"} 📅
            </h1>
            <p className="text-[var(--color-warm-brown)] opacity-70">
              {role === "WORKER"
                ? "View and manage your care assignments"
                : "Track and manage your service bookings"}
            </p>
          </div>
          {role === "PARENT" && (
            <button
              onClick={() => router.push("/services")}
              className="btn-primary whitespace-nowrap flex-shrink-0 w-full sm:w-auto"
            >
              Book a Service
            </button>
          )}
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-[var(--color-butter)] to-[var(--color-peach)] rounded-2xl p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/50 rounded-xl flex items-center justify-center text-2xl">
              📅
            </div>
            <div>
              <p className="text-2xl font-bold text-[var(--color-warm-brown)]">{upcomingCount}</p>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Upcoming</p>
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)] rounded-2xl p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/50 rounded-xl flex items-center justify-center text-2xl">
              ✅
            </div>
            <div>
              <p className="text-2xl font-bold text-[var(--color-warm-brown)]">{completedCount}</p>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Completed</p>
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-[var(--color-lavender)] to-[var(--color-blush)] rounded-2xl p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/50 rounded-xl flex items-center justify-center text-2xl">
              📊
            </div>
            <div>
              <p className="text-2xl font-bold text-[var(--color-warm-brown)]">{bookings.length}</p>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Total</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2 bg-white rounded-2xl p-2 shadow-sm">
        {[
          { key: "all", label: "All" },
          { key: "CONFIRMED", label: "Upcoming" },
          { key: "IN_PROGRESS", label: "In Progress" },
          { key: "COMPLETED", label: "Completed" },
          { key: "CANCELLED", label: "Cancelled" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`px-5 py-2.5 rounded-xl font-medium transition-all ${filter === tab.key
              ? "bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow"
              : "text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Bookings list */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl p-6 animate-pulse">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gray-200 rounded-xl"></div>
                <div className="flex-1">
                  <div className="h-5 bg-gray-200 rounded w-1/3 mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredBookings.length > 0 ? (
        <div className="space-y-4">
          {paginatedBookings.map((booking, idx) => (
            <div
              key={booking.id}
              className="card-warm overflow-hidden animate-slide-up"
              style={{ animationDelay: `${idx * 0.05}s` }}
            >
              {/* Main booking info */}
              <div
                className="p-6 cursor-pointer"
                onClick={() => setExpandedId(expandedId === booking.id ? null : booking.id)}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-4 flex-1">
                    <div className="w-16 h-16 bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] rounded-xl flex items-center justify-center text-3xl shadow-md">
                      {booking.service?.icon || "📅"}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-[var(--color-warm-brown)] text-lg">
                          {booking.service?.name || "Service Booking"}
                        </h3>
                        <span className={`badge ${getStatusColor(booking.status)} text-xs`}>
                          {formatStatusText(booking.status)}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                        📅 {new Date(booking.startTime).toLocaleDateString('en-UG', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                        🕐 {new Date(booking.startTime).toLocaleTimeString('en-UG', { hour: '2-digit', minute: '2-digit' })} - {new Date(booking.endTime).toLocaleTimeString('en-UG', { hour: '2-digit', minute: '2-digit' })}
                        {booking.totalDays && booking.totalDays > 1 && (
                          <span className="ml-2 text-[var(--color-coral)]">
                            ({booking.totalDays} days)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <button className="text-xs text-[var(--color-coral)] hover:underline flex items-center gap-1">
                      {expandedId === booking.id ? "Hide details ▲" : "View details ▼"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Expanded details */}
              {expandedId === booking.id && (
                <div className="px-6 pb-6 border-t border-[var(--color-peach)]">
                  <div className="pt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {role === "WORKER" ? (
                      <>
                        {/* Worker View: Date & Time */}
                        <div className="bg-[var(--color-cream)] rounded-xl p-4">
                          <h4 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                            <span>📅</span> Date & Time
                          </h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-[var(--color-warm-brown)] opacity-70">Date</span>
                              <span className="text-[var(--color-warm-brown)]">{formatDate(booking.startTime)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[var(--color-warm-brown)] opacity-70">Time</span>
                              <span className="text-[var(--color-warm-brown)]">{formatTimeRange(booking.startTime, booking.endTime)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Worker View: Location */}
                        <div className="bg-[var(--color-cream)] rounded-xl p-4">
                          <h4 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                            <span>📍</span> Location
                          </h4>
                          <div className="space-y-2 text-sm">
                            {booking.clientAddress ? (
                              <>
                                <div className="text-[var(--color-warm-brown)]">
                                  {booking.clientAddress}
                                </div>
                                {booking.clientLatitude && booking.clientLongitude && (
                                  <a
                                    href={`https://www.google.com/maps?q=${booking.clientLatitude},${booking.clientLongitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[var(--color-coral)] hover:underline flex items-center gap-1"
                                  >
                                    <span>🗺️</span> Open in Google Maps
                                  </a>
                                )}
                              </>
                            ) : (
                              <div className="text-center py-4">
                                <div className="text-2xl mb-2">📍</div>
                                <p className="text-[var(--color-warm-brown)] opacity-70">
                                  Location information not available
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Worker View: Child Details */}
                        <div className="bg-[var(--color-cream)] rounded-xl p-4">
                          <h4 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                            <span>👶</span> Child Details
                          </h4>
                          <div className="space-y-2 text-sm">
                            {booking.children && booking.children.length > 0 ? (
                              <div className="space-y-3">
                                {booking.children.map((child) => (
                                  <div key={child.id} className="border-b border-[var(--color-peach)] pb-2 last:border-0">
                                    <div className="font-medium text-[var(--color-warm-brown)]">{child.name}</div>
                                    {child.gender && (
                                      <div className="text-xs text-[var(--color-warm-brown)] opacity-70">
                                        {child.gender}
                                      </div>
                                    )}
                                    {child.dateOfBirth && (
                                      <div className="text-xs text-[var(--color-warm-brown)] opacity-70">
                                        {(() => {
                                          const birthDate = new Date(child.dateOfBirth);
                                          const today = new Date();
                                          const age = Math.floor((today.getTime() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
                                          return `${age} years old`;
                                        })()}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-center py-4">
                                <div className="text-2xl mb-2">👶</div>
                                <p className="text-[var(--color-warm-brown)] opacity-70">
                                  No child information available
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Worker View: House Rules */}
                        {booking.houseRules && (
                          <div className="bg-[var(--color-cream)] rounded-xl p-4">
                            <h4 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                              <span>🏠</span> House Rules
                            </h4>
                            <div className="space-y-2 text-sm">
                              {booking.houseRules.rules && (
                                <div>
                                  <div className="font-medium text-[var(--color-warm-brown)] mb-1">General Rules:</div>
                                  <div className="text-[var(--color-warm-brown)] opacity-80 text-xs whitespace-pre-wrap">
                                    {typeof booking.houseRules.rules === 'string' ? booking.houseRules.rules : JSON.stringify(booking.houseRules.rules)}
                                  </div>
                                </div>
                              )}
                              {booking.houseRules.foodPreferences && (
                                <div>
                                  <div className="font-medium text-[var(--color-warm-brown)] mb-1">Food Preferences:</div>
                                  <div className="text-[var(--color-warm-brown)] opacity-80 text-xs whitespace-pre-wrap">
                                    {typeof booking.houseRules.foodPreferences === 'string' ? booking.houseRules.foodPreferences : JSON.stringify(booking.houseRules.foodPreferences)}
                                  </div>
                                </div>
                              )}
                              {booking.houseRules.routines && (
                                <div>
                                  <div className="font-medium text-[var(--color-warm-brown)] mb-1">Routines:</div>
                                  <div className="text-[var(--color-warm-brown)] opacity-80 text-xs whitespace-pre-wrap">
                                    {typeof booking.houseRules.routines === 'string' ? booking.houseRules.routines : JSON.stringify(booking.houseRules.routines)}
                                  </div>
                                </div>
                              )}
                              {booking.houseRules.reminders && (
                                <div>
                                  <div className="font-medium text-[var(--color-warm-brown)] mb-1">Reminders:</div>
                                  <div className="text-[var(--color-warm-brown)] opacity-80 text-xs whitespace-pre-wrap">
                                    {typeof booking.houseRules.reminders === 'string' ? booking.houseRules.reminders : JSON.stringify(booking.houseRules.reminders)}
                                  </div>
                                </div>
                              )}
                              {booking.houseRules.wifiPassword && (
                                <div className="pt-2 border-t border-[var(--color-peach)]">
                                  <div className="font-medium text-[var(--color-warm-brown)] mb-1">WiFi Password:</div>
                                  <div className="text-[var(--color-warm-brown)] font-mono text-xs">
                                    {booking.houseRules.wifiPassword}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Worker View: Emergency Contacts */}
                        {booking.emergencyContacts && booking.emergencyContacts.length > 0 && (
                          <div className="bg-[var(--color-cream)] rounded-xl p-4">
                            <h4 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                              <span>🚨</span> Emergency Contacts
                            </h4>
                            <div className="space-y-3 text-sm">
                              {booking.emergencyContacts.map((contact, idx) => (
                                <div key={idx} className="border-b border-[var(--color-peach)] pb-2 last:border-0">
                                  <div className="font-medium text-[var(--color-warm-brown)]">
                                    {contact.name}
                                    {contact.isDoctor && <span className="text-xs ml-2 text-[var(--color-coral)]">(Doctor)</span>}
                                    {contact.isPrimaryEmergency && <span className="text-xs ml-2 text-[var(--color-forest)]">(Primary)</span>}
                                  </div>
                                  {contact.relationship && (
                                    <div className="text-xs text-[var(--color-warm-brown)] opacity-70">
                                      {contact.relationship}
                                    </div>
                                  )}
                                  <div className="flex items-center gap-2 mt-1">
                                    <a href={`tel:${contact.phone}`} className="text-[var(--color-coral)] hover:underline text-xs">
                                      📞 {contact.phone}
                                    </a>
                                  </div>
                                  {contact.email && (
                                    <div>
                                      <a href={`mailto:${contact.email}`} className="text-[var(--color-coral)] hover:underline text-xs">
                                        ✉️ {contact.email}
                                      </a>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {/* Client View: Booking Details */}
                        <div className="bg-[var(--color-cream)] rounded-xl p-4">
                          <h4 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                            <span>📋</span> Booking Details
                          </h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-[var(--color-warm-brown)] opacity-70">Date</span>
                              <span className="text-[var(--color-warm-brown)]">{formatDate(booking.startTime)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[var(--color-warm-brown)] opacity-70">Time</span>
                              <span className="text-[var(--color-warm-brown)]">{formatTimeRange(booking.startTime, booking.endTime)}</span>
                            </div>
                            {booking.children && booking.children.length > 0 && (
                              <div className="flex justify-between">
                                <span className="text-[var(--color-warm-brown)] opacity-70">Child{booking.children.length > 1 ? 'ren' : ''}</span>
                                <span className="text-[var(--color-warm-brown)]">
                                  {booking.children.map(c => c.name).join(', ')}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between pt-2 mt-2 border-t border-[var(--color-peach)]">
                              <span className="font-bold text-[var(--color-warm-brown)]">Fee</span>
                              <span className="font-bold text-[var(--color-coral)] text-lg">
                                UGX {Number(booking.totalAmount || 0).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Client View: Worker Details */}
                        <div className="bg-[var(--color-cream)] rounded-xl p-4">
                          <h4 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                            <span>👤</span> Worker Details
                          </h4>
                          <div className="space-y-2 text-sm">
                            {booking.worker ? (
                              <>
                                <div className="flex justify-between">
                                  <span className="text-[var(--color-warm-brown)] opacity-70">Name</span>
                                  <span className="text-[var(--color-warm-brown)] font-medium">{booking.worker.name}</span>
                                </div>
                                {booking.worker.phone && (
                                  <div className="flex justify-between">
                                    <span className="text-[var(--color-warm-brown)] opacity-70">Phone</span>
                                    <a href={`tel:${booking.worker.phone}`} className="text-[var(--color-coral)] hover:underline">
                                      {booking.worker.phone}
                                    </a>
                                  </div>
                                )}
                                {booking.worker.email && (
                                  <div className="flex justify-between">
                                    <span className="text-[var(--color-warm-brown)] opacity-70">Email</span>
                                    <a href={`mailto:${booking.worker.email}`} className="text-[var(--color-coral)] hover:underline text-xs">
                                      {booking.worker.email}
                                    </a>
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="text-center py-4">
                                <div className="text-2xl mb-2">🔍</div>
                                <p className="text-[var(--color-warm-brown)] opacity-70">
                                  Finding the perfect caregiver...
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Actions */}
                  {booking.status === "CONFIRMED" && role === "PARENT" && (
                    <div className="mt-4 pt-4 border-t border-[var(--color-peach)] flex gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartBooking(booking.id);
                        }}
                        disabled={changingStatus === booking.id}
                        className="px-4 py-2 bg-gradient-to-r from-[var(--color-mint)] to-[var(--color-sage)] text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex-1"
                      >
                        {changingStatus === booking.id ? "Updating..." : "✅ Worker Arrived"}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCancel(booking.id);
                        }}
                        disabled={cancellingId === booking.id}
                        className="px-4 py-2 bg-[var(--color-blush)] text-[var(--color-terracotta)] rounded-xl text-sm font-medium hover:bg-[var(--color-terracotta)] hover:text-white transition-colors disabled:opacity-50"
                      >
                        {cancellingId === booking.id ? "Cancelling..." : "❌ Cancel"}
                      </button>
                    </div>
                  )}

                  {booking.status === "IN_PROGRESS" && role === "PARENT" && (
                    <div className="mt-4 pt-4 border-t border-[var(--color-peach)] space-y-3">
                      {/* Grace period countdown */}
                      {(() => {
                        const endTime = new Date(booking.endTime);
                        const gracePeriodEnd = new Date(endTime.getTime() + 30 * 60 * 1000);
                        const now = new Date();
                        const timeRemaining = gracePeriodEnd.getTime() - now.getTime();
                        const minutesRemaining = Math.max(0, Math.floor(timeRemaining / (1000 * 60)));
                        const isInGracePeriod = timeRemaining > 0;

                        // Check if it's 30 minutes before end time
                        const thirtyMinutesBefore = new Date(endTime.getTime() - 30 * 60 * 1000);
                        const canExtend = now >= thirtyMinutesBefore && now <= endTime;

                        return (
                          <>
                            {isInGracePeriod ? (
                              <div className="bg-[var(--color-butter)] rounded-xl p-3 text-center">
                                <p className="text-sm text-[var(--color-warm-brown)]">
                                  ⏰ Grace period: {minutesRemaining} minutes remaining to complete without surcharge
                                </p>
                              </div>
                            ) : (
                              <div className="bg-[var(--color-terracotta)] rounded-xl p-3 text-center">
                                <p className="text-sm text-white">
                                  ⚠️ Grace period expired. Late completion fee may apply.
                                </p>
                              </div>
                            )}

                            {canExtend && (
                              <div className="bg-[var(--color-cream)] rounded-xl p-3 text-center">
                                <p className="text-sm text-[var(--color-warm-brown)] mb-2">
                                  📞 Admin will call you shortly. You can extend your booking by 1 hour or confirm you'll return on time.
                                </p>
                              </div>
                            )}
                          </>
                        );
                      })()}

                      <div className="flex gap-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCompleteBooking(booking.id);
                          }}
                          disabled={changingStatus === booking.id}
                          className="px-4 py-2 bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex-1"
                        >
                          {changingStatus === booking.id ? "Completing..." : "✅ Complete Booking"}
                        </button>
                        {(() => {
                          const endTime = new Date(booking.endTime);
                          const now = new Date();
                          const thirtyMinutesBefore = new Date(endTime.getTime() - 30 * 60 * 1000);
                          const canExtend = now >= thirtyMinutesBefore && now <= endTime;

                          if (canExtend) {
                            return (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  // Set default to 1 hour extension
                                  const defaultEndTime = new Date(endTime.getTime() + 60 * 60 * 1000);
                                  setExtensionEndTime(defaultEndTime.toISOString().slice(0, 16));
                                  setExtensionBooking(booking);
                                }}
                                className="px-4 py-2 bg-[var(--color-peach)] text-[var(--color-coral)] rounded-xl text-sm font-medium hover:bg-[var(--color-coral)] hover:text-white transition-colors"
                              >
                                ⏱️ Extend by 1 Hour
                              </button>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </div>
                  )}

                  {booking.status === "PENDING" && role !== "WORKER" && (
                    <div className="mt-4 pt-4 border-t border-[var(--color-peach)] flex gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCancel(booking.id);
                        }}
                        disabled={cancellingId === booking.id}
                        className="px-4 py-2 bg-[var(--color-blush)] text-[var(--color-terracotta)] rounded-xl text-sm font-medium hover:bg-[var(--color-terracotta)] hover:text-white transition-colors disabled:opacity-50"
                      >
                        {cancellingId === booking.id ? "Cancelling..." : "❌ Cancel Booking"}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openRescheduleModal(booking);
                        }}
                        className="px-4 py-2 bg-[var(--color-peach)] text-[var(--color-coral)] rounded-xl text-sm font-medium hover:bg-[var(--color-coral)] hover:text-white transition-colors"
                      >
                        📅 Reschedule
                      </button>
                      <button className="px-4 py-2 bg-[var(--color-cream)] text-[var(--color-warm-brown)] rounded-xl text-sm font-medium hover:bg-[var(--color-warm-brown)] hover:text-white transition-colors">
                        💬 Contact Support
                      </button>
                    </div>
                  )}

                  {/* Worker Actions */}
                  {booking.status === "CONFIRMED" && role === "WORKER" && (
                    <div className="mt-4 pt-4 border-t border-[var(--color-peach)] flex gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleWorkerArrive(booking.id);
                        }}
                        disabled={changingStatus === booking.id}
                        className="px-4 py-2 bg-gradient-to-r from-[var(--color-mint)] to-[var(--color-sage)] text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex-1"
                      >
                        {changingStatus === booking.id ? "Confirming..." : "✅ Confirm Arrival"}
                      </button>
                    </div>
                  )}

                  {booking.status === "IN_PROGRESS" && role === "WORKER" && (
                    <div className="mt-4 pt-4 border-t border-[var(--color-peach)] flex gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleWorkerDepart(booking.id);
                        }}
                        disabled={changingStatus === booking.id}
                        className="px-4 py-2 bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex-1"
                      >
                        {changingStatus === booking.id ? "Completing..." : "✅ Confirm Departure"}
                      </button>
                    </div>
                  )}

                  {booking.status === "COMPLETED" && role === "PARENT" && (
                    <div className="mt-4 pt-4 border-t border-[var(--color-peach)]">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!reviewStatuses[booking.id]?.clientReviewed) {
                            setReviewBooking(booking);
                            setReviewType("CLIENT_TO_WORKER");
                          }
                        }}
                        disabled={reviewStatuses[booking.id]?.clientReviewed}
                        className={`w-full px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                          reviewStatuses[booking.id]?.clientReviewed
                            ? "bg-[var(--color-cream)] text-[var(--color-warm-brown)] opacity-60 cursor-not-allowed"
                            : "bg-[var(--color-butter)] text-[var(--color-warm-brown)] hover:bg-[var(--color-coral)] hover:text-white"
                        }`}
                      >
                        {reviewStatuses[booking.id]?.clientReviewed ? "✅ Review Submitted" : "⭐ Review Worker"}
                      </button>
                    </div>
                  )}

                  {booking.status === "COMPLETED" && role === "WORKER" && (
                    <div className="mt-4 pt-4 border-t border-[var(--color-peach)] flex gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!reviewStatuses[booking.id]?.workerReviewed) {
                            setReviewBooking(booking);
                            setReviewType("WORKER_TO_CLIENT");
                          }
                        }}
                        disabled={reviewStatuses[booking.id]?.workerReviewed}
                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                          reviewStatuses[booking.id]?.workerReviewed
                            ? "bg-[var(--color-cream)] text-[var(--color-warm-brown)] opacity-60 cursor-not-allowed"
                            : "bg-[var(--color-butter)] text-[var(--color-warm-brown)] hover:bg-[var(--color-coral)] hover:text-white"
                        }`}
                      >
                        {reviewStatuses[booking.id]?.workerReviewed ? "✅ Review Submitted" : "⭐ Review Client"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 bg-white rounded-xl text-[var(--color-warm-brown)] border border-[var(--color-peach)] hover:bg-[var(--color-peach)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                ← Previous
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                  // Show first page, last page, current page, and pages around current
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          currentPage === page
                            ? "bg-[var(--color-coral)] text-white"
                            : "bg-white text-[var(--color-warm-brown)] border border-[var(--color-peach)] hover:bg-[var(--color-peach)]"
                        }`}
                      >
                        {page}
                      </button>
                    );
                  } else if (
                    page === currentPage - 2 ||
                    page === currentPage + 2
                  ) {
                    return (
                      <span key={page} className="px-2 text-[var(--color-warm-brown)]">
                        ...
                      </span>
                    );
                  }
                  return null;
                })}
              </div>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="px-4 py-2 bg-white rounded-xl text-[var(--color-warm-brown)] border border-[var(--color-peach)] hover:bg-[var(--color-peach)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next →
              </button>
            </div>
          )}

          {/* Pagination Info */}
          {filteredBookings.length > 0 && (
            <div className="text-center mt-4 text-sm text-[var(--color-warm-brown)] opacity-70">
              Showing {startIndex + 1} - {Math.min(endIndex, filteredBookings.length)} of {filteredBookings.length} booking{filteredBookings.length !== 1 ? 's' : ''}
            </div>
          )}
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
              ? "You haven't made any bookings yet. Browse our services to get started!"
              : filter === "IN_PROGRESS"
                ? "No bookings in progress at the moment."
                : `No ${filter.toLowerCase()} bookings at the moment.`}
          </p>
          {filter === "all" && role === "PARENT" && (
            <a href="/services" className="btn-primary inline-block">
              Browse Services
            </a>
          )}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleBooking && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-lg w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto scrollbar-hide">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] rounded-xl flex items-center justify-center text-2xl">
                  {rescheduleBooking.service?.icon || "📅"}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
                    Reschedule Booking
                  </h3>
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                    {rescheduleBooking.service?.name} • {rescheduleBooking.totalHours}h
                  </p>
                </div>
              </div>
              <button
                onClick={() => setRescheduleBooking(null)}
                className="w-8 h-8 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-coral)] hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Current vs New comparison */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <p className="text-xs text-[var(--color-warm-brown)] opacity-60 mb-1 uppercase tracking-wide">Current</p>
                <p className="font-bold text-[var(--color-warm-brown)]">
                  {new Date(rescheduleBooking.startTime).toLocaleDateString('en-UG', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                </p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                  {new Date(rescheduleBooking.startTime).toLocaleTimeString('en-UG', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div className={`rounded-xl p-4 ${newDate && newStartTime ? 'bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)]' : 'bg-[var(--color-peach)] border-2 border-dashed border-[var(--color-coral)]'}`}>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-60 mb-1 uppercase tracking-wide">New</p>
                {newDate && newStartTime ? (
                  <>
                    <p className="font-bold text-[var(--color-warm-brown)]">
                      {new Date(newDate).toLocaleDateString('en-UG', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      })}
                    </p>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                      {new Date(`2000-01-01T${newStartTime}`).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true
                      })}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[var(--color-coral)]">Select below ↓</p>
                )}
              </div>
            </div>

            {/* Visual Date Picker */}
            <div className="mb-6">
              <label className="block text-sm font-bold text-[var(--color-warm-brown)] mb-3">
                📅 Pick a New Date
              </label>
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 14 }, (_, i) => {
                  const date = new Date();
                  date.setDate(date.getDate() + i + 1); // Start from tomorrow
                  const dateStr = date.toISOString().split('T')[0];
                  const isSelected = newDate === dateStr;
                  const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
                  const dayNum = date.getDate();

                  return (
                    <button
                      key={dateStr}
                      onClick={() => setNewDate(dateStr)}
                      className={`p-2 rounded-xl text-center transition-all ${isSelected
                        ? 'bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg scale-105'
                        : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                        }`}
                    >
                      <div className="text-[10px] opacity-70">{dayName}</div>
                      <div className="text-lg font-bold">{dayNum}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Time Picker */}
            <div className="mb-6">
              <label className="block text-sm font-bold text-[var(--color-warm-brown)] mb-3">
                🕐 Pick a New Time
              </label>

              {/* Quick time categories */}
              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => {
                    setNewStartTime("08:00");
                    // Scroll to morning times (row 1)
                    if (timeGridRef.current) {
                      timeGridRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium transition-all ${["06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30"].includes(newStartTime)
                    ? 'bg-[var(--color-butter)] text-[var(--color-warm-brown)]'
                    : 'bg-[var(--color-cream)] text-[var(--color-warm-brown)] opacity-70'
                    }`}
                >
                  ☀️ Morning
                </button>
                <button
                  onClick={() => {
                    setNewStartTime("13:00");
                    // Scroll to afternoon times (roughly row 4)
                    if (timeGridRef.current) {
                      timeGridRef.current.scrollTo({ top: 120, behavior: 'smooth' });
                    }
                  }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium transition-all ${["12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30"].includes(newStartTime)
                    ? 'bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                    : 'bg-[var(--color-cream)] text-[var(--color-warm-brown)] opacity-70'
                    }`}
                >
                  🌤️ Afternoon
                </button>
                <button
                  onClick={() => {
                    setNewStartTime("18:00");
                    // Scroll to evening times (end of list)
                    if (timeGridRef.current) {
                      timeGridRef.current.scrollTo({ top: timeGridRef.current.scrollHeight, behavior: 'smooth' });
                    }
                  }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium transition-all ${["18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"].includes(newStartTime)
                    ? 'bg-[var(--color-lavender)] text-[var(--color-warm-brown)]'
                    : 'bg-[var(--color-cream)] text-[var(--color-warm-brown)] opacity-70'
                    }`}
                >
                  🌙 Evening
                </button>
              </div>

              {/* Time slot grid */}
              <div
                ref={timeGridRef}
                className="grid grid-cols-4 gap-2 max-h-32 overflow-y-auto scrollbar-hide scroll-smooth"
              >
                {timeSlots.map((slot) => {
                  const isSelected = newStartTime === slot.value;
                  return (
                    <button
                      key={slot.value}
                      data-time={slot.value}
                      onClick={() => setNewStartTime(slot.value)}
                      className={`py-2 px-2 rounded-lg text-sm font-medium transition-all ${isSelected
                        ? 'bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-md'
                        : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                        }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Summary */}
            {newDate && newStartTime && (
              <div className="bg-gradient-to-r from-[var(--color-mint)] to-[var(--color-sage)] rounded-xl p-4 mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">✨</span>
                  <div>
                    <p className="text-sm font-bold text-[var(--color-warm-brown)]">New Schedule</p>
                    <p className="text-[var(--color-warm-brown)]">
                      {new Date(newDate).toLocaleDateString('en-UG', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                      })} at {new Date(`2000-01-01T${newStartTime}`).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true
                      })}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Error message */}
            {rescheduleError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-sm text-red-600 flex items-center gap-2">
                <span>⚠️</span> {rescheduleError}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => setRescheduleBooking(null)}
                className="flex-1 px-4 py-3 bg-[var(--color-cream)] text-[var(--color-warm-brown)] rounded-xl font-medium hover:bg-[var(--color-peach)] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReschedule}
                disabled={rescheduling || !newDate || !newStartTime}
                className="flex-1 btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {rescheduling ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Updating...
                  </span>
                ) : (
                  "Confirm Reschedule ✓"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extension Request Modal */}
      {extensionBooking && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-lg w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto scrollbar-hide">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
                  Request Extension
                </h3>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                  Extend your booking time
                </p>
              </div>
              <button
                onClick={() => {
                  setExtensionBooking(null);
                  setExtensionEndTime("");
                  setExtensionError(null);
                }}
                className="w-8 h-8 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-coral)] hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <p className="text-sm text-[var(--color-warm-brown)] mb-2">
                  <strong>Current booking ends:</strong> {new Date(extensionBooking.endTime).toLocaleString()}
                </p>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-70">
                  Extend your booking by 1 hour at the same rate. Extension will create a new booking starting from the original end time.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  New End Time (default: 1 hour extension)
                </label>
                <input
                  type="datetime-local"
                  value={extensionEndTime || (() => {
                    const defaultEnd = new Date(extensionBooking.endTime);
                    defaultEnd.setHours(defaultEnd.getHours() + 1);
                    return defaultEnd.toISOString().slice(0, 16);
                  })()}
                  onChange={(e) => setExtensionEndTime(e.target.value)}
                  min={new Date(extensionBooking.endTime).toISOString().slice(0, 16)}
                  className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                />
                <p className="text-xs text-[var(--color-warm-brown)] opacity-60 mt-1">
                  Default: 1 hour extension (you can adjust if needed)
                </p>
              </div>

              {extensionError && (
                <div className="p-3 bg-[var(--color-terracotta)] bg-opacity-10 rounded-lg">
                  <p className="text-sm text-[var(--color-terracotta)]">{extensionError}</p>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleConfirmReturnOnTime}
                  className="btn-secondary flex-1"
                >
                  I'll Return on Time
                </button>
                <button
                  onClick={handleRequestExtension}
                  disabled={requestingExtension}
                  className="btn-primary flex-1"
                >
                  {requestingExtension ? "Requesting..." : "Extend by 1 Hour"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewBooking && reviewType && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-lg w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto scrollbar-hide">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
                  {reviewType === "CLIENT_TO_WORKER" ? "Review Worker" : "Review Client"}
                </h3>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                  Share your experience
                </p>
              </div>
              <button
                onClick={() => {
                  setReviewBooking(null);
                  setReviewRating(0);
                  setReviewComment("");
                  setReviewType(null);
                }}
                className="w-8 h-8 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-coral)] hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Rating *
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className={`text-3xl transition-transform hover:scale-110 ${
                        star <= reviewRating 
                          ? "text-[var(--color-butter)]" 
                          : "text-gray-300 opacity-40"
                      }`}
                    >
                      {star <= reviewRating ? "⭐" : "☆"}
                    </button>
                  ))}
                </div>
                {reviewRating > 0 && (
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                    {reviewRating === 5 && "Excellent"}
                    {reviewRating === 4 && "Very Good"}
                    {reviewRating === 3 && "Good"}
                    {reviewRating === 2 && "Fair"}
                    {reviewRating === 1 && "Poor"}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Review/Comment
                </label>
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                  rows={4}
                  placeholder="Share your experience..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    setReviewBooking(null);
                    setReviewRating(0);
                    setReviewComment("");
                    setReviewTags([]);
                    setReviewType(null);
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitReview}
                  disabled={submittingReview || reviewRating === 0}
                  className="btn-primary flex-1"
                >
                  {submittingReview ? "Submitting..." : "Submit Review"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}