"use client";

import { useState, useEffect } from "react";

interface Worker {
  id: string;
  userId: string;
  specialization?: string;
  hourlyRate: number;
  screeningStatus: string;
  trainingStatus: string;
  hasUniform: boolean;
  verified: boolean;
  nationalId?: string;
  lcLetterUrl?: string;
  educationDetails?: string;
  experienceLevel?: string;
  familyMember1Phone?: string;
  familyMember2Phone?: string;
  latitude?: number;
  longitude?: number;
  serviceRadius?: number;
  rejectionReason?: string;
  user?: { name: string; email: string; phone?: string };
}

export default function AdminWorkersPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    fetchWorkers();
  }, []);

  const fetchWorkers = async () => {
    try {
      const res = await fetch("/api/workers?verified=all");
      if (res.ok) {
        const data = await res.json();
        setWorkers(data.workers || []);
      }
    } catch (error) {
      console.error("Error fetching workers:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkerDetails = async (workerId: string) => {
    try {
      const res = await fetch(`/api/workers/${workerId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedWorker(data);
        setShowModal(true);
      }
    } catch (error) {
      console.error("Error fetching worker details:", error);
      alert("Failed to fetch worker details");
    }
  };

  const handleApproveScreening = async (workerId: string) => {
    setUpdatingId(workerId);
    try {
      const res = await fetch("/api/screening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workerId, status: "APPROVED" }),
      });

      if (res.ok) {
        setWorkers(workers.map(w =>
          w.id === workerId ? { ...w, screeningStatus: "APPROVED" } : w
        ));
        if (selectedWorker?.id === workerId) {
          setSelectedWorker({ ...selectedWorker, screeningStatus: "APPROVED" });
        }
        alert("Screening approved successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to approve screening");
      }
    } catch (error) {
      console.error("Error approving screening:", error);
      alert("Failed to approve screening");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRejectScreening = async () => {
    if (!selectedWorker || !rejectionReason.trim()) {
      alert("Please provide a rejection reason");
      return;
    }

    setRejectingId(selectedWorker.id);
    try {
      const res = await fetch("/api/screening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerId: selectedWorker.id,
          status: "REJECTED",
          notes: rejectionReason,
        }),
      });

      if (res.ok) {
        setWorkers(workers.map(w =>
          w.id === selectedWorker.id
            ? { ...w, screeningStatus: "REJECTED", rejectionReason }
            : w
        ));
        setShowRejectModal(false);
        setRejectionReason("");
        setSelectedWorker(null);
        setShowModal(false);
        alert("Screening rejected successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to reject screening");
      }
    } catch (error) {
      console.error("Error rejecting screening:", error);
      alert("Failed to reject screening");
    } finally {
      setRejectingId(null);
    }
  };

  const handleUpdateTraining = async (workerId: string, trainingStatus: string) => {
    setUpdatingId(workerId);
    try {
      const res = await fetch(`/api/workers/${workerId}/training`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trainingStatus }),
      });

      if (res.ok) {
        setWorkers(workers.map(w =>
          w.id === workerId ? { ...w, trainingStatus } : w
        ));
        if (selectedWorker?.id === workerId) {
          setSelectedWorker({ ...selectedWorker, trainingStatus });
        }
        alert("Training status updated successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to update training status");
      }
    } catch (error) {
      console.error("Error updating training status:", error);
      alert("Failed to update training status");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleVerify = async (workerId: string) => {
    setUpdatingId(workerId);
    try {
      const res = await fetch(`/api/workers/${workerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verified: true }),
      });

      if (res.ok) {
        setWorkers(workers.map(w =>
          w.id === workerId ? { ...w, verified: true } : w
        ));
        if (selectedWorker?.id === workerId) {
          setSelectedWorker({ ...selectedWorker, verified: true });
        }
        alert("Worker verified successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to verify worker");
      }
    } catch (error) {
      console.error("Error verifying worker:", error);
      alert("Failed to verify worker");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateUniform = async (workerId: string, hasUniform: boolean) => {
    setUpdatingId(workerId);
    try {
      const res = await fetch(`/api/workers/${workerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hasUniform }),
      });

      if (res.ok) {
        setWorkers(workers.map(w =>
          w.id === workerId ? { ...w, hasUniform } : w
        ));
        if (selectedWorker?.id === workerId) {
          setSelectedWorker({ ...selectedWorker, hasUniform });
        }
        alert(`Uniform ${hasUniform ? "issued" : "revoked"} successfully!`);
      } else {
        const data = await res.json();
        alert(data.error || "Failed to update uniform status");
      }
    } catch (error) {
      console.error("Error updating uniform status:", error);
      alert("Failed to update uniform status");
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "APPROVED": return "badge-confirmed";
      case "PENDING": return "badge-pending";
      case "IN_PROGRESS": return "badge-pending";
      case "REJECTED": return "badge-cancelled";
      default: return "bg-gray-100 text-gray-600";
    }
  };

  const formatStatusText = (status: string) => {
    switch (status) {
      case "APPROVED": return "Approved";
      case "PENDING": return "Pending";
      case "IN_PROGRESS": return "In Progress";
      case "REJECTED": return "Rejected";
      case "COMPLETED": return "Done";
      case "NOT_STARTED": return "Not Started";
      default: return status.replace("_", " ");
    }
  };

  const filteredWorkers = workers.filter(w => {
    if (filter === "all") {
      // Continue to search filter
    } else if (filter === "verified") {
      if (!w.verified) return false;
    } else if (filter === "pending") {
      if (w.screeningStatus !== "PENDING") return false;
    } else if (filter === "approved") {
      if (w.screeningStatus !== "APPROVED") return false;
    } else if (filter === "rejected") {
      if (w.screeningStatus !== "REJECTED") return false;
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesName = w.user?.name?.toLowerCase().includes(query);
      const matchesEmail = w.user?.email?.toLowerCase().includes(query);
      if (!matchesName && !matchesEmail) return false;
    }

    return true;
  });

  // Pagination
  const totalPages = Math.ceil(filteredWorkers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedWorkers = filteredWorkers.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery]);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
            Worker Management 👥
          </h1>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            Manage and verify caregivers on the platform
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-4 gap-4">
        {[
          { label: "Total Workers", value: workers.length, icon: "👥" },
          { label: "Verified", value: workers.filter(w => w.verified).length, icon: "✅" },
          { label: "Pending Review", value: workers.filter(w => w.screeningStatus === "PENDING").length, icon: "🔍" },
          { label: "With Uniform", value: workers.filter(w => w.hasUniform).length, icon: "👔" },
        ].map((stat, idx) => (
          <div key={idx} className="bg-white rounded-xl p-4 border border-[var(--color-peach)]">
            <div className="flex items-center gap-3">
              <span className="text-2xl">{stat.icon}</span>
              <div>
                <p className="text-2xl font-bold text-[var(--color-warm-brown)]">{stat.value}</p>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-70">{stat.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-xl p-4 border border-[var(--color-peach)]">
        <div className="flex flex-col sm:flex-row gap-4">
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
          />
          <div className="flex flex-wrap gap-2">
            {[
              { key: "all", label: "All Workers" },
              { key: "verified", label: "Verified" },
              { key: "pending", label: "Pending Review" },
              { key: "approved", label: "Approved" },
              { key: "rejected", label: "Rejected" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  filter === tab.key
                    ? "bg-[var(--color-soft-navy)] text-white"
                    : "text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Workers table */}
      {loading ? (
        <div className="bg-white rounded-xl p-8 text-center border border-[var(--color-peach)]">
          <div className="animate-pulse">Loading workers...</div>
        </div>
      ) : paginatedWorkers.length > 0 ? (
        <div className="bg-white rounded-xl border border-[var(--color-peach)] overflow-hidden">
          <div className="overflow-y-auto max-h-[700px]">
            <table className="w-full table-fixed">
              <thead className="bg-[var(--color-cream)] sticky top-0 z-10">
                <tr>
                  <th className="w-[25%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Worker</th>
                  <th className="w-[18%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Specialization</th>
                  <th className="w-[12%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Phone Number</th>
                  <th className="w-[12%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Screening</th>
                  <th className="w-[12%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Training</th>
                  <th className="w-[10%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Uniform</th>
                  <th className="w-[11%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-peach)]">
                {paginatedWorkers.map((worker) => (
                  <tr key={worker.id} className="hover:bg-[var(--color-cream)] transition-colors">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-base flex-shrink-0">
                          👤
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[var(--color-warm-brown)] truncate text-sm">
                            {worker.user?.name || "Unknown"}
                          </p>
                          <p className="text-xs text-[var(--color-warm-brown)] opacity-70 truncate">
                            {worker.user?.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[var(--color-warm-brown)] text-sm">
                      <span className="truncate block">{worker.specialization || "Not set"}</span>
                    </td>
                    <td className="px-4 py-4 text-[var(--color-warm-brown)] text-sm">
                      {worker.user?.phone || "Not provided"}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`badge ${getStatusBadge(worker.screeningStatus)} !text-[10px] !px-2 !py-1 !leading-tight whitespace-nowrap`}>
                        {formatStatusText(worker.screeningStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`badge ${
                        worker.trainingStatus === "COMPLETED" ? "badge-completed" :
                        worker.trainingStatus === "IN_PROGRESS" ? "badge-pending" : "bg-gray-100 text-gray-600"
                      } !text-[10px] !px-2 !py-1 !leading-tight whitespace-nowrap`}>
                        {formatStatusText(worker.trainingStatus)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUpdateUniform(worker.id, !worker.hasUniform);
                        }}
                        disabled={updatingId === worker.id}
                        className={`px-2 py-1 rounded text-xs font-medium transition-opacity disabled:opacity-50 ${
                          worker.hasUniform
                            ? "bg-[var(--color-forest)] text-white"
                            : "bg-gray-200 text-gray-600"
                        }`}
                        title={worker.hasUniform ? "Click to revoke uniform" : "Click to issue uniform"}
                      >
                        {worker.hasUniform ? "✓ Issued" : "Not Issued"}
                      </button>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            fetchWorkerDetails(worker.id);
                          }}
                          className="text-[var(--color-coral)] text-xs font-medium hover:underline"
                        >
                          View
                        </button>
                        {(worker.screeningStatus === "PENDING" || worker.screeningStatus === "IN_PROGRESS") && (
                          <div className="flex gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleApproveScreening(worker.id);
                              }}
                              disabled={updatingId === worker.id}
                              className="text-[10px] px-2 py-0.5 bg-[var(--color-mint)] text-[var(--color-forest)] rounded disabled:opacity-50"
                              title="Approve Screening"
                            >
                              ✓
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedWorker(worker);
                                setShowRejectModal(true);
                              }}
                              className="text-[10px] px-2 py-0.5 bg-[var(--color-terracotta)] text-white rounded"
                              title="Reject Screening"
                            >
                              ✕
                            </button>
                          </div>
                        )}
                        {worker.screeningStatus === "APPROVED" && worker.trainingStatus === "NOT_STARTED" && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpdateTraining(worker.id, "IN_PROGRESS");
                            }}
                            disabled={updatingId === worker.id}
                            className="text-[10px] px-2 py-0.5 bg-[var(--color-butter)] text-[var(--color-warm-brown)] rounded disabled:opacity-50"
                            title="Start Training"
                          >
                            Start
                          </button>
                        )}
                        {worker.screeningStatus === "APPROVED" && worker.trainingStatus === "IN_PROGRESS" && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUpdateTraining(worker.id, "COMPLETED");
                            }}
                            disabled={updatingId === worker.id}
                            className="text-[10px] px-2 py-0.5 bg-[var(--color-mint)] text-[var(--color-forest)] rounded disabled:opacity-50"
                            title="Complete Training"
                          >
                            Complete
                          </button>
                        )}
                        {worker.screeningStatus === "APPROVED" && worker.trainingStatus === "COMPLETED" && !worker.verified && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVerify(worker.id);
                            }}
                            disabled={updatingId === worker.id}
                            className="text-[10px] px-2 py-0.5 bg-[var(--color-coral)] text-white rounded disabled:opacity-50"
                            title="Verify Worker"
                          >
                            Verify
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
        <div className="bg-white rounded-xl p-12 text-center border border-[var(--color-peach)]">
          <div className="w-20 h-20 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-4xl mx-auto mb-4">
            👥
          </div>
          <h3 className="text-xl font-bold text-[var(--color-warm-brown)] mb-2">No Workers Found</h3>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            {filter === "all" ? "No workers have registered yet." : `No workers match the "${filter}" filter.`}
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
      {filteredWorkers.length > 0 && (
        <p className="text-sm text-[var(--color-warm-brown)] opacity-70 text-center">
          Showing {startIndex + 1} - {Math.min(endIndex, filteredWorkers.length)} of {filteredWorkers.length} workers
        </p>
      )}

      {/* Worker Details Modal */}
      {showModal && selectedWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-4xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                Worker Profile
              </h3>
              <button
                onClick={() => {
                  setShowModal(false);
                  setSelectedWorker(null);
                }}
                className="w-10 h-10 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-blush)] transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Basic Information */}
              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Basic Information</h4>
                <div className="space-y-2 text-sm">
                  <p><strong>Name:</strong> {selectedWorker.user?.name || "N/A"}</p>
                  <p><strong>Email:</strong> {selectedWorker.user?.email || "N/A"}</p>
                  <p><strong>Phone:</strong> {selectedWorker.user?.phone || "N/A"}</p>
                  <p><strong>Specialization:</strong> {selectedWorker.specialization || "Not set"}</p>
                  <p><strong>Hourly Rate:</strong> UGX {selectedWorker.hourlyRate.toLocaleString()}/hr</p>
                </div>
              </div>

              {/* Status Information */}
              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Status</h4>
                <div className="space-y-2 text-sm">
                  <p>
                    <strong>Screening:</strong>{" "}
                    <span className={`badge ${getStatusBadge(selectedWorker.screeningStatus)}`}>
                      {selectedWorker.screeningStatus}
                    </span>
                  </p>
                  <p>
                    <strong>Training:</strong>{" "}
                    <span className={`badge ${
                      selectedWorker.trainingStatus === "COMPLETED" ? "badge-completed" :
                      selectedWorker.trainingStatus === "IN_PROGRESS" ? "badge-pending" : "bg-gray-100 text-gray-600"
                    }`}>
                      {selectedWorker.trainingStatus.replace("_", " ")}
                    </span>
                  </p>
                  <p>
                    <strong>Verified:</strong> {selectedWorker.verified ? "✅ Yes" : "❌ No"}
                  </p>
                  <p>
                    <strong>Uniform:</strong> {selectedWorker.hasUniform ? "✅ Issued" : "❌ Not issued"}
                  </p>
                </div>
              </div>

              {/* Documents */}
              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Documents</h4>
                <div className="space-y-2 text-sm">
                  <p>
                    <strong>National ID:</strong>{" "}
                    {selectedWorker.nationalId ? (
                      <a href={selectedWorker.nationalId} target="_blank" rel="noopener noreferrer" className="text-[var(--color-coral)] hover:underline">
                        View Document
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </p>
                  <p>
                    <strong>LC Letter:</strong>{" "}
                    {selectedWorker.lcLetterUrl ? (
                      <a href={selectedWorker.lcLetterUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--color-coral)] hover:underline">
                        View Document
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </p>
                </div>
              </div>

              {/* Additional Information */}
              <div className="bg-[var(--color-cream)] rounded-xl p-4">
                <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Additional Information</h4>
                <div className="space-y-2 text-sm">
                  <p><strong>Education:</strong> {selectedWorker.educationDetails || "Not provided"}</p>
                  <p><strong>Experience Level:</strong> {selectedWorker.experienceLevel || "Not provided"}</p>
                  <p><strong>Family Contact 1:</strong> {selectedWorker.familyMember1Phone || "Not provided"}</p>
                  <p><strong>Family Contact 2:</strong> {selectedWorker.familyMember2Phone || "Not provided"}</p>
                  {selectedWorker.latitude && selectedWorker.longitude && (
                    <p>
                      <strong>Location:</strong> {selectedWorker.latitude.toFixed(4)}, {selectedWorker.longitude.toFixed(4)}
                    </p>
                  )}
                  {selectedWorker.serviceRadius && (
                    <p><strong>Service Radius:</strong> {selectedWorker.serviceRadius} km</p>
                  )}
                </div>
              </div>

              {selectedWorker.rejectionReason && (
                <div className="bg-[var(--color-blush)] rounded-xl p-4 md:col-span-2">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-2">Rejection Reason</h4>
                  <p className="text-sm text-[var(--color-warm-brown)]">{selectedWorker.rejectionReason}</p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-6 pt-6 border-t border-[var(--color-peach)] space-y-3">
              {/* Screening Actions */}
              {selectedWorker.screeningStatus === "PENDING" || selectedWorker.screeningStatus === "IN_PROGRESS" ? (
                <div className="flex gap-3">
                  <button
                    onClick={() => handleApproveScreening(selectedWorker.id)}
                    disabled={updatingId === selectedWorker.id}
                    className="flex-1 px-4 py-2 bg-[var(--color-mint)] text-[var(--color-forest)] rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {updatingId === selectedWorker.id ? "Processing..." : "✅ Approve Screening"}
                  </button>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    className="flex-1 px-4 py-2 bg-[var(--color-terracotta)] text-white rounded-xl font-medium hover:opacity-90 transition-opacity"
                  >
                    ❌ Reject Screening
                  </button>
                </div>
              ) : null}

              {/* Training Actions */}
              {selectedWorker.screeningStatus === "APPROVED" && (
                <div className="flex gap-3">
                  {selectedWorker.trainingStatus === "NOT_STARTED" && (
                    <button
                      onClick={() => handleUpdateTraining(selectedWorker.id, "IN_PROGRESS")}
                      disabled={updatingId === selectedWorker.id}
                      className="px-4 py-2 bg-[var(--color-butter)] text-[var(--color-warm-brown)] rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {updatingId === selectedWorker.id ? "Processing..." : "Start Training"}
                    </button>
                  )}
                  {selectedWorker.trainingStatus === "IN_PROGRESS" && (
                    <button
                      onClick={() => handleUpdateTraining(selectedWorker.id, "COMPLETED")}
                      disabled={updatingId === selectedWorker.id}
                      className="px-4 py-2 bg-[var(--color-mint)] text-[var(--color-forest)] rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {updatingId === selectedWorker.id ? "Processing..." : "Complete Training"}
                    </button>
                  )}
                </div>
              )}

              {/* Verification */}
              {selectedWorker.screeningStatus === "APPROVED" &&
                selectedWorker.trainingStatus === "COMPLETED" &&
                !selectedWorker.verified && (
                  <button
                    onClick={() => handleVerify(selectedWorker.id)}
                    disabled={updatingId === selectedWorker.id}
                    className="w-full px-4 py-2 bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {updatingId === selectedWorker.id ? "Processing..." : "✅ Verify Worker"}
                  </button>
                )}

              {/* Uniform Management */}
              <div className="flex gap-3 pt-3 border-t border-[var(--color-peach)]">
                <button
                  onClick={() => handleUpdateUniform(selectedWorker.id, !selectedWorker.hasUniform)}
                  disabled={updatingId === selectedWorker.id}
                  className={`flex-1 px-4 py-2 rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50 ${
                    selectedWorker.hasUniform
                      ? "bg-[var(--color-terracotta)] text-white"
                      : "bg-[var(--color-forest)] text-white"
                  }`}
                >
                  {updatingId === selectedWorker.id
                    ? "Processing..."
                    : selectedWorker.hasUniform
                    ? "❌ Revoke Uniform"
                    : "✅ Issue Uniform"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Modal */}
      {showRejectModal && selectedWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-lg w-full shadow-2xl">
            <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-4">
              Reject Screening
            </h3>
            <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-4">
              Please provide a reason for rejecting this worker's screening application.
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter rejection reason..."
              className="w-full px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)] min-h-[120px]"
            />
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionReason("");
                }}
                className="flex-1 px-4 py-2 bg-[var(--color-peach)] text-[var(--color-warm-brown)] rounded-xl font-medium hover:bg-[var(--color-blush)] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRejectScreening}
                disabled={!rejectionReason.trim() || rejectingId === selectedWorker.id}
                className="flex-1 px-4 py-2 bg-[var(--color-terracotta)] text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {rejectingId === selectedWorker.id ? "Processing..." : "Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
