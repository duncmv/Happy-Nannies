"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

interface Booking {
  id: string;
  status: string;
  startTime: string;
  endTime: string;
  totalHours?: number;
  totalDays?: number;
  hourlyRate?: number;
  totalAmount?: number;
  childIds?: string[];
  childCount?: number;
  service?: { id: string; name: string; icon: string };
  worker?: { id: string; name: string };
  client?: { id: string; name: string; email: string };
}

interface Child {
  id: string;
  name: string;
  dateOfBirth?: string;
  age?: number;
  allergies?: string;
  medicalConditions?: string;
}

interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship?: string;
  isDoctor: boolean;
  isPrimaryEmergency: boolean;
}

interface HouseRules {
  id: string;
  rules?: any;
  foodPreferences?: any;
  routines?: any;
  reminders?: any;
  wifiPassword?: string;
}

export default function BookingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;

  const [booking, setBooking] = useState<Booking | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [houseRules, setHouseRules] = useState<HouseRules | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmingArrival, setConfirmingArrival] = useState(false);
  const [confirmingDeparture, setConfirmingDeparture] = useState(false);

  useEffect(() => {
    if (params.id) {
      fetchBooking();
    }
  }, [params.id]);

  const fetchBooking = async () => {
    try {
      const res = await fetch(`/api/bookings/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setBooking(data.booking);
        
        // Fetch child information if childcare booking
        if (data.booking.childIds && data.booking.childIds.length > 0) {
          fetchChildren(data.booking.childIds);
        }
        
        // Fetch emergency contacts and house rules if worker
        if (role === "WORKER" && data.booking.clientId) {
          fetchEmergencyContacts(data.booking.clientId);
          fetchHouseRules(data.booking.clientId);
        }
      } else {
        router.push("/bookings");
      }
    } catch (error) {
      console.error("Error fetching booking:", error);
      router.push("/bookings");
    } finally {
      setLoading(false);
    }
  };

  const fetchChildren = async (childIds: string[]) => {
    try {
      const childrenData = await Promise.all(
        childIds.map(async (id) => {
          const res = await fetch(`/api/children/${id}`);
          if (res.ok) {
            const data = await res.json();
            return data.child;
          }
          return null;
        })
      );
      setChildren(childrenData.filter(c => c !== null));
    } catch (error) {
      console.error("Error fetching children:", error);
    }
  };

  const fetchEmergencyContacts = async (clientId: string) => {
    try {
      const res = await fetch("/api/emergency-contacts");
      if (res.ok) {
        const data = await res.json();
        setEmergencyContacts(data.contacts || []);
      }
    } catch (error) {
      console.error("Error fetching emergency contacts:", error);
    }
  };

  const fetchHouseRules = async (clientId: string) => {
    try {
      const res = await fetch("/api/house-rules");
      if (res.ok) {
        const data = await res.json();
        setHouseRules(data.houseRules);
      }
    } catch (error) {
      console.error("Error fetching house rules:", error);
    }
  };

  const handleConfirmArrival = async () => {
    if (!confirm("Confirm that you have arrived at the location?")) return;
    
    setConfirmingArrival(true);
    try {
      // This would trigger client's "Worker Arrived" button to appear
      // For now, we'll just show a success message
      alert("Arrival confirmed! The client can now mark the booking as started.");
      await fetchBooking();
    } catch (error) {
      console.error("Error confirming arrival:", error);
      alert("Failed to confirm arrival");
    } finally {
      setConfirmingArrival(false);
    }
  };

  const handleConfirmDeparture = async () => {
    if (!confirm("Confirm that you have left the location?")) return;
    
    setConfirmingDeparture(true);
    try {
      // This would trigger client's "Complete Booking" button to appear
      alert("Departure confirmed! The client can now complete the booking.");
      await fetchBooking();
    } catch (error) {
      console.error("Error confirming departure:", error);
      alert("Failed to confirm departure");
    } finally {
      setConfirmingDeparture(false);
    }
  };

  const calculateAge = (dateOfBirth?: string) => {
    if (!dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[var(--color-warm-brown)]">Loading booking details...</p>
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="glass rounded-2xl p-12 text-center">
        <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
          Booking Not Found
        </h3>
        <button onClick={() => router.push("/bookings")} className="btn-primary mt-4">
          Back to Bookings
        </button>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "PENDING": return "bg-[var(--color-butter)] text-[var(--color-warm-brown)]";
      case "CONFIRMED": return "bg-[var(--color-mint)] text-[var(--color-forest)]";
      case "IN_PROGRESS": return "bg-[var(--color-coral)] text-white";
      case "COMPLETED": return "bg-[var(--color-forest)] text-white";
      case "CANCELLED": return "bg-[var(--color-terracotta)] text-white";
      default: return "bg-gray-200 text-gray-700";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button
            onClick={() => router.push("/bookings")}
            className="text-[var(--color-coral)] hover:underline mb-2 flex items-center gap-2"
          >
            ← Back to Bookings
          </button>
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)]">
            Booking Details
          </h1>
        </div>
        <span className={`badge ${getStatusColor(booking.status)} text-sm`}>
          {booking.status}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Booking Information */}
        <div className="glass rounded-2xl p-6">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span>{booking.service?.icon || "📋"}</span> Booking Information
          </h2>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-[var(--color-warm-brown)] opacity-70">Service</span>
              <span className="text-[var(--color-warm-brown)] font-medium">
                {booking.service?.name || "Service"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-warm-brown)] opacity-70">Start Time</span>
              <span className="text-[var(--color-warm-brown)] font-medium">
                {new Date(booking.startTime).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-warm-brown)] opacity-70">End Time</span>
              <span className="text-[var(--color-warm-brown)] font-medium">
                {new Date(booking.endTime).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-warm-brown)] opacity-70">Duration</span>
              <span className="text-[var(--color-warm-brown)] font-medium">
                {booking.totalHours || 0}h
              </span>
            </div>
            {booking.childCount && booking.childCount > 0 && (
              <div className="flex justify-between">
                <span className="text-[var(--color-warm-brown)] opacity-70">Children</span>
                <span className="text-[var(--color-warm-brown)] font-medium">
                  {booking.childCount} {booking.childCount === 1 ? "child" : "children"}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-[var(--color-peach)]">
              <span className="text-[var(--color-warm-brown)] font-medium">Total Amount</span>
              <span className="text-xl font-bold text-[var(--color-coral)]">
                UGX {booking.totalAmount?.toLocaleString() || "0"}
              </span>
            </div>
          </div>
        </div>

        {/* Worker Actions (for workers) */}
        {role === "WORKER" && booking.status === "CONFIRMED" && (
          <div className="glass rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
              <span>✅</span> Actions
            </h2>
            <button
              onClick={handleConfirmArrival}
              disabled={confirmingArrival}
              className="w-full px-4 py-3 bg-gradient-to-r from-[var(--color-mint)] to-[var(--color-sage)] text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {confirmingArrival ? "Confirming..." : "✅ Confirm Arrival"}
            </button>
            <p className="text-xs text-[var(--color-warm-brown)] opacity-70 mt-2 text-center">
              Confirm when you arrive so the client can start the booking
            </p>
          </div>
        )}

        {role === "WORKER" && booking.status === "IN_PROGRESS" && (
          <div className="glass rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
              <span>✅</span> Actions
            </h2>
            <button
              onClick={handleConfirmDeparture}
              disabled={confirmingDeparture}
              className="w-full px-4 py-3 bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {confirmingDeparture ? "Confirming..." : "✅ Confirm Departure"}
            </button>
            <p className="text-xs text-[var(--color-warm-brown)] opacity-70 mt-2 text-center">
              Confirm when you leave so the client can complete the booking
            </p>
          </div>
        )}

        {/* Worker Checklist (for active bookings) */}
        {role === "WORKER" && booking.status === "IN_PROGRESS" && (
          <>
            {/* Children Information */}
            {children.length > 0 && (
              <div className="glass rounded-2xl p-6 lg:col-span-2">
                <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span>👶</span> Children Information
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {children.map((child) => (
                    <div
                      key={child.id}
                      className="bg-[var(--color-cream)] rounded-xl p-4"
                    >
                      <h3 className="font-bold text-[var(--color-warm-brown)] mb-2">
                        {child.name}
                        {child.dateOfBirth && (
                          <span className="text-sm font-normal opacity-70 ml-2">
                            (Age: {calculateAge(child.dateOfBirth)} years)
                          </span>
                        )}
                      </h3>
                      {child.allergies && (
                        <div className="mb-2 p-2 bg-[var(--color-terracotta)] bg-opacity-10 rounded-lg">
                          <p className="text-xs font-medium text-[var(--color-terracotta)] mb-1">
                            ⚠️ Allergies
                          </p>
                          <p className="text-sm text-[var(--color-warm-brown)]">
                            {child.allergies}
                          </p>
                        </div>
                      )}
                      {child.medicalConditions && (
                        <div className="p-2 bg-[var(--color-blush)] rounded-lg">
                          <p className="text-xs font-medium text-[var(--color-warm-brown)] mb-1">
                            🏥 Medical Conditions
                          </p>
                          <p className="text-sm text-[var(--color-warm-brown)]">
                            {child.medicalConditions}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Emergency Contacts */}
            {emergencyContacts.length > 0 && (
              <div className="glass rounded-2xl p-6">
                <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span>🚨</span> Emergency Contacts
                </h2>
                <div className="space-y-3">
                  {emergencyContacts.map((contact) => (
                    <div
                      key={contact.id}
                      className="bg-[var(--color-cream)] rounded-xl p-3"
                    >
                      <div className="flex items-start justify-between mb-1">
                        <h3 className="font-medium text-[var(--color-warm-brown)]">
                          {contact.name}
                        </h3>
                        {contact.isPrimaryEmergency && (
                          <span className="text-xs px-2 py-1 rounded-full bg-[var(--color-coral)] text-white">
                            Primary
                          </span>
                        )}
                        {contact.isDoctor && (
                          <span className="text-xs px-2 py-1 rounded-full bg-[var(--color-forest)] text-white ml-1">
                            Doctor
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                        {contact.relationship || "Emergency Contact"}
                      </p>
                      <p className="text-sm text-[var(--color-warm-brown)] font-medium mt-1">
                        📞 {contact.phone}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* House Rules */}
            {houseRules && (
              <div className="glass rounded-2xl p-6">
                <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span>🏠</span> House Rules & Information
                </h2>
                <div className="space-y-4">
                  {houseRules.rules && (
                    <div>
                      <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                        House Rules
                      </p>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70 whitespace-pre-wrap">
                        {typeof houseRules.rules === 'string' ? houseRules.rules : JSON.stringify(houseRules.rules, null, 2)}
                      </p>
                    </div>
                  )}
                  {houseRules.routines && (
                    <div>
                      <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                        Routines & Schedules
                      </p>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70 whitespace-pre-wrap">
                        {typeof houseRules.routines === 'string' ? houseRules.routines : JSON.stringify(houseRules.routines, null, 2)}
                      </p>
                    </div>
                  )}
                  {houseRules.reminders && (
                    <div>
                      <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                        Reminders
                      </p>
                      <p className="text-sm text-[var(--color-warm-brown)] opacity-70 whitespace-pre-wrap">
                        {typeof houseRules.reminders === 'string' ? houseRules.reminders : JSON.stringify(houseRules.reminders, null, 2)}
                      </p>
                    </div>
                  )}
                  {houseRules.wifiPassword && (
                    <div className="p-3 bg-[var(--color-butter)] rounded-lg">
                      <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-1">
                        📶 WiFi Information
                      </p>
                      <p className="text-sm text-[var(--color-warm-brown)]">
                        {houseRules.wifiPassword}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

