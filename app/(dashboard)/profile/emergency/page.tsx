"use client";

import { useState, useEffect } from "react";

interface EmergencyContact {
  id: string;
  name: string;
  relationship?: string;
  phone: string;
  email?: string;
  isDoctor: boolean;
  isPrimaryEmergency: boolean;
  childId?: string;
}

interface Child {
  id: string;
  name: string;
}

export default function EmergencyContactsPage() {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingContact, setEditingContact] = useState<EmergencyContact | null>(null);
  const [formData, setFormData] = useState<Partial<EmergencyContact>>({
    isDoctor: false,
    isPrimaryEmergency: false,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchContacts();
    fetchChildren();
  }, []);

  const fetchContacts = async () => {
    try {
      const res = await fetch("/api/emergency-contacts");
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts || []);
      }
    } catch (error) {
      console.error("Error fetching contacts:", error);
    } finally {
      setLoading(false);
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

  const openForm = (contact?: EmergencyContact) => {
    if (contact) {
      setEditingContact(contact);
      setFormData({
        name: contact.name,
        relationship: contact.relationship,
        phone: contact.phone,
        email: contact.email,
        isDoctor: contact.isDoctor,
        isPrimaryEmergency: contact.isPrimaryEmergency,
        childId: contact.childId,
      });
    } else {
      setEditingContact(null);
      setFormData({
        isDoctor: false,
        isPrimaryEmergency: false,
      });
    }
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingContact(null);
    setFormData({
      isDoctor: false,
      isPrimaryEmergency: false,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const url = editingContact
        ? `/api/emergency-contacts/${editingContact.id}`
        : "/api/emergency-contacts";
      const method = editingContact ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        await fetchContacts();
        closeForm();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save emergency contact");
      }
    } catch (error) {
      console.error("Error saving contact:", error);
      alert("Failed to save emergency contact");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (contactId: string) => {
    if (!confirm("Are you sure you want to delete this emergency contact?")) {
      return;
    }

    try {
      const res = await fetch(`/api/emergency-contacts/${contactId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        await fetchContacts();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to delete contact");
      }
    } catch (error) {
      console.error("Error deleting contact:", error);
      alert("Failed to delete contact");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[var(--color-warm-brown)]">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
            🚨 Emergency Contacts
          </h1>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            Manage emergency contacts for your family
          </p>
        </div>
        <button onClick={() => openForm()} className="btn-primary flex items-center gap-2">
          <span>+</span> Add Contact
        </button>
      </div>

      {contacts.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <div className="w-24 h-24 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-5xl mx-auto mb-6">
            🚨
          </div>
          <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
            No Emergency Contacts Added
          </h3>
          <p className="text-[var(--color-warm-brown)] opacity-70 mb-6 max-w-md mx-auto">
            Add emergency contacts so workers can reach them if needed.
          </p>
          <button onClick={() => openForm()} className="btn-primary">
            Add Emergency Contact
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {contacts.map((contact) => (
            <div
              key={contact.id}
              className="glass rounded-2xl p-6 hover:shadow-xl transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
                      {contact.name}
                    </h3>
                    {contact.isPrimaryEmergency && (
                      <span className="text-xs px-2 py-1 rounded-full bg-[var(--color-coral)] text-white">
                        Primary
                      </span>
                    )}
                    {contact.isDoctor && (
                      <span className="text-xs px-2 py-1 rounded-full bg-[var(--color-forest)] text-white">
                        Doctor
                      </span>
                    )}
                  </div>
                  {contact.relationship && (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                      {contact.relationship}
                    </p>
                  )}
                  <p className="text-sm text-[var(--color-warm-brown)] font-medium mt-2">
                    📞 {contact.phone}
                  </p>
                  {contact.email && (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                      📧 {contact.email}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openForm(contact)}
                    className="w-8 h-8 rounded-lg bg-[var(--color-peach)] text-[var(--color-coral)] hover:bg-[var(--color-coral)] hover:text-white transition-colors flex items-center justify-center"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() => handleDelete(contact.id)}
                    className="w-8 h-8 rounded-lg bg-[var(--color-blush)] text-[var(--color-terracotta)] hover:bg-[var(--color-terracotta)] hover:text-white transition-colors flex items-center justify-center"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Contact Form Modal */}
      {showForm && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-lg w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto scrollbar-hide">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                {editingContact ? "Edit Contact" : "Add Emergency Contact"}
              </h2>
              <button
                onClick={closeForm}
                className="w-8 h-8 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-coral)] hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name || ""}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                  placeholder="Full name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phone || ""}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                  placeholder="+256 700 123 456"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={formData.email || ""}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                  placeholder="email@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Relationship
                </label>
                <input
                  type="text"
                  value={formData.relationship || ""}
                  onChange={(e) => setFormData({ ...formData, relationship: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                  placeholder="e.g., Doctor, Friend, Family member"
                />
              </div>

              {children.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                    Link to Child (Optional)
                  </label>
                  <select
                    value={formData.childId || ""}
                    onChange={(e) => setFormData({ ...formData, childId: e.target.value || undefined })}
                    className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                  >
                    <option value="">General (all children)</option>
                    {children.map((child) => (
                      <option key={child.id} value={child.id}>
                        {child.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isDoctor || false}
                    onChange={(e) => setFormData({ ...formData, isDoctor: e.target.checked })}
                    className="w-5 h-5 rounded"
                  />
                  <span className="text-sm text-[var(--color-warm-brown)]">
                    This is a doctor
                  </span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isPrimaryEmergency || false}
                    onChange={(e) => setFormData({ ...formData, isPrimaryEmergency: e.target.checked })}
                    className="w-5 h-5 rounded"
                  />
                  <span className="text-sm text-[var(--color-warm-brown)]">
                    Set as primary emergency contact
                  </span>
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeForm}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1"
                >
                  {submitting ? "Saving..." : editingContact ? "Update" : "Add Contact"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

