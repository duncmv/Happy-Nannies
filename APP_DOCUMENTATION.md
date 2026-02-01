# Happy Nannies - Application Documentation

## Overview

**Happy Nannies** is a comprehensive care services platform designed for Uganda, connecting families with professional caregivers, tutors, cleaners, and adult care providers. The platform ensures safety, quality, and convenience through thorough worker screening, transparent pricing, and location-based matching.

**Tagline:** "Safe Hands, Happy Hearts"

---

## Core Capabilities

### 1. Service Offerings

The platform provides four main service categories:

#### **Childcare Services** ✅ (Currently Available)
- **Day Care:** UGX 15,000/hour
- **Night Care:** UGX 20,000/hour
- **Pricing Structure:**
  - 1 child: UGX 15,000/hour
  - 2-3 children: UGX 25,000/hour
  - 4-5 children: UGX 35,000/hour
- **Discounts:**
  - 15% off for full-day bookings (8+ hours)
  - 10% off for multi-day bookings (3+ days)
- **Surcharges:**
  - +UGX 10,000 for last-minute bookings (within 30 minutes)
- **Service Types:**
  - Weekly Care
  - Night Care
  - Last Minute Care
  - Date Night Care

#### **Tutoring Services** 🚀 (Coming Soon)
- Academic support during school holidays
- Exam preparation
- Homework assistance
- Base rate: UGX 15,000/hour (day), UGX 20,000/hour (night)

#### **Home Cleaning Services** 🚀 (Coming Soon)
- Professional home cleaning
- Deep cleaning and regular maintenance
- Base rate: UGX 13,000/hour (day), UGX 17,000/hour (night)

#### **Adult Care Services** 🚀 (Coming Soon)
- Compassionate care for elderly family members
- Companionship and assistance
- Base rate: UGX 13,000/hour (day), UGX 18,000/hour (night)

---

## User Roles & Features

### For Parents/Clients

#### **Account Management**
- User registration and authentication
- Profile management with personal information
- Multiple location support (home, work, etc.)
- Primary location designation

#### **Service Booking**
- Browse available services
- View worker profiles with ratings and reviews
- Location-based worker matching
- Real-time availability checking
- Flexible booking options:
  - Single bookings
  - Recurring bookings
  - Multi-day bookings
  - Last-minute bookings

#### **Booking Management**
- View all bookings (upcoming, active, completed, cancelled)
- Booking status tracking:
  - PENDING → CONFIRMED → IN_PROGRESS → COMPLETED
  - Cancellation support
- Booking extensions
- Real-time tracking (arrive/depart timestamps)

#### **Children Management**
- Add and manage children profiles
- Store child information (name, age, special needs, allergies)
- Link children to bookings

#### **Emergency Contacts**
- Add emergency contact information
- Multiple contacts support
- Quick access during emergencies

#### **House Rules**
- Set and manage house rules for workers
- Custom guidelines and preferences
- Clear communication of expectations

#### **Refund System**
- Request refunds for cancelled bookings
- Track refund status (REQUESTED, APPROVED, REJECTED, PROCESSED)
- Reason tracking for cancellations

#### **Reviews & Ratings**
- Rate completed services
- Write detailed reviews
- View worker ratings before booking

---

### For Workers/Caregivers

#### **Application Process**
- Apply to become a caregiver, tutor, or cleaner
- Submit personal information and qualifications
- Upload required documents
- Background information submission

#### **Profile Management**
- Professional profile creation
- Service specialization selection
- Rate setting (within platform guidelines)
- Availability preferences
- Location and service radius configuration

#### **Scheduling System**
- Weekly recurring schedule management
- Custom availability blocks for specific dates
- Conflict detection with existing bookings
- Calendar view of availability

#### **Gig Management**
- View available booking requests
- Accept or decline booking requests
- Manage active bookings
- Track booking status
- Mark arrival and departure times
- Complete booking confirmations

#### **Earnings Tracking**
- View earnings per booking
- Hourly rate tracking
- Payment history
- Earnings summary

#### **Training & Certification**
- Complete required training programs
- Track training completion status
- Certification management

#### **Uniform Management**
- Uniform status tracking
- Must have uniform before accepting gigs
- Offline uniform assignment (admin-managed)

---

### For Administrators

#### **Worker Management**
- View all worker applications
- Worker verification and approval
- Worker profile management
- Worker status updates (ACTIVE, INACTIVE, SUSPENDED)
- Clear worker data (if needed)

#### **Screening Workflow**
- Comprehensive worker screening process
- Background check management
- Reference verification
- Identity verification
- Screening status tracking:
  - PENDING → IN_PROGRESS → APPROVED → REJECTED

#### **Training Management**
- Assign training programs to workers
- Track training completion
- Training certification management

#### **Booking Oversight**
- View all platform bookings
- Monitor booking statuses
- Handle booking disputes
- Booking analytics and reporting

#### **Client Management**
- View all registered clients
- Client profile management
- Client activity tracking

#### **Refund Processing**
- Review refund requests
- Approve or reject refunds
- Process approved refunds
- Refund analytics

#### **Financial Management**
- View platform finances
- Earnings tracking
- Payment processing oversight
- Financial reporting

#### **Reviews Management**
- Monitor all reviews and ratings
- Review moderation
- Quality assurance

#### **Worker Matching**
- Manual worker matching for bookings
- Location-based matching assistance
- Availability-based recommendations

---

## Key Features

### 1. Location-Based Matching
- **Haversine Formula:** Calculates distance between client and worker locations
- **Service Radius:** Workers can set their service radius
- **Nearest Worker Suggestions:** Automatically suggests closest available workers
- **Map Integration:** Visual display of available workers (Google Maps/Mapbox)

### 2. Real-Time Availability
- **Availability Checking:** Real-time verification of worker availability
- **Conflict Detection:** Prevents double-booking
- **Schedule Integration:** Considers both recurring schedules and custom availability blocks

### 3. Safety & Verification
- **100% Verified Workers:** All workers undergo thorough screening
- **Background Checks:** Comprehensive background verification
- **Reference Verification:** Contact and verify worker references
- **In-Person Interviews:** Personal interview process
- **Professional Training:** All workers complete training programs
- **Uniformed Staff:** Professional appearance with branded uniforms

### 4. Transparent Pricing
- **No Hidden Fees:** Clear, upfront pricing
- **Dynamic Pricing:** Based on time of day, urgency, and service type
- **Discount System:** Automatic discounts for full-day and multi-day bookings
- **Surcharge Transparency:** Clear last-minute booking fees

### 5. Flexible Booking System
- **Multiple Booking Types:** Single, recurring, multi-day bookings
- **Booking Extensions:** Extend active bookings if needed
- **Cancellation Policy:** Clear cancellation and refund policies
- **Status Tracking:** Real-time booking status updates

### 6. User Experience
- **Modern UI:** Beautiful, responsive design with warm color palette
- **Image Gallery:** Rotating image carousel showcasing services
- **Mobile Responsive:** Works seamlessly on all devices
- **Fast Performance:** Optimized for speed and efficiency

### 7. Support System
- **24/7 Support:** Always available customer support
- **Emergency Contacts:** Quick access to emergency information
- **Help Center:** Comprehensive help and FAQ resources

---

## Technical Architecture

### Technology Stack
- **Framework:** Next.js 16.1.1 (App Router)
- **Language:** TypeScript
- **Database:** PostgreSQL
- **ORM:** Custom database layer (no Prisma - direct PostgreSQL queries)
- **Authentication:** NextAuth.js v4
- **Styling:** Tailwind CSS v4
- **Form Validation:** Zod + React Hook Form
- **State Management:** Zustand
- **Date Handling:** date-fns, react-datepicker
- **UI Components:** Custom components with shadcn/ui patterns

### Key Libraries
- `next-auth`: Authentication and session management
- `bcryptjs`: Password hashing
- `zod`: Schema validation
- `react-hook-form`: Form handling
- `date-fns`: Date manipulation
- `zustand`: State management

### Project Structure
```
happy-nanny/
├── app/                    # Next.js App Router
│   ├── (auth)/            # Authentication pages (login, register)
│   ├── (dashboard)/       # User dashboard pages
│   │   ├── bookings/      # Booking management
│   │   ├── children/      # Children management
│   │   ├── dashboard/     # Main dashboard
│   │   ├── profile/       # User profile & settings
│   │   ├── schedule/      # Scheduling interface
│   │   ├── services/      # Service browsing
│   │   └── workers/       # Worker application
│   ├── admin/             # Admin panel
│   │   ├── bookings/      # Booking oversight
│   │   ├── clients/       # Client management
│   │   ├── dashboard/     # Admin dashboard
│   │   ├── finances/      # Financial management
│   │   ├── reviews/       # Review management
│   │   ├── screening/     # Screening workflow
│   │   └── workers/       # Worker management
│   ├── api/               # API routes
│   │   ├── auth/          # Authentication endpoints
│   │   ├── bookings/      # Booking operations
│   │   ├── workers/       # Worker operations
│   │   ├── services/      # Service operations
│   │   ├── location/      # Location services
│   │   ├── refunds/       # Refund processing
│   │   └── ...            # Other API endpoints
│   └── page.tsx           # Landing page
├── components/            # React components
│   ├── booking/          # Booking-related components
│   ├── worker/           # Worker-related components
│   ├── service/          # Service-related components
│   ├── admin/            # Admin components
│   ├── calendar/         # Calendar components
│   └── location/         # Location components
├── lib/                  # Utility functions
│   ├── auth.ts           # NextAuth configuration
│   ├── db.ts             # Database types and interfaces
│   ├── database.ts       # Database connection
│   ├── location.ts       # Location utilities
│   ├── matching.ts       # Worker matching logic
│   ├── repositories.ts   # Data access layer
│   └── validation.ts     # Validation schemas
├── types/                # TypeScript type definitions
└── public/              # Static assets
    ├── images/          # Service images
    └── happy_logo.png  # Brand logo
```

---

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/[...nextauth]` - NextAuth authentication endpoints

### Services
- `GET /api/services` - List all available services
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
- `POST /api/workers/[id]/training` - Update training status

### Bookings
- `GET /api/bookings` - List bookings (filtered by role)
- `POST /api/bookings` - Create new booking
- `GET /api/bookings/[id]` - Get booking details
- `PATCH /api/bookings/[id]` - Update booking
- `POST /api/bookings/[id]/confirm` - Confirm booking
- `POST /api/bookings/[id]/start` - Start booking
- `POST /api/bookings/[id]/complete` - Complete booking
- `POST /api/bookings/[id]/arrive` - Mark worker arrival
- `POST /api/bookings/[id]/depart` - Mark worker departure
- `POST /api/bookings/[id]/extend` - Extend booking duration
- `GET /api/bookings/check-availability` - Check worker availability

### Children
- `GET /api/children` - List user's children
- `POST /api/children` - Add child
- `GET /api/children/[id]` - Get child details
- `PATCH /api/children/[id]` - Update child
- `DELETE /api/children/[id]` - Delete child

### Emergency Contacts
- `GET /api/emergency-contacts` - List emergency contacts
- `POST /api/emergency-contacts` - Add emergency contact
- `GET /api/emergency-contacts/[id]` - Get contact details
- `PATCH /api/emergency-contacts/[id]` - Update contact
- `DELETE /api/emergency-contacts/[id]` - Delete contact

### Location
- `GET /api/location/match` - Find workers by location
- `GET /api/location/distance` - Calculate distance between coordinates

### Refunds
- `GET /api/refunds` - List refund requests
- `POST /api/refunds` - Process refund (request/approve/reject)

### Reviews
- `GET /api/reviews` - List reviews
- `POST /api/reviews` - Create review
- `GET /api/reviews/[id]` - Get review details

### Screening
- `GET /api/screening` - List screenings (admin only)
- `POST /api/screening` - Update screening status (admin only)

### Admin
- `POST /api/admin/match-workers` - Manual worker matching
- `POST /api/admin/clear-worker` - Clear worker data

### Profile
- `GET /api/profile/locations` - Get user locations
- `POST /api/profile/locations` - Add location
- `PATCH /api/profile/locations/[id]` - Update location
- `POST /api/profile/locations/[id]/primary` - Set primary location

### House Rules
- `GET /api/house-rules` - Get house rules
- `POST /api/house-rules` - Update house rules

---

## Database Schema

### Core Models

#### User
- Authentication and user profiles
- Role-based access (CLIENT, WORKER, ADMIN)
- Personal information and contact details

#### Worker
- Worker profiles with specialization
- Service types and rates
- Status tracking (PENDING, ACTIVE, INACTIVE, SUSPENDED)
- Location and service radius
- Uniform status

#### Service
- Available service types
- Base rates and pricing structure
- Service descriptions and icons

#### Booking
- Service bookings with status tracking
- Client and worker associations
- Time tracking (start, end, arrive, depart)
- Pricing and payment information
- Cancellation and refund tracking

#### WorkerSchedule
- Weekly recurring availability patterns
- Day-of-week and time slot management

#### Availability
- Specific date/time availability blocks
- Custom availability overrides

#### Screening
- Worker screening records
- Status tracking (PENDING, IN_PROGRESS, APPROVED, REJECTED)
- Screening notes and documentation

#### Training
- Training completion tracking
- Training program management
- Certification status

#### Review
- Ratings and reviews for completed bookings
- Client feedback and worker responses

#### Child
- Children profiles linked to clients
- Special needs and allergy information
- Age and care requirements

#### EmergencyContact
- Emergency contact information
- Linked to client profiles

---

## Security Features

1. **Authentication & Authorization**
   - Secure password hashing (bcryptjs)
   - Session management via NextAuth.js
   - Role-based access control (RBAC)
   - Protected API routes

2. **Data Protection**
   - Input validation (Zod schemas)
   - SQL injection prevention (parameterized queries)
   - XSS protection
   - CSRF protection (NextAuth)

3. **Worker Verification**
   - Background checks
   - Identity verification
   - Reference verification
   - Training requirements

---

## Pricing Model

### Base Rates (Hourly)
- **Childcare (Day):** UGX 20,000/hour
- **Childcare (Night):** UGX 25,000/hour
- **Tutoring (Day):** UGX 15,000/hour
- **Tutoring (Night):** UGX 20,000/hour
- **Cleaning (Day):** UGX 13,000/hour
- **Cleaning (Night):** UGX 17,000/hour
- **Adult Care (Day):** UGX 13,000/hour
- **Adult Care (Night):** UGX 18,000/hour

### Discounts
- **Full Day (8+ hours):** 15% discount
- **Multi-Day (3+ days):** 10% discount

### Surcharges
- **Last Minute Booking:** +UGX 10,000 (within 30 minutes)

### Childcare Multi-Child Pricing
- 1 child: UGX 15,000/hour
- 2-3 children: UGX 25,000/hour
- 4-5 children: UGX 35,000/hour

## Future Enhancements

### Coming Soon Services
1. **Tutoring Services** - Academic support and holiday coaching
2. **Home Cleaning Services** - Professional cleaning services
3. **Adult Care Services** - Elderly care and companionship

### Potential Features
- Mobile app (iOS/Android)
- In-app messaging
- Payment integration
- Advanced analytics dashboard
- Automated scheduling
- Worker performance metrics
- Client loyalty program

---

## Contact Information

- **Location:** Kampala, Uganda
- **Phone:** +256 700 000 000
- **Email:** hello@happynanny.ug
- **Website:** [Platform URL]

---

## Version Information

- **Current Version:** 0.1.0
- **Last Updated:** 2026
- **Platform Status:** Active Development

---

*This documentation provides a comprehensive overview of the Happy Nannies platform. For technical implementation details, refer to the codebase and API documentation.*

