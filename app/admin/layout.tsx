"use client";

import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";

export default function AdminLayout({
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
    } else if (status === "authenticated" && (session?.user as any)?.role !== "ADMIN") {
      router.push("/dashboard");
    }
  }, [status, session, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 animate-pulse">
            ⚙️
          </div>
          <p className="text-[var(--color-warm-brown)]">Loading admin...</p>
        </div>
      </div>
    );
  }

  if (!session || (session.user as any)?.role !== "ADMIN") {
    return null;
  }

  const navItems = [
    { href: "/admin/dashboard", icon: "📊", label: "Overview" },
    { href: "/admin/workers", icon: "👥", label: "Workers" },
    { href: "/admin/bookings", icon: "📅", label: "Bookings" },
    { href: "/admin/screening", icon: "🔍", label: "Screening" },
    { href: "/admin/clients", icon: "👨‍👩‍👧", label: "Clients" },
    { href: "/admin/reviews", icon: "⭐", label: "Reviews" },
    { href: "/admin/finances", icon: "💰", label: "Finances" },
  ];

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[var(--color-soft-navy)] via-[var(--color-warm-brown)] to-[var(--color-terracotta)]">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-white/95 backdrop-blur shadow-xl transform transition-transform duration-300 lg:translate-x-0 ${
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      }`}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-[var(--color-peach)]">
            <Link href="/" className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-[var(--color-soft-navy)] to-[var(--color-warm-brown)] rounded-2xl flex items-center justify-center text-2xl shadow-lg">
                ⚙️
              </div>
              <div>
                <h1 className="text-xl font-bold text-[var(--color-warm-brown)]">Admin Panel</h1>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Happy Nanny</p>
              </div>
            </Link>
          </div>
          
          {/* User info */}
          <div className="p-4 mx-4 mt-4 bg-gradient-to-r from-[var(--color-soft-navy)] to-[var(--color-warm-brown)] rounded-2xl text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-lg">
                👨‍💼
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{session.user?.name}</p>
                <p className="text-xs opacity-70">Administrator</p>
              </div>
            </div>
          </div>
          
          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                  pathname === item.href
                    ? "bg-gradient-to-r from-[var(--color-soft-navy)] to-[var(--color-warm-brown)] text-white shadow-lg"
                    : "text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"
                }`}
              >
                <span className="text-xl">{item.icon}</span>
                <span className="font-medium">{item.label}</span>
              </Link>
            ))}
            
            <div className="pt-4 pb-2 px-4">
              <p className="text-xs font-semibold text-[var(--color-warm-brown)] opacity-50 uppercase tracking-wider">
                Switch View
              </p>
            </div>
            <Link
              href="/dashboard"
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)] transition-all"
            >
              <span className="text-xl">🏠</span>
              <span className="font-medium">User Dashboard</span>
            </Link>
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
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-[var(--color-peach)]">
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
                <span className="absolute top-1 right-1 w-2 h-2 bg-[var(--color-terracotta)] rounded-full"></span>
              </button>
            </div>
          </div>
        </header>
        
        {/* Page content */}
        <div className="p-6 min-h-[calc(100vh-80px)]">
          <div className="glass-strong rounded-3xl p-6">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}