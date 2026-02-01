"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";

type DayOfWeek = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";

interface TimeSlot {
  id: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

const DAYS: DayOfWeek[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
  SUNDAY: "Sun",
};

const DAY_ICONS: Record<DayOfWeek, string> = {
  MONDAY: "🌅",
  TUESDAY: "☀️",
  WEDNESDAY: "🌤️",
  THURSDAY: "⛅",
  FRIDAY: "🎉",
  SATURDAY: "🌟",
  SUNDAY: "💤",
};

export default function SchedulePage() {
  const { data: session } = useSession();
  const [schedule, setSchedule] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingDay, setEditingDay] = useState<DayOfWeek | null>(null);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copyToDays, setCopyToDays] = useState<DayOfWeek[]>([]);

  const fetchSchedule = useCallback(async () => {
    try {
      const res = await fetch("/api/workers/schedule");
      if (res.ok) {
        const data = await res.json();
        setSchedule(data.schedule || []);
      }
    } catch (error) {
      console.error("Error fetching schedule:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const handleSaveSlot = async () => {
    if (!editingDay) return;

    setSaving(true);
    try {
      // Save to the primary day and all copied days
      const daysToSave = [editingDay, ...copyToDays];
      const savedSlots: TimeSlot[] = [];

      for (const day of daysToSave) {
        const res = await fetch("/api/workers/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dayOfWeek: day,
            startTime,
            endTime,
            isAvailable: true,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          savedSlots.push(data.slot);
        }
      }

      if (savedSlots.length > 0) {
        setSchedule(prev => {
          const filtered = prev.filter(s => !daysToSave.includes(s.dayOfWeek));
          return [...filtered, ...savedSlots];
        });
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
      }
    } catch (error) {
      console.error("Error saving schedule:", error);
    } finally {
      setSaving(false);
      setEditingDay(null);
      setCopyToDays([]);
    }
  };

  const toggleAvailability = async (day: DayOfWeek) => {
    const existingSlot = schedule.find(s => s.dayOfWeek === day);

    if (existingSlot) {
      // Toggle off
      setSchedule(prev => prev.filter(s => s.dayOfWeek !== day));
    } else {
      // Open modal to set times
      setEditingDay(day);
      setStartTime("09:00");
      setEndTime("17:00");
      setCopyToDays([]);
    }
  };

  const toggleCopyDay = (day: DayOfWeek) => {
    setCopyToDays(prev =>
      prev.includes(day)
        ? prev.filter(d => d !== day)
        : [...prev, day]
    );
  };

  const getSlotForDay = (day: DayOfWeek) => schedule.find(s => s.dayOfWeek === day);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="glass rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--color-lavender)] to-[var(--color-blush)] rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/2"></div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
            My Schedule 📆
          </h1>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            Set your weekly availability to receive booking requests
          </p>
        </div>
      </div>

      {/* Success message */}
      {saveSuccess && (
        <div className="bg-[var(--color-mint)] text-[var(--color-forest)] px-6 py-4 rounded-xl flex items-center gap-3 animate-slide-up">
          <span className="text-xl">✅</span>
          Schedule updated successfully!
        </div>
      )}

      {/* Schedule grid */}
      {loading ? (
        <div className="grid grid-cols-7 gap-3">
          {DAYS.map((day) => (
            <div key={day} className="bg-white rounded-2xl p-4 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-4 mx-auto"></div>
              <div className="h-20 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Week view */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
            {DAYS.map((day) => {
              const slot = getSlotForDay(day);
              const isAvailable = !!slot;

              return (
                <div
                  key={day}
                  onClick={() => toggleAvailability(day)}
                  className={`cursor-pointer rounded-2xl p-5 text-center transition-all transform hover:scale-105 ${isAvailable
                    ? "bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)] shadow-lg"
                    : "bg-white border-2 border-dashed border-[var(--color-peach)] hover:border-[var(--color-coral)]"
                    }`}
                >
                  <span className="text-3xl mb-2 block">{DAY_ICONS[day]}</span>
                  <p className="font-bold text-[var(--color-warm-brown)]">{DAY_LABELS[day]}</p>

                  {isAvailable && slot ? (
                    <div className="mt-3">
                      <p className="text-sm text-[var(--color-forest)] font-medium">Available</p>
                      <p className="text-xs text-[var(--color-warm-brown)] opacity-70 mt-1">
                        {slot.startTime} - {slot.endTime}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-50 mt-3">
                      Not available
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-6 justify-center">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)]"></div>
              <span className="text-sm text-[var(--color-warm-brown)]">Available</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded border-2 border-dashed border-[var(--color-peach)]"></div>
              <span className="text-sm text-[var(--color-warm-brown)]">Not set</span>
            </div>
          </div>

          {/* Tips */}
          <div className="card-warm p-6">
            <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
              <span className="text-xl">💡</span>
              Tips for Getting More Bookings
            </h3>
            <ul className="space-y-3 text-sm text-[var(--color-warm-brown)] opacity-80">
              <li className="flex items-start gap-2">
                <span className="text-[var(--color-forest)]">✓</span>
                Set availability for weekends — they're most in demand for date nights and special occasions
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[var(--color-forest)]">✓</span>
                Include evening hours (after 6 PM) for working parents
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[var(--color-forest)]">✓</span>
                Keep your schedule updated to avoid conflicts
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[var(--color-forest)]">✓</span>
                The more available you are, the more booking opportunities you'll receive
              </li>
            </ul>
          </div>
        </>
      )}

      {/* Edit modal */}
      {editingDay && (
        <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
          <div className="glass-strong rounded-3xl p-6 max-w-lg w-full shadow-2xl animate-slide-up max-h-[85vh] overflow-y-auto scrollbar-hide">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-sage)] rounded-xl flex items-center justify-center text-2xl">
                  {DAY_ICONS[editingDay]}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
                    Set Availability
                  </h3>
                  <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                    {editingDay.charAt(0) + editingDay.slice(1).toLowerCase()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingDay(null)}
                className="w-8 h-8 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-coral)] hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Quick presets */}
            <div className="mb-6">
              <label className="block text-sm font-bold text-[var(--color-warm-brown)] mb-3">
                ⚡ Quick Select
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setStartTime("06:00"); setEndTime("22:00"); }}
                  className={`p-3 rounded-xl text-sm font-medium transition-all ${startTime === "06:00" && endTime === "22:00"
                    ? 'bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-md'
                    : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                    }`}
                >
                  🌞 Full Day
                  <span className="block text-xs opacity-70 mt-1">6 AM - 10 PM</span>
                </button>
                <button
                  onClick={() => { setStartTime("06:00"); setEndTime("12:00"); }}
                  className={`p-3 rounded-xl text-sm font-medium transition-all ${startTime === "06:00" && endTime === "12:00"
                    ? 'bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-md'
                    : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                    }`}
                >
                  ☀️ Morning
                  <span className="block text-xs opacity-70 mt-1">6 AM - 12 PM</span>
                </button>
                <button
                  onClick={() => { setStartTime("12:00"); setEndTime("18:00"); }}
                  className={`p-3 rounded-xl text-sm font-medium transition-all ${startTime === "12:00" && endTime === "18:00"
                    ? 'bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-md'
                    : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                    }`}
                >
                  🌤️ Afternoon
                  <span className="block text-xs opacity-70 mt-1">12 PM - 6 PM</span>
                </button>
                <button
                  onClick={() => { setStartTime("18:00"); setEndTime("22:00"); }}
                  className={`p-3 rounded-xl text-sm font-medium transition-all ${startTime === "18:00" && endTime === "22:00"
                    ? 'bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-md'
                    : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                    }`}
                >
                  🌙 Evening
                  <span className="block text-xs opacity-70 mt-1">6 PM - 10 PM</span>
                </button>
              </div>
            </div>

            {/* Custom time selection */}
            <div className="mb-6">
              <label className="block text-sm font-bold text-[var(--color-warm-brown)] mb-3">
                🕐 Or Set Custom Hours
              </label>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[var(--color-warm-brown)] opacity-70 mb-2">
                    Start Time
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {["06:00", "07:00", "08:00", "09:00", "10:00", "11:00"].map((time) => (
                      <button
                        key={time}
                        onClick={() => setStartTime(time)}
                        className={`py-2 px-1 rounded-lg text-xs font-medium transition-all ${startTime === time
                          ? 'bg-[var(--color-coral)] text-white'
                          : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                          }`}
                      >
                        {new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true })}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1 mt-1">
                    {["12:00", "13:00", "14:00", "15:00", "16:00", "17:00"].map((time) => (
                      <button
                        key={time}
                        onClick={() => setStartTime(time)}
                        className={`py-2 px-1 rounded-lg text-xs font-medium transition-all ${startTime === time
                          ? 'bg-[var(--color-coral)] text-white'
                          : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                          }`}
                      >
                        {new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true })}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-warm-brown)] opacity-70 mb-2">
                    End Time
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {["12:00", "13:00", "14:00", "15:00", "16:00", "17:00"].map((time) => (
                      <button
                        key={time}
                        onClick={() => setEndTime(time)}
                        className={`py-2 px-1 rounded-lg text-xs font-medium transition-all ${endTime === time
                          ? 'bg-[var(--color-forest)] text-white'
                          : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                          }`}
                      >
                        {new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true })}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1 mt-1">
                    {["18:00", "19:00", "20:00", "21:00", "22:00", "23:00"].map((time) => (
                      <button
                        key={time}
                        onClick={() => setEndTime(time)}
                        className={`py-2 px-1 rounded-lg text-xs font-medium transition-all ${endTime === time
                          ? 'bg-[var(--color-forest)] text-white'
                          : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach)] text-[var(--color-warm-brown)]'
                          }`}
                      >
                        {new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true })}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Preview */}
            <div className="bg-gradient-to-r from-[var(--color-mint)] to-[var(--color-sage)] rounded-xl p-4 mb-4">
              <div className="flex items-center gap-3">
                <span className="text-2xl">✨</span>
                <div>
                  <p className="text-sm font-bold text-[var(--color-warm-brown)]">Your Availability</p>
                  <p className="text-[var(--color-warm-brown)]">
                    {editingDay.charAt(0) + editingDay.slice(1).toLowerCase()}: {' '}
                    {new Date(`2000-01-01T${startTime}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} - {' '}
                    {new Date(`2000-01-01T${endTime}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                  </p>
                  <p className="text-xs text-[var(--color-forest)] mt-1">
                    {(() => {
                      const start = parseInt(startTime.split(':')[0]);
                      const end = parseInt(endTime.split(':')[0]);
                      const hours = end - start;
                      return hours > 0 ? `${hours} hours available` : 'Invalid time range';
                    })()}
                  </p>
                </div>
              </div>
            </div>

            {/* Copy to other days */}
            <div className="mb-6">
              <label className="block text-sm font-bold text-[var(--color-warm-brown)] mb-3">
                📋 Copy to Other Days <span className="font-normal opacity-70">(optional)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {DAYS.filter(day => day !== editingDay).map((day) => {
                  const isSelected = copyToDays.includes(day);
                  const hasExisting = schedule.some(s => s.dayOfWeek === day);

                  return (
                    <button
                      key={day}
                      onClick={() => toggleCopyDay(day)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${isSelected
                        ? 'bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-md'
                        : hasExisting
                          ? 'bg-[var(--color-butter)] text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]'
                          : 'bg-[var(--color-cream)] text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)]'
                        }`}
                    >
                      <span>{DAY_ICONS[day]}</span>
                      <span>{DAY_LABELS[day]}</span>
                      {isSelected && <span>✓</span>}
                      {hasExisting && !isSelected && <span className="text-xs opacity-70">(has schedule)</span>}
                    </button>
                  );
                })}
              </div>
              {copyToDays.length > 0 && (
                <p className="text-xs text-[var(--color-coral)] mt-2">
                  ✨ Will also apply to: {copyToDays.map(d => DAY_LABELS[d]).join(', ')}
                </p>
              )}
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => setCopyToDays(DAYS.filter(d => d !== editingDay))}
                  className="text-xs text-[var(--color-coral)] hover:underline"
                >
                  Select all
                </button>
                <span className="text-xs text-[var(--color-warm-brown)] opacity-50">|</span>
                <button
                  onClick={() => setCopyToDays(DAYS.filter(d => d !== editingDay && !["SATURDAY", "SUNDAY"].includes(d)))}
                  className="text-xs text-[var(--color-coral)] hover:underline"
                >
                  Weekdays only
                </button>
                <span className="text-xs text-[var(--color-warm-brown)] opacity-50">|</span>
                <button
                  onClick={() => setCopyToDays([])}
                  className="text-xs text-[var(--color-coral)] hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => setEditingDay(null)}
                className="flex-1 px-4 py-3 bg-[var(--color-cream)] text-[var(--color-warm-brown)] rounded-xl font-medium hover:bg-[var(--color-peach)] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSlot}
                disabled={saving || parseInt(startTime.split(':')[0]) >= parseInt(endTime.split(':')[0])}
                className="flex-1 btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Saving...
                  </span>
                ) : (
                  "Save Availability ✓"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}