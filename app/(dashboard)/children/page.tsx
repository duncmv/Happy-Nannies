"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DatePicker from "@/components/DatePicker";

interface Child {
  id: string;
  name: string;
  dateOfBirth?: string;
  gender?: string;
  nickname?: string;
  allergies?: string;
  medicalConditions?: string;
  favoriteFoods?: string;
  leastFavoriteFoods?: string;
  favoriteActivities?: string;
  eatingHabits?: any;
  sleepingHabits?: any;
  daycareHistory?: any;
  notes?: string;
}

export default function ChildrenPage() {
  const router = useRouter();
  const [children, setChildren] = useState<Child[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingChild, setEditingChild] = useState<Child | null>(null);
  const [formData, setFormData] = useState<Partial<Child>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchChildren();
  }, []);

  const fetchChildren = async () => {
    try {
      const res = await fetch("/api/children");
      if (res.ok) {
        const data = await res.json();
        setChildren(data.children || []);
      }
    } catch (error) {
      console.error("Error fetching children:", error);
    } finally {
      setLoading(false);
    }
  };

  const openForm = (child?: Child) => {
    if (child) {
      setEditingChild(child);
      setFormData({
        name: child.name,
        dateOfBirth: child.dateOfBirth,
        gender: child.gender,
        nickname: child.nickname,
        allergies: child.allergies,
        medicalConditions: child.medicalConditions,
        favoriteFoods: child.favoriteFoods,
        leastFavoriteFoods: child.leastFavoriteFoods,
        favoriteActivities: child.favoriteActivities,
        eatingHabits: child.eatingHabits,
        sleepingHabits: child.sleepingHabits,
        daycareHistory: child.daycareHistory,
        notes: child.notes,
      });
    } else {
      setEditingChild(null);
      setFormData({});
    }
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingChild(null);
    setFormData({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const url = editingChild ? `/api/children/${editingChild.id}` : "/api/children";
      const method = editingChild ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        await fetchChildren();
        closeForm();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save child");
      }
    } catch (error) {
      console.error("Error saving child:", error);
      alert("Failed to save child");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (childId: string) => {
    if (!confirm("Are you sure you want to delete this child's information?")) {
      return;
    }

    try {
      const res = await fetch(`/api/children/${childId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        await fetchChildren();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to delete child");
      }
    } catch (error) {
      console.error("Error deleting child:", error);
      alert("Failed to delete child");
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
          <p className="text-[var(--color-warm-brown)]">Loading children...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
            👶 My Children
          </h1>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            Manage your children's information for bookings
          </p>
        </div>
        <button
          onClick={() => openForm()}
          className="btn-primary flex items-center gap-2"
        >
          <span>+</span> Add Child
        </button>
      </div>

      {children.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <div className="w-24 h-24 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-5xl mx-auto mb-6">
            👶
          </div>
          <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
            No Children Added Yet
          </h3>
          <p className="text-[var(--color-warm-brown)] opacity-70 mb-6 max-w-md mx-auto">
            Add your children's information to make booking childcare services easier.
          </p>
          <button onClick={() => openForm()} className="btn-primary">
            Add Your First Child
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {children.map((child) => (
            <div
              key={child.id}
              className="glass rounded-2xl p-6 hover:shadow-xl transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-[var(--color-warm-brown)] mb-1">
                    {child.name}
                  </h3>
                  {child.nickname && (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                      "{child.nickname}"
                    </p>
                  )}
                  {child.dateOfBirth && (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mt-1">
                      Age: {calculateAge(child.dateOfBirth)} years
                      {child.gender && ` • ${child.gender}`}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openForm(child)}
                    className="w-8 h-8 rounded-lg bg-[var(--color-peach)] text-[var(--color-coral)] hover:bg-[var(--color-coral)] hover:text-white transition-colors flex items-center justify-center"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() => handleDelete(child.id)}
                    className="w-8 h-8 rounded-lg bg-[var(--color-blush)] text-[var(--color-terracotta)] hover:bg-[var(--color-terracotta)] hover:text-white transition-colors flex items-center justify-center"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              {child.allergies && (
                <div className="mb-3 p-2 bg-[var(--color-terracotta)] bg-opacity-10 rounded-lg">
                  <p className="text-xs font-medium text-[var(--color-terracotta)] mb-1">
                    ⚠️ Allergies
                  </p>
                  <p className="text-sm text-[var(--color-warm-brown)]">{child.allergies}</p>
                </div>
              )}

              {child.medicalConditions && (
                <div className="mb-3 p-2 bg-[var(--color-blush)] rounded-lg">
                  <p className="text-xs font-medium text-[var(--color-warm-brown)] mb-1">
                    🏥 Medical Conditions
                  </p>
                  <p className="text-sm text-[var(--color-warm-brown)]">{child.medicalConditions}</p>
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-[var(--color-peach)]">
                <button
                  onClick={() => router.push(`/children/${child.id}`)}
                  className="w-full text-sm text-[var(--color-coral)] hover:underline text-center"
                >
                  View Details →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Child Form Modal */}
      {showForm && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-2xl w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto scrollbar-hide">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-[var(--color-warm-brown)]">
                {editingChild ? "Edit Child" : "Add Child"}
              </h2>
              <button
                onClick={closeForm}
                className="w-8 h-8 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-coral)] hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="font-bold text-[var(--color-warm-brown)] border-b border-[var(--color-peach)] pb-2">
                  Basic Information
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name || ""}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                      placeholder="Child's full name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                      Nickname
                    </label>
                    <input
                      type="text"
                      value={formData.nickname || ""}
                      onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
                      className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                      placeholder="Preferred nickname"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <DatePicker
                      label="Date of Birth *"
                      value={formData.dateOfBirth ? (typeof formData.dateOfBirth === 'string' ? formData.dateOfBirth : new Date(formData.dateOfBirth).toISOString().split('T')[0]) : ""}
                      onChange={(date) => setFormData({ ...formData, dateOfBirth: date })}
                      maxDate={new Date()}
                      placeholder="Select date"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                      Gender
                    </label>
                    <select
                      value={formData.gender || ""}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                    >
                      <option value="">Select</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Medical Information */}
              <div className="space-y-4">
                <h3 className="font-bold text-[var(--color-warm-brown)] border-b border-[var(--color-peach)] pb-2">
                  Medical Information
                </h3>
                <div>
                  <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                    Allergies ⚠️
                  </label>
                  <textarea
                    value={formData.allergies || ""}
                    onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                    className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-terracotta)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                    rows={2}
                    placeholder="List any allergies or 'None'"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                    Medical Conditions
                  </label>
                  <textarea
                    value={formData.medicalConditions || ""}
                    onChange={(e) => setFormData({ ...formData, medicalConditions: e.target.value })}
                    className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                    rows={2}
                    placeholder="Any medical conditions or 'None'"
                  />
                </div>
              </div>

              {/* Preferences */}
              <div className="space-y-4">
                <h3 className="font-bold text-[var(--color-warm-brown)] border-b border-[var(--color-peach)] pb-2">
                  Preferences
                </h3>
                <div>
                  <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                    Favorite Foods
                  </label>
                  <textarea
                    value={formData.favoriteFoods || ""}
                    onChange={(e) => setFormData({ ...formData, favoriteFoods: e.target.value })}
                    className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                    rows={2}
                    placeholder="Favorite foods and meals"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                    Least Favorite Foods
                  </label>
                  <textarea
                    value={formData.leastFavoriteFoods || ""}
                    onChange={(e) => setFormData({ ...formData, leastFavoriteFoods: e.target.value })}
                    className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                    rows={2}
                    placeholder="Foods to avoid"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                    Favorite Activities/Games
                  </label>
                  <textarea
                    value={formData.favoriteActivities || ""}
                    onChange={(e) => setFormData({ ...formData, favoriteActivities: e.target.value })}
                    className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                    rows={2}
                    placeholder="Games, activities, toys they love"
                  />
                </div>
              </div>

              {/* Additional Notes */}
              <div>
                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                  Additional Notes
                </label>
                <textarea
                  value={formData.notes || ""}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
                  rows={3}
                  placeholder="Any other important information"
                />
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
                  {submitting ? "Saving..." : editingChild ? "Update Child" : "Add Child"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

