// Simple in-memory database with types
// For MVP - can be replaced with a real database later

export type UserRole = "PARENT" | "WORKER" | "ADMIN";
export type BookingStatus = "PENDING" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type ServiceType = "CHILDCARE" | "TUTORING" | "CLEANING" | "ADULT_CARE";
export type RateType = "standard" | "night" | "last-minute";
export type ScreeningStatus = "PENDING" | "IN_PROGRESS" | "APPROVED" | "REJECTED";
export type TrainingStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
export type RefundStatus = "NONE" | "REQUESTED" | "APPROVED" | "REJECTED" | "PROCESSED";
export type DayOfWeek = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";

export interface User {
    id: string;
    email: string;
    name: string;
    password: string;
    role: UserRole;
    phone?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    city?: string;
    district?: string;
    averageRating?: number | null;
    createdAt: Date;
}

export interface Worker {
    id: string;
    userId: string;
    specialization?: string;
    hourlyRate: number;
    screeningStatus: ScreeningStatus;
    trainingStatus: TrainingStatus;
    hasUniform: boolean;
    verified: boolean;
    latitude?: number;
    longitude?: number;
    serviceRadius?: number;
    nationalId?: string;
    lcLetterUrl?: string;
    educationDetails?: string;
    experienceLevel?: string;
    familyMember1Phone?: string;
    familyMember2Phone?: string;
    createdAt: Date;
}

export interface Service {
    id: string;
    name: string;
    type: ServiceType;
    description?: string;
    baseRate: number;
    nightRate: number;
    icon: string;
    available: boolean;
    createdAt: Date;
}

export interface Booking {
    id: string;
    clientId: string;
    workerId?: string;
    serviceId: string;
    type: ServiceType;
    startTime: Date;
    endTime: Date;
    status: BookingStatus;
    totalHours?: number;
    totalDays?: number;
    hourlyRate?: number;
    rateType?: RateType;
    subtotal?: number;
    fullDayDiscount?: number;
    multiDayDiscount?: number;
    lastMinuteFee?: number;
    totalAmount?: number;
    cancellationReason?: string;
    refundStatus: RefundStatus;
    clientLatitude?: number;
    clientLongitude?: number;
    childIds?: string[];
    childCount?: number;
    completionDeadline?: Date;
    lateCompletionFee?: number;
    actualStartTime?: Date;
    actualEndTime?: Date;
    bookingGroupId?: string;
    createdAt: Date;
}

export interface WorkerSchedule {
    id: string;
    workerId: string;
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    isAvailable: boolean;
}

export interface Review {
    id: string;
    bookingId: string;
    reviewerId: string;
    revieweeId: string;
    reviewerRole: UserRole;
    revieweeRole: UserRole;
    reviewType: "CLIENT_TO_WORKER" | "WORKER_TO_CLIENT";
    workerId?: string;
    rating: number;
    comment?: string;
    createdAt: Date;
    updatedAt?: Date;
}

export interface Child {
    id: string;
    userId: string;
    name: string;
    dateOfBirth?: Date;
    gender?: string;
    height?: string;
    weight?: string;
    nickname?: string;
    allergies?: string;
    medicalConditions?: string;
    medicareNumber?: string;
    favoriteFoods?: string;
    leastFavoriteFoods?: string;
    favoriteActivities?: string;
    eatingHabits?: any;
    sleepingHabits?: any;
    daycareHistory?: any;
    notes?: string;
    createdAt: Date;
}

export interface EmergencyContact {
    id: string;
    userId: string;
    childId?: string;
    name: string;
    relationship?: string;
    phone: string;
    email?: string;
    isDoctor: boolean;
    isPrimaryEmergency: boolean;
    createdAt: Date;
}

export interface HouseRules {
    id: string;
    userId: string;
    rules?: any;
    foodPreferences?: any;
    routines?: any;
    reminders?: any;
    wifiPassword?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface PayrollEntry {
    id: string;
    workerId: string;
    amount: number;
    paymentDate: Date;
    paymentMethod: string;
    notes?: string;
    createdAt: Date;
}

// In-memory database
class Database {
    users: User[] = [];
    workers: Worker[] = [];
    services: Service[] = [];
    bookings: Booking[] = [];
    schedules: WorkerSchedule[] = [];
    reviews: Review[] = [];
    children: Child[] = [];
    emergencyContacts: EmergencyContact[] = [];
    houseRules: HouseRules[] = [];
    payrollEntries: PayrollEntry[] = [];

    constructor() {
        // Initialize with consolidated services
        this.services = [
            {
                id: "childcare",
                name: "Childcare",
                type: "CHILDCARE",
                description: "Professional, trained nannies for your children. Safe, loving care whether for a few hours or multiple days.",
                baseRate: 10000,
                nightRate: 15000,
                icon: "👶",
                available: true,
                createdAt: new Date(),
            },
            {
                id: "tutoring",
                name: "Tutoring",
                type: "TUTORING",
                description: "Qualified teachers and tutors for academic support, homework help, and holiday coaching.",
                baseRate: 15000,
                nightRate: 20000,
                icon: "📚",
                available: false,
                createdAt: new Date(),
            },
            {
                id: "cleaning",
                name: "Home Cleaning",
                type: "CLEANING",
                description: "Professional home cleaning services. Deep cleaning, regular maintenance, or one-time sessions.",
                baseRate: 13000,
                nightRate: 17000,
                icon: "✨",
                available: false,
                createdAt: new Date(),
            },
            {
                id: "adultcare",
                name: "Adult Care",
                type: "ADULT_CARE",
                description: "Compassionate care for elderly family members. Companionship, assistance, and peace of mind.",
                baseRate: 13000,
                nightRate: 18000,
                icon: "🤗",
                available: false,
                createdAt: new Date(),
            },
        ];

        // Add demo admin user
        this.users.push({
            id: "usr_admin",
            email: "admin@happynanny.ug",
            name: "Admin User",
            password: "$2a$10$K7L1OJ45/4Y2nIvhRVpCe.FSmhDdWoXehVzJptJ/op0lSsvqNu/1u", // "admin123"
            role: "ADMIN",
            createdAt: new Date(),
        });
    }

    generateId(prefix: string): string {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
}

export const db = new Database();