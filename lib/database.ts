import { Pool, PoolClient } from 'pg';

// Parse the DATABASE_URL to extract connection details
function parseConnectionString(url: string) {
    // Handle prisma+postgres:// URLs by extracting the actual postgres URL
    if (url.startsWith('prisma+postgres://')) {
        try {
            const parsedUrl = new URL(url);
            const apiKey = parsedUrl.searchParams.get('api_key');
            if (apiKey) {
                const decoded = Buffer.from(apiKey, 'base64').toString('utf-8');
                const parsed = JSON.parse(decoded);
                return parsed.databaseUrl || url;
            }
        } catch {
            console.warn('Could not parse prisma+postgres URL, using as-is');
        }
    }
    return url;
}

// Create connection pool
const connectionString = parseConnectionString(process.env.DATABASE_URL || '');

const pool = new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
});

// Handle pool errors
pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
});

// Export query function for simple queries
export async function query<T = any>(text: string, params?: any[]): Promise<T[]> {
    const start = Date.now();
    try {
        const result = await pool.query(text, params);
        const duration = Date.now() - start;
        if (process.env.NODE_ENV === 'development') {
            console.log('Executed query', { text: text.substring(0, 50), duration, rows: result.rowCount });
        }
        return result.rows as T[];
    } catch (error) {
        console.error('Database query error:', error);
        throw error;
    }
}

// Export function to get a client for transactions
export async function getClient(): Promise<PoolClient> {
    return pool.connect();
}

// Export pool for direct access if needed
export { pool };

// Health check function
export async function checkConnection(): Promise<boolean> {
    try {
        await pool.query('SELECT 1');
        return true;
    } catch (error) {
        console.error('Database connection check failed:', error);
        return false;
    }
}

// Check if database is available (non-blocking)
let dbAvailable: boolean | null = null;

export async function isDatabaseAvailable(): Promise<boolean> {
    if (dbAvailable !== null) return dbAvailable;

    try {
        await pool.query('SELECT 1');
        dbAvailable = true;
        console.log('✅ PostgreSQL database connected');
    } catch {
        dbAvailable = false;
        console.warn('⚠️ PostgreSQL unavailable - using in-memory fallback');
    }

    return dbAvailable;
}

// Initialize database schema
export async function initializeDatabase(): Promise<void> {
    const client = await getClient();

    try {
        await client.query('BEGIN');

        // Create users table
        await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(50) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'PARENT',
        phone VARCHAR(50),
        address TEXT,
        latitude DECIMAL(10, 8),
        longitude DECIMAL(11, 8),
        city VARCHAR(100),
        district VARCHAR(100),
        average_rating DECIMAL(3, 2) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create workers table
        await client.query(`
      CREATE TABLE IF NOT EXISTS workers (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        specialization TEXT,
        hourly_rate INTEGER DEFAULT 15000,
        screening_status VARCHAR(20) DEFAULT 'PENDING',
        training_status VARCHAR(20) DEFAULT 'NOT_STARTED',
        has_uniform BOOLEAN DEFAULT FALSE,
        verified BOOLEAN DEFAULT FALSE,
        latitude DECIMAL(10, 8),
        longitude DECIMAL(11, 8),
        service_radius INTEGER DEFAULT 10,
        national_id TEXT,
        lc_letter_url TEXT,
        education_details TEXT,
        experience_level VARCHAR(50),
        family_member_1_phone VARCHAR(50),
        family_member_2_phone VARCHAR(50),
        rejection_reason TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create services table
        await client.query(`
      CREATE TABLE IF NOT EXISTS services (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        type VARCHAR(50) NOT NULL,
        description TEXT,
        base_rate INTEGER NOT NULL,
        night_rate INTEGER NOT NULL,
        icon VARCHAR(10),
        available BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create bookings table
        await client.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id VARCHAR(50) PRIMARY KEY,
        client_id VARCHAR(50) REFERENCES users(id),
        worker_id VARCHAR(50) REFERENCES workers(id),
        service_id VARCHAR(50) REFERENCES services(id),
        type VARCHAR(50) NOT NULL,
        start_time TIMESTAMP NOT NULL,
        end_time TIMESTAMP NOT NULL,
        status VARCHAR(20) DEFAULT 'PENDING',
        total_hours DECIMAL(5, 2),
        total_days INTEGER DEFAULT 1,
        hourly_rate INTEGER,
        rate_type VARCHAR(20) DEFAULT 'standard',
        subtotal INTEGER,
        full_day_discount INTEGER DEFAULT 0,
        multi_day_discount INTEGER DEFAULT 0,
        last_minute_fee INTEGER DEFAULT 0,
        total_amount INTEGER,
        cancellation_reason TEXT,
        refund_status VARCHAR(20) DEFAULT 'NONE',
        client_latitude DECIMAL(10, 8),
        client_longitude DECIMAL(11, 8),
        child_ids TEXT[],
        child_count INTEGER DEFAULT 0,
        completion_deadline TIMESTAMP,
        late_completion_fee INTEGER DEFAULT 0,
        actual_start_time TIMESTAMP,
        actual_end_time TIMESTAMP,
        booking_group_id VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create worker_schedules table
        await client.query(`
      CREATE TABLE IF NOT EXISTS worker_schedules (
        id VARCHAR(50) PRIMARY KEY,
        worker_id VARCHAR(50) REFERENCES workers(id) ON DELETE CASCADE,
        day_of_week VARCHAR(20) NOT NULL,
        start_time VARCHAR(10) NOT NULL,
        end_time VARCHAR(10) NOT NULL,
        is_available BOOLEAN DEFAULT TRUE
      )
    `);

        // Create reviews table
        await client.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id VARCHAR(50) PRIMARY KEY,
        booking_id VARCHAR(50) REFERENCES bookings(id),
        reviewer_id VARCHAR(50) REFERENCES users(id),
        reviewee_id VARCHAR(50) REFERENCES users(id),
        reviewer_role VARCHAR(20) NOT NULL,
        reviewee_role VARCHAR(20) NOT NULL,
        review_type VARCHAR(20) NOT NULL,
        worker_id VARCHAR(50) REFERENCES workers(id),
        rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
        comment TEXT,
        tags TEXT[],
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create payroll_entries table
        await client.query(`
      CREATE TABLE IF NOT EXISTS payroll_entries (
        id VARCHAR(50) PRIMARY KEY,
        worker_id VARCHAR(50) REFERENCES workers(id) ON DELETE CASCADE,
        amount INTEGER NOT NULL,
        payment_date TIMESTAMP NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create client_locations table for secondary locations
        await client.query(`
      CREATE TABLE IF NOT EXISTS client_locations (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        address TEXT,
        latitude DECIMAL(10, 8),
        longitude DECIMAL(11, 8),
        city VARCHAR(100),
        district VARCHAR(100),
        is_primary BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create children table
        await client.query(`
      CREATE TABLE IF NOT EXISTS children (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        date_of_birth DATE,
        gender VARCHAR(20),
        height VARCHAR(20),
        weight VARCHAR(20),
        nickname VARCHAR(100),
        allergies TEXT,
        medical_conditions TEXT,
        medicare_number VARCHAR(50),
        favorite_foods TEXT,
        least_favorite_foods TEXT,
        favorite_activities TEXT,
        eating_habits JSONB,
        sleeping_habits JSONB,
        daycare_history JSONB,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create emergency_contacts table
        await client.query(`
      CREATE TABLE IF NOT EXISTS emergency_contacts (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        child_id VARCHAR(50) REFERENCES children(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        relationship VARCHAR(100),
        phone VARCHAR(50) NOT NULL,
        email VARCHAR(255),
        is_doctor BOOLEAN DEFAULT FALSE,
        is_primary_emergency BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Create house_rules table
        await client.query(`
      CREATE TABLE IF NOT EXISTS house_rules (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) REFERENCES users(id) ON DELETE CASCADE,
        rules JSONB,
        food_preferences JSONB,
        routines JSONB,
        reminders JSONB,
        wifi_password VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Add missing columns to existing tables (migrations)
        // Workers table - add verification fields if they don't exist
        await client.query(`
            DO $$ 
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='national_id') THEN
                    ALTER TABLE workers ADD COLUMN national_id VARCHAR(50);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='lc_letter_url') THEN
                    ALTER TABLE workers ADD COLUMN lc_letter_url TEXT;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='education_details') THEN
                    ALTER TABLE workers ADD COLUMN education_details TEXT;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='experience_level') THEN
                    ALTER TABLE workers ADD COLUMN experience_level VARCHAR(50);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='family_member_1_phone') THEN
                    ALTER TABLE workers ADD COLUMN family_member_1_phone VARCHAR(50);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='family_member_2_phone') THEN
                    ALTER TABLE workers ADD COLUMN family_member_2_phone VARCHAR(50);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='rejection_reason') THEN
                    ALTER TABLE workers ADD COLUMN rejection_reason TEXT;
                END IF;
            END $$;
        `);

        // Bookings table - add new columns if they don't exist
        await client.query(`
            DO $$ 
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='child_ids') THEN
                    ALTER TABLE bookings ADD COLUMN child_ids TEXT[];
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='child_count') THEN
                    ALTER TABLE bookings ADD COLUMN child_count INTEGER DEFAULT 0;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='completion_deadline') THEN
                    ALTER TABLE bookings ADD COLUMN completion_deadline TIMESTAMP;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='late_completion_fee') THEN
                    ALTER TABLE bookings ADD COLUMN late_completion_fee INTEGER DEFAULT 0;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='actual_start_time') THEN
                    ALTER TABLE bookings ADD COLUMN actual_start_time TIMESTAMP;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='actual_end_time') THEN
                    ALTER TABLE bookings ADD COLUMN actual_end_time TIMESTAMP;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='booking_group_id') THEN
                    ALTER TABLE bookings ADD COLUMN booking_group_id VARCHAR(50);
                END IF;
            END $$;
        `);

        // Reviews table - add bidirectional review columns if they don't exist
        await client.query(`
            DO $$ 
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reviews' AND column_name='reviewer_id') THEN
                    ALTER TABLE reviews ADD COLUMN reviewer_id VARCHAR(50) REFERENCES users(id);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reviews' AND column_name='reviewee_id') THEN
                    ALTER TABLE reviews ADD COLUMN reviewee_id VARCHAR(50) REFERENCES users(id);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reviews' AND column_name='reviewer_role') THEN
                    ALTER TABLE reviews ADD COLUMN reviewer_role VARCHAR(20);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reviews' AND column_name='reviewee_role') THEN
                    ALTER TABLE reviews ADD COLUMN reviewee_role VARCHAR(20);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reviews' AND column_name='review_type') THEN
                    ALTER TABLE reviews ADD COLUMN review_type VARCHAR(20);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reviews' AND column_name='updated_at') THEN
                    ALTER TABLE reviews ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reviews' AND column_name='tags') THEN
                    ALTER TABLE reviews ADD COLUMN tags TEXT[];
                END IF;
            END $$;
        `);

        // Add missing columns to existing tables (migrations)
        // Workers table - add verification fields if they don't exist
        try {
            // Remove nin_number column if it exists (migration to remove NIN field)
            await client.query(`
                DO $$ 
                BEGIN
                    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='nin_number') THEN
                        ALTER TABLE workers DROP COLUMN nin_number;
                    END IF;
                END $$;
            `);

            await client.query(`
                DO $$ 
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='national_id') THEN
                        ALTER TABLE workers ADD COLUMN national_id TEXT;
                    END IF;
                END $$;
            `);

            // Migrate existing national_id from VARCHAR(50) to TEXT if needed
            try {
                await client.query(`
                    DO $$ 
                    BEGIN
                        IF EXISTS (
                            SELECT 1 FROM information_schema.columns 
                            WHERE table_name='workers' 
                            AND column_name='national_id' 
                            AND data_type='character varying' 
                            AND character_maximum_length=50
                        ) THEN
                            ALTER TABLE workers ALTER COLUMN national_id TYPE TEXT;
                            RAISE NOTICE 'Migrated national_id from VARCHAR(50) to TEXT';
                        END IF;
                    END $$;
                `);
            } catch (error: any) {
                // Column might not exist or already be TEXT, ignore error
                if (error?.code !== '42704') { // 42704 = undefined_column
                    console.warn('Warning: Could not alter national_id column type:', error?.message || error);
                }
            }

            await client.query(`
                DO $$ 
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='lc_letter_url') THEN
                        ALTER TABLE workers ADD COLUMN lc_letter_url TEXT;
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='education_details') THEN
                        ALTER TABLE workers ADD COLUMN education_details TEXT;
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='experience_level') THEN
                        ALTER TABLE workers ADD COLUMN experience_level VARCHAR(50);
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='family_member_1_phone') THEN
                        ALTER TABLE workers ADD COLUMN family_member_1_phone VARCHAR(50);
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='family_member_2_phone') THEN
                        ALTER TABLE workers ADD COLUMN family_member_2_phone VARCHAR(50);
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='workers' AND column_name='rejection_reason') THEN
                        ALTER TABLE workers ADD COLUMN rejection_reason TEXT;
                    END IF;
                END $$;
            `);
        } catch (error) {
            console.warn('Warning: Could not add worker verification columns (may already exist):', error);
        }

        // Bookings table - add new columns if they don't exist
        try {
            await client.query(`
                DO $$
            BEGIN
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'child_ids') THEN
                        ALTER TABLE bookings ADD COLUMN child_ids TEXT[];
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'child_count') THEN
                        ALTER TABLE bookings ADD COLUMN child_count INTEGER DEFAULT 0;
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'completion_deadline') THEN
                        ALTER TABLE bookings ADD COLUMN completion_deadline TIMESTAMP;
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'late_completion_fee') THEN
                        ALTER TABLE bookings ADD COLUMN late_completion_fee INTEGER DEFAULT 0;
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'actual_start_time') THEN
                        ALTER TABLE bookings ADD COLUMN actual_start_time TIMESTAMP;
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'actual_end_time') THEN
                        ALTER TABLE bookings ADD COLUMN actual_end_time TIMESTAMP;
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'booking_group_id') THEN
                        ALTER TABLE bookings ADD COLUMN booking_group_id VARCHAR(50);
                    END IF;
                END $$;
            `);
        } catch (error) {
            console.warn('Warning: Could not add booking columns (may already exist):', error);
        }

        // Reviews table - add bidirectional review columns if they don't exist
        try {
            await client.query(`
                DO $$
            BEGIN
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'reviewer_id') THEN
                        ALTER TABLE reviews ADD COLUMN reviewer_id VARCHAR(50) REFERENCES users(id);
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'reviewee_id') THEN
                        ALTER TABLE reviews ADD COLUMN reviewee_id VARCHAR(50) REFERENCES users(id);
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'reviewer_role') THEN
                        ALTER TABLE reviews ADD COLUMN reviewer_role VARCHAR(20);
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'reviewee_role') THEN
                        ALTER TABLE reviews ADD COLUMN reviewee_role VARCHAR(20);
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'review_type') THEN
                        ALTER TABLE reviews ADD COLUMN review_type VARCHAR(20);
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'updated_at') THEN
                        ALTER TABLE reviews ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
                    END IF;
                    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'reviews' AND column_name = 'tags') THEN
                        ALTER TABLE reviews ADD COLUMN tags TEXT[];
                    END IF;
                END $$;
            `);
        } catch (error) {
            console.warn('Warning: Could not add review columns (may already exist):', error);
        }

        // Create indexes for better performance
        await client.query(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_bookings_worker ON bookings(worker_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_workers_user ON workers(user_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_children_user ON children(user_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_emergency_contacts_user ON emergency_contacts(user_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_emergency_contacts_child ON emergency_contacts(child_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_house_rules_user ON house_rules(user_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_reviews_booking ON reviews(booking_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_reviews_reviewer ON reviews(reviewer_id)`);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews(reviewee_id)`);

        await client.query('COMMIT');
        console.log('✅ Database schema initialized successfully');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Database initialization failed:', error);
        throw error;
    } finally {
        client.release();
    }
}

// Seed demo data
export async function seedDemoData(): Promise<void> {
    const bcrypt = await import('bcryptjs');
    const client = await getClient();

    try {
        await client.query('BEGIN');

        // Check if data already exists
        const existingUsers = await client.query('SELECT COUNT(*) FROM users');
        if (parseInt(existingUsers.rows[0].count) > 0) {
            console.log('📦 Demo data already exists, skipping seed');
            await client.query('COMMIT');
            return;
        }

        const hashedPassword = await bcrypt.hash('password123', 10);
        const adminPassword = await bcrypt.hash('admin123', 10);

        // Insert demo users
        const users = [
            { id: 'usr_admin', email: 'admin@happynanny.ug', name: 'Admin User', password: adminPassword, role: 'ADMIN' },
            { id: 'usr_parent1', email: 'sarah@example.com', name: 'Sarah Nakamya', password: hashedPassword, role: 'PARENT', phone: '+256 700 123 456', city: 'Kampala', district: 'Nakawa' },
            { id: 'usr_parent2', email: 'david@example.com', name: 'David Ochieng', password: hashedPassword, role: 'PARENT', phone: '+256 701 234 567', city: 'Kampala', district: 'Rubaga' },
            { id: 'usr_parent3', email: 'grace@example.com', name: 'Grace Atim', password: hashedPassword, role: 'PARENT', phone: '+256 702 345 678', city: 'Entebbe', district: 'Entebbe' },
            { id: 'usr_worker1', email: 'mary@example.com', name: 'Mary Nambi', password: hashedPassword, role: 'WORKER', phone: '+256 703 456 789', city: 'Kampala', district: 'Makindye' },
            { id: 'usr_worker2', email: 'john@example.com', name: 'John Okello', password: hashedPassword, role: 'WORKER', phone: '+256 704 567 890', city: 'Kampala', district: 'Kawempe' },
            { id: 'usr_worker3', email: 'agnes@example.com', name: 'Agnes Namutebi', password: hashedPassword, role: 'WORKER', phone: '+256 705 678 901', city: 'Kampala', district: 'Central' },
        ];

        for (const user of users) {
            await client.query(
                `INSERT INTO users(id, email, name, password, role, phone, city, district, created_at)
            VALUES($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT(id) DO NOTHING`,
                [user.id, user.email, user.name, user.password, user.role, user.phone || null, user.city || null, user.district || null]
            );
        }

        // Insert demo workers
        const workers = [
            { id: 'wrk_1', userId: 'usr_worker1', specialization: 'Childcare, Night Care', hourlyRate: 15000, screeningStatus: 'APPROVED', trainingStatus: 'COMPLETED', hasUniform: true, verified: true },
            { id: 'wrk_2', userId: 'usr_worker2', specialization: 'Childcare, Tutoring', hourlyRate: 18000, screeningStatus: 'APPROVED', trainingStatus: 'COMPLETED', hasUniform: true, verified: true },
            { id: 'wrk_3', userId: 'usr_worker3', specialization: 'Childcare, Adult Care', hourlyRate: 16000, screeningStatus: 'IN_PROGRESS', trainingStatus: 'IN_PROGRESS', hasUniform: false, verified: false },
        ];

        for (const worker of workers) {
            await client.query(
                `INSERT INTO workers(id, user_id, specialization, hourly_rate, screening_status, training_status, has_uniform, verified, created_at)
            VALUES($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT(id) DO NOTHING`,
                [worker.id, worker.userId, worker.specialization, worker.hourlyRate, worker.screeningStatus, worker.trainingStatus, worker.hasUniform, worker.verified]
            );
        }

        // Insert services
        const services = [
            { id: 'childcare', name: 'Childcare', type: 'CHILDCARE', description: 'Professional, trained nannies for your children.', baseRate: 15000, nightRate: 20000, icon: '👶', available: true },
            { id: 'tutoring', name: 'Tutoring', type: 'TUTORING', description: 'Academic support and holiday coaching.', baseRate: 20000, nightRate: 25000, icon: '📚', available: false },
            { id: 'cleaning', name: 'Home Cleaning', type: 'CLEANING', description: 'Professional home cleaning services.', baseRate: 18000, nightRate: 22000, icon: '✨', available: false },
            { id: 'adultcare', name: 'Adult Care', type: 'ADULT_CARE', description: 'Compassionate care for elderly family members.', baseRate: 18000, nightRate: 23000, icon: '🤗', available: false },
        ];

        for (const service of services) {
            await client.query(
                `INSERT INTO services(id, name, type, description, base_rate, night_rate, icon, available, created_at)
            VALUES($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT(id) DO NOTHING`,
                [service.id, service.name, service.type, service.description, service.baseRate, service.nightRate, service.icon, service.available]
            );
        }

        // Insert demo booking
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(9, 0, 0, 0);

        const bookingEnd = new Date(tomorrow);
        bookingEnd.setHours(13, 0, 0, 0);

        await client.query(
            `INSERT INTO bookings(id, client_id, worker_id, service_id, type, start_time, end_time, status, total_hours, hourly_rate, rate_type, subtotal, total_amount, refund_status, created_at)
            VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
       ON CONFLICT(id) DO NOTHING`,
            ['bkg_demo1', 'usr_parent1', 'wrk_1', 'childcare', 'CHILDCARE', tomorrow, bookingEnd, 'CONFIRMED', 4, 15000, 'standard', 60000, 60000, 'NONE']
        );

        await client.query('COMMIT');
        console.log('✅ Demo data seeded successfully');
        console.log('📧 Demo accounts:');
        console.log('   Admin: admin@happynanny.ug / admin123');
        console.log('   Parent: sarah@example.com / password123');
        console.log('   Worker: mary@example.com / password123');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Demo data seeding failed:', error);
        throw error;
    } finally {
        client.release();
    }
}
