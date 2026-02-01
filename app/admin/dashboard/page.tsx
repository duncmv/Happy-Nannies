"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface Stats {
  totalUsers: number;
  totalWorkers: number;
  pendingScreenings: number;
  activeBookings: number;
  totalBookings: number;
  revenue: number;
}

interface Booking {
  id: string;
  service?: { name: string; icon: string };
  client?: { name: string };
  status: string;
  startTime: string;
  createdAt: string;
}

interface Worker {
  id: string;
  screeningStatus: string;
  user?: { name: string; email: string };
  specialization?: string;
  createdAt: string;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalWorkers: 0,
    pendingScreenings: 0,
    activeBookings: 0,
    totalBookings: 0,
    revenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [pendingScreenings, setPendingScreenings] = useState<Worker[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Fetch bookings
      const bookingsRes = await fetch("/api/bookings");
      const bookingsData = await bookingsRes.ok ? await bookingsRes.json() : { bookings: [] };
      const bookings: Booking[] = bookingsData.bookings || [];

      // Fetch workers
      const workersRes = await fetch("/api/workers?verified=all");
      const workersData = await workersRes.ok ? await workersRes.json() : { workers: [] };
      const workers: Worker[] = workersData.workers || [];

      // Fetch users
      const usersRes = await fetch("/api/users");
      const usersData = await usersRes.ok ? await usersRes.json() : { users: [] };
      const users = usersData.users || [];

      // Calculate stats
      const totalBookings = bookings.length;
      const activeBookings = bookings.filter(b => ["IN_PROGRESS", "CONFIRMED"].includes(b.status)).length;
      const completedBookings = bookings.filter(b => b.status === "COMPLETED");
      const revenue = completedBookings.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
      
      const totalWorkers = workers.length;
      const pendingScreeningsCount = workers.filter(w => w.screeningStatus === "PENDING").length;
      const totalUsers = users.filter((u: any) => u.role === "PARENT").length;

      setStats({
        totalUsers,
        totalWorkers,
        pendingScreenings: pendingScreeningsCount,
        activeBookings,
        totalBookings,
        revenue,
      });

      // Get recent bookings (last 5 COMPLETED or CONFIRMED)
      const recent = bookings
        .filter(b => ["COMPLETED", "CONFIRMED"].includes(b.status))
        .sort((a, b) => new Date(b.createdAt || b.startTime).getTime() - new Date(a.createdAt || a.startTime).getTime())
        .slice(0, 5);
      setRecentBookings(recent);

      // Get pending screenings (last 5 PENDING)
      const pending = workers
        .filter(w => w.screeningStatus === "PENDING")
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 5);
      setPendingScreenings(pending);

    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    { label: "Total Users", value: stats.totalUsers, icon: "👥", color: "from-[var(--color-blush)] to-[var(--color-peach)]", change: "+12%" },
    { label: "Active Workers", value: stats.totalWorkers, icon: "👷", color: "from-[var(--color-mint)] to-[var(--color-sage)]", change: "+8%" },
    { label: "Pending Screenings", value: stats.pendingScreenings, icon: "🔍", color: "from-[var(--color-butter)] to-[var(--color-peach)]", change: "-3" },
    { label: "Active Bookings", value: stats.activeBookings, icon: "📅", color: "from-[var(--color-lavender)] to-[var(--color-blush)]", change: "+5" },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
          Admin Dashboard 📊
        </h1>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Overview of your care platform
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => (
          <div 
            key={idx} 
            className={`bg-gradient-to-br ${stat.color} rounded-2xl p-6 shadow-lg animate-slide-up`}
            style={{ animationDelay: `${idx * 0.1}s` }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-3xl">{stat.icon}</span>
              <span className="text-xs font-medium px-2 py-1 bg-white/50 rounded-full text-[var(--color-warm-brown)]">
                {stat.change}
              </span>
            </div>
            <p className="text-3xl font-bold text-[var(--color-warm-brown)]">
              {stat.value.toLocaleString()}
            </p>
            <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Revenue card */}
      <div className="bg-gradient-to-r from-[var(--color-soft-navy)] to-[var(--color-warm-brown)] rounded-2xl p-8 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-white/70 mb-1">Total Revenue (All Time)</p>
            <p className="text-4xl font-bold">UGX {stats.revenue.toLocaleString()}</p>
          </div>
          <div className="flex gap-3">
            <div className="bg-white/20 rounded-xl px-4 py-2">
              <p className="text-white/70 text-xs">Bookings</p>
              <p className="text-xl font-bold">{stats.totalBookings}</p>
            </div>
            <div className="bg-white/20 rounded-xl px-4 py-2">
              <p className="text-white/70 text-xs">Avg. Value</p>
              <p className="text-xl font-bold">UGX {stats.totalBookings > 0 ? Math.round(stats.revenue / stats.totalBookings).toLocaleString() : "0"}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { href: "/admin/workers", icon: "👥", label: "Manage Workers", desc: "View and edit worker profiles" },
          { href: "/admin/screening", icon: "🔍", label: "Review Screenings", desc: `${stats.pendingScreenings} pending` },
          { href: "/admin/bookings", icon: "📅", label: "All Bookings", desc: "View booking history" },
          { href: "/admin/clients", icon: "👨‍👩‍👧", label: "Clients", desc: "Manage client accounts" },
          { href: "/admin/reviews", icon: "⭐", label: "Reviews", desc: "View all reviews" },
          { href: "/admin/finances", icon: "💰", label: "Finances", desc: "Revenue and payroll" },
        ].map((action, idx) => (
          <Link 
            key={idx}
            href={action.href}
            className="bg-white rounded-2xl p-6 text-center group hover:shadow-lg transition-all border border-[var(--color-peach)]"
          >
            <div className="w-14 h-14 bg-[var(--color-peach)] rounded-xl flex items-center justify-center text-2xl mx-auto mb-3 group-hover:scale-110 transition-transform">
              {action.icon}
            </div>
            <h3 className="font-bold text-[var(--color-warm-brown)]">{action.label}</h3>
            <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{action.desc}</p>
          </Link>
        ))}
      </div>

      {/* Recent activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent bookings */}
        <div className="bg-white rounded-2xl p-6 border border-[var(--color-peach)]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-[var(--color-warm-brown)]">Recent Bookings</h3>
            <Link href="/admin/bookings" className="text-[var(--color-coral)] text-sm hover:underline">
              View all →
            </Link>
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="text-center py-4 text-[var(--color-warm-brown)] opacity-70">Loading...</div>
            ) : recentBookings.length > 0 ? (
              recentBookings.map((booking) => {
                const timeAgo = getTimeAgo(new Date(booking.createdAt || booking.startTime));
                return (
                  <div key={booking.id} className="flex items-center justify-between p-3 bg-[var(--color-cream)] rounded-xl">
                    <div>
                      <p className="font-medium text-[var(--color-warm-brown)]">{booking.service?.name || "Service"}</p>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{booking.client?.name || "Client"} • {timeAgo}</p>
                    </div>
                    <span className={`badge ${
                      booking.status === "CONFIRMED" ? "badge-confirmed" :
                      booking.status === "PENDING" ? "badge-pending" : "badge-completed"
                    }`}>
                      {booking.status}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-4 text-[var(--color-warm-brown)] opacity-70">No recent bookings</div>
            )}
          </div>
        </div>

        {/* Pending screenings */}
        <div className="bg-white rounded-2xl p-6 border border-[var(--color-peach)]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-[var(--color-warm-brown)]">Pending Screenings</h3>
            <Link href="/admin/screening" className="text-[var(--color-coral)] text-sm hover:underline">
              View all →
            </Link>
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="text-center py-4 text-[var(--color-warm-brown)] opacity-70">Loading...</div>
            ) : pendingScreenings.length > 0 ? (
              pendingScreenings.map((worker) => {
                const timeAgo = getTimeAgo(new Date(worker.createdAt || 0));
                return (
                  <Link
                    key={worker.id}
                    href="/admin/screening"
                    className="flex items-center justify-between p-3 bg-[var(--color-cream)] rounded-xl hover:bg-[var(--color-peach)] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-lg">
                        👤
                      </div>
                      <div>
                        <p className="font-medium text-[var(--color-warm-brown)]">{worker.user?.name || "Unknown"}</p>
                        <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{worker.specialization || "General"} • {timeAgo}</p>
                      </div>
                    </div>
                    <span className="text-[var(--color-coral)] text-sm font-medium hover:underline">
                      Review
                    </span>
                  </Link>
                );
              })
            ) : (
              <div className="text-center py-4 text-[var(--color-warm-brown)] opacity-70">No pending screenings</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} ${diffMins === 1 ? "minute" : "minutes"} ago`;
  if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
  if (diffDays < 7) return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  return `${diffWeeks} ${diffWeeks === 1 ? "week" : "weeks"} ago`;
}