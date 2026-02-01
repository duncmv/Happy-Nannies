"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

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

export default function ChildDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [child, setChild] = useState<Child | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.id) {
      fetchChild();
    }
  }, [params.id]);

  const fetchChild = async () => {
    try {
      const res = await fetch(`/api/children/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setChild(data.child);
      } else {
        router.push("/children");
      }
    } catch (error) {
      console.error("Error fetching child:", error);
      router.push("/children");
    } finally {
      setLoading(false);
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
          <p className="text-[var(--color-warm-brown)]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!child) {
    return (
      <div className="glass rounded-2xl p-12 text-center">
        <h3 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
          Child Not Found
        </h3>
        <button onClick={() => router.push("/children")} className="btn-primary mt-4">
          Back to Children
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button
            onClick={() => router.push("/children")}
            className="text-[var(--color-coral)] hover:underline mb-2 flex items-center gap-2"
          >
            ← Back to Children
          </button>
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)]">
            {child.name}
            {child.nickname && (
              <span className="text-2xl text-[var(--color-warm-brown)] opacity-70 ml-2">
                "{child.nickname}"
              </span>
            )}
          </h1>
          {child.dateOfBirth && (
            <p className="text-[var(--color-warm-brown)] opacity-70 mt-2">
              Age: {calculateAge(child.dateOfBirth)} years
              {child.gender && ` • ${child.gender}`}
            </p>
          )}
        </div>
        <button
          onClick={() => router.push(`/children?edit=${child.id}`)}
          className="btn-primary"
        >
          Edit Child
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Basic Information */}
        <div className="glass rounded-2xl p-6">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span>📋</span> Basic Information
          </h2>
          <div className="space-y-3">
            {child.gender && (
              <div className="flex justify-between">
                <span className="text-[var(--color-warm-brown)] opacity-70">Gender</span>
                <span className="text-[var(--color-warm-brown)] font-medium">{child.gender}</span>
              </div>
            )}
            {child.dateOfBirth && (
              <div className="flex justify-between">
                <span className="text-[var(--color-warm-brown)] opacity-70">Age</span>
                <span className="text-[var(--color-warm-brown)] font-medium">
                  {calculateAge(child.dateOfBirth)} years
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Medical Information */}
        <div className="glass rounded-2xl p-6">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span>🏥</span> Medical Information
          </h2>
          <div className="space-y-4">
            {child.allergies && (
              <div className="p-3 bg-[var(--color-terracotta)] bg-opacity-10 rounded-lg">
                <p className="text-sm font-medium text-[var(--color-terracotta)] mb-1">
                  ⚠️ Allergies
                </p>
                <p className="text-sm text-[var(--color-warm-brown)]">{child.allergies}</p>
              </div>
            )}
            {child.medicalConditions && (
              <div className="p-3 bg-[var(--color-blush)] rounded-lg">
                <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-1">
                  Medical Conditions
                </p>
                <p className="text-sm text-[var(--color-warm-brown)]">{child.medicalConditions}</p>
              </div>
            )}
            {!child.allergies && !child.medicalConditions && (
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No medical information provided</p>
            )}
          </div>
        </div>

        {/* Preferences */}
        <div className="glass rounded-2xl p-6">
          <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span>❤️</span> Preferences
          </h2>
          <div className="space-y-4">
            {child.favoriteFoods && (
              <div>
                <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-1">
                  Favorite Foods
                </p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{child.favoriteFoods}</p>
              </div>
            )}
            {child.leastFavoriteFoods && (
              <div>
                <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-1">
                  Least Favorite Foods
                </p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{child.leastFavoriteFoods}</p>
              </div>
            )}
            {child.favoriteActivities && (
              <div>
                <p className="text-sm font-medium text-[var(--color-warm-brown)] mb-1">
                  Favorite Activities/Games
                </p>
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">{child.favoriteActivities}</p>
              </div>
            )}
            {!child.favoriteFoods && !child.leastFavoriteFoods && !child.favoriteActivities && (
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">No preferences provided</p>
            )}
          </div>
        </div>

        {/* Additional Notes */}
        {child.notes && (
          <div className="glass rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
              <span>📝</span> Additional Notes
            </h2>
            <p className="text-sm text-[var(--color-warm-brown)] whitespace-pre-wrap">{child.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}

