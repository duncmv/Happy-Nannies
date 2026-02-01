import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex">
      {/* Left side - Decorative */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-coral)] via-[var(--color-terracotta)] to-[var(--color-warm-brown)]"></div>

        {/* Decorative shapes */}
        <div className="absolute top-20 left-20 w-64 h-64 bg-white/10 rounded-full blur-xl"></div>
        <div className="absolute bottom-40 right-10 w-80 h-80 bg-white/10 rounded-full blur-xl"></div>
        <div className="absolute top-1/2 left-1/3 w-48 h-48 bg-white/10 rounded-full blur-xl"></div>

        <div className="relative z-10 flex flex-col justify-center px-16 py-12 text-white">
          <Link href="/" className="flex items-center gap-3 mb-12">
            <div className="w-14 h-14 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center text-3xl">
              🧸
            </div>
            <div>
              <h1 className="text-3xl font-bold">Happy Nanny</h1>
              <p className="text-white/70 text-sm">Uganda's Trusted Care</p>
            </div>
          </Link>

          <h2 className="text-4xl font-bold mb-6 leading-tight">
            Your Family's Safety<br />Is Our Priority
          </h2>
          <p className="text-white/80 text-lg mb-10 leading-relaxed">
            Join thousands of families who trust Happy Nanny for professional,
            verified childcare, tutoring, and home services.
          </p>

          <div className="space-y-4">
            {[
              { icon: "✓", text: "100% Verified & Trained Caregivers" },
              { icon: "✓", text: "Background Checked Professionals" },
              { icon: "✓", text: "24/7 Customer Support" },
              { icon: "✓", text: "Flexible Booking Options" },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <span className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center text-sm">
                  {item.icon}
                </span>
                <span className="text-white/90">{item.text}</span>
              </div>
            ))}
          </div>

          {/* Floating testimonial */}
          <div className="mt-12 bg-white/10 backdrop-blur rounded-2xl p-6">
            <p className="text-white/90 italic mb-4">
              "Finding a trustworthy nanny used to be so stressful. Happy Nanny made it
              so easy! Our nanny Sarah is amazing with our kids."
            </p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-lg">
                👩
              </div>
              <div>
                <p className="font-semibold">Grace M.</p>
                <p className="text-white/60 text-sm">Mother of 2, Kampala</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right side - Form */}
      <div className="flex-1 flex items-center justify-center p-8 relative">
        {/* Back to home link - top left */}
        <Link
          href="/"
          className="absolute top-6 left-6 flex items-center gap-2 text-[var(--color-warm-brown)] hover:text-[var(--color-coral)] transition-colors group"
        >
          <span className="w-8 h-8 bg-[var(--color-peach)] rounded-lg flex items-center justify-center group-hover:bg-[var(--color-coral)] group-hover:text-white transition-colors">
            ←
          </span>
          <span className="font-medium">Home</span>
        </Link>

        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <Link href="/" className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-12 h-12 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-2xl flex items-center justify-center text-2xl shadow-lg">
              🧸
            </div>
            <div>
              <h1 className="text-2xl font-bold gradient-text">Happy Nanny</h1>
              <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Uganda's Trusted Care</p>
            </div>
          </Link>

          {children}
        </div>
      </div>
    </div>
  );
}