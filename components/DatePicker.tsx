"use client";

import React, { useState, useRef, useEffect } from "react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, getYear, getMonth, getDate, setMonth, setYear } from "date-fns";

interface DatePickerProps {
  value?: string;
  onChange: (date: string) => void;
  maxDate?: Date;
  placeholder?: string;
  className?: string;
  label?: string;
}

export default function DatePicker({
  value,
  onChange,
  maxDate = new Date(),
  placeholder = "Select date",
  className = "",
  label,
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [displayMonth, setDisplayMonth] = useState(() => {
    if (value) {
      const date = new Date(value);
      return isNaN(date.getTime()) ? new Date() : date;
    }
    return new Date();
  });
  const [positionClass, setPositionClass] = useState("left-0");
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedDate = value ? new Date(value) : null;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      
      // Calculate position to keep calendar within viewport
      if (containerRef.current && dropdownRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const dropdownWidth = 340; // max-w-[340px]
        const viewportWidth = window.innerWidth;
        const spaceOnRight = viewportWidth - rect.left;
        const spaceOnLeft = rect.right;
        
        if (spaceOnRight < dropdownWidth && spaceOnLeft >= dropdownWidth) {
          setPositionClass("right-0");
        } else {
          setPositionClass("left-0");
        }
      }
      
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleDateSelect = (date: Date) => {
    if (date > maxDate) return;
    onChange(format(date, "yyyy-MM-dd"));
    setIsOpen(false);
  };

  const handleYearChange = (year: number) => {
    const newDate = setYear(displayMonth, year);
    // Ensure the new date doesn't exceed maxDate
    if (newDate <= maxDate) {
      setDisplayMonth(newDate);
    } else {
      setDisplayMonth(startOfMonth(maxDate));
    }
  };

  const handleMonthChange = (month: number) => {
    const newDate = setMonth(displayMonth, month);
    // Ensure the new date doesn't exceed maxDate
    if (newDate <= maxDate) {
      setDisplayMonth(newDate);
    } else {
      setDisplayMonth(startOfMonth(maxDate));
    }
  };

  // Generate available years (from 1900 to current year)
  const currentYear = getYear(new Date());
  const maxYear = getYear(maxDate);
  const years = Array.from({ length: maxYear - 1900 + 1 }, (_, i) => 1900 + i).reverse();

  // Month names
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Get available months based on selected year
  const getAvailableMonths = () => {
    const selectedYear = getYear(displayMonth);
    const maxYearForMaxDate = getYear(maxDate);
    
    if (selectedYear === maxYearForMaxDate) {
      const maxMonthForMaxDate = getMonth(maxDate);
      return monthNames.slice(0, maxMonthForMaxDate + 1).map((name, idx) => ({
        value: idx,
        label: name
      }));
    }
    
    return monthNames.map((name, idx) => ({
      value: idx,
      label: name
    }));
  };

  const monthStart = startOfMonth(displayMonth);
  const monthEnd = endOfMonth(displayMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-4 py-2 rounded-lg border-2 border-[var(--color-peach)] bg-white text-[var(--color-warm-brown)] focus:outline-none focus:border-[var(--color-coral)] text-left flex items-center justify-between ${
          !value ? "text-gray-400" : ""
        }`}
      >
        <span>{value ? format(new Date(value), "MMM dd, yyyy") : placeholder}</span>
      </button>

      {isOpen && (
        <div 
          ref={dropdownRef}
          className={`absolute z-50 top-full ${positionClass} mt-2 bg-white rounded-2xl shadow-2xl border-2 border-[var(--color-peach)] overflow-hidden animate-slide-up w-full min-w-[320px] max-w-[340px]`}
        >
          {/* Calendar Header */}
          <div className="bg-gradient-to-r from-[var(--color-coral)] to-[var(--color-terracotta)] p-4 text-white">
            <div className="flex items-center justify-between gap-3">
              {/* Month Selector */}
              <div className="flex-1 relative">
                <select
                  value={getMonth(displayMonth)}
                  onChange={(e) => handleMonthChange(Number(e.target.value))}
                  className="w-full bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-3 py-2 pr-8 text-white font-semibold focus:outline-none focus:ring-2 focus:ring-white/50 cursor-pointer appearance-none hover:bg-white/30 transition-colors"
                >
                  {getAvailableMonths().map((month) => (
                    <option key={month.value} value={month.value} style={{ color: 'var(--color-warm-brown)' }}>
                      {month.label}
                    </option>
                  ))}
                </select>
                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M6 9L1 4H11L6 9Z" fill="white"/>
                  </svg>
                </div>
              </div>

              {/* Year Selector */}
              <div className="flex-1 relative">
                <select
                  value={getYear(displayMonth)}
                  onChange={(e) => handleYearChange(Number(e.target.value))}
                  className="w-full bg-white/20 backdrop-blur-sm border border-white/30 rounded-lg px-3 py-2 pr-8 text-white font-semibold focus:outline-none focus:ring-2 focus:ring-white/50 cursor-pointer appearance-none hover:bg-white/30 transition-colors"
                >
                  {years.map((year) => (
                    <option key={year} value={year} style={{ color: 'var(--color-warm-brown)' }}>
                      {year}
                    </option>
                  ))}
                </select>
                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M6 9L1 4H11L6 9Z" fill="white"/>
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="p-4">
            {/* Week day headers */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {weekDays.map((day) => (
                <div
                  key={day}
                  className="text-center text-xs font-semibold text-[var(--color-warm-brown)] opacity-70 py-2"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar days - no scrolling needed, it's always 42 days (6 weeks) */}
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, idx) => {
                const isCurrentMonth = isSameMonth(day, displayMonth);
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                const dayStart = new Date(day);
                dayStart.setHours(0, 0, 0, 0);
                const maxDateStart = new Date(maxDate);
                maxDateStart.setHours(23, 59, 59, 999);
                const isDisabled = dayStart > maxDateStart || dayStart < new Date(1900, 0, 1);
                const isToday = isSameDay(day, new Date());

                return (
                  <button
                    key={`${format(day, "yyyy-MM-dd")}-${idx}`}
                    type="button"
                    onClick={() => !isDisabled && handleDateSelect(day)}
                    disabled={isDisabled}
                    className={`
                      aspect-square rounded-lg text-sm font-medium transition-all duration-200
                      flex items-center justify-center
                      ${!isCurrentMonth ? "text-gray-300" : ""}
                      ${isDisabled ? "opacity-30 cursor-not-allowed" : "hover:bg-[var(--color-peach)] hover:scale-110 cursor-pointer"}
                      ${isSelected ? "bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] text-white shadow-lg scale-110 font-bold" : ""}
                      ${isToday && !isSelected ? "ring-2 ring-[var(--color-coral)] ring-opacity-50 font-semibold" : ""}
                      ${isCurrentMonth && !isSelected && !isToday && !isDisabled ? "text-[var(--color-warm-brown)]" : ""}
                    `}
                  >
                    {format(day, "d")}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="px-4 py-3 bg-[var(--color-cream)] border-t border-[var(--color-peach)]">
            {selectedDate ? (
              <div className="text-xs text-[var(--color-warm-brown)] text-center font-medium">
                Selected: {format(selectedDate, "MMMM dd, yyyy")}
              </div>
            ) : (
              <div className="text-xs text-[var(--color-warm-brown)] opacity-50 text-center">
                Click a date to select
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

