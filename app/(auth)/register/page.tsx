"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema } from "@/lib/validations";
import { z } from "zod";
import Link from "next/link";

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultRole = searchParams.get("role") === "WORKER" ? "WORKER" : "PARENT";

  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: defaultRole,
    }
  });

  const selectedRole = watch("role");

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Registration failed");
        return;
      }

      router.push("/login?registered=true");
    } catch (err) {
      setError("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
          Join Our Family! 🏠
        </h2>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Create your account to get started
        </p>
      </div>

      {/* Role selector */}
      <div className="grid grid-cols-2 gap-3 mb-8">
        <label className={`relative cursor-pointer rounded-2xl p-4 border-2 transition-all ${selectedRole === "PARENT"
          ? "border-[var(--color-coral)] bg-[var(--color-peach)]"
          : "border-[var(--color-peach)] bg-white hover:border-[var(--color-coral)] hover:border-opacity-50"
          }`}>
          <input {...register("role")} type="radio" value="PARENT" className="sr-only" />
          <div className="text-center">
            <span className="text-3xl mb-2 block">👨‍👩‍👧‍👦</span>
            <p className="font-semibold text-[var(--color-warm-brown)]">I'm a Parent</p>
            <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Looking for care</p>
          </div>
          {selectedRole === "PARENT" && (
            <div className="absolute top-2 right-2 w-5 h-5 bg-[var(--color-coral)] rounded-full flex items-center justify-center">
              <span className="text-white text-xs">✓</span>
            </div>
          )}
        </label>

        <label className={`relative cursor-pointer rounded-2xl p-4 border-2 transition-all ${selectedRole === "WORKER"
          ? "border-[var(--color-coral)] bg-[var(--color-peach)]"
          : "border-[var(--color-peach)] bg-white hover:border-[var(--color-coral)] hover:border-opacity-50"
          }`}>
          <input {...register("role")} type="radio" value="WORKER" className="sr-only" />
          <div className="text-center">
            <span className="text-3xl mb-2 block">💼</span>
            <p className="font-semibold text-[var(--color-warm-brown)]">I'm a Caregiver</p>
            <p className="text-xs text-[var(--color-warm-brown)] opacity-70">Looking for work</p>
          </div>
          {selectedRole === "WORKER" && (
            <div className="absolute top-2 right-2 w-5 h-5 bg-[var(--color-coral)] rounded-full flex items-center justify-center">
              <span className="text-white text-xs">✓</span>
            </div>
          )}
        </label>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="bg-[var(--color-blush)] text-[var(--color-terracotta)] px-4 py-3 rounded-xl text-sm flex items-center gap-2">
            <span>⚠️</span>
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
            Full Name
          </label>
          <input
            {...register("name")}
            type="text"
            placeholder="Enter your full name"
            className="input-warm"
          />
          {errors.name && (
            <p className="mt-1 text-sm text-[var(--color-terracotta)]">{errors.name.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
            Email Address
          </label>
          <input
            {...register("email")}
            type="email"
            placeholder="you@example.com"
            className="input-warm"
          />
          {errors.email && (
            <p className="mt-1 text-sm text-[var(--color-terracotta)]">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
            Phone Number (Optional)
          </label>
          <input
            {...register("phone")}
            type="tel"
            placeholder="+256 700 000 000"
            className="input-warm"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              Password
            </label>
            <input
              {...register("password")}
              type="password"
              placeholder="••••••••"
              className="input-warm"
            />
            {errors.password && (
              <p className="mt-1 text-sm text-[var(--color-terracotta)]">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              Confirm Password
            </label>
            <input
              {...register("confirmPassword")}
              type="password"
              placeholder="••••••••"
              className="input-warm"
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-sm text-[var(--color-terracotta)]">{errors.confirmPassword.message}</p>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2 pt-2">
          <input type="checkbox" className="w-4 h-4 mt-1 accent-[var(--color-coral)]" required />
          <span className="text-sm text-[var(--color-warm-brown)] opacity-80">
            I agree to the <a href="#" className="text-[var(--color-coral)] hover:underline">Terms of Service</a> and <a href="#" className="text-[var(--color-coral)] hover:underline">Privacy Policy</a>
          </span>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Creating account...
            </span>
          ) : (
            "Create Account"
          )}
        </button>

        <p className="text-center text-sm text-[var(--color-warm-brown)] opacity-70 pt-4">
          Already have an account?{" "}
          <Link href="/login" className="text-[var(--color-coral)] hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}