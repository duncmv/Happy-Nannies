"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect, useMemo } from "react";

// All available images from public/images directory
const ALL_IMAGES = [
  "/images/WhatsApp Image 2026-01-21 at 18.34.39 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.39.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.45.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.46 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.46 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.47 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.47 (3).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.48.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.52 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.53 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.53 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.54 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.34.54 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.01 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.01 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.02 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.05 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.05.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.11 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.11.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.12 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.13 (3).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.13.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.14 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.14.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.15 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.15 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.15 (3).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.15 (4).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.15 (5).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.16 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.16 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.17 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.17 (5).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.17.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.18 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.20 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.20.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.21 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.21.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.22 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.22.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.23 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.23 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.23.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.24 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.24.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.25 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.26 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.26.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.27 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.27.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.30 (1).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.30 (2).jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.30.jpeg",
  "/images/WhatsApp Image 2026-01-21 at 18.35.31 (1).jpeg",
];

// Fisher-Yates shuffle algorithm for randomizing array
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Fixed childcare image - always use the same image for childcare service
const CHILDCARE_IMAGE = "/images/WhatsApp Image 2026-01-21 at 18.35.02 (2).jpeg";

export default function HomePage() {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Randomize images on each page load
  const { heroImages, featureImages, serviceImages } = useMemo(() => {
    const shuffled = shuffleArray(ALL_IMAGES);
    return {
      heroImages: shuffled.slice(0, 5), // 5 for hero carousel
      featureImages: shuffled.slice(5, 8), // 3 for features section
      serviceImages: shuffled.slice(8, 17), // 9 for services section
    };
  }, []);

  // Auto-rotate hero images
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [heroImages.length]);

  return (
    <div className="min-h-screen">
      {/* Decorative background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-[var(--color-blush)] rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float"></div>
        <div className="absolute top-40 right-20 w-96 h-96 bg-[var(--color-butter)] rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float" style={{ animationDelay: '1s' }}></div>
        <div className="absolute bottom-20 left-1/3 w-80 h-80 bg-[var(--color-mint)] rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-float" style={{ animationDelay: '2s' }}></div>
      </div>

      {/* Navigation */}
      <nav className="relative z-10 glass-strong">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-2xl flex items-center justify-center shadow-lg overflow-hidden">
                <Image
                  src="/happy_logo.png"
                  alt="Happy Nannies Logo"
                  width={70}
                  height={70}
                  className="object-contain scale-100"
                  priority
                />
              </div>
              <div>
                <h1 className="text-2xl font-bold gradient-text">Happy Nannies</h1>
                <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Safe Hands, Happy Hearts</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="text-[var(--color-warm-brown)] hover:text-[var(--color-coral)] px-4 py-2 font-medium transition-colors"
              >
                Sign In
              </Link>
              <Link href="/register" className="btn-primary">
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section with Image Carousel */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-16 pb-24">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="animate-slide-up">
            <div className="inline-flex items-center gap-2 bg-white/80 backdrop-blur px-4 py-2 rounded-full mb-6 shadow-sm">
              <span className="w-2 h-2 bg-[var(--color-forest)] rounded-full animate-pulse"></span>
              <span className="text-sm text-[var(--color-warm-brown)]">Trusted by 500+ families in Uganda</span>
            </div>
            <h1 className="text-5xl lg:text-6xl font-bold text-[var(--color-warm-brown)] leading-tight mb-6">
              Your Family's
              <span className="gradient-text"> Safety</span> is Our
              <span className="gradient-text"> Priority</span>
            </h1>
            <p className="text-lg text-[var(--color-warm-brown)] opacity-80 mb-8 leading-relaxed">
              Professional childcare, tutoring, cleaning, and adult care services.
              All our workers are thoroughly screened, trained, and verified — because
              your loved ones deserve the very best.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link href="/register" className="btn-primary text-lg">
                Find Care Services
              </Link>
              <Link href="/register?role=WORKER" className="btn-secondary text-lg">
                Become a Caregiver
              </Link>
            </div>

            {/* Trust indicators */}
            <div className="flex items-center gap-8 mt-10 pt-10 border-t border-[var(--color-peach)]">
              <div>
                <p className="text-3xl font-bold text-[var(--color-coral)]">100%</p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Verified Workers</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-[var(--color-coral)]">24/7</p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Support Available</p>
              </div>
              <div>
                <p className="text-3xl font-bold text-[var(--color-coral)]">4.9★</p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">Average Rating</p>
              </div>
            </div>
          </div>

          {/* Hero Image Carousel */}
          <div className="relative animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <div className="relative glass rounded-3xl p-4 shadow-2xl overflow-hidden">
              <div className="relative h-[500px] rounded-2xl overflow-hidden">
                {heroImages.map((img, idx) => (
                  <div
                    key={idx}
                    className={`absolute inset-0 transition-opacity duration-1000 ${idx === currentImageIndex ? 'opacity-100' : 'opacity-0'
                      }`}
                  >
                    <Image
                      src={img}
                      alt={`Happy Nannies service ${idx + 1}`}
                      fill
                      className="object-cover scale-90"
                      priority={idx === 0}
                    />
                  </div>
                ))}
                {/* Image indicators */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2 z-10">
                  {heroImages.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setCurrentImageIndex(idx)}
                      className={`w-2 h-2 rounded-full transition-all ${idx === currentImageIndex
                        ? 'bg-white w-8'
                        : 'bg-white/50 hover:bg-white/75'
                        }`}
                      aria-label={`Go to image ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>
            {/* Floating elements */}
            <div className="absolute -top-4 -right-4 w-24 h-24 bg-[var(--color-butter)] rounded-full flex items-center justify-center text-4xl shadow-lg animate-float z-20">
              💖
            </div>
            <div className="absolute -bottom-6 -left-6 w-20 h-20 bg-[var(--color-mint)] rounded-full flex items-center justify-center text-3xl shadow-lg animate-float z-20" style={{ animationDelay: '1.5s' }}>
              🌟
            </div>
          </div>
        </div>
      </section>

      {/* Services Section with Images */}
      <section className="relative z-10 py-20 bg-white/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16 animate-slide-up">
            <h2 className="text-4xl font-bold text-[var(--color-warm-brown)] mb-4">
              Care Services for Every Need
            </h2>
            <p className="text-lg text-[var(--color-warm-brown)] opacity-70 max-w-2xl mx-auto">
              Professional childcare now available — tutoring, cleaning & adult care coming soon!
            </p>
          </div>

          {/* Main Service - Childcare with Images */}
          <div className="mb-16 animate-slide-up">
            <div className="glass-strong rounded-3xl p-8 shadow-xl overflow-hidden">
              <div className="grid md:grid-cols-2 gap-8 items-center">
                {/* Single Featured Image */}
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden group cursor-pointer">
                  <Image
                    src={CHILDCARE_IMAGE}
                    alt="Professional childcare service"
                    fill
                    className="object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>

                {/* Content */}
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-16 h-16 bg-gradient-to-br from-[var(--color-blush)] to-[var(--color-peach)] rounded-3xl flex items-center justify-center text-4xl shadow-lg">
                      👶
                    </div>
                    <div>
                      <h3 className="text-3xl font-bold text-[var(--color-warm-brown)]">Childcare</h3>
                      <span className="px-3 py-1 bg-[var(--color-mint)] text-[var(--color-forest)] text-xs font-bold rounded-full">
                        NOW AVAILABLE
                      </span>
                    </div>
                  </div>
                  <p className="text-[var(--color-warm-brown)] opacity-70 mb-6">
                    Professional, trained nannies for your children. Safe, loving care whether for a few hours, date nights, or multiple days.
                  </p>
                  <div className="flex flex-wrap gap-3 mb-6">
                    <span className="inline-flex items-center gap-2 bg-[var(--color-cream)] px-4 py-2 rounded-full text-sm">
                      <span>☀️</span>
                      <span className="text-[var(--color-warm-brown)]">Day: <strong>UGX 15,000/hr</strong></span>
                    </span>
                    <span className="inline-flex items-center gap-2 bg-[var(--color-lavender)] px-4 py-2 rounded-full text-sm">
                      <span>🌙</span>
                      <span className="text-[var(--color-warm-brown)]">Night: <strong>UGX 20,000/hr</strong></span>
                    </span>
                  </div>

                  {/* Pricing Info */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-[var(--color-butter)] bg-opacity-50 rounded-xl p-3 text-center">
                      <p className="text-xl mb-1">🎉</p>
                      <p className="font-bold text-[var(--color-warm-brown)] text-sm">15% Off</p>
                      <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Full day</p>
                    </div>
                    <div className="bg-[var(--color-mint)] bg-opacity-50 rounded-xl p-3 text-center">
                      <p className="text-xl mb-1">📅</p>
                      <p className="font-bold text-[var(--color-warm-brown)] text-sm">10% Off</p>
                      <p className="text-xs text-[var(--color-warm-brown)] opacity-70">3+ days</p>
                    </div>
                    <div className="bg-[var(--color-blush)] bg-opacity-50 rounded-xl p-3 text-center">
                      <p className="text-xl mb-1">⚡</p>
                      <p className="font-bold text-[var(--color-warm-brown)] text-sm">+10,000</p>
                      <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Last minute</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Coming Soon Services with Images */}
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: "📚", title: "Tutoring", desc: "Academic support during school holidays and exam prep", color: "service-tutoring" },
              { icon: "✨", title: "Home Cleaning", desc: "Professional cleaning for a spotless, healthy home", color: "service-cleaning" },
              { icon: "🤗", title: "Adult Care", desc: "Compassionate care for elderly loved ones", color: "service-adult-care" },
            ].map((service, idx) => (
              <div
                key={idx}
                className="card-warm p-6 animate-slide-up opacity-75 relative overflow-hidden group"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                {/* Background Image */}
                <div className="absolute inset-0 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Image
                    src={serviceImages[idx + 4]}
                    alt={service.title}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="relative z-10">
                  <div className={`w-14 h-14 ${service.color} rounded-2xl flex items-center justify-center text-2xl mb-4`}>
                    {service.icon}
                  </div>
                  <h3 className="text-lg font-bold text-[var(--color-warm-brown)] mb-2">{service.title}</h3>
                  <p className="text-[var(--color-warm-brown)] opacity-70 text-sm mb-4">{service.desc}</p>
                  <p className="text-[var(--color-coral)] font-bold text-sm">🚀 Coming Soon</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us with Images */}
      <section className="relative z-10 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl font-bold text-[var(--color-warm-brown)] mb-6">
                Why Families Trust <span className="gradient-text">Happy Nannies</span>
              </h2>
              <p className="text-lg text-[var(--color-warm-brown)] opacity-70 mb-8">
                We're not just another care service. We're your partner in keeping your family safe and happy.
              </p>

              <div className="space-y-6">
                {[
                  { icon: "🔍", title: "Thorough Screening", desc: "Background checks, reference verification, and in-person interviews" },
                  { icon: "🎓", title: "Professional Training", desc: "All workers complete our comprehensive care training program" },
                  { icon: "👔", title: "Uniformed Staff", desc: "Professional appearance with branded uniforms during service" },
                  { icon: "💰", title: "Transparent Pricing", desc: "Fair hourly rates with no hidden fees or surprises" },
                  { icon: "🔄", title: "Easy Refunds", desc: "Hassle-free cancellation with our refund policy" },
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-4 items-start animate-slide-up group" style={{ animationDelay: `${idx * 0.1}s` }}>
                    <div className="w-12 h-12 bg-[var(--color-peach)] rounded-xl flex items-center justify-center text-2xl flex-shrink-0 group-hover:scale-110 transition-transform">
                      {item.icon}
                    </div>
                    <div>
                      <h3 className="font-bold text-[var(--color-warm-brown)] mb-1">{item.title}</h3>
                      <p className="text-[var(--color-warm-brown)] opacity-70 text-sm">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Feature Images Grid */}
            <div className="relative">
              <div className="grid grid-cols-2 gap-4">
                {featureImages.map((img, idx) => (
                  <div
                    key={idx}
                    className={`relative aspect-square rounded-2xl overflow-hidden glass shadow-xl group cursor-pointer ${idx === 0 ? 'col-span-2' : ''
                      }`}
                  >
                    <Image
                      src={img}
                      alt={`Happy Nannies feature ${idx + 1}`}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Safety Promise Section */}
      <section className="relative z-10 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="glass-strong rounded-3xl p-12 shadow-2xl overflow-hidden relative">
            {/* Background Image */}
            <div className="absolute inset-0 opacity-5">
              <Image
                src={serviceImages[7]}
                alt="Safety"
                fill
                className="object-cover"
              />
            </div>

            <div className="relative z-10">
              <div className="text-center mb-12">
                <div className="w-20 h-20 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-full flex items-center justify-center text-4xl mx-auto mb-4 shadow-lg animate-float">
                  🛡️
                </div>
                <h3 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">Our Safety Promise</h3>
                <p className="text-[var(--color-warm-brown)] opacity-60">What we guarantee for every family</p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                {[
                  { icon: "🪪", label: "Verified Identity", color: "from-[var(--color-butter)] to-[var(--color-peach)]" },
                  { icon: "✅", label: "Clean Background", color: "from-[var(--color-mint)] to-[var(--color-sage)]" },
                  { icon: "🎓", label: "Trained Professional", color: "from-[var(--color-lavender)] to-[var(--color-blush)]" },
                  { icon: "🛡️", label: "Insured Service", color: "from-[var(--color-peach)] to-[var(--color-coral)]" },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className={`bg-gradient-to-br ${item.color} rounded-2xl p-6 text-center transform hover:scale-105 transition-transform shadow-lg`}
                  >
                    <span className="text-3xl block mb-3">{item.icon}</span>
                    <span className="text-[var(--color-warm-brown)] font-semibold text-sm">{item.label}</span>
                  </div>
                ))}
              </div>

              {/* 24/7 Support */}
              <div className="bg-gradient-to-r from-[var(--color-soft-navy)] to-[var(--color-warm-brown)] rounded-2xl p-6 text-center">
                <div className="flex items-center justify-center gap-4">
                  <span className="text-4xl">📞</span>
                  <div className="text-left">
                    <p className="text-white font-bold text-xl">24/7 Support</p>
                    <p className="text-white/80">Always here when you need us</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 py-20">
        <div className="max-w-4xl mx-auto px-6">
          <div className="glass-strong rounded-3xl p-12 text-center shadow-2xl relative overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0 opacity-10">
              <Image
                src={serviceImages[8]}
                alt="CTA Background"
                fill
                className="object-cover"
              />
            </div>
            <div className="relative z-10">
              <h2 className="text-4xl font-bold text-[var(--color-warm-brown)] mb-4">
                Ready to Find Your Perfect Caregiver?
              </h2>
              <p className="text-lg text-[var(--color-warm-brown)] opacity-70 mb-8">
                Join hundreds of happy families who trust Happy Nannies for their care needs
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <Link href="/register" className="btn-primary text-lg">
                  Get Started Free
                </Link>
                <Link href="/services" className="btn-secondary text-lg">
                  Browse Services
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 bg-[var(--color-warm-brown)] text-white py-12">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center overflow-hidden">
                  <Image
                    src="/happy_logo.png"
                    alt="Happy Nannies Logo"
                    width={32}
                    height={32}
                    className="object-contain"
                  />
                </div>
                <span className="text-xl font-bold">Happy Nannies</span>
              </div>
              <p className="text-white/70 text-sm">
                Uganda's most trusted platform for professional care services.
              </p>
            </div>
            <div>
              <h4 className="font-bold mb-4">Services</h4>
              <ul className="space-y-2 text-white/70 text-sm">
                <li>Childcare</li>
                <li>Tutoring</li>
                <li>Cleaning</li>
                <li>Adult Care</li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4">Company</h4>
              <ul className="space-y-2 text-white/70 text-sm">
                <li>About Us</li>
                <li>Careers</li>
                <li>Contact</li>
                <li>Support</li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4">Contact</h4>
              <ul className="space-y-2 text-white/70 text-sm">
                <li>📍 Kampala, Uganda</li>
                <li>📞 +256 700 000 000</li>
                <li>✉️ hello@happynanny.ug</li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/20 pt-8 text-center text-white/50 text-sm">
            © {new Date().getFullYear()} Happy Nannies Uganda. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
