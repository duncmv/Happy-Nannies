import { query, getClient } from './database';

// Types
export type UserRole = 'PARENT' | 'WORKER' | 'ADMIN';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type ServiceType = 'CHILDCARE' | 'TUTORING' | 'CLEANING' | 'ADULT_CARE';
export type RateType = 'standard' | 'night' | 'last-minute';
export type ScreeningStatus = 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED';
export type TrainingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type RefundStatus = 'NONE' | 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PROCESSED';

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
  createdAt: Date;
}

// Generate unique IDs
export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// User Repository
export const UserRepository = {
  async findById(id: string): Promise<User | null> {
    const rows = await query<any>(
      'SELECT * FROM users WHERE id = $1',
      [id]
    );
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findByEmail(email: string): Promise<User | null> {
    const rows = await query<any>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1)',
      [email]
    );
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async create(user: Omit<User, 'id' | 'createdAt'>): Promise<User> {
    const id = generateId('usr');
    const rows = await query<any>(
      `INSERT INTO users (id, email, name, password, role, phone, address, latitude, longitude, city, district, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
       RETURNING *`,
      [id, user.email, user.name, user.password, user.role, user.phone, user.address, user.latitude, user.longitude, user.city, user.district]
    );
    return mapUser(rows[0]);
  },

  async update(id: string, data: Partial<User>): Promise<User | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) { fields.push(`name = $${paramIndex++}`); values.push(data.name); }
    if (data.phone !== undefined) { fields.push(`phone = $${paramIndex++}`); values.push(data.phone); }
    if (data.address !== undefined) { fields.push(`address = $${paramIndex++}`); values.push(data.address); }
    if (data.city !== undefined) { fields.push(`city = $${paramIndex++}`); values.push(data.city); }
    if (data.district !== undefined) { fields.push(`district = $${paramIndex++}`); values.push(data.district); }

    if (fields.length === 0) return this.findById(id);

    values.push(id);
    const rows = await query<any>(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findAll(): Promise<User[]> {
    const rows = await query<any>('SELECT * FROM users ORDER BY created_at DESC');
    return rows.map(mapUser);
  },
};

// Worker Repository
export const WorkerRepository = {
  async findById(id: string): Promise<Worker | null> {
    const rows = await query<any>('SELECT * FROM workers WHERE id = $1', [id]);
    return rows[0] ? mapWorker(rows[0]) : null;
  },

  async findByUserId(userId: string): Promise<Worker | null> {
    const rows = await query<any>('SELECT * FROM workers WHERE user_id = $1', [userId]);
    return rows[0] ? mapWorker(rows[0]) : null;
  },

  async create(worker: Omit<Worker, 'id' | 'createdAt'>): Promise<Worker> {
    const id = generateId('wrk');
    const rows = await query<any>(
      `INSERT INTO workers (id, user_id, specialization, hourly_rate, screening_status, training_status, has_uniform, verified, latitude, longitude, service_radius, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
       RETURNING *`,
      [id, worker.userId, worker.specialization, worker.hourlyRate, worker.screeningStatus, worker.trainingStatus, worker.hasUniform, worker.verified, worker.latitude, worker.longitude, worker.serviceRadius]
    );
    return mapWorker(rows[0]);
  },

  async findVerified(): Promise<(Worker & { user: User })[]> {
    const rows = await query<any>(
      `SELECT w.*, u.name, u.email, u.phone, u.city, u.district
       FROM workers w
       JOIN users u ON w.user_id = u.id
       WHERE w.verified = true AND w.screening_status = 'APPROVED'
       ORDER BY w.created_at DESC`
    );
    return rows.map((row: any) => ({
      ...mapWorker(row),
      user: {
        id: row.user_id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        city: row.city,
        district: row.district,
      } as User,
    }));
  },

  async findAll(): Promise<Worker[]> {
    const rows = await query<any>('SELECT * FROM workers ORDER BY created_at DESC');
    return rows.map(mapWorker);
  },
};

// Service Repository
export const ServiceRepository = {
  async findAll(): Promise<Service[]> {
    const rows = await query<any>('SELECT * FROM services ORDER BY created_at ASC');
    return rows.map(mapService);
  },

  async findById(id: string): Promise<Service | null> {
    const rows = await query<any>('SELECT * FROM services WHERE id = $1', [id]);
    return rows[0] ? mapService(rows[0]) : null;
  },

  async findAvailable(): Promise<Service[]> {
    const rows = await query<any>('SELECT * FROM services WHERE available = true ORDER BY created_at ASC');
    return rows.map(mapService);
  },
};

// Booking Repository
export const BookingRepository = {
  async findById(id: string): Promise<Booking | null> {
    const rows = await query<any>('SELECT * FROM bookings WHERE id = $1', [id]);
    return rows[0] ? mapBooking(rows[0]) : null;
  },

  async findByClientId(clientId: string): Promise<Booking[]> {
    const rows = await query<any>(
      'SELECT * FROM bookings WHERE client_id = $1 ORDER BY created_at DESC',
      [clientId]
    );
    return rows.map(mapBooking);
  },

  async findByWorkerId(workerId: string): Promise<Booking[]> {
    const rows = await query<any>(
      'SELECT * FROM bookings WHERE worker_id = $1 ORDER BY created_at DESC',
      [workerId]
    );
    return rows.map(mapBooking);
  },

  async create(booking: Omit<Booking, 'id' | 'createdAt'>): Promise<Booking> {
    const id = generateId('bkg');
    const rows = await query<any>(
      `INSERT INTO bookings (id, client_id, worker_id, service_id, type, start_time, end_time, status, total_hours, total_days, hourly_rate, rate_type, subtotal, full_day_discount, multi_day_discount, last_minute_fee, total_amount, refund_status, client_latitude, client_longitude, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, NOW())
       RETURNING *`,
      [id, booking.clientId, booking.workerId, booking.serviceId, booking.type, booking.startTime, booking.endTime, booking.status, booking.totalHours, booking.totalDays, booking.hourlyRate, booking.rateType, booking.subtotal, booking.fullDayDiscount, booking.multiDayDiscount, booking.lastMinuteFee, booking.totalAmount, booking.refundStatus, booking.clientLatitude, booking.clientLongitude]
    );
    return mapBooking(rows[0]);
  },

  async updateStatus(id: string, status: BookingStatus, cancellationReason?: string): Promise<Booking | null> {
    const rows = await query<any>(
      `UPDATE bookings SET status = $1, cancellation_reason = $2 WHERE id = $3 RETURNING *`,
      [status, cancellationReason, id]
    );
    return rows[0] ? mapBooking(rows[0]) : null;
  },

  async findAll(): Promise<Booking[]> {
    const rows = await query<any>('SELECT * FROM bookings ORDER BY created_at DESC');
    return rows.map(mapBooking);
  },

  async findWithDetails(id: string): Promise<any> {
    const rows = await query<any>(
      `SELECT b.*, s.name as service_name, s.icon as service_icon, u.name as worker_name
       FROM bookings b
       LEFT JOIN services s ON b.service_id = s.id
       LEFT JOIN workers w ON b.worker_id = w.id
       LEFT JOIN users u ON w.user_id = u.id
       WHERE b.id = $1`,
      [id]
    );
    if (!rows[0]) return null;
    
    const booking = mapBooking(rows[0]);
    return {
      ...booking,
      service: { id: rows[0].service_id, name: rows[0].service_name, icon: rows[0].service_icon },
      worker: rows[0].worker_id ? { id: rows[0].worker_id, name: rows[0].worker_name } : null,
    };
  },
};

// Mapping functions (convert snake_case to camelCase)
function mapUser(row: any): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    password: row.password,
    role: row.role as UserRole,
    phone: row.phone,
    address: row.address,
    latitude: row.latitude ? parseFloat(row.latitude) : undefined,
    longitude: row.longitude ? parseFloat(row.longitude) : undefined,
    city: row.city,
    district: row.district,
    createdAt: new Date(row.created_at),
  };
}

function mapWorker(row: any): Worker & { rejectionReason?: string } {
  return {
    id: row.id,
    userId: row.user_id,
    specialization: row.specialization,
    hourlyRate: parseInt(row.hourly_rate),
    screeningStatus: row.screening_status as ScreeningStatus,
    trainingStatus: row.training_status as TrainingStatus,
    hasUniform: row.has_uniform,
    verified: row.verified,
    latitude: row.latitude ? parseFloat(row.latitude) : undefined,
    longitude: row.longitude ? parseFloat(row.longitude) : undefined,
    serviceRadius: row.service_radius,
    createdAt: new Date(row.created_at),
    rejectionReason: row.rejection_reason || undefined,
  };
}

function mapService(row: any): Service {
  return {
    id: row.id,
    name: row.name,
    type: row.type as ServiceType,
    description: row.description,
    baseRate: parseInt(row.base_rate),
    nightRate: parseInt(row.night_rate),
    icon: row.icon,
    available: row.available,
    createdAt: new Date(row.created_at),
  };
}

function mapBooking(row: any): Booking {
  return {
    id: row.id,
    clientId: row.client_id,
    workerId: row.worker_id,
    serviceId: row.service_id,
    type: row.type as ServiceType,
    startTime: new Date(row.start_time),
    endTime: new Date(row.end_time),
    status: row.status as BookingStatus,
    totalHours: row.total_hours ? parseFloat(row.total_hours) : undefined,
    totalDays: row.total_days,
    hourlyRate: row.hourly_rate,
    rateType: row.rate_type as RateType,
    subtotal: row.subtotal,
    fullDayDiscount: row.full_day_discount,
    multiDayDiscount: row.multi_day_discount,
    lastMinuteFee: row.last_minute_fee,
    totalAmount: row.total_amount,
    cancellationReason: row.cancellation_reason,
    refundStatus: row.refund_status as RefundStatus,
    clientLatitude: row.client_latitude ? parseFloat(row.client_latitude) : undefined,
    clientLongitude: row.client_longitude ? parseFloat(row.client_longitude) : undefined,
    createdAt: new Date(row.created_at),
  };
}

