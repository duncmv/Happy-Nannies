import { query, isDatabaseAvailable } from "./database";
import { calculateDistance, isWithinServiceRadius } from "./location";
import { db } from "./db";

export interface AvailableWorker {
  workerId: string;
  userId: string;
  name: string;
  distance: number;
  rating?: number;
  specialization?: string;
}

export interface AvailabilityResult {
  available: number;
  highAvailability: boolean;
  workers: AvailableWorker[];
}

/**
 * Find available workers for a booking based on location, schedule, and availability
 * @param startTime Booking start time
 * @param endTime Booking end time
 * @param clientLat Client latitude
 * @param clientLng Client longitude
 * @param serviceType Service type (e.g., "childcare")
 * @returns Availability result with count and worker list
 */
export async function findAvailableWorkers(
  startTime: Date,
  endTime: Date,
  clientLat: number,
  clientLng: number,
  serviceType?: string
): Promise<AvailabilityResult> {
  const usePostgres = await isDatabaseAvailable();

  if (usePostgres) {
    return await findAvailableWorkersPostgres(
      startTime,
      endTime,
      clientLat,
      clientLng,
      serviceType
    );
  } else {
    return await findAvailableWorkersInMemory(
      startTime,
      endTime,
      clientLat,
      clientLng,
      serviceType
    );
  }
}

async function findAvailableWorkersPostgres(
  startTime: Date,
  endTime: Date,
  clientLat: number,
  clientLng: number,
  serviceType?: string
): Promise<AvailabilityResult> {
  // Get day of week (0 = Sunday, 1 = Monday, etc.)
  const dayOfWeek = startTime.getDay();
  const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const dayName = dayNames[dayOfWeek];

  // Format time as HH:MM
  const startTimeStr = `${startTime.getHours().toString().padStart(2, '0')}:${startTime.getMinutes().toString().padStart(2, '0')}`;
  const endTimeStr = `${endTime.getHours().toString().padStart(2, '0')}:${endTime.getMinutes().toString().padStart(2, '0')}`;

  // Get all verified workers with location and service radius
  const workers = await query<{
    id: string;
    user_id: string;
    latitude: number | null;
    longitude: number | null;
    service_radius: number | null;
    specialization: string | null;
    verified: boolean;
  }>(`
    SELECT 
      w.id,
      w.user_id,
      w.latitude,
      w.longitude,
      w.service_radius,
      w.specialization,
      w.verified
    FROM workers w
    WHERE w.verified = true
      AND w.latitude IS NOT NULL
      AND w.longitude IS NOT NULL
      AND w.service_radius IS NOT NULL
  `);

  // Filter workers by location (within service radius)
  const workersInRange: AvailableWorker[] = [];

  for (const worker of workers) {
    if (!worker.latitude || !worker.longitude || !worker.service_radius) {
      continue;
    }

    // Check if worker is within service radius
    if (!isWithinServiceRadius(
      worker.latitude,
      worker.longitude,
      clientLat,
      clientLng,
      worker.service_radius
    )) {
      continue;
    }

    // Check if worker has the required specialization (if specified)
    if (serviceType && worker.specialization) {
      const specializations = worker.specialization.split(',').map(s => s.trim().toLowerCase());
      const serviceTypeLower = serviceType.toLowerCase();
      if (!specializations.includes(serviceTypeLower) && 
          !specializations.includes('childcare') && 
          serviceTypeLower === 'childcare') {
        // Allow if worker has "childcare" or "nanny" in specialization
        const hasChildcare = specializations.some(s => 
          s.includes('childcare') || s.includes('nanny') || s.includes('babysit')
        );
        if (!hasChildcare) {
          continue;
        }
      }
    }

    // Check worker schedule for the day
    const schedules = await query<{
      id: string;
      day_of_week: string;
      start_time: string;
      end_time: string;
      is_available: boolean;
    }>(`
      SELECT id, day_of_week, start_time, end_time, is_available
      FROM worker_schedules
      WHERE worker_id = $1 
        AND day_of_week = $2
        AND is_available = true
    `, [worker.id, dayName]);

    // Check if worker's schedule covers the booking time
    let scheduleMatches = false;
    for (const schedule of schedules) {
      const scheduleStart = parseTime(schedule.start_time);
      const scheduleEnd = parseTime(schedule.end_time);
      const bookingStart = parseTime(startTimeStr);
      const bookingEnd = parseTime(endTimeStr);

      // Check if booking time is within schedule time
      if (bookingStart >= scheduleStart && bookingEnd <= scheduleEnd) {
        scheduleMatches = true;
        break;
      }
    }

    if (!scheduleMatches && schedules.length > 0) {
      // Worker has schedule but doesn't match booking time
      continue;
    }

    // Check if worker is already booked for this time
    const conflictingBookings = await query<{ id: string }>(`
      SELECT id
      FROM bookings
      WHERE worker_id = $1
        AND status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS')
        AND (
          (start_time <= $2 AND end_time > $2) OR
          (start_time < $3 AND end_time >= $3) OR
          (start_time >= $2 AND end_time <= $3)
        )
    `, [worker.id, startTime, endTime]);

    if (conflictingBookings.length > 0) {
      // Worker is already booked for this time
      continue;
    }

    // Calculate distance
    const distance = calculateDistance(
      worker.latitude,
      worker.longitude,
      clientLat,
      clientLng
    );

    // Get worker's average rating
    const ratings = await query<{ avg_rating: number | null }>(`
      SELECT AVG(rating)::numeric(3,2) as avg_rating
      FROM reviews
      WHERE reviewee_id = (SELECT id FROM users WHERE id = $1)
        AND reviewee_role = 'WORKER'
    `, [worker.user_id]);

    const rating = ratings[0]?.avg_rating ? parseFloat(ratings[0].avg_rating.toString()) : undefined;

    // Get worker name
    const users = await query<{ name: string }>(`
      SELECT name FROM users WHERE id = $1
    `, [worker.user_id]);

    workersInRange.push({
      workerId: worker.id,
      userId: worker.user_id,
      name: users[0]?.name || 'Unknown',
      distance,
      rating,
      specialization: worker.specialization || undefined,
    });
  }

  // Sort by distance (closest first)
  workersInRange.sort((a, b) => a.distance - b.distance);

  const available = workersInRange.length;
  const highAvailability = available >= 3;

  return {
    available,
    highAvailability,
    workers: workersInRange,
  };
}

async function findAvailableWorkersInMemory(
  startTime: Date,
  endTime: Date,
  clientLat: number,
  clientLng: number,
  serviceType?: string
): Promise<AvailabilityResult> {
  // In-memory implementation (simplified)
  const availableWorkers: AvailableWorker[] = [];

  for (const worker of db.workers) {
    if (!worker.verified || !worker.latitude || !worker.longitude || !worker.serviceRadius) {
      continue;
    }

    // Check location
    if (!isWithinServiceRadius(
      worker.latitude,
      worker.longitude,
      clientLat,
      clientLng,
      worker.serviceRadius
    )) {
      continue;
    }

    // Check specialization
    if (serviceType && worker.specialization) {
      const specializations = worker.specialization.split(',').map(s => s.trim().toLowerCase());
      if (!specializations.includes(serviceType.toLowerCase())) {
        continue;
      }
    }

    // Check for conflicting bookings
    const hasConflict = db.bookings.some(booking =>
      booking.workerId === worker.id &&
      ['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(booking.status) &&
      ((new Date(booking.startTime) <= startTime && new Date(booking.endTime) > startTime) ||
       (new Date(booking.startTime) < endTime && new Date(booking.endTime) >= endTime) ||
       (new Date(booking.startTime) >= startTime && new Date(booking.endTime) <= endTime))
    );

    if (hasConflict) {
      continue;
    }

    const user = db.users.find(u => u.id === worker.userId);
    const distance = calculateDistance(
      worker.latitude,
      worker.longitude,
      clientLat,
      clientLng
    );

    availableWorkers.push({
      workerId: worker.id,
      userId: worker.userId,
      name: user?.name || 'Unknown',
      distance,
      specialization: worker.specialization || undefined,
    });
  }

  availableWorkers.sort((a, b) => a.distance - b.distance);

  const available = availableWorkers.length;
  const highAvailability = available >= 3;

  return {
    available,
    highAvailability,
    workers: availableWorkers,
  };
}

/**
 * Parse time string (HH:MM) to minutes since midnight
 */
function parseTime(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Match workers to a specific booking
 * @param bookingId Booking ID
 * @returns Ranked list of available workers
 */
export async function matchWorkersToBooking(bookingId: string): Promise<AvailableWorker[]> {
  const usePostgres = await isDatabaseAvailable();

  if (usePostgres) {
    // Get booking details
    const bookings = await query<{
      id: string;
      start_time: Date;
      end_time: Date;
      service_id: string;
      client_id: string;
    }>(`
      SELECT id, start_time, end_time, service_id, client_id
      FROM bookings
      WHERE id = $1
    `, [bookingId]);

    if (bookings.length === 0) {
      return [];
    }

    const booking = bookings[0];

    // Get client's primary location
    const clientLocations = await query<{
      latitude: number | null;
      longitude: number | null;
    }>(`
      SELECT latitude, longitude
      FROM client_locations
      WHERE user_id = $1 AND is_primary = true
      LIMIT 1
    `, [booking.client_id]);

    // Fallback to user's location
    let clientLat: number;
    let clientLng: number;

    if (clientLocations.length > 0 && clientLocations[0].latitude && clientLocations[0].longitude) {
      clientLat = clientLocations[0].latitude;
      clientLng = clientLocations[0].longitude;
    } else {
      const users = await query<{
        latitude: number | null;
        longitude: number | null;
      }>(`
        SELECT latitude, longitude
        FROM users
        WHERE id = $1
      `, [booking.client_id]);

      if (users.length === 0 || !users[0].latitude || !users[0].longitude) {
        return [];
      }

      clientLat = users[0].latitude;
      clientLng = users[0].longitude;
    }

    // Get service type
    const services = await query<{ name: string }>(`
      SELECT name FROM services WHERE id = $1
    `, [booking.service_id]);

    const serviceType = services[0]?.name?.toLowerCase() || 'childcare';

    // Find available workers
    const result = await findAvailableWorkersPostgres(
      new Date(booking.start_time),
      new Date(booking.end_time),
      clientLat,
      clientLng,
      serviceType
    );

    // Sort by rating (if available) and distance
    result.workers.sort((a, b) => {
      if (a.rating && b.rating) {
        if (Math.abs(a.rating - b.rating) < 0.1) {
          return a.distance - b.distance; // If ratings are close, prefer closer
        }
        return b.rating - a.rating; // Prefer higher rating
      }
      if (a.rating) return -1;
      if (b.rating) return 1;
      return a.distance - b.distance; // If no ratings, prefer closer
    });

    return result.workers;
  } else {
    // In-memory implementation
    const booking = db.bookings.find(b => b.id === bookingId);
    if (!booking) {
      return [];
    }

    const client = db.users.find(u => u.id === booking.clientId);
    if (!client || !client.latitude || !client.longitude) {
      return [];
    }

    const result = await findAvailableWorkersInMemory(
      new Date(booking.startTime),
      new Date(booking.endTime),
      client.latitude,
      client.longitude
    );

    return result.workers;
  }
}

