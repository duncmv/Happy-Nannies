"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface Booking {
  id: string;
  status: string;
  startTime: string;
  service?: { name: string; icon: string };
}

// Consolidated services matching the services page
const SERVICES = [
  {
    id: "childcare",
    name: "Childcare",
    type: "CHILDCARE",
    description: "Professional nannies for your children",
    icon: "👶",
    baseRate: 15000,
    available: true,
  },
  {
    id: "tutoring",
    name: "Tutoring",
    type: "TUTORING",
    description: "Academic support & coaching",
    icon: "📚",
    baseRate: 20000,
    available: false,
  },
  {
    id: "cleaning",
    name: "Home Cleaning",
    type: "CLEANING",
    description: "Professional cleaning services",
    icon: "✨",
    baseRate: 18000,
    available: false,
  },
  {
    id: "adultcare",
    name: "Adult Care",
    type: "ADULT_CARE",
    description: "Elderly care & companionship",
    icon: "🤗",
    baseRate: 18000,
    available: false,
  },
];

export default function DashboardPage() {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const bookingsRes = await fetch("/api/bookings");

        if (bookingsRes.ok) {
          const data = await bookingsRes.json();
          setBookings(data.bookings || []);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const upcomingBookings = bookings.filter(b =>
    ["PENDING", "CONFIRMED"].includes(b.status) &&
    new Date(b.startTime) > new Date()
  );

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Welcome header */}
      <div className="glass rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/2"></div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
            Welcome back, {session?.user?.name?.split(' ')[0] || "there"}! 👋
          </h1>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            {role === "PARENT"
              ? "Find trusted care for your family today"
              : role === "WORKER"
                ? "Manage your schedule and bookings"
                : "Overview of your care platform"}
          </p>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Upcoming", value: upcomingBookings.length, icon: "📅", color: "from-[var(--color-blush)] to-[var(--color-peach)]" },
          { label: "Completed", value: bookings.filter(b => b.status === "COMPLETED").length, icon: "✅", color: "from-[var(--color-mint)] to-[var(--color-sage)]" },
          { label: "Services", value: SERVICES.filter(s => s.available).length, icon: "🎯", color: "from-[var(--color-butter)] to-[var(--color-peach)]" },
          { label: "Rating", value: "4.9★", icon: "⭐", color: "from-[var(--color-lavender)] to-[var(--color-blush)]" },
        ].map((stat, idx) => (
          <div
            key={idx}
            className={`bg-gradient-to-br ${stat.color} rounded-2xl p-6 shadow-lg`}
            style={{ animationDelay: `${idx * 0.1}s` }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-3xl">{stat.icon}</span>
              <span className="text-2xl font-bold text-[var(--color-warm-brown)]">{stat.value}</span>
            </div>
            <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{stat.label}</p>
          </div>
        ))}
      </div>

      {role === "PARENT" && (
        <>
          {/* Main CTA - Childcare */}
          <Link
            href="/services?type=childcare&book=true"
            className="block card-warm p-8 group relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] rounded-full blur-2xl opacity-30 -translate-y-1/2 translate-x-1/2"></div>
            <div className="relative z-10 flex items-center gap-6">
              <div className="w-24 h-24 bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] rounded-3xl flex items-center justify-center text-5xl shadow-lg group-hover:scale-110 transition-transform">
                👶
              </div>
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-2">Book Childcare</h3>
                <p className="text-[var(--color-warm-brown)] opacity-70 mb-3">
                  Professional, trained nannies for your children. Safe, loving care.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm bg-[var(--color-cream)] px-3 py-1 rounded-full text-[var(--color-warm-brown)]">
                    ☀️ From UGX 15,000/hr
                  </span>
                  <span className="text-sm bg-[var(--color-coral)] text-white px-3 py-1 rounded-full">
                    🌙 Night rates
                  </span>
                  <span className="text-sm bg-[var(--color-mint)] text-[var(--color-forest)] px-3 py-1 rounded-full">
                    🎉 Discounts available
                  </span>
                </div>
              </div>
              <div className="text-[var(--color-coral)] text-3xl group-hover:translate-x-2 transition-transform">
                →
              </div>
            </div>
          </Link>

          {/* Coming Soon Services */}
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-[var(--color-warm-brown)]">Coming Soon</h2>
              <Link href="/services" className="text-[var(--color-coral)] hover:underline text-sm font-medium">
                View all →
              </Link>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {SERVICES.filter(s => !s.available).map((service, idx) => (
                <div key={service.id} className="card-warm p-5 opacity-75">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 bg-[var(--color-cream)] rounded-xl flex items-center justify-center text-2xl">
                      {service.icon}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-[var(--color-warm-brown)]">{service.name}</h3>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-60 mt-1">
                        {service.description}
                      </p>
                      <span className="inline-block mt-2 text-xs bg-[var(--color-butter)] text-[var(--color-warm-brown)] px-2 py-1 rounded-full">
                        🚀 Coming Soon
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {role === "WORKER" && (
        <>
          {/* Worker quick actions */}
          <div className="grid sm:grid-cols-3 gap-4">
            <Link href="/schedule" className="card-warm p-6 text-center group">
              <div className="w-16 h-16 bg-[var(--color-mint)] rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 group-hover:scale-110 transition-transform">
                📆
              </div>
              <h3 className="font-bold text-[var(--color-warm-brown)]">Manage Schedule</h3>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Set your availability</p>
            </Link>
            <Link href="/bookings" className="card-warm p-6 text-center group">
              <div className="w-16 h-16 bg-[var(--color-butter)] rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 group-hover:scale-110 transition-transform">
                📋
              </div>
              <h3 className="font-bold text-[var(--color-warm-brown)]">View Bookings</h3>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Your assigned jobs</p>
            </Link>
            <Link href="/workers/apply" className="card-warm p-6 text-center group">
              <div className="w-16 h-16 bg-[var(--color-lavender)] rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 group-hover:scale-110 transition-transform">
                📝
              </div>
              <h3 className="font-bold text-[var(--color-warm-brown)]">Update Profile</h3>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Edit your details</p>
            </Link>
          </div>
        </>
      )}

      {/* Upcoming bookings */}
      <div>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-[var(--color-warm-brown)]">
            {upcomingBookings.length > 0 ? "Upcoming Bookings" : "Recent Activity"}
          </h2>
          <Link href="/bookings" className="text-[var(--color-coral)] hover:underline text-sm font-medium">
            View all →
          </Link>
        </div>

        {loading ? (
          <div className="glass rounded-2xl p-8 text-center">
            <div className="animate-pulse">Loading...</div>
          </div>
        ) : upcomingBookings.length > 0 ? (
          <div className="space-y-4">
            {upcomingBookings.slice(0, 3).map((booking) => (
              <div key={booking.id} className="card-warm p-5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[var(--color-peach)] rounded-xl flex items-center justify-center text-2xl">
                    {booking.service?.icon || "📅"}
                  </div>
                  <div>
                    <h3 className="font-semibold text-[var(--color-warm-brown)]">
                      {booking.service?.name || "Childcare"}
                    </h3>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                      {new Date(booking.startTime).toLocaleDateString('en-UG', {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
                <span className={`badge ${booking.status === "CONFIRMED" ? "badge-confirmed" : "badge-pending"
                  }`}>
                  {booking.status}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass rounded-2xl p-8 text-center">
            <div className="w-20 h-20 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-4xl mx-auto mb-4">
              📭
            </div>
            <h3 className="text-xl font-bold text-[var(--color-warm-brown)] mb-2">No Upcoming Bookings</h3>
            <p className="text-[var(--color-warm-brown)] opacity-70 mb-4">
              {role === "PARENT"
                ? "Book your first childcare service today!"
                : "No assignments yet. Update your profile to get more bookings."}
            </p>
            <Link
              href={role === "PARENT" ? "/services" : "/schedule"}
              className="btn-primary inline-block"
            >
              {role === "PARENT" ? "Book Childcare" : "Set Availability"}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}