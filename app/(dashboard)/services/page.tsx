"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";

interface Service {
  id: string;
  name: string;
  type: string;
  description?: string;
  baseRate: number;
  icon: string;
}

// Pricing constants
const LAST_MINUTE_SURCHARGE = 10000; // One-time fee for bookings within 30 minutes
const MULTI_DAY_DISCOUNT_THRESHOLD = 3; // Days needed for multi-day discount
const MULTI_DAY_DISCOUNT_PERCENT = 10; // 10% off for 3+ days
const FULL_DAY_HOURS = 8;
const FULL_DAY_DISCOUNT_PERCENT = 15; // 15% off for full day bookings

// Child-based pricing (for childcare services only)
const CHILD_PRICING = {
  1: 15000,   // 1 child: UGX 15,000/hour
  2: 25000,   // 2-3 children: UGX 25,000/hour
  3: 25000,
  4: 35000,   // 4-5 children: UGX 35,000/hour
  5: 35000,
};
const NIGHT_SHIFT_SURCHARGE = 5000; // UGX 5,000 added to base rate for night shift

// Simplified services - pricing is dynamic based on time/urgency
const CONSOLIDATED_SERVICES = [
  {
    id: "childcare",
    name: "Childcare",
    type: "CHILDCARE",
    description: "Professional, trained nannies for your children. Safe, loving care whether for a few hours or multiple days.",
    baseRate: 10000,
    nightRate: 15000,
    icon: "👶",
  },
  {
    id: "tutoring",
    name: "Tutoring",
    type: "TUTORING",
    description: "Qualified teachers and tutors for academic support, homework help, and holiday coaching.",
    baseRate: 15000,
    nightRate: 20000,
    icon: "📚",
  },
  {
    id: "cleaning",
    name: "Home Cleaning",
    type: "CLEANING",
    description: "Professional home cleaning services. Deep cleaning, regular maintenance, or one-time sessions.",
    baseRate: 13000,
    nightRate: 17000,
    icon: "✨",
  },
  {
    id: "adultcare",
    name: "Adult Care",
    type: "ADULT_CARE",
    description: "Compassionate care for elderly family members. Companionship, assistance, and peace of mind.",
    baseRate: 13000,
    nightRate: 18000,
    icon: "🤗",
  },
];

// Generate 30-minute time slots
const generateTimeSlots = () => {
  const slots: string[] = [];
  for (let hour = 0; hour < 24; hour++) {
    slots.push(`${hour.toString().padStart(2, '0')}:00`);
    slots.push(`${hour.toString().padStart(2, '0')}:30`);
  }
  return slots;
};

const ALL_TIME_SLOTS_ARRAY = generateTimeSlots();

const ALL_TIME_SLOTS = [
  {
    label: "Morning", emoji: "🌅", times: ALL_TIME_SLOTS_ARRAY.filter(t => {
      const hour = parseInt(t.split(':')[0]);
      return hour >= 6 && hour < 12;
    })
  },
  {
    label: "Afternoon", emoji: "☀️", times: ALL_TIME_SLOTS_ARRAY.filter(t => {
      const hour = parseInt(t.split(':')[0]);
      return hour >= 12 && hour < 18;
    })
  },
  {
    label: "Evening", emoji: "🌙", times: ALL_TIME_SLOTS_ARRAY.filter(t => {
      const hour = parseInt(t.split(':')[0]);
      return hour >= 18 && hour <= 20;
    })
  },
];

const DURATION_OPTIONS = [
  { hours: 2, label: "2 hours" },
  { hours: 3, label: "3 hours" },
  { hours: 4, label: "4 hours" },
  { hours: 6, label: "6 hours" },
  { hours: 8, label: "Full day (8h)" },
  { hours: 12, label: "Overnight (12h)" },
];

type ConsolidatedService = typeof CONSOLIDATED_SERVICES[number];

export default function ServicesPage() {
  const searchParams = useSearchParams();
  const typeFilter = searchParams.get("type");
  const autoBook = searchParams.get("book") === "true";

  const [selectedService, setSelectedService] = useState<ConsolidatedService | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingStep, setBookingStep] = useState(1);
  const [selectedDates, setSelectedDates] = useState<Date[]>([]);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<number>(4);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  // Child selection state (for childcare services)
  const [children, setChildren] = useState<any[]>([]);
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([]);

  // Location state
  const [userLocations, setUserLocations] = useState<any[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);

  // Availability check state
  const [availabilityResult, setAvailabilityResult] = useState<{
    available: number;
    highAvailability: boolean;
    message: string;
  } | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);

  // Generate next 30 days for date selection
  const getNextDays = (count: number = 30) => {
    const days = [];
    const today = new Date();
    for (let i = 0; i < count; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      days.push(date);
    }
    return days;
  };

  const nextDays = getNextDays();

  const openBookingModal = (service: ConsolidatedService) => {
    setSelectedService(service);
    setShowBookingModal(true);
    resetBooking();
    setSelectedService(service);
    fetchUserLocations();
    // Fetch children if childcare service
    if (service.type === "CHILDCARE") {
      fetchChildren();
    }
  };

  const fetchChildren = async () => {
    try {
      const res = await fetch("/api/children");
      if (res.ok) {
        const data = await res.json();
        setChildren(data.children || []);
      }
    } catch (error) {
      console.error("Error fetching children:", error);
    }
  };

  const fetchUserLocations = async () => {
    try {
      const res = await fetch("/api/profile/locations");
      if (res.ok) {
        const data = await res.json();
        setUserLocations(data.locations || []);
        // Auto-select primary location if available
        const primary = data.locations?.find((l: any) => l.is_primary);
        if (primary) {
          setSelectedLocationId(primary.id);
        }
      }
    } catch (error) {
      console.error("Error fetching locations:", error);
    }
  };

  // Auto-open booking modal if type=childcare and book=true
  useEffect(() => {
    if (autoBook && typeFilter === "childcare") {
      const childcareService = CONSOLIDATED_SERVICES.find(s => s.id === "childcare");
      if (childcareService) {
        openBookingModal(childcareService);
        // Clean up URL
        window.history.replaceState({}, '', '/services?type=childcare');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBook, typeFilter]);

  // Clear selected time if it's no longer available when date changes
  useEffect(() => {
    if (selectedTime && selectedDates.length > 0) {
      const firstDate = selectedDates[0];
      const availableSlots = getAvailableTimeSlots();
      const allAvailableTimes = availableSlots.flatMap(slot => slot.times);
      if (!allAvailableTimes.includes(selectedTime)) {
        setSelectedTime(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDates]);

  const formatDateShort = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  const formatDateFull = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  // Filter available times - if booking is for today, only show times at least 30 minutes from now
  // Also limit all bookings to 8pm (20:00) maximum
  const getAvailableTimeSlots = () => {
    // First filter out times after 8pm (20:00) - allow up to and including 20:00
    const filteredSlots = ALL_TIME_SLOTS.map(period => ({
      ...period,
      times: period.times.filter(time => {
        const hour = parseInt(time.split(':')[0]);
        const minutes = parseInt(time.split(':')[1]);
        // Allow times up to and including 20:00 (8:00 PM)
        return hour < 20 || (hour === 20 && minutes === 0);
      })
    })).filter(period => period.times.length > 0);

    if (selectedDates.length === 0 || !selectedDates.some(d => isToday(d))) {
      return filteredSlots;
    }

    const now = new Date();
    const minBookingTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
    const minHour = minBookingTime.getHours();
    const minMinutes = minBookingTime.getMinutes();

    return filteredSlots.map(period => ({
      ...period,
      times: period.times.filter(time => {
        const [hours, minutes] = time.split(':').map(Number);
        const timeMinutes = hours * 60 + minutes;
        const minTimeMinutes = minHour * 60 + minMinutes;
        return timeMinutes >= minTimeMinutes;
      })
    })).filter(period => period.times.length > 0);
  };


  const isDateSelected = (date: Date) => {
    return selectedDates.some(d => d.toDateString() === date.toDateString());
  };

  const handleDateClick = (date: Date) => {
    const dateString = date.toDateString();
    const isSelected = selectedDates.some(d => d.toDateString() === dateString);

    if (isSelected) {
      // Deselect the date
      setSelectedDates(selectedDates.filter(d => d.toDateString() !== dateString));
    } else {
      // Select the date
      setSelectedDates([...selectedDates, date].sort((a, b) => a.getTime() - b.getTime()));
    }
  };

  const getNumberOfDays = () => {
    return selectedDates.length;
  };

  const isNightTime = (time: string) => {
    const hour = parseInt(time.split(':')[0]);
    return hour >= 18 || hour < 6;
  };

  const isLastMinute = () => {
    if (selectedDates.length === 0 || !selectedTime) return false;
    const now = new Date();
    const [hours, minutes] = selectedTime.split(':').map(Number);
    const firstDate = selectedDates[0];
    const bookingTime = new Date(firstDate);
    bookingTime.setHours(hours, minutes, 0, 0);

    const diffMs = bookingTime.getTime() - now.getTime();
    const diffMinutes = diffMs / (1000 * 60);

    return diffMinutes <= 30 && diffMinutes > 0; // 30 minutes instead of 3 hours
  };

  const getCurrentRate = () => {
    if (!selectedService) return 0;

    // For childcare services, use child-based pricing
    if (selectedService.type === "CHILDCARE") {
      const childCount = selectedChildIds.length || 1; // Default to 1 if no children selected
      let baseRate = CHILD_PRICING[1]; // Default to 1 child rate

      if (childCount >= 4) {
        baseRate = CHILD_PRICING[4];
      } else if (childCount >= 2) {
        baseRate = CHILD_PRICING[2];
      }

      // Add night shift surcharge if applicable
      if (selectedTime && isNightTime(selectedTime)) {
        return baseRate + NIGHT_SHIFT_SURCHARGE;
      }

      return baseRate;
    }

    // For other services, use standard pricing
    if (selectedTime && isNightTime(selectedTime)) {
      return selectedService.nightRate;
    }
    return selectedService.baseRate;
  };

  const getRateType = () => {
    if (selectedTime && isNightTime(selectedTime)) return "night";
    return "standard";
  };

  const getFullDayDiscount = () => {
    if (selectedDuration >= FULL_DAY_HOURS) {
      return FULL_DAY_DISCOUNT_PERCENT;
    }
    return 0;
  };

  const getMultiDayDiscount = () => {
    const days = getNumberOfDays();
    if (days >= MULTI_DAY_DISCOUNT_THRESHOLD) {
      return MULTI_DAY_DISCOUNT_PERCENT;
    }
    return 0;
  };

  const calculateSubtotal = () => {
    const rate = getCurrentRate();
    const days = getNumberOfDays();
    return rate * selectedDuration * days;
  };

  const calculateDiscounts = () => {
    const subtotal = calculateSubtotal();
    const fullDayDiscount = (subtotal * getFullDayDiscount()) / 100;
    const multiDayDiscount = ((subtotal - fullDayDiscount) * getMultiDayDiscount()) / 100;
    return {
      fullDay: fullDayDiscount,
      multiDay: multiDayDiscount,
      total: fullDayDiscount + multiDayDiscount,
    };
  };

  const getLastMinuteFee = () => {
    return isLastMinute() ? LAST_MINUTE_SURCHARGE : 0;
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const discounts = calculateDiscounts();
    const lastMinuteFee = getLastMinuteFee();
    return subtotal - discounts.total + lastMinuteFee;
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const min = parseInt(minutes);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${min.toString().padStart(2, '0')} ${ampm}`;
  };

  const getEndTime = (startTime: string) => {
    const [hours, minutes] = startTime.split(':').map(Number);
    let endHours = hours;
    let endMinutes = minutes + 30;
    if (endMinutes >= 60) {
      endHours += 1;
      endMinutes -= 60;
    }
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  };

  // Check if a booking with given duration would cross 10pm (22:00)
  const wouldCross10PM = (durationHours: number) => {
    if (!selectedTime) return false;
    const [startHours, startMinutes] = selectedTime.split(':').map(Number);
    const startTimeInMinutes = startHours * 60 + startMinutes;
    const endTimeInMinutes = startTimeInMinutes + (durationHours * 60);
    const tenPMInMinutes = 22 * 60; // 10pm = 22:00
    return endTimeInMinutes > tenPMInMinutes;
  };

  // Get available duration options based on start time
  const getAvailableDurations = () => {
    if (!selectedTime) return DURATION_OPTIONS;

    const available = DURATION_OPTIONS.filter(option => {
      // Always allow overnight (12h) option
      if (option.hours === 12) return true;

      // For other durations, check if they would cross 10pm
      // If they would cross 10pm, don't allow them (only overnight is allowed)
      return !wouldCross10PM(option.hours);
    });

    return available;
  };

  // Auto-adjust duration if current selection becomes invalid when start time changes
  useEffect(() => {
    if (selectedTime && selectedDuration) {
      const available = getAvailableDurations();
      const isCurrentDurationAvailable = available.some(opt => opt.hours === selectedDuration);

      if (!isCurrentDurationAvailable && available.length > 0) {
        // If current duration is not available, default to the first available option (usually 2h or 12h overnight)
        setSelectedDuration(available[0].hours);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTime]);

  const handleBook = async () => {
    if (!selectedService || selectedDates.length === 0 || !selectedTime) return;

    // Validate location
    if (!selectedLocationId) {
      alert("Please select a location");
      return;
    }

    // Get location data
    const selectedLocation = userLocations.find(l => l.id === selectedLocationId);
    if (!selectedLocation || !selectedLocation.latitude || !selectedLocation.longitude) {
      alert("Location coordinates are required");
      return;
    }

    // Use the first selected date for availability check
    const [hours, minutes] = selectedTime.split(':').map(Number);
    const firstDate = selectedDates[0];
    const bookingStartTime = new Date(firstDate);
    bookingStartTime.setHours(hours, minutes, 0, 0);

    const bookingEndTime = new Date(bookingStartTime);
    bookingEndTime.setHours(bookingEndTime.getHours() + selectedDuration);

    // Check availability first
    setCheckingAvailability(true);
    try {
      const availabilityRes = await fetch("/api/bookings/check-availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: bookingStartTime.toISOString(),
          endTime: bookingEndTime.toISOString(),
          latitude: selectedLocation.latitude,
          longitude: selectedLocation.longitude,
          serviceType: selectedService.type.toLowerCase(),
        }),
      });

      if (availabilityRes.ok) {
        const availabilityData = await availabilityRes.json();
        setAvailabilityResult(availabilityData);
        setShowAvailabilityModal(true);
      } else {
        // If availability check fails, still allow booking but show warning
        setAvailabilityResult({
          available: 0,
          highAvailability: false,
          message: "Unable to check availability at this time. You can proceed, and if we cannot assign a worker, you will receive a full refund.",
        });
        setShowAvailabilityModal(true);
      }
    } catch (error) {
      console.error("Error checking availability:", error);
      // Still allow booking with warning
      setAvailabilityResult({
        available: 0,
        highAvailability: false,
        message: "Unable to check availability at this time. You can proceed, and if we cannot assign a worker, you will receive a full refund.",
      });
      setShowAvailabilityModal(true);
    } finally {
      setCheckingAvailability(false);
    }
  };

  const confirmBookingAfterAvailability = async () => {
    if (!selectedService || selectedDates.length === 0 || !selectedTime || !selectedLocationId) return;

    setShowAvailabilityModal(false);
    setBookingLoading(true);

    try {
      const [hours, minutes] = selectedTime.split(':').map(Number);

      // Get location data
      const selectedLocation = userLocations.find(l => l.id === selectedLocationId);
      const locationData = selectedLocation ? {
        name: selectedLocation.name,
        address: selectedLocation.address,
        city: selectedLocation.city,
        district: selectedLocation.district,
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
      } : {};

      // Calculate all pricing components
      const discounts = calculateDiscounts();
      const totalDays = getNumberOfDays();
      const totalAmount = calculateTotal();

      // Generate a unique group ID for multiple bookings (only if more than 1 date)
      const bookingGroupId = totalDays > 1 ? `grp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}` : undefined;

      // Create a booking for each selected date
      const bookingPromises = selectedDates.map(async (date) => {
        const bookingStartTime = new Date(date);
        bookingStartTime.setHours(hours, minutes, 0, 0);

        const bookingEndTime = new Date(bookingStartTime);
        bookingEndTime.setHours(bookingEndTime.getHours() + selectedDuration);

        // Calculate per-day amount (divide total by number of days)
        const perDayAmount = Math.round(totalAmount / totalDays);
        const perDaySubtotal = Math.round(calculateSubtotal() / totalDays);
        const perDayFullDayDiscount = Math.round(discounts.fullDay / totalDays);
        const perDayMultiDayDiscount = Math.round(discounts.multiDay / totalDays);
        const perDayLastMinuteFee = Math.round(getLastMinuteFee() / totalDays);

        return fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serviceId: selectedService.id,
            startTime: bookingStartTime.toISOString(),
            endTime: bookingEndTime.toISOString(),
            totalDays: 1, // Each booking is for 1 day
            rateType: getRateType(),
            hourlyRate: getCurrentRate(),
            subtotal: perDaySubtotal,
            fullDayDiscount: perDayFullDayDiscount,
            multiDayDiscount: perDayMultiDayDiscount,
            lastMinuteFee: perDayLastMinuteFee,
            totalAmount: perDayAmount,
            latitude: locationData.latitude,
            longitude: locationData.longitude,
            locationName: locationData.name,
            locationAddress: locationData.address,
            locationCity: locationData.city,
            locationDistrict: locationData.district,
            childIds: selectedService.type === "CHILDCARE" ? selectedChildIds : undefined,
            childCount: selectedService.type === "CHILDCARE" ? (selectedChildIds.length || 1) : 0,
            bookingGroupId, // Same group ID for all bookings in this group
          }),
        });
      });

      const results = await Promise.all(bookingPromises);
      const res = results[0]; // Use first result for error checking

      if (res.ok) {
        setBookingSuccess(true);
        setTimeout(() => {
          setShowBookingModal(false);
          setBookingSuccess(false);
          resetBooking();
          setAvailabilityResult(null);
        }, 2000);
      } else {
        const data = await res.json();
        alert(data.error || "Failed to create booking");
      }
    } catch (error) {
      console.error("Error creating booking:", error);
      alert("Failed to create booking");
    } finally {
      setBookingLoading(false);
    }
  };

  const resetBooking = () => {
    setSelectedChildIds([]);
    setSelectedService(null);
    setBookingStep(1);
    setSelectedDates([]);
    setSelectedTime(null);
    setSelectedDuration(4);
    setSelectedLocationId(null);
  };

  const getServiceGradient = (type: string) => {
    switch (type) {
      case "CHILDCARE": return "from-[var(--color-blush)] to-[var(--color-peach)]";
      case "TUTORING": return "from-[var(--color-butter)] to-[var(--color-peach)]";
      case "CLEANING": return "from-[var(--color-mint)] to-[var(--color-sage)]";
      case "ADULT_CARE": return "from-[var(--color-lavender)] to-[var(--color-blush)]";
      default: return "from-[var(--color-peach)] to-[var(--color-cream)]";
    }
  };

  const filteredServices = typeFilter
    ? CONSOLIDATED_SERVICES.filter(s => s.type.toLowerCase().includes(typeFilter))
    : CONSOLIDATED_SERVICES;

  const canProceedToStep2 = selectedDates.length > 0;
  const canProceedToStep3 = selectedTime !== null;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="glass rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)] rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/2"></div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
            Our Services 🎯
          </h1>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            Professional care services with transparent, dynamic pricing
          </p>
        </div>
      </div>

      {/* Category filters */}
      <div className="flex flex-wrap gap-3">
        {[
          { key: null, label: "All Services", icon: "🌟" },
          { key: "childcare", label: "Childcare", icon: "👶" },
          { key: "tutoring", label: "Tutoring", icon: "📚" },
          { key: "cleaning", label: "Cleaning", icon: "✨" },
          { key: "adult", label: "Adult Care", icon: "🤗" },
        ].map((cat) => (
          <a
            key={cat.key || "all"}
            href={cat.key ? `/services?type=${cat.key}` : "/services"}
            className={`flex items-center gap-2 px-5 py-3 rounded-full font-medium transition-all ${(typeFilter === cat.key) || (!typeFilter && !cat.key)
              ? "bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg"
              : "bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"
              }`}
          >
            <span>{cat.icon}</span>
            <span>{cat.label}</span>
          </a>
        ))}
      </div>

      {/* Services grid */}
      <div className="grid sm:grid-cols-2 gap-6">
        {filteredServices.map((service, idx) => (
          <div
            key={service.id}
            className="card-warm p-6 animate-slide-up"
            style={{ animationDelay: `${idx * 0.05}s` }}
          >
            <div className={`w-20 h-20 bg-gradient-to-br ${getServiceGradient(service.type)} rounded-2xl flex items-center justify-center text-4xl mb-4 shadow-lg`}>
              {service.icon}
            </div>
            <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-2">
              {service.name}
            </h3>
            <p className="text-[var(--color-warm-brown)] opacity-70 mb-4">
              {service.description}
            </p>

            {/* Pricing breakdown or Coming Soon */}
            {service.type === "CHILDCARE" ? (
              <>
                <div className="bg-[var(--color-cream)] rounded-xl p-4 mb-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-[var(--color-warm-brown)] opacity-70 flex items-center gap-2">
                      <span>☀️</span> Daytime rate
                    </span>
                    <span className="font-bold text-[var(--color-warm-brown)]">
                      UGX {CHILD_PRICING[1].toLocaleString()}/hr
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-[var(--color-warm-brown)] opacity-70 flex items-center gap-2">
                      <span>🌙</span> Night rate (6PM-6AM)
                    </span>
                    <span className="font-bold text-[var(--color-coral)]">
                      UGX {(CHILD_PRICING[1] + NIGHT_SHIFT_SURCHARGE).toLocaleString()}/hr
                    </span>
                  </div>
                  <div className="border-t border-[var(--color-peach)] pt-2 mt-2">
                    <p className="text-xs text-[var(--color-warm-brown)] opacity-60 mb-1">💰 Discounts available:</p>
                    <p className="text-xs text-[var(--color-forest)]">• {FULL_DAY_DISCOUNT_PERCENT}% off full day (8h+)</p>
                    <p className="text-xs text-[var(--color-forest)]">• {MULTI_DAY_DISCOUNT_PERCENT}% off 3+ days</p>
                  </div>
                </div>

                <button
                  onClick={() => openBookingModal(service)}
                  className="btn-primary w-full"
                >
                  Book Now
                </button>
              </>
            ) : (
              <div className="bg-[var(--color-cream)] rounded-xl p-6 mb-4 text-center">
                <div className="text-3xl mb-2">🚀</div>
                <p className="font-bold text-[var(--color-warm-brown)] text-lg">Coming Soon</p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-60 mt-1">
                  We're working hard to bring you this service
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Booking Modal */}
      {showBookingModal && selectedService && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-xl w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {bookingSuccess ? (
              <div className="text-center py-8">
                <div className="w-24 h-24 bg-[var(--color-mint)] rounded-full flex items-center justify-center text-5xl mx-auto mb-4 animate-float">
                  ✅
                </div>
                <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-2">
                  Booking Confirmed!
                </h3>
                <p className="text-[var(--color-warm-brown)] opacity-70">
                  We'll match you with a caregiver soon
                </p>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 bg-gradient-to-br ${getServiceGradient(selectedService.type)} rounded-xl flex items-center justify-center text-2xl`}>
                      {selectedService.icon}
                    </div>
                    <div>
                      <h3 className="font-bold text-[var(--color-warm-brown)]">
                        {selectedService.name}
                      </h3>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-60">
                        From UGX {selectedService.type === "CHILDCARE" ? CHILD_PRICING[1].toLocaleString() : selectedService.baseRate.toLocaleString()}/hr
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowBookingModal(false)}
                    className="w-10 h-10 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-blush)] transition-colors text-lg"
                  >
                    ✕
                  </button>
                </div>

                {/* Progress steps */}
                <div className="flex items-center gap-2 mb-6">
                  {[
                    { num: 1, label: "Dates" },
                    { num: 2, label: "Time" },
                    { num: 3, label: "Duration" },
                    { num: 4, label: "Location" },
                  ].map((step) => (
                    <div key={step.num} className="flex-1 flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${bookingStep >= step.num
                        ? "bg-[var(--color-coral)] text-white"
                        : "bg-[var(--color-peach)] text-[var(--color-warm-brown)]"
                        }`}>
                        {step.num}
                      </div>
                      <span className={`text-xs hidden sm:block ${bookingStep >= step.num ? "text-[var(--color-coral)]" : "text-[var(--color-warm-brown)] opacity-50"
                        }`}>
                        {step.label}
                      </span>
                      {step.num < 4 && <div className={`flex-1 h-1 rounded ${bookingStep > step.num ? "bg-[var(--color-coral)]" : "bg-[var(--color-peach)]"
                        }`}></div>}
                    </div>
                  ))}
                </div>

                {/* Step 1: Date Selection */}
                {bookingStep === 1 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
                        <span className="text-xl">📅</span> Select Dates
                      </h4>
                    </div>

                    <p className="text-sm text-[var(--color-warm-brown)] opacity-60 bg-[var(--color-butter)] rounded-lg p-3">
                      💡 Click on dates to select multiple days for your booking
                    </p>

                    <div className="grid grid-cols-7 gap-2">
                      {nextDays.slice(0, 21).map((date, idx) => {
                        const isSelected = isDateSelected(date);

                        return (
                          <button
                            key={idx}
                            onClick={() => handleDateClick(date)}
                            className={`p-2 rounded-xl text-center transition-all ${isSelected
                              ? "bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg scale-105"
                              : isToday(date)
                                ? "bg-[var(--color-butter)] text-[var(--color-warm-brown)]"
                                : "bg-white hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]"
                              }`}
                          >
                            <p className="text-[10px] opacity-70">{formatDateShort(date)}</p>
                            <p className="text-lg font-bold">{date.getDate()}</p>
                            {isToday(date) && !isSelected && (
                              <p className="text-[8px] font-medium">Today</p>
                            )}
                            {isSelected && (
                              <p className="text-[8px] font-medium">✓</p>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedDates.length > 0 && (
                      <div className="bg-[var(--color-cream)] rounded-xl p-3">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xl">📅</span>
                          <span className="text-[var(--color-warm-brown)] font-medium">
                            {selectedDates.length} day{selectedDates.length > 1 ? 's' : ''} selected
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {selectedDates.map((date, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-1 bg-[var(--color-peach)] rounded-lg text-xs text-[var(--color-warm-brown)]"
                            >
                              {formatDateFull(date)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => setBookingStep(2)}
                      disabled={!canProceedToStep2}
                      className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Continue
                    </button>
                  </div>
                )}

                {/* Step 2: Time Selection */}
                {bookingStep === 2 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
                        <span className="text-xl">🕐</span> Pick Start Time
                      </h4>
                      <button
                        onClick={() => setBookingStep(1)}
                        className="text-sm text-[var(--color-coral)] hover:underline"
                      >
                        ← Change dates
                      </button>
                    </div>

                    <div className="bg-[var(--color-cream)] rounded-xl p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xl">📅</span>
                        <span className="text-[var(--color-warm-brown)] font-medium">
                          {selectedDates.length} day{selectedDates.length > 1 ? 's' : ''} selected
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {selectedDates.map((date, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-1 bg-[var(--color-peach)] rounded-lg text-xs text-[var(--color-warm-brown)]"
                          >
                            {formatDateFull(date)}
                          </span>
                        ))}
                      </div>
                    </div>

                    {selectedDates.length > 0 && selectedDates.some(d => isToday(d)) && getAvailableTimeSlots().length > 0 && (
                      <div className="bg-[var(--color-butter)] rounded-xl p-3 flex items-center gap-2">
                        <span className="text-xl">⏰</span>
                        <span className="text-sm text-[var(--color-warm-brown)]">
                          Booking for today - only times at least 30 min from now are shown
                        </span>
                      </div>
                    )}

                    {getAvailableTimeSlots().length === 0 ? (
                      <div className="bg-[var(--color-butter)] rounded-xl p-4 text-center">
                        <p className="text-[var(--color-warm-brown)]">
                          😔 No available time slots for today. Please select a different date.
                        </p>
                      </div>
                    ) : (
                      getAvailableTimeSlots().map((period) => (
                        <div key={period.label}>
                          <p className="text-sm text-[var(--color-warm-brown)] opacity-60 mb-2 flex items-center gap-1">
                            <span>{period.emoji}</span>
                            {period.label}
                            {period.label === "Evening" && (
                              <span className="text-[10px] bg-[var(--color-coral)] text-white px-2 py-0.5 rounded-full ml-2">
                                Night rate
                              </span>
                            )}
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            {period.times.map((time) => {
                              const isNight = isNightTime(time);
                              return (
                                <button
                                  key={time}
                                  onClick={() => setSelectedTime(time)}
                                  className={`py-3 px-2 rounded-xl text-sm font-medium transition-all ${selectedTime === time
                                    ? "bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg"
                                    : isNight
                                      ? "bg-[var(--color-lavender)] hover:bg-[var(--color-blush)] text-[var(--color-warm-brown)]"
                                      : "bg-white hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]"
                                    }`}
                                >
                                  {formatTime(time)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}

                    {selectedTime && isLastMinute() && (
                      <div className="bg-[var(--color-terracotta)] bg-opacity-20 border border-[var(--color-terracotta)] rounded-xl p-3 flex items-center gap-2">
                        <span className="text-xl">⚡</span>
                        <span className="text-[var(--color-warm-brown)] text-sm">
                          <strong>Last minute booking!</strong> Premium rate applies for bookings within 3 hours.
                        </span>
                      </div>
                    )}

                    <button
                      onClick={() => setBookingStep(3)}
                      disabled={!canProceedToStep3}
                      className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Continue
                    </button>
                  </div>
                )}

                {/* Step 3: Duration & Confirm */}
                {bookingStep === 3 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
                        <span className="text-xl">⏱️</span> Daily Duration
                      </h4>
                      <button
                        onClick={() => setBookingStep(2)}
                        className="text-sm text-[var(--color-coral)] hover:underline"
                      >
                        ← Change time
                      </button>
                    </div>

                    <div className="bg-[var(--color-cream)] rounded-xl p-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">📅</span>
                        <span className="text-[var(--color-warm-brown)] font-medium">
                          {selectedDates.length > 0 && (
                            <>
                              {selectedDates.map((date, idx) => (
                                <span key={idx}>
                                  {formatDateFull(date)}
                                  {idx < selectedDates.length - 1 && ", "}
                                </span>
                              ))}
                            </>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-xl">🕐</span>
                        <span className="text-[var(--color-warm-brown)]">
                          Starting at {selectedTime && formatTime(selectedTime)}
                        </span>
                        {getRateType() === "night" && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-coral)] text-white">
                            🌙 Night rate
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Overnight booking notice */}
                    {selectedTime && (wouldCross10PM(selectedDuration) || getAvailableDurations().length < DURATION_OPTIONS.length) && (
                      <div className="bg-[var(--color-lavender)] bg-opacity-50 border border-[var(--color-coral)] rounded-xl p-3 flex items-start gap-2">
                        <span className="text-xl">🌙</span>
                        <div className="flex-1">
                          <p className="text-sm text-[var(--color-warm-brown)] font-medium mb-1">
                            Overnight Bookings
                          </p>
                          <p className="text-xs text-[var(--color-warm-brown)] opacity-80">
                            Any bookings that end after 10:00 PM are considered overnight bookings. Only the overnight (12h) duration option is available for bookings crossing 10:00 PM.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      {getAvailableDurations().map((option) => (
                        <button
                          key={option.hours}
                          onClick={() => setSelectedDuration(option.hours)}
                          className={`py-4 px-3 rounded-xl text-center transition-all ${selectedDuration === option.hours
                            ? "bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg"
                            : "bg-white hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]"
                            }`}
                        >
                          {option.hours === 12 ? (
                            <>
                              <p className="text-lg font-bold">Overnight</p>
                              <p className="text-xs opacity-70">(until 7am)</p>
                            </>
                          ) : (
                            <>
                              <p className="text-lg font-bold">{option.hours}h</p>
                              <p className="text-xs opacity-70">{option.label}</p>
                            </>
                          )}
                        </button>
                      ))}
                    </div>

                    {/* Child Selection (for childcare services only) */}
                    {selectedService?.type === "CHILDCARE" && (
                      <div className="mt-4">
                        <h4 className="font-bold text-[var(--color-warm-brown)] flex items-center gap-2 mb-3">
                          <span className="text-xl">👶</span> Select Children
                        </h4>
                        {children.length === 0 ? (
                          <div className="bg-[var(--color-cream)] rounded-xl p-4 text-center">
                            <p className="text-sm text-[var(--color-warm-brown)] mb-2">
                              No children added yet
                            </p>
                            <a
                              href="/children"
                              className="text-sm text-[var(--color-coral)] hover:underline"
                            >
                              Add children →
                            </a>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {children.map((child) => (
                              <label
                                key={child.id}
                                className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${selectedChildIds.includes(child.id)
                                  ? "bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white"
                                  : "bg-white hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]"
                                  }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedChildIds.includes(child.id)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedChildIds([...selectedChildIds, child.id]);
                                    } else {
                                      setSelectedChildIds(selectedChildIds.filter(id => id !== child.id));
                                    }
                                  }}
                                  className="w-5 h-5 rounded"
                                />
                                <span className="font-medium">{child.name}</span>
                                {child.date_of_birth && (
                                  <span className="text-xs opacity-70">
                                    Age: {Math.floor((new Date().getTime() - new Date(child.date_of_birth).getTime()) / (1000 * 60 * 60 * 24 * 365))} years
                                  </span>
                                )}
                              </label>
                            ))}
                            {selectedChildIds.length === 0 && (
                              <p className="text-xs text-[var(--color-terracotta)] mt-2">
                                Please select at least one child
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Summary */}
                    <div className="bg-gradient-to-r from-[var(--color-butter)] to-[var(--color-peach)] rounded-2xl p-4 mt-4">
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-3">Booking Summary</p>

                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--color-warm-brown)]">Service</span>
                          <span className="text-[var(--color-warm-brown)] font-medium">
                            {selectedService.name}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--color-warm-brown)]">
                            {selectedService?.type === "CHILDCARE" ? (
                              <>
                                {selectedChildIds.length || 1} child{selectedChildIds.length !== 1 ? 'ren' : ''}
                                {getRateType() === "night" && " + Night shift"}
                              </>
                            ) : (
                              getRateType() === "night" ? "🌙 Night rate" : "☀️ Day rate"
                            )}
                          </span>
                          <span className="text-[var(--color-warm-brown)] font-medium">
                            UGX {getCurrentRate().toLocaleString()}/hr
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--color-warm-brown)]">Duration</span>
                          <span className="text-[var(--color-warm-brown)] font-medium">
                            {selectedDuration}h × {getNumberOfDays()} day{getNumberOfDays() > 1 ? 's' : ''}
                          </span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-[var(--color-warm-brown)] border-opacity-10">
                          <span className="text-[var(--color-warm-brown)]">Subtotal</span>
                          <span className="text-[var(--color-warm-brown)]">
                            UGX {calculateSubtotal().toLocaleString()}
                          </span>
                        </div>

                        {/* Discounts */}
                        {getFullDayDiscount() > 0 && (
                          <div className="flex justify-between items-center text-[var(--color-forest)]">
                            <span>🎉 Full day discount ({FULL_DAY_DISCOUNT_PERCENT}%)</span>
                            <span>- UGX {calculateDiscounts().fullDay.toLocaleString()}</span>
                          </div>
                        )}
                        {getMultiDayDiscount() > 0 && (
                          <div className="flex justify-between items-center text-[var(--color-forest)]">
                            <span>🎉 Multi-day discount ({MULTI_DAY_DISCOUNT_PERCENT}%)</span>
                            <span>- UGX {calculateDiscounts().multiDay.toLocaleString()}</span>
                          </div>
                        )}

                        {/* Last minute fee */}
                        {isLastMinute() && (
                          <div className="flex justify-between items-center text-[var(--color-terracotta)]">
                            <span>⚡ Last minute fee</span>
                            <span>+ UGX {LAST_MINUTE_SURCHARGE.toLocaleString()}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between items-center pt-3 mt-3 border-t border-[var(--color-warm-brown)] border-opacity-20">
                        <span className="font-bold text-[var(--color-warm-brown)]">Total</span>
                        <span className="text-2xl font-bold text-[var(--color-coral)]">
                          UGX {calculateTotal().toLocaleString()}
                        </span>
                      </div>

                      {(getFullDayDiscount() > 0 || getMultiDayDiscount() > 0) && (
                        <p className="text-xs text-[var(--color-forest)] mt-2 text-center">
                          You're saving UGX {calculateDiscounts().total.toLocaleString()}! 🎉
                        </p>
                      )}
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => setBookingStep(2)}
                        className="btn-secondary flex-1"
                      >
                        ← Back
                      </button>
                      <button
                        onClick={() => {
                          // Validate child selection for childcare
                          if (selectedService?.type === "CHILDCARE" && selectedChildIds.length === 0) {
                            alert("Please select at least one child");
                            return;
                          }
                          setBookingStep(4);
                        }}
                        className="btn-primary flex-1"
                        disabled={selectedService?.type === "CHILDCARE" && selectedChildIds.length === 0}
                      >
                        Continue →
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 4: Location Selection */}
                {bookingStep === 4 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
                        <span className="text-xl">📍</span> Select Location
                      </h4>
                      <button
                        onClick={() => setBookingStep(3)}
                        className="text-sm text-[var(--color-coral)] hover:underline"
                      >
                        ← Back
                      </button>
                    </div>

                    {/* Check if primary location exists */}
                    {userLocations.length === 0 || !userLocations.find((l: any) => l.is_primary) ? (
                      <div className="bg-[var(--color-cream)] rounded-xl p-6 text-center space-y-4">
                        <div className="text-4xl mb-2">📍</div>
                        <h3 className="text-lg font-bold text-[var(--color-warm-brown)]">
                          No Primary Location Set
                        </h3>
                        <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                          Please set a primary location in your profile to continue with booking.
                        </p>
                        <a
                          href="/profile"
                          className="btn-primary inline-block"
                        >
                          Go to Profile to Set Location
                        </a>
                      </div>
                    ) : (
                      <>
                        {/* Saved Locations */}
                        {userLocations.length > 0 && (
                          <div>
                            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                              Saved Locations
                            </label>
                            <div className="space-y-1.5">
                              {userLocations.map((location) => (
                                <button
                                  key={location.id}
                                  onClick={() => setSelectedLocationId(location.id)}
                                  className={`w-full p-2.5 rounded-lg text-left transition-all border-2 ${selectedLocationId === location.id
                                    ? "border-[var(--color-coral)] bg-[var(--color-peach)]"
                                    : "border-[var(--color-peach)] bg-white hover:bg-[var(--color-cream)]"
                                    }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 mb-0.5">
                                        <span className="text-sm">📍</span>
                                        <span className="font-semibold text-sm text-[var(--color-warm-brown)] truncate">
                                          {location.name}
                                        </span>
                                        {location.is_primary && (
                                          <span className="text-[10px] bg-[var(--color-forest)] text-white px-1.5 py-0.5 rounded-full whitespace-nowrap">
                                            Primary
                                          </span>
                                        )}
                                      </div>
                                      {location.address && (
                                        <p className="text-xs text-[var(--color-warm-brown)] opacity-70 truncate">
                                          {location.address}
                                        </p>
                                      )}
                                    </div>
                                    {selectedLocationId === location.id && (
                                      <span className="text-lg flex-shrink-0">✓</span>
                                    )}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}


                    {/* Summary */}
                    <div className="bg-gradient-to-r from-[var(--color-butter)] to-[var(--color-peach)] rounded-2xl p-4">
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-3">Booking Summary</p>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-[var(--color-warm-brown)]">Service</span>
                          <span className="text-[var(--color-warm-brown)] font-medium">{selectedService.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--color-warm-brown)]">Duration</span>
                          <span className="text-[var(--color-warm-brown)] font-medium">
                            {selectedDuration}h × {getNumberOfDays()} day{getNumberOfDays() > 1 ? 's' : ''}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--color-warm-brown)]">Total</span>
                          <span className="text-[var(--color-warm-brown)] font-bold">
                            UGX {calculateTotal().toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-[var(--color-warm-brown)] border-opacity-10">
                          <span className="text-[var(--color-warm-brown)]">Location</span>
                          <span className="text-[var(--color-warm-brown)] font-medium">
                            {userLocations.find(l => l.id === selectedLocationId)?.name || "Not set"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => setBookingStep(3)}
                        className="btn-secondary flex-1"
                      >
                        ← Back
                      </button>
                      <button
                        onClick={handleBook}
                        disabled={checkingAvailability || bookingLoading || !selectedLocationId}
                        className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {checkingAvailability ? (
                          <span className="flex items-center justify-center gap-2">
                            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Checking Availability...
                          </span>
                        ) : bookingLoading ? (
                          <span className="flex items-center justify-center gap-2">
                            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Booking...
                          </span>
                        ) : (
                          "Confirm Booking 🎉"
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Availability Check Modal */}
      {showAvailabilityModal && availabilityResult && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-xl w-full shadow-2xl animate-slide-up">
            <div className="space-y-4">
              <div className="text-center">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${availabilityResult.highAvailability
                  ? "bg-[var(--color-mint)]"
                  : availabilityResult.available > 0
                    ? "bg-[var(--color-butter)]"
                    : "bg-[var(--color-blush)]"
                  }`}>
                  <span className="text-3xl">
                    {availabilityResult.highAvailability ? "✅" : availabilityResult.available > 0 ? "⚠️" : "❌"}
                  </span>
                </div>
                <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-2">
                  Worker Availability
                </h3>
                <div className={`rounded-xl p-4 mb-4 ${availabilityResult.highAvailability
                  ? "bg-[var(--color-mint)] bg-opacity-20"
                  : availabilityResult.available > 0
                    ? "bg-[var(--color-butter)] bg-opacity-20"
                    : "bg-[var(--color-blush)] bg-opacity-20"
                  }`}>
                  <p className="text-[var(--color-warm-brown)] font-medium">
                    {availabilityResult.message}
                  </p>
                  {availabilityResult.available > 0 && (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-2">
                      {availabilityResult.available} worker{availabilityResult.available > 1 ? 's' : ''} available
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowAvailabilityModal(false);
                    setAvailabilityResult(null);
                  }}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmBookingAfterAvailability}
                  disabled={bookingLoading}
                  className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {bookingLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Processing...
                    </span>
                  ) : (
                    "Proceed with Booking"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}