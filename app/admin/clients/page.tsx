"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

interface Client {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: string;
}

interface Child {
  id: string;
  name: string;
  dateOfBirth?: string;
  gender?: string;
}

interface HouseRules {
  rules?: any;
  foodPreferences?: any;
  routines?: any;
  reminders?: any;
  wifiPassword?: string;
}

interface EmergencyContact {
  id: string;
  name: string;
  relationship?: string;
  phone: string;
  email?: string;
  isDoctor: boolean;
  isPrimaryEmergency: boolean;
}

interface Booking {
  id: string;
  status: string;
  startTime: string;
  endTime: string;
  totalAmount?: number;
  service?: { name: string; icon: string };
  worker?: { name: string };
}

interface Location {
  id: string;
  name: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  is_primary: boolean;
}

export default function AdminClientsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const role = (session?.user as any)?.role;

  useEffect(() => {
    if (session && role !== "ADMIN") {
      router.push("/dashboard");
    }
  }, [session, role, router]);

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [children, setChildren] = useState<Child[]>([]);
  const [houseRules, setHouseRules] = useState<HouseRules | null>(null);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    if (role === "ADMIN") {
      fetchClients();
    }
  }, [role]);

  const fetchClients = async () => {
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        const parentUsers = (data.users || []).filter((u: Client) => u.role === "PARENT");
        setClients(parentUsers);
      }
    } catch (error) {
      console.error("Error fetching clients:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchClientDetails = async (clientId: string) => {
    setLoadingDetails(true);
    setSelectedClient(clients.find(c => c.id === clientId) || null);
    setShowModal(true);

    try {
      // Fetch children
      const childrenRes = await fetch(`/api/children?userId=${clientId}`);
      if (childrenRes.ok) {
        const childrenData = await childrenRes.json();
        setChildren(childrenData.children || []);
      }

      // Fetch house rules
      const rulesRes = await fetch(`/api/house-rules?userId=${clientId}`);
      if (rulesRes.ok) {
        const rulesData = await rulesRes.json();
        setHouseRules(rulesData.houseRules || null);
      }

      // Fetch emergency contacts
      const contactsRes = await fetch(`/api/emergency-contacts?userId=${clientId}`);
      if (contactsRes.ok) {
        const contactsData = await contactsRes.json();
        setEmergencyContacts(contactsData.contacts || []);
      }

      // Fetch bookings
      const bookingsRes = await fetch(`/api/bookings?clientId=${clientId}`);
      if (bookingsRes.ok) {
        const bookingsData = await bookingsRes.json();
        setBookings(bookingsData.bookings || []);
      }

      // Fetch locations
      const locationsRes = await fetch(`/api/profile/locations?userId=${clientId}`);
      if (locationsRes.ok) {
        const locationsData = await locationsRes.json();
        setLocations(locationsData.locations || []);
      }
    } catch (error) {
      console.error("Error fetching client details:", error);
    } finally {
      setLoadingDetails(false);
    }
  };

  const filteredClients = clients.filter(client => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesName = client.name?.toLowerCase().includes(query);
      const matchesEmail = client.email?.toLowerCase().includes(query);
      if (!matchesName && !matchesEmail) return false;
    }
    return true;
  });

  // Store client stats
  const [clientStats, setClientStats] = useState<Record<string, { totalBookings: number; totalSpent: number }>>({});

  useEffect(() => {
    // Fetch stats for all clients
    const fetchAllStats = async () => {
      const stats: Record<string, { totalBookings: number; totalSpent: number }> = {};
      for (const client of clients) {
        try {
          const res = await fetch(`/api/bookings?clientId=${client.id}`);
          if (res.ok) {
            const data = await res.json();
            const clientBookings = data.bookings || [];
            stats[client.id] = {
              totalBookings: clientBookings.length,
              totalSpent: clientBookings.reduce((sum: number, b: Booking) => sum + (Number(b.totalAmount) || 0), 0),
            };
          }
        } catch (error) {
          console.error(`Error fetching stats for client ${client.id}:`, error);
        }
      }
      setClientStats(stats);
    };

    if (clients.length > 0) {
      fetchAllStats();
    }
  }, [clients]);

  // Pagination
  const totalPages = Math.ceil(filteredClients.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedClients = filteredClients.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[var(--color-warm-brown)]">Loading clients...</p>
        </div>
      </div>
    );
  }

  if (role !== "ADMIN") {
    return null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
          Client Management
        </h1>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Manage all client accounts and view their information
        </p>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl p-4 border border-[var(--color-peach)]">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-4 py-2 border border-[var(--color-peach)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-coral)]"
        />
      </div>

      {/* Clients Table */}
      {paginatedClients.length > 0 ? (
        <div className="bg-white rounded-xl border border-[var(--color-peach)] overflow-hidden">
          <div className="overflow-y-auto max-h-[700px]">
            <table className="w-full table-fixed">
              <thead className="bg-[var(--color-cream)] sticky top-0 z-10">
                <tr>
                  <th className="w-[25%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Name</th>
                  <th className="w-[25%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Email</th>
                  <th className="w-[20%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Phone</th>
                  <th className="w-[15%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Bookings</th>
                  <th className="w-[15%] px-4 py-4 text-left text-sm font-semibold text-[var(--color-warm-brown)]">Total Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-peach)]">
                {paginatedClients.map((client) => {
                  const stats = clientStats[client.id] || { totalBookings: 0, totalSpent: 0 };

                  return (
                    <tr
                      key={client.id}
                      onClick={() => fetchClientDetails(client.id)}
                      className="hover:bg-[var(--color-cream)] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                        <div className="font-medium">{client.name}</div>
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                        {client.email}
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                        {client.phone || "N/A"}
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-warm-brown)]">
                        {stats.totalBookings}
                      </td>
                      <td className="px-4 py-4 text-sm text-[var(--color-coral)] font-medium">
                        UGX {stats.totalSpent.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="glass rounded-2xl p-12 text-center">
          <div className="w-24 h-24 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-5xl mx-auto mb-6">
            👨‍👩‍👧
          </div>
          <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
            No Clients Found
          </h3>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            {searchQuery ? "No clients match your search." : "No clients have registered yet."}
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="px-3 py-1 rounded-lg bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
            if (page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)) {
              return (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`px-3 py-1 rounded-lg ${currentPage === page ? "bg-[var(--color-coral)] text-white" : "bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]"}`}
                >
                  {page}
                </button>
              );
            } else if (page === currentPage - 2 || page === currentPage + 2) {
              return <span key={page} className="px-3 py-1 text-[var(--color-warm-brown)]">...</span>;
            }
            return null;
          })}
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="px-3 py-1 rounded-lg bg-white text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
      {filteredClients.length > 0 && (
        <p className="text-sm text-[var(--color-warm-brown)] opacity-70 text-center">
          Showing {startIndex + 1} - {Math.min(endIndex, filteredClients.length)} of {filteredClients.length} clients
        </p>
      )}

      {/* Client Details Modal */}
      {showModal && selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-8 max-w-4xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                Client Details
              </h3>
              <button
                onClick={() => {
                  setShowModal(false);
                  setSelectedClient(null);
                  setChildren([]);
                  setHouseRules(null);
                  setEmergencyContacts([]);
                  setBookings([]);
                  setLocations([]);
                }}
                className="w-10 h-10 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-blush)] transition-colors"
              >
                ✕
              </button>
            </div>

            {loadingDetails ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-[var(--color-warm-brown)]">Loading details...</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Basic Information */}
                <div className="bg-[var(--color-cream)] rounded-xl p-4">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">Basic Information</h4>
                  <div className="grid md:grid-cols-2 gap-3 text-sm">
                    <p><strong>Name:</strong> {selectedClient.name}</p>
                    <p><strong>Email:</strong> {selectedClient.email}</p>
                    <p><strong>Phone:</strong> {selectedClient.phone || "N/A"}</p>
                    <p><strong>Address:</strong> {selectedClient.address || "N/A"}</p>
                  </div>
                </div>

                {/* Children */}
                <div className="bg-[var(--color-cream)] rounded-xl p-4">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">
                    Children ({children.length})
                  </h4>
                  {children.length > 0 ? (
                    <div className="space-y-2">
                      {children.map((child) => {
                        const age = child.dateOfBirth
                          ? Math.floor((new Date().getTime() - new Date(child.dateOfBirth).getTime()) / (1000 * 60 * 60 * 24 * 365.25))
                          : null;
                        return (
                          <div key={child.id} className="p-3 bg-white rounded-lg">
                            <p className="font-medium text-[var(--color-warm-brown)]">
                              {child.name} {child.gender && `(${child.gender})`} {age !== null && `- ${age} years old`}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No children registered</p>
                  )}
                </div>

                {/* House Rules */}
                <div className="bg-[var(--color-cream)] rounded-xl p-4">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">House Rules & Preferences</h4>
                  {houseRules ? (
                    <div className="space-y-3 text-sm">
                      {houseRules.rules && (
                        <div>
                          <strong>Rules:</strong>
                          <p className="text-[var(--color-warm-brown)] opacity-70 mt-1 whitespace-pre-wrap">
                            {typeof houseRules.rules === "string" ? houseRules.rules : JSON.stringify(houseRules.rules, null, 2)}
                          </p>
                        </div>
                      )}
                      {houseRules.foodPreferences && (
                        <div>
                          <strong>Food Preferences:</strong>
                          <p className="text-[var(--color-warm-brown)] opacity-70 mt-1 whitespace-pre-wrap">
                            {typeof houseRules.foodPreferences === "string" ? houseRules.foodPreferences : JSON.stringify(houseRules.foodPreferences, null, 2)}
                          </p>
                        </div>
                      )}
                      {houseRules.routines && (
                        <div>
                          <strong>Routines:</strong>
                          <p className="text-[var(--color-warm-brown)] opacity-70 mt-1 whitespace-pre-wrap">
                            {typeof houseRules.routines === "string" ? houseRules.routines : JSON.stringify(houseRules.routines, null, 2)}
                          </p>
                        </div>
                      )}
                      {houseRules.reminders && (
                        <div>
                          <strong>Reminders:</strong>
                          <p className="text-[var(--color-warm-brown)] opacity-70 mt-1 whitespace-pre-wrap">
                            {typeof houseRules.reminders === "string" ? houseRules.reminders : JSON.stringify(houseRules.reminders, null, 2)}
                          </p>
                        </div>
                      )}
                      {houseRules.wifiPassword && (
                        <div>
                          <strong>WiFi Password:</strong> {houseRules.wifiPassword}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No house rules set</p>
                  )}
                </div>

                {/* Emergency Contacts */}
                <div className="bg-[var(--color-cream)] rounded-xl p-4">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">
                    Emergency Contacts ({emergencyContacts.length})
                  </h4>
                  {emergencyContacts.length > 0 ? (
                    <div className="space-y-2">
                      {emergencyContacts.map((contact) => (
                        <div key={contact.id} className="p-3 bg-white rounded-lg">
                          <p className="font-medium text-[var(--color-warm-brown)]">
                            {contact.name} {contact.isPrimaryEmergency && "(Primary)"} {contact.isDoctor && "👨‍⚕️"}
                          </p>
                          <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                            {contact.relationship && `${contact.relationship} • `}📞 {contact.phone}
                            {contact.email && ` • ${contact.email}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No emergency contacts registered</p>
                  )}
                </div>

                {/* Locations */}
                {locations.length > 0 && (
                  <div className="bg-[var(--color-cream)] rounded-xl p-4">
                    <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">
                      Locations ({locations.length})
                    </h4>
                    <div className="space-y-2">
                      {locations.map((location) => (
                        <div key={location.id} className="p-3 bg-white rounded-lg">
                          <p className="font-medium text-[var(--color-warm-brown)]">
                            {location.name} {location.is_primary && "(Primary)"}
                          </p>
                          {location.address && (
                            <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                              {location.address}
                            </p>
                          )}
                          {location.latitude && location.longitude && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-[var(--color-coral)] hover:underline"
                            >
                              Open in Google Maps 🗺️
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bookings History */}
                <div className="bg-[var(--color-cream)] rounded-xl p-4">
                  <h4 className="font-bold text-[var(--color-warm-brown)] mb-3">
                    Booking History ({bookings.length})
                  </h4>
                  {bookings.length > 0 ? (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {bookings.slice(0, 10).map((booking) => (
                        <div key={booking.id} className="p-3 bg-white rounded-lg">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-[var(--color-warm-brown)]">
                                {booking.service?.name || "Service"}
                              </p>
                              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                                {new Date(booking.startTime).toLocaleDateString()} • {booking.worker?.name || "No worker"}
                              </p>
                            </div>
                            <div className="text-right">
                              <span className={`badge ${
                                booking.status === "COMPLETED" ? "badge-completed" :
                                booking.status === "CONFIRMED" ? "badge-confirmed" :
                                booking.status === "PENDING" ? "badge-pending" :
                                "bg-gray-100 text-gray-600"
                              } text-xs`}>
                                {booking.status}
                              </span>
                              <p className="text-sm text-[var(--color-coral)] mt-1">
                                UGX {booking.totalAmount?.toLocaleString() || "0"}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                      {bookings.length > 10 && (
                        <p className="text-sm text-[var(--color-warm-brown)] opacity-70 text-center pt-2">
                          Showing 10 of {bookings.length} bookings
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No bookings yet</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

