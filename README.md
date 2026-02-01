# Happy Nanny Platform

A comprehensive care services platform for Uganda, offering childcare, tutoring, cleaning, and adult care services. Built with Next.js, TypeScript, Prisma, and PostgreSQL.

## Features

### For Parents/Clients
- Browse and book various care services
- View worker profiles and ratings
- Manage bookings and cancellations
- Location-based worker matching
- Request refunds for cancelled bookings

### For Workers
- Apply to become a caregiver, tutor, or cleaner
- Manage availability and schedule
- Accept and manage gigs
- Track earnings per hour per gig
- Professional profile management

### For Admins
- Worker management and verification
- Screening workflow
- Training management
- Uniform status tracking (offline assignment)
- Booking oversight
- Refund processing

## Service Types

1. **Childcare Services**
   - Weekly Care
   - Night Care
   - Last Minute Care
   - Date Night Care

2. **Tutoring Services** (Holiday coaching)
3. **Cleaning Services**
4. **Adult Care Services**

## Tech Stack

- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js
- **Styling**: Tailwind CSS + shadcn/ui
- **Form Validation**: Zod + React Hook Form
- **State Management**: Zustand
- **Calendar**: react-big-calendar
- **Location Services**: Google Maps API / Mapbox

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL database
- (Optional) Google Maps API key for location services

### Installation

1. Clone the repository:
```bash
cd "/Users/dunc/Desktop/Happy Nanny"
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` and add your configuration:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/happy_nanny?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here-change-in-production"
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY="your-google-maps-api-key"
```

4. Set up the database:
```bash
npx prisma migrate dev
```

5. Generate Prisma Client:
```bash
npx prisma generate
```

6. Run the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Database Schema

The platform uses the following main models:

- **User**: Authentication and user profiles
- **Worker**: Worker profiles with specialization, rates, and status
- **Service**: Available service types and base rates
- **Booking**: Service bookings with status tracking
- **WorkerSchedule**: Weekly recurring availability patterns
- **Availability**: Specific date/time availability blocks
- **Screening**: Worker screening records
- **Training**: Training completion tracking
- **Review**: Ratings and reviews for completed bookings

## API Routes

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/[...nextauth]` - NextAuth endpoints

### Services
- `GET /api/services` - List all services
- `POST /api/services` - Create service (admin only)

### Workers
- `GET /api/workers` - List workers (with location filtering)
- `POST /api/workers` - Create/update worker profile
- `GET /api/workers/[id]` - Get worker details
- `PATCH /api/workers/[id]` - Update worker (admin only)
- `GET /api/workers/availability` - Get worker availability
- `POST /api/workers/availability` - Create availability block
- `GET /api/workers/schedule` - Get worker schedule
- `POST /api/workers/schedule` - Update worker schedule

### Bookings
- `GET /api/bookings` - List bookings (filtered by role)
- `POST /api/bookings` - Create new booking

### Screening
- `GET /api/screening` - List screenings (admin only)
- `POST /api/screening` - Update screening status (admin only)

### Refunds
- `GET /api/refunds` - List refund requests
- `POST /api/refunds` - Process refund (request/approve/reject)

### Location
- `GET /api/location/match` - Find workers by location
- `GET /api/location/distance` - Calculate distance between coordinates

## Project Structure

```
happy-nanny/
├── app/                    # Next.js App Router
│   ├── (auth)/            # Authentication pages
│   ├── (dashboard)/       # User dashboard pages
│   ├── admin/             # Admin panel
│   ├── api/               # API routes
│   └── page.tsx           # Landing page
├── components/            # React components
│   ├── booking/
│   ├── worker/
│   ├── service/
│   ├── admin/
│   ├── calendar/
│   └── location/
├── lib/                   # Utility functions
│   ├── prisma.ts         # Prisma client
│   ├── auth.ts           # NextAuth config
│   ├── validations.ts    # Zod schemas
│   └── location.ts       # Location utilities
├── prisma/               # Database schema
└── public/               # Static assets
```

## Key Features Implementation

### Worker Scheduling Calendar
- Workers can set weekly recurring schedules
- Custom availability blocks for specific dates
- Conflict detection with existing bookings
- Admin view of all worker schedules

### Location-Based Matching
- Distance calculation using Haversine formula
- Service radius filtering
- Nearest worker suggestions
- Map display of available workers

### Uniform Management
- Simple boolean flag tracking (`hasUniform`)
- Uniforms assigned offline after screening
- Workers must have uniform before accepting gigs

### Refund System
- Cancellation with reason tracking
- Refund request workflow
- Admin approval/rejection
- Status tracking (REQUESTED, APPROVED, REJECTED, PROCESSED)

## Development

### Running Migrations

```bash
npx prisma migrate dev
```

### Viewing Database

```bash
npx prisma studio
```

### Building for Production

```bash
npm run build
npm start
```

## Environment Variables

Required environment variables:

- `DATABASE_URL` - PostgreSQL connection string
- `NEXTAUTH_URL` - Application URL
- `NEXTAUTH_SECRET` - Secret for JWT signing
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` - (Optional) Google Maps API key

## License

Private - Happy Nanny Platform

## Support

For issues and questions, please contact the development team.