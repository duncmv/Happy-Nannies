"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

interface Booking {
  id: string;
  status: string;
  totalAmount?: number;
  actualEndTime?: string;
  service?: { name: string; type: string };
  worker?: { id: string; name: string };
  totalHours?: number;
  hourlyRate?: number;
  subtotal?: number;
}

interface PayrollEntry {
  id: string;
  workerId: string;
  workerName?: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  notes?: string;
}

interface WorkerEarnings {
  workerId: string;
  workerName: string;
  totalEarnings: number;
  totalPaid: number;
  outstanding: number;
}

type Period = "today" | "week" | "month" | "year" | "all";

export default function AdminFinancesPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const role = (session?.user as any)?.role;

  useEffect(() => {
    if (session && role !== "ADMIN") {
      router.push("/dashboard");
    }
  }, [session, role, router]);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payrollEntries, setPayrollEntries] = useState<PayrollEntry[]>([]);
  const [workerEarnings, setWorkerEarnings] = useState<Record<string, number>>({});
  const [workerPaid, setWorkerPaid] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>("month");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState<WorkerEarnings | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("MOBILE_MONEY");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [recordingPayment, setRecordingPayment] = useState(false);

  useEffect(() => {
    if (role === "ADMIN") {
      fetchData();
    }
  }, [role, period]);

  const fetchData = async () => {
    try {
      // Fetch all completed bookings
      const bookingsRes = await fetch("/api/bookings");
      if (bookingsRes.ok) {
        const bookingsData = await bookingsRes.json();
        setBookings(bookingsData.bookings || []);
      }

      // Fetch payroll entries
      const payrollRes = await fetch("/api/payroll");
      if (payrollRes.ok) {
        const payrollData = await payrollRes.json();
        setPayrollEntries(payrollData.entries || []);
        setWorkerEarnings(payrollData.earnings || {});
        setWorkerPaid(payrollData.paid || {});
      }
    } catch (error) {
      console.error("Error fetching finances data:", error);
    } finally {
      setLoading(false);
    }
  };

  const getPeriodDates = (): { start: Date; end: Date } => {
    const now = new Date();
    const end = new Date(now);
    let start = new Date(now);

    switch (period) {
      case "today":
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        break;
      case "week":
        start.setDate(now.getDate() - now.getDay());
        start.setHours(0, 0, 0, 0);
        break;
      case "month":
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        break;
      case "year":
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
        break;
      case "all":
        start = new Date(0); // Beginning of time
        break;
    }

    return { start, end };
  };

  const calculateRevenue = (): number => {
    const { start, end } = getPeriodDates();
    return bookings
      .filter(b => {
        if (b.status !== "COMPLETED") return false;
        if (period === "all") return true;
        if (!b.actualEndTime) return false;
        const endTime = new Date(b.actualEndTime);
        return endTime >= start && endTime <= end;
      })
      .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
  };

  const calculatePayrollExpenditure = (): number => {
    const { start, end } = getPeriodDates();
    return payrollEntries
      .filter(e => {
        if (period === "all") return true;
        const paymentDate = new Date(e.paymentDate);
        return paymentDate >= start && paymentDate <= end;
      })
      .reduce((sum, e) => sum + e.amount, 0);
  };

  // Calculate worker earnings for the period from bookings
  const calculateWorkerEarningsForPeriod = (): Record<string, number> => {
    const { start, end } = getPeriodDates();
    const periodEarnings: Record<string, number> = {};

    bookings
      .filter(b => {
        if (b.status !== "COMPLETED" || !b.actualEndTime || !b.worker?.id) return false;
        if (period === "all") return true;
        const endTime = new Date(b.actualEndTime);
        return endTime >= start && endTime <= end;
      })
      .forEach(b => {
        const workerId = b.worker!.id;
        // Use subtotal if available, otherwise calculate from hours and rate
        const earnings = b.subtotal || (b.totalHours && b.hourlyRate ? b.totalHours * b.hourlyRate : 0);
        periodEarnings[workerId] = (periodEarnings[workerId] || 0) + earnings;
      });

    return periodEarnings;
  };

  const [workers, setWorkers] = useState<Array<{ id: string; userId: string; user?: { name: string } }>>([]);

  useEffect(() => {
    if (role === "ADMIN") {
      fetchWorkers();
    }
  }, [role]);

  const fetchWorkers = async () => {
    try {
      const res = await fetch("/api/workers?verified=all");
      if (res.ok) {
        const data = await res.json();
        setWorkers(data.workers || []);
      }
    } catch (error) {
      console.error("Error fetching workers:", error);
    }
  };

  const getOutstandingWorkers = (): WorkerEarnings[] => {
    const workersList: WorkerEarnings[] = [];
    const periodEarnings = calculateWorkerEarningsForPeriod();
    
    // For the period view, show workers with earnings in this period
    // For outstanding, we still use all-time earnings vs all-time paid
    Object.keys(workerEarnings).forEach(workerId => {
      const allTimeEarnings = workerEarnings[workerId] || 0;
      const paid = workerPaid[workerId] || 0;
      const outstanding = allTimeEarnings - paid;
      const periodEarned = periodEarnings[workerId] || 0;

      // Show workers who have earnings in this period OR have outstanding balance
      if (periodEarned > 0 || outstanding > 0) {
        // Get worker name from workers list
        const worker = workers.find(w => w.id === workerId);
        const workerName = worker?.user?.name || payrollEntries.find(e => e.workerId === workerId)?.workerName || `Worker ${workerId.substring(0, 8)}`;
        
        workersList.push({
          workerId,
          workerName,
          totalEarnings: allTimeEarnings,
          totalPaid: paid,
          outstanding,
        });
      }
    });

    return workersList.sort((a, b) => b.outstanding - a.outstanding);
  };

  const recordPayment = async () => {
    if (!selectedWorker || !paymentAmount || parseFloat(paymentAmount) <= 0) {
      alert("Please enter a valid payment amount");
      return;
    }

    setRecordingPayment(true);
    try {
      const res = await fetch("/api/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerId: selectedWorker.workerId,
          amount: Math.round(parseFloat(paymentAmount)),
          paymentDate: new Date().toISOString(),
          paymentMethod: paymentMethod,
          notes: paymentNotes || undefined,
        }),
      });

      if (res.ok) {
        setShowPaymentModal(false);
        setSelectedWorker(null);
        setPaymentAmount("");
        setPaymentNotes("");
        fetchData(); // Refresh data
        alert("Payment recorded successfully!");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to record payment");
      }
    } catch (error) {
      console.error("Error recording payment:", error);
      alert("Failed to record payment");
    } finally {
      setRecordingPayment(false);
    }
  };

  const revenue = calculateRevenue();
  const payrollExpenditure = calculatePayrollExpenditure();
  const balance = revenue - payrollExpenditure;

  // Revenue breakdown by service
  const revenueByService = bookings
    .filter(b => {
      if (b.status !== "COMPLETED") return false;
      if (period === "all") return true;
      if (!b.actualEndTime) return false;
      const { start, end } = getPeriodDates();
      const endTime = new Date(b.actualEndTime);
      return endTime >= start && endTime <= end;
    })
    .reduce((acc, b) => {
      const serviceName = b.service?.name || "Unknown";
      acc[serviceName] = (acc[serviceName] || 0) + (Number(b.totalAmount) || 0);
      return acc;
    }, {} as Record<string, number>);

  // Calculate previous period for comparison
  const getPreviousPeriodDates = (): { start: Date; end: Date } => {
    const { start, end } = getPeriodDates();
    const duration = end.getTime() - start.getTime();
    return {
      start: new Date(start.getTime() - duration),
      end: new Date(start.getTime() - 1),
    };
  };

  const previousRevenue = bookings
    .filter(b => {
      if (b.status !== "COMPLETED" || !b.actualEndTime) return false;
      const { start, end } = getPreviousPeriodDates();
      const endTime = new Date(b.actualEndTime);
      return endTime >= start && endTime <= end;
    })
    .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);

  const revenueGrowth = previousRevenue > 0
    ? ((revenue - previousRevenue) / previousRevenue) * 100
    : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[var(--color-warm-brown)]">Loading finances...</p>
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
          💰 Finances
        </h1>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Track revenue, payroll, and financial performance
        </p>
      </div>

      {/* Period Selector */}
      <div className="bg-white rounded-2xl p-4 border border-[var(--color-peach)]">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "today", label: "Today" },
            { key: "week", label: "This Week" },
            { key: "month", label: "This Month" },
            { key: "year", label: "This Year" },
            { key: "all", label: "All Time" },
          ].map((p) => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key as Period)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                period === p.key
                  ? "bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white"
                  : "bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Financial Overview Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        {/* Revenue Card */}
        <div className="bg-gradient-to-br from-[var(--color-soft-navy)] to-[var(--color-warm-brown)] rounded-2xl p-6 text-white">
          <div className="flex items-center justify-between mb-3">
            <span className="text-3xl">💰</span>
            {revenueGrowth !== 0 && (
              <span className={`text-xs font-medium px-2 py-1 bg-white/20 rounded-full ${
                revenueGrowth > 0 ? "text-green-200" : "text-red-200"
              }`}>
                {revenueGrowth > 0 ? "+" : ""}{revenueGrowth.toFixed(1)}%
              </span>
            )}
          </div>
          <p className="text-white/70 mb-1">Revenue</p>
          <p className="text-3xl font-bold">UGX {revenue.toLocaleString()}</p>
        </div>

        {/* Payroll/Expenditure Card */}
        <div className="bg-gradient-to-br from-[var(--color-terracotta)] to-[var(--color-coral)] rounded-2xl p-6 text-white">
          <div className="flex items-center justify-between mb-3">
            <span className="text-3xl">💸</span>
          </div>
          <p className="text-white/70 mb-1">Payroll Expenditure</p>
          <p className="text-3xl font-bold">UGX {payrollExpenditure.toLocaleString()}</p>
        </div>

        {/* Balance Card */}
        <div className={`rounded-2xl p-6 ${
          balance >= 0
            ? "bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)] text-[var(--color-forest)]"
            : "bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] text-[var(--color-warm-brown)]"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-3xl">⚖️</span>
          </div>
          <p className="opacity-70 mb-1">Net Balance</p>
          <p className="text-3xl font-bold">UGX {balance.toLocaleString()}</p>
        </div>
      </div>

      {/* Revenue Breakdown by Service */}
      <div className="bg-white rounded-2xl p-6 border border-[var(--color-peach)]">
        <h3 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4">
          Revenue Breakdown by Service
        </h3>
        {Object.keys(revenueByService).length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(revenueByService).map(([service, amount]) => {
              const count = bookings.filter(
                b => b.service?.name === service && b.status === "COMPLETED"
              ).length;
              return (
                <div key={service} className="bg-[var(--color-cream)] rounded-xl p-4">
                  <p className="font-medium text-[var(--color-warm-brown)] mb-1">{service}</p>
                  <p className="text-2xl font-bold text-[var(--color-coral)]">
                    UGX {amount.toLocaleString()}
                  </p>
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                    {count} booking{count !== 1 ? "s" : ""}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No revenue data for this period</p>
        )}
      </div>

      {/* Payroll Management */}
      <div className="bg-white rounded-2xl p-6 border border-[var(--color-peach)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
            Payroll Management
          </h3>
        </div>

        {/* Outstanding Earnings */}
        <div className="mb-6">
          <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">
            Workers with Outstanding Earnings
          </h4>
          {getOutstandingWorkers().length > 0 ? (
            <div className="space-y-3">
              {getOutstandingWorkers().slice(0, 10).map((worker) => (
                <div
                  key={worker.workerId}
                  className="flex items-center justify-between p-4 bg-[var(--color-cream)] rounded-xl"
                >
                  <div>
                    <p className="font-medium text-[var(--color-warm-brown)]">{worker.workerName}</p>
                    <div className="flex gap-4 text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                      <span>Earned: UGX {worker.totalEarnings.toLocaleString()}</span>
                      <span>Paid: UGX {worker.totalPaid.toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-[var(--color-coral)]">
                      UGX {worker.outstanding.toLocaleString()}
                    </p>
                    <button
                      onClick={() => {
                        setSelectedWorker(worker);
                        setPaymentAmount(worker.outstanding.toString());
                        setShowPaymentModal(true);
                      }}
                      className="mt-2 px-4 py-2 bg-[var(--color-coral)] text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity"
                    >
                      Record Payment
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
              No outstanding earnings
            </p>
          )}
        </div>

        {/* Recent Payments */}
        <div>
          <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">
            Recent Payments
          </h4>
          {payrollEntries.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {payrollEntries.slice(0, 10).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between p-3 bg-[var(--color-cream)] rounded-xl"
                >
                  <div>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {entry.workerName || "Worker"}
                    </p>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                      {new Date(entry.paymentDate).toLocaleDateString()} • {entry.paymentMethod}
                    </p>
                  </div>
                  <p className="text-lg font-bold text-[var(--color-terracotta)]">
                    UGX {entry.amount.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
              No payments recorded yet
            </p>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      {showPaymentModal && selectedWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-lg w-full shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                Record Payment
              </h3>
              <button
                onClick={() => {
                  setShowPaymentModal(false);
                  setSelectedWorker(null);
                  setPaymentAmount("");
                  setPaymentNotes("");
                }}
                className="w-10 h-10 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-blush)] transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-[var(--color-cream)] rounded-xl">
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">Worker</p>
                <p className="font-medium text-[var(--color-warm-brown)]">{selectedWorker.workerName}</p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-2">
                  Outstanding: UGX {selectedWorker.outstanding.toLocaleString()}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Payment Amount (UGX)
                </label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
                >
                  <option value="MOBILE_MONEY">Mobile Money</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Notes (Optional)
                </label>
                <textarea
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Add any notes about this payment..."
                  className="w-full px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)] min-h-[100px]"
                />
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowPaymentModal(false);
                    setSelectedWorker(null);
                    setPaymentAmount("");
                    setPaymentNotes("");
                  }}
                  className="flex-1 px-4 py-2 bg-[var(--color-peach)] text-[var(--color-warm-brown)] rounded-xl font-medium hover:bg-[var(--color-blush)] transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={recordPayment}
                  disabled={recordingPayment || !paymentAmount || parseFloat(paymentAmount) <= 0}
                  className="flex-1 px-4 py-2 bg-[var(--color-coral)] text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {recordingPayment ? "Recording..." : "Record Payment"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

