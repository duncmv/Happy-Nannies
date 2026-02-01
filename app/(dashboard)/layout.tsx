"use client";

import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 animate-pulse">
            🧸
          </div>
          <p className="text-[var(--color-warm-brown)]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  const role = (session.user as any)?.role;

  const navItems = [
    { href: "/dashboard", icon: "🏠", label: "Dashboard", roles: ["PARENT", "WORKER", "ADMIN"] },
    { href: "/services", icon: "🎯", label: "Services", roles: ["PARENT"] },
    { href: "/children", icon: "👶", label: "My Children", roles: ["PARENT"] },
    { href: "/bookings", icon: "📋", label: "My Bookings", workerLabel: "My Assignments", roles: ["PARENT", "WORKER"] },
    { href: "/schedule", icon: "📆", label: "My Schedule", roles: ["WORKER"] },
    { href: "/profile", icon: "👤", label: "Profile", roles: ["PARENT", "WORKER"] },
    { href: "/profile/emergency", icon: "🚨", label: "Emergency Contacts", roles: ["PARENT"] },
    { href: "/profile/house-rules", icon: "🏠", label: "House Rules", roles: ["PARENT"] },
    { href: "/workers/apply", icon: "📝", label: "Worker Application", roles: ["WORKER"] },
    { href: "/admin/bookings", icon: "📋", label: "All Bookings", roles: ["ADMIN"] },
  ];

  const filteredNav = navItems.filter(item => item.roles.includes(role)).map(item => ({
    ...item,
    label: role === "WORKER" && item.workerLabel ? item.workerLabel : item.label
  }));

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-xl transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="px-6 py-4 border-b border-[var(--color-peach)]">
            <Link href="/" className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-2xl flex items-center justify-center text-2xl shadow-lg">
                🧸
              </div>
              <div>
                <h1 className="text-xl font-bold gradient-text">Happy Nanny</h1>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Care Dashboard</p>
              </div>
            </Link>
          </div>

          {/* User info */}
          <div className="p-4 mx-4 mt-4 bg-gradient-to-r from-[var(--color-peach)] to-[var(--color-blush)] rounded-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-lg shadow">
                {role === "PARENT" ? "👨‍👩‍👧" : role === "WORKER" ? "👩‍💼" : "⚙️"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[var(--color-warm-brown)] truncate">
                  {session.user?.name}
                </p>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-70 capitalize">
                  {role === "PARENT" ? "Client" : role?.toLowerCase()} Account
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {filteredNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${pathname === item.href
                  ? "bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg"
                  : "text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"
                  }`}
              >
                <span className="text-xl">{item.icon}</span>
                <span className="font-medium">{item.label}</span>
              </Link>
            ))}

            {role === "ADMIN" && (
              <>
                <div className="pt-4 pb-2 px-4">
                  <p className="text-xs font-semibold text-[var(--color-warm-brown)] opacity-50 uppercase tracking-wider">
                    Admin
                  </p>
                </div>
                <Link
                  href="/admin/dashboard"
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${pathname.startsWith("/admin")
                    ? "bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg"
                    : "text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"
                    }`}
                >
                  <span className="text-xl">⚙️</span>
                  <span className="font-medium">Admin Panel</span>
                </Link>
              </>
            )}
          </nav>

          {/* Sign out */}
          <div className="p-4 border-t border-[var(--color-peach)]">
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[var(--color-terracotta)] hover:bg-[var(--color-blush)] transition-all"
            >
              <span className="text-xl">🚪</span>
              <span className="font-medium">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <main className="flex-1 lg:ml-72">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[var(--color-peach)] shadow-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-[var(--color-peach)] transition-colors"
            >
              <svg className="w-6 h-6 text-[var(--color-warm-brown)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <div className="flex items-center gap-4">
              <button className="relative p-2 rounded-xl hover:bg-[var(--color-peach)] transition-colors">
                <span className="text-xl">🔔</span>
                <span className="absolute top-1 right-1 w-2 h-2 bg-[var(--color-coral)] rounded-full"></span>
              </button>
              <button className="p-2 rounded-xl hover:bg-[var(--color-peach)] transition-colors">
                <span className="text-xl">💬</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}