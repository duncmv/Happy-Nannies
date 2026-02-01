"use client";

import { signIn, getSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/lib/validations";
import { z } from "zod";
import Link from "next/link";

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email or password");
      } else {
        // Get session to check user role
        const session = await getSession();
        const userRole = (session?.user as any)?.role;
        
        // Redirect admins to admin panel, others to dashboard
        if (userRole === "ADMIN") {
          router.push("/admin/dashboard");
        } else {
          router.push("/dashboard");
        }
        router.refresh();
      }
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
          Welcome Back! 👋
        </h2>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Sign in to continue to your account
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {error && (
          <div className="bg-[var(--color-blush)] text-[var(--color-terracotta)] px-4 py-3 rounded-xl text-sm flex items-center gap-2">
            <span>⚠️</span>
            {error}
          </div>
        )}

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

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-[var(--color-coral)]" />
            <span className="text-sm text-[var(--color-warm-brown)]">Remember me</span>
          </label>
          <a href="#" className="text-sm text-[var(--color-coral)] hover:underline">
            Forgot password?
          </a>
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
              Signing in...
            </span>
          ) : (
            "Sign In"
          )}
        </button>

        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[var(--color-peach)]"></div>
          </div>
          <div className="relative flex justify-center">
            <span className="px-4 bg-[var(--color-cream)] text-sm text-[var(--color-warm-brown)] opacity-70">
              New to Happy Nanny?
            </span>
          </div>
        </div>

        <Link
          href="/register"
          className="btn-secondary w-full text-center block"
        >
          Create an Account
        </Link>
      </form>

      {/* Demo credentials hint */}
      <div className="mt-8 p-4 bg-[var(--color-butter)] bg-opacity-50 rounded-xl">
        <p className="text-xs text-[var(--color-warm-brown)] text-center">
          <strong>Demo:</strong> admin@happynanny.ug / admin123
        </p>
      </div>
    </div>
  );
}