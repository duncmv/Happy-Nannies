import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
  phone: z.string().optional(),
  role: z.enum(["PARENT", "WORKER"]).default("PARENT"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const bookingSchema = z.object({
  serviceId: z.string(),
  workerId: z.string().optional(),
  startTime: z.string(),
  endTime: z.string(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export const workerProfileSchema = z.object({
  specialization: z.string().optional(),
  hourlyRate: z.number().min(10000).max(100000),
  experience: z.string().optional(),
  education: z.string().optional(),
  languages: z.array(z.string()).optional(),
  about: z.string().max(500).optional(),
  serviceRadius: z.number().min(5).max(50).optional(),
});

export const scheduleSchema = z.object({
  dayOfWeek: z.enum(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]),
  startTime: z.string(),
  endTime: z.string(),
  isAvailable: z.boolean(),
});