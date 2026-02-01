"use client";

import { useState, useEffect } from "react";

interface HouseRules {
  id: string;
  rules?: any;
  foodPreferences?: any;
  routines?: any;
  reminders?: any;
  wifiPassword?: string;
}

export default function HouseRulesPage() {
  const [houseRules, setHouseRules] = useState<HouseRules | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    rules: "",
    foodPreferences: "",
    routines: "",
    reminders: "",
    wifiPassword: "",
  });

  useEffect(() => {
    fetchHouseRules();
  }, []);

  const fetchHouseRules = async () => {
    try {
      const res = await fetch("/api/house-rules");
      if (res.ok) {
        const data = await res.json();
        if (data.houseRules) {
          setHouseRules(data.houseRules);
          setFormData({
            rules: data.houseRules.rules || "",
            foodPreferences: JSON.stringify(data.houseRules.foodPreferences || {}, null, 2),
            routines: JSON.stringify(data.houseRules.routines || {}, null, 2),
            reminders: JSON.stringify(data.houseRules.reminders || {}, null, 2),
            wifiPassword: data.houseRules.wifiPassword || "",
          });
        }
      }
    } catch (error) {
      console.error("Error fetching house rules:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      // Parse JSON fields
      let foodPreferences, routines, reminders;
      try {
        foodPreferences = formData.foodPreferences ? JSON.parse(formData.foodPreferences) : {};
      } catch {
        foodPreferences = { note: formData.foodPreferences };
      }
      try {
        routines = formData.routines ? JSON.parse(formData.routines) : {};
      } catch {
        routines = { note: formData.routines };
      }
      try {
        reminders = formData.reminders ? JSON.parse(formData.reminders) : {};
      } catch {
        reminders = { note: formData.reminders };
      }

      const res = await fetch("/api/house-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rules: formData.rules || undefined,
          foodPreferences: Object.keys(foodPreferences).length > 0 ? foodPreferences : undefined,
          routines: Object.keys(routines).length > 0 ? routines : undefined,
          reminders: Object.keys(reminders).length > 0 ? reminders : undefined,
          wifiPassword: formData.wifiPassword || undefined,
        }),
      });

      if (res.ok) {
        alert("House rules saved successfully!");
        await fetchHouseRules();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save house rules");
      }
    } catch (error) {
      console.error("Error saving house rules:", error);
      alert("Failed to save house rules");
    } finally {
      setSaving(false);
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
      <div>
        <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
          🏠 House Rules & Preferences
        </h1>
        <p className="text-[var(--color-warm-brown)] opacity-70">
          Share important information about your home with workers
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
            <span>📋</span> House Rules
          </h2>
          <textarea
            value={formData.rules}
            onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
            rows={6}
            placeholder="List your house rules, expectations, and any important guidelines for workers..."
          />
        </div>

        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
            <span>🍽️</span> Food Preferences
          </h2>
          <textarea
            value={formData.foodPreferences}
            onChange={(e) => setFormData({ ...formData, foodPreferences: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
            rows={6}
            placeholder="Enter meal times, dietary preferences, favorite foods, allergies, and any special instructions for meals and snacks..."
          />
        </div>

        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
            <span>🕐</span> Routines & Schedules
          </h2>
          <textarea
            value={formData.routines}
            onChange={(e) => setFormData({ ...formData, routines: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
            rows={6}
            placeholder="Enter daily routines, nap times, bedtime schedules, regular activities, and any time-specific instructions..."
          />
        </div>

        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
            <span>📝</span> Reminders & Notes
          </h2>
          <textarea
            value={formData.reminders}
            onChange={(e) => setFormData({ ...formData, reminders: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
            rows={6}
            placeholder="Enter important reminders, special instructions, things to watch out for, or any other notes for workers..."
          />
        </div>

        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
            <span>📶</span> WiFi Information
          </h2>
          <input
            type="text"
            value={formData.wifiPassword}
            onChange={(e) => setFormData({ ...formData, wifiPassword: e.target.value })}
            className="w-full px-4 py-3 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)]"
            placeholder="WiFi network name and password"
          />
          <p className="text-xs text-[var(--color-warm-brown)] opacity-70">
            This information will only be visible to workers during active bookings.
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-8"
          >
            {saving ? "Saving..." : "Save House Rules"}
          </button>
        </div>
      </form>
    </div>
  );
}

