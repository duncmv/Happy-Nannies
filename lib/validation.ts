// Server-side validation utilities
// All validation happens on the server before database operations

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

// Email validation
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Password validation (min 6 chars, at least one letter and one number)
export function isValidPassword(password: string): { valid: boolean; message?: string } {
  if (password.length < 6) {
    return { valid: false, message: "Password must be at least 6 characters" };
  }
  if (!/[a-zA-Z]/.test(password)) {
    return { valid: false, message: "Password must contain at least one letter" };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: "Password must contain at least one number" };
  }
  return { valid: true };
}

// Phone validation (Uganda format)
export function isValidPhone(phone: string): boolean {
  // Uganda phone numbers: +256 or 0 followed by 9 digits
  const phoneRegex = /^(\+256|0)[0-9]{9}$/;
  return phoneRegex.test(phone.replace(/\s/g, ""));
}

// Name validation
export function isValidName(name: string): { valid: boolean; message?: string } {
  if (!name || name.trim().length < 2) {
    return { valid: false, message: "Name must be at least 2 characters" };
  }
  if (name.length > 100) {
    return { valid: false, message: "Name must be less than 100 characters" };
  }
  // Only allow letters, spaces, hyphens, and apostrophes
  if (!/^[a-zA-Z\s\-']+$/.test(name)) {
    return { valid: false, message: "Name can only contain letters, spaces, hyphens, and apostrophes" };
  }
  return { valid: true };
}

// Role validation
export function isValidRole(role: string): boolean {
  return ["PARENT", "WORKER", "ADMIN"].includes(role);
}

// Sanitize string input (prevent XSS)
export function sanitizeString(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
    .trim();
}

// Validate registration data
export function validateRegistration(data: {
  email?: string;
  password?: string;
  name?: string;
  role?: string;
  phone?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  // Email validation
  if (!data.email) {
    errors.email = "Email is required";
  } else if (!isValidEmail(data.email)) {
    errors.email = "Please enter a valid email address";
  }

  // Password validation
  if (!data.password) {
    errors.password = "Password is required";
  } else {
    const passwordCheck = isValidPassword(data.password);
    if (!passwordCheck.valid) {
      errors.password = passwordCheck.message!;
    }
  }

  // Name validation
  if (!data.name) {
    errors.name = "Name is required";
  } else {
    const nameCheck = isValidName(data.name);
    if (!nameCheck.valid) {
      errors.name = nameCheck.message!;
    }
  }

  // Role validation
  if (data.role && !isValidRole(data.role)) {
    errors.role = "Invalid role selected";
  }

  // Phone validation (optional but if provided must be valid)
  if (data.phone && !isValidPhone(data.phone)) {
    errors.phone = "Please enter a valid Uganda phone number";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// Validate login data
export function validateLogin(data: {
  email?: string;
  password?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.email) {
    errors.email = "Email is required";
  } else if (!isValidEmail(data.email)) {
    errors.email = "Please enter a valid email address";
  }

  if (!data.password) {
    errors.password = "Password is required";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// Validate booking data
export function validateBooking(data: {
  serviceId?: string;
  startTime?: string;
  endTime?: string;
  totalDays?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.serviceId) {
    errors.serviceId = "Service is required";
  }

  if (!data.startTime) {
    errors.startTime = "Start time is required";
  } else {
    const startDate = new Date(data.startTime);
    if (isNaN(startDate.getTime())) {
      errors.startTime = "Invalid start time";
    } else {
      const now = new Date();
      const minAdvanceTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
      if (startDate < minAdvanceTime) {
        errors.startTime = "Booking must be at least 30 minutes in advance";
      }
    }
  }

  if (!data.endTime) {
    errors.endTime = "End time is required";
  } else if (data.startTime) {
    const startDate = new Date(data.startTime);
    const endDate = new Date(data.endTime);
    if (endDate <= startDate) {
      errors.endTime = "End time must be after start time";
    } else {
      // Check that time slots are in 30-minute intervals
      const diffMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
      if (diffMinutes % 30 !== 0) {
        errors.endTime = "Time slots must be in 30-minute intervals";
      }
    }
  }

  if (data.totalDays !== undefined && (data.totalDays < 1 || data.totalDays > 30)) {
    errors.totalDays = "Total days must be between 1 and 30";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// Generate secure random ID
export function generateId(prefix: string): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).substring(2, 11);
  return `${prefix}_${timestamp}_${randomPart}`;
}

