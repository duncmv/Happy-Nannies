"use client";

import { useState, useEffect } from "react";

interface Worker {
  id: string;
  userId: string;
  specialization?: string;
  screeningStatus: string;
  trainingStatus: string;
  hasUniform: boolean;
  verified: boolean;
  nationalId?: string;
  lcLetterUrl?: string;
  educationDetails?: string;
  experienceLevel?: string;
  user?: { name: string; email: string; phone?: string };
  createdAt: string;
}

export default function AdminScreeningPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);

  useEffect(() => {
    const fetchWorkers = async () => {
      try {
        const res = await fetch("/api/workers?verified=all");
        if (res.ok) {
          const data = await res.json();
          // Filter to only show pending screenings
          const pendingWorkers = (data.workers || []).filter(
            (w: Worker) => w.screeningStatus === "PENDING"
          );
          setWorkers(pendingWorkers);
        }
      } catch (error) {
        console.error("Error fetching workers:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchWorkers();
  }, []);

  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchWorkerDetails = async (workerId: string) => {
    try {
      const res = await fetch(`/api/workers/${workerId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedWorker(data);
      }
    } catch (error) {
      console.error("Error fetching worker details:", error);
    }
  };

  const handleApprove = async (workerId: string) => {
    setUpdatingId(workerId);
    try {
      const res = await fetch("/api/screening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workerId, status: "APPROVED" }),
      });

      if (res.ok) {
        setWorkers(workers.filter(w => w.id !== workerId));
        setSelectedWorker(null);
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

  const handleReject = (workerId: string) => {
    setSelectedWorker(workers.find(w => w.id === workerId) || null);
    setShowRejectModal(true);
  };

  const confirmReject = async () => {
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
        setWorkers(workers.filter(w => w.id !== selectedWorker.id));
        setSelectedWorker(null);
        setShowRejectModal(false);
        setRejectionReason("");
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

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
          Screening Queue 🔍
        </h1>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Review and approve worker applications
        </p>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-[var(--color-butter)] to-[var(--color-peach)] rounded-xl p-6">
          <div className="flex items-center gap-4">
            <span className="text-4xl">⏳</span>
            <div>
              <p className="text-3xl font-bold text-[var(--color-warm-brown)]">{workers.length}</p>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Pending Review</p>
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)] rounded-xl p-6">
          <div className="flex items-center gap-4">
            <span className="text-4xl">✅</span>
            <div>
              <p className="text-3xl font-bold text-[var(--color-warm-brown)]">87</p>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Approved This Month</p>
            </div>
          </div>
        </div>
        <div className="bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] rounded-xl p-6">
          <div className="flex items-center gap-4">
            <span className="text-4xl">📊</span>
            <div>
              <p className="text-3xl font-bold text-[var(--color-warm-brown)]">94%</p>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Approval Rate</p>
            </div>
          </div>
        </div>
      </div>

      {/* Screening checklist info */}
      <div className="bg-white rounded-xl p-6 border border-[var(--color-peach)]">
        <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
          <span className="text-xl">📋</span>
          Screening Checklist
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          {[
            { icon: "🆔", label: "ID Verification", desc: "National ID or Passport" },
            { icon: "📞", label: "Reference Check", desc: "2+ professional references" },
            { icon: "🔍", label: "Background Check", desc: "Criminal record clearance" },
            { icon: "🎓", label: "Qualification Check", desc: "Education & certifications" },
          ].map((item, idx) => (
            <div key={idx} className="flex items-start gap-3 p-3 bg-[var(--color-cream)] rounded-xl">
              <span className="text-2xl">{item.icon}</span>
              <div>
                <p className="font-medium text-[var(--color-warm-brown)]">{item.label}</p>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-70">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pending applications */}
      {loading ? (
        <div className="bg-white rounded-xl p-8 text-center border border-[var(--color-peach)]">
          <div className="animate-pulse">Loading applications...</div>
        </div>
      ) : workers.length > 0 ? (
        <div className="grid lg:grid-cols-2 gap-4">
          {workers.map((worker, idx) => (
            <div
              key={worker.id}
              className="bg-white rounded-xl p-6 border border-[var(--color-peach)] hover:shadow-lg transition-all animate-slide-up"
              style={{ animationDelay: `${idx * 0.1}s` }}
            >
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-2xl">
                  👤
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-[var(--color-warm-brown)] text-lg">
                    {worker.user?.name || "Unknown Applicant"}
                  </h3>
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                    {worker.user?.email}
                  </p>
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                    Applied for: <span className="font-medium">{worker.specialization || "General Care"}</span>
                  </p>
                </div>
                <span className="badge badge-pending">Pending</span>
              </div>

              <div className="mt-4 pt-4 border-t border-[var(--color-peach)]">
                <div className="grid grid-cols-4 gap-2 mb-4">
                  {[
                    { icon: "🆔", checked: false },
                    { icon: "📞", checked: false },
                    { icon: "🔍", checked: false },
                    { icon: "🎓", checked: false },
                  ].map((item, i) => (
                    <div
                      key={i}
                      className={`text-center p-2 rounded-lg ${item.checked ? "bg-[var(--color-mint)]" : "bg-[var(--color-cream)]"
                        }`}
                    >
                      <span className="text-xl">{item.icon}</span>
                    </div>
                  ))}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      fetchWorkerDetails(worker.id);
                    }}
                    className="flex-1 btn-secondary text-sm py-2"
                  >
                    Review Details
                  </button>
                  <button
                    onClick={() => handleApprove(worker.id)}
                    disabled={updatingId === worker.id}
                    className="flex-1 btn-primary text-sm py-2 disabled:opacity-50"
                  >
                    {updatingId === worker.id ? "Processing..." : "Approve"}
                  </button>
                  <button
                    onClick={() => handleReject(worker.id)}
                    className="flex-1 px-4 py-2 bg-[var(--color-terracotta)] text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl p-12 text-center border border-[var(--color-peach)]">
          <div className="w-24 h-24 bg-[var(--color-mint)] rounded-full flex items-center justify-center text-5xl mx-auto mb-6">
            ✅
          </div>
          <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
            All Caught Up!
          </h3>
          <p className="text-[var(--color-warm-brown)] opacity-70 max-w-md mx-auto">
            No pending applications to review. Great job keeping the screening queue clear!
          </p>
        </div>
      )}

      {/* Review Modal */}
      {selectedWorker && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="bg-white rounded-3xl p-8 max-w-lg w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                Review Application
              </h3>
              <button
                onClick={() => setSelectedWorker(null)}
                className="w-10 h-10 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-blush)] transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-4 p-4 bg-[var(--color-cream)] rounded-xl mb-6">
              <div className="w-16 h-16 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-3xl">
                👤
              </div>
              <div>
                <h4 className="font-bold text-[var(--color-warm-brown)] text-lg">
                  {selectedWorker.user?.name}
                </h4>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                  {selectedWorker.user?.email}
                </p>
              </div>
            </div>

            <div className="space-y-4 mb-6">
              <div className="flex justify-between items-center p-3 bg-[var(--color-cream)] rounded-xl">
                <span className="text-[var(--color-warm-brown)]">Specialization</span>
                <span className="font-medium text-[var(--color-warm-brown)]">
                  {selectedWorker.specialization || "Not specified"}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-[var(--color-cream)] rounded-xl">
                <span className="text-[var(--color-warm-brown)]">Training Status</span>
                <span className="font-medium text-[var(--color-warm-brown)]">
                  {selectedWorker.trainingStatus.replace("_", " ")}
                </span>
              </div>
              {selectedWorker.educationDetails && (
                <div className="p-3 bg-[var(--color-cream)] rounded-xl">
                  <span className="text-[var(--color-warm-brown)] font-medium">Education:</span>
                  <p className="text-sm text-[var(--color-warm-brown)] mt-1">{selectedWorker.educationDetails}</p>
                </div>
              )}
              {selectedWorker.experienceLevel && (
                <div className="flex justify-between items-center p-3 bg-[var(--color-cream)] rounded-xl">
                  <span className="text-[var(--color-warm-brown)]">Experience Level</span>
                  <span className="font-medium text-[var(--color-warm-brown)]">
                    {selectedWorker.experienceLevel}
                  </span>
                </div>
              )}
              {(selectedWorker.nationalId || selectedWorker.lcLetterUrl) && (
                <div className="p-3 bg-[var(--color-cream)] rounded-xl">
                  <span className="text-[var(--color-warm-brown)] font-medium">Documents:</span>
                  <div className="mt-2 space-y-2">
                    {selectedWorker.nationalId && (
                      <a
                        href={selectedWorker.nationalId}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-sm text-[var(--color-coral)] hover:underline"
                      >
                        📄 National ID
                      </a>
                    )}
                    {selectedWorker.lcLetterUrl && (
                      <a
                        href={selectedWorker.lcLetterUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-sm text-[var(--color-coral)] hover:underline"
                      >
                        📄 LC Letter
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3 mb-6">
              <h4 className="font-bold text-[var(--color-warm-brown)]">Screening Checklist</h4>
              {[
                { label: "ID Verification", icon: "🆔" },
                { label: "Reference Check", icon: "📞" },
                { label: "Background Check", icon: "🔍" },
                { label: "Qualification Check", icon: "🎓" },
              ].map((item, idx) => (
                <label key={idx} className="flex items-center gap-3 p-3 bg-[var(--color-cream)] rounded-xl cursor-pointer">
                  <input type="checkbox" className="w-5 h-5 accent-[var(--color-coral)]" />
                  <span className="text-xl">{item.icon}</span>
                  <span className="text-[var(--color-warm-brown)]">{item.label}</span>
                </label>
              ))}
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => {
                  setShowRejectModal(true);
                }}
                className="flex-1 btn-secondary text-[var(--color-terracotta)] border-[var(--color-terracotta)]"
              >
                Reject
              </button>
              <button
                onClick={() => handleApprove(selectedWorker.id)}
                disabled={updatingId === selectedWorker.id}
                className="flex-1 btn-primary disabled:opacity-50"
              >
                {updatingId === selectedWorker.id ? "Processing..." : "Approve & Proceed"}
              </button>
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
              Please provide a reason for rejecting {selectedWorker.user?.name}'s screening application.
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
                onClick={confirmReject}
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