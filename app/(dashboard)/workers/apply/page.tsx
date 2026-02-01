"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";

export default function WorkerApplyPage() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formData, setFormData] = useState({
    specialization: [] as string[],
    hourlyRate: 15000,
    experience: "",
    education: "",
    languages: [] as string[],
    about: "",
    serviceRadius: 10,
    // Verification fields
    nationalId: "",
    lcLetter: "",
    educationDetails: "",
    experienceLevel: "",
    familyMember1Phone: "",
    familyMember2Phone: "",
  });

  // File upload state
  const [nationalIdFile, setNationalIdFile] = useState<File | null>(null);
  const [lcLetterFile, setLcLetterFile] = useState<File | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  // Custom language state
  const [customLanguage, setCustomLanguage] = useState("");

  // Worker status state
  const [screeningStatus, setScreeningStatus] = useState<string>("PENDING");
  const [trainingStatus, setTrainingStatus] = useState<string>("NOT_STARTED");
  const [verified, setVerified] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>("");
  const [isEditing, setIsEditing] = useState<boolean>(false);

  const specializations = [
    { value: "childcare", label: "Childcare / Nanny", icon: "👶" },
    { value: "tutoring", label: "Tutoring / Teaching", icon: "📚" },
    { value: "cleaning", label: "Cleaning Services", icon: "✨" },
    { value: "adult_care", label: "Adult / Elderly Care", icon: "🤗" },
  ];

  const languageOptions = ["English", "Luganda", "Swahili", "French", "Other"];

  const handleLanguageToggle = (lang: string) => {
    if (lang === "Other") {
      // Toggle "Other" - if deselecting, also clear custom language
      setFormData(prev => {
        const isCurrentlySelected = prev.languages.includes("Other");
        if (isCurrentlySelected) {
          // Deselecting "Other" - remove it and any custom language
          setCustomLanguage(""); // Clear custom language when "Other" is deselected
          return {
            ...prev,
            languages: prev.languages.filter(l => l !== "Other" && l !== customLanguage),
          };
        } else {
          // Selecting "Other"
          return {
            ...prev,
            languages: [...prev.languages, "Other"],
          };
        }
      });
    } else {
      // Regular language toggle
      setFormData(prev => ({
        ...prev,
        languages: prev.languages.includes(lang)
          ? prev.languages.filter(l => l !== lang)
          : [...prev.languages, lang],
      }));
    }
  };

  const handleSpecializationToggle = (spec: string) => {
    setFormData(prev => ({
      ...prev,
      specialization: prev.specialization.includes(spec)
        ? prev.specialization.filter(s => s !== spec)
        : [...prev.specialization, spec],
    }));
  };

  // Load existing worker data on mount
  useEffect(() => {
    const loadWorkerData = async () => {
      try {
        const res = await fetch("/api/workers?verified=all");
        if (res.ok) {
          const data = await res.json();
          const worker = data.workers?.find((w: any) => w.userId === (session?.user as any)?.id);
          if (worker) {
            // Handle both comma-separated string and array formats for specialization
            const specializations = worker.specialization
              ? (Array.isArray(worker.specialization)
                ? worker.specialization
                : worker.specialization.split(",").filter((s: string) => s.trim()))
              : [];

            // Handle languages - check for custom languages not in the standard list
            let languages: string[] = [];
            let customLang = "";
            if (worker.languages) {
              const workerLanguages = Array.isArray(worker.languages)
                ? worker.languages
                : worker.languages.split(",").filter((l: string) => l.trim());

              // Separate standard languages from custom ones
              const standardLangs = workerLanguages.filter((lang: string) =>
                languageOptions.includes(lang)
              );
              const customLangs = workerLanguages.filter((lang: string) =>
                !languageOptions.includes(lang)
              );

              languages = standardLangs;
              if (customLangs.length > 0) {
                languages.push("Other");
                customLang = customLangs[0]; // Take the first custom language
              }
            }

            setFormData(prev => ({
              ...prev,
              specialization: specializations,
              languages: languages,
              hourlyRate: worker.hourlyRate || prev.hourlyRate,
              serviceRadius: worker.serviceRadius || prev.serviceRadius,
              // Store file URLs (these will be displayed as "already uploaded")
              nationalId: worker.nationalId || prev.nationalId,
              lcLetter: worker.lcLetterUrl || prev.lcLetter,
              educationDetails: worker.educationDetails || prev.educationDetails,
              experienceLevel: worker.experienceLevel || prev.experienceLevel,
              familyMember1Phone: worker.familyMember1Phone || prev.familyMember1Phone,
              familyMember2Phone: worker.familyMember2Phone || prev.familyMember2Phone,
            }));

            if (customLang) {
              setCustomLanguage(customLang);
            }

            // Set worker status for progress indicator
            // Explicitly check for the correct field names (camelCase from repository)
            setScreeningStatus(worker.screeningStatus || worker.screening_status || "PENDING");
            setTrainingStatus(worker.trainingStatus || worker.training_status || "NOT_STARTED");
            setVerified(worker.verified === true || worker.verified === "true" || String(worker.verified) === "true");
            setRejectionReason(worker.rejectionReason || worker.rejection_reason || "");
          }
        }
      } catch (error) {
        console.error("Error loading worker data:", error);
      }
    };

    if (session?.user) {
      loadWorkerData();
    }
  }, [session]);

  const handleFileUpload = async (file: File, type: 'nationalId' | 'lcLetter'): Promise<string | null> => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', type);
      formData.append('folder', 'worker-verification');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        return data.url;
      } else {
        throw new Error('File upload failed');
      }
    } catch (error) {
      console.error(`Error uploading ${type}:`, error);
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setUploadingFiles(true);

    try {
      // Upload files first
      let nationalIdUrl = formData.nationalId;
      let lcLetterUrl = formData.lcLetter;

      if (nationalIdFile) {
        const url = await handleFileUpload(nationalIdFile, 'nationalId');
        if (url) nationalIdUrl = url;
      }

      if (lcLetterFile) {
        const url = await handleFileUpload(lcLetterFile, 'lcLetter');
        if (url) lcLetterUrl = url;
      }

      setUploadingFiles(false);

      // Prepare languages array - replace "Other" with custom language if provided
      const languagesArray = formData.languages.includes("Other") && customLanguage.trim()
        ? [...formData.languages.filter(l => l !== "Other"), customLanguage.trim()]
        : formData.languages.filter(l => l !== "Other");

      // Convert specialization array to comma-separated string
      const payload = {
        ...formData,
        specialization: formData.specialization.join(","),
        languages: languagesArray,
        nationalId: nationalIdUrl,
        lcLetter: lcLetterUrl,
      };

      const res = await fetch("/api/workers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaved(true);
        setIsEditing(false); // Exit edit mode after successful save
        setTimeout(() => setSaved(false), 3000);
        // Clear file inputs after successful save
        setNationalIdFile(null);
        setLcLetterFile(null);

        // Reload worker data to get updated status
        const workerRes = await fetch("/api/workers?verified=all");
        if (workerRes.ok) {
          const workerData = await workerRes.json();
          const updatedWorker = workerData.workers?.find((w: any) => w.userId === (session?.user as any)?.id);
          if (updatedWorker) {
            setScreeningStatus(updatedWorker.screeningStatus || "PENDING");
            setTrainingStatus(updatedWorker.trainingStatus || "NOT_STARTED");
            setVerified(updatedWorker.verified || false);
            setRejectionReason(updatedWorker.rejectionReason || updatedWorker.rejection_reason || "");
          }
        }
      }
    } catch (error) {
      console.error("Error saving profile:", error);
    } finally {
      setLoading(false);
      setUploadingFiles(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-3xl mx-auto">
      {/* Header */}
      <div className="glass rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--color-coral)] to-[var(--color-terracotta)] rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/2"></div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
            Caregiver Profile 📝
          </h1>
          <p className="text-[var(--color-warm-brown)] opacity-70">
            Complete your profile to start receiving care opportunities
          </p>
        </div>
      </div>

      {/* Success message */}
      {saved && (
        <div className="bg-[var(--color-mint)] text-[var(--color-forest)] px-6 py-4 rounded-xl flex items-center gap-3 animate-slide-up">
          <span className="text-xl">✅</span>
          Profile saved successfully! Our team will review your application.
        </div>
      )}

      {/* Progress indicator */}
      <div className="card-warm p-6">
        <h3 className="font-bold text-[var(--color-warm-brown)] mb-4">Application Progress</h3>
        <div className="flex gap-2">
          {["Profile", "Screening", "Training", "Active"].map((step, idx) => {
            // Determine completion status for each step
            let isCompleted = false;
            
            if (idx === 0) {
              // Profile: completed if worker has submitted at least one specialization
              isCompleted = Array.isArray(formData.specialization) && formData.specialization.length > 0;
            } else if (idx === 1) {
              // Screening: completed ONLY when status is exactly "APPROVED"
              isCompleted = String(screeningStatus).toUpperCase() === "APPROVED";
            } else if (idx === 2) {
              // Training: completed ONLY when status is "COMPLETED" AND screening is approved
              const screeningApproved = String(screeningStatus).toUpperCase() === "APPROVED";
              const trainingDone = String(trainingStatus).toUpperCase() === "COMPLETED";
              isCompleted = screeningApproved && trainingDone;
            } else if (idx === 3) {
              // Active: completed ONLY when verified is true AND all previous steps are complete
              const screeningApproved = String(screeningStatus).toUpperCase() === "APPROVED";
              const trainingDone = String(trainingStatus).toUpperCase() === "COMPLETED";
              const isVerified = verified === true || verified === "true" || String(verified) === "true";
              isCompleted = screeningApproved && trainingDone && isVerified;
            }

            return (
              <div key={step} className="flex-1">
                <div className={`h-2 rounded-full ${isCompleted
                  ? "bg-[var(--color-coral)]"
                  : "bg-[var(--color-peach)]"
                  }`}></div>
                <p className={`text-xs mt-2 ${isCompleted
                  ? "text-[var(--color-coral)] font-medium"
                  : "text-[var(--color-warm-brown)] opacity-50"
                  }`}>
                  {step}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stage-specific content */}
      {(() => {
        const statusUpper = String(screeningStatus).toUpperCase();
        const trainingUpper = String(trainingStatus).toUpperCase();
        const isVerified = verified === true || verified === "true" || String(verified) === "true";
        const profileSubmitted = Array.isArray(formData.specialization) && formData.specialization.length > 0;

        // Active stage - Verified and completed
        if (isVerified && trainingUpper === "COMPLETED" && statusUpper === "APPROVED") {
          return (
            <div className="bg-gradient-to-br from-[var(--color-mint)] to-[var(--color-forest)] bg-opacity-20 rounded-2xl p-8 text-center">
              <div className="text-6xl mb-4">🎉</div>
              <h2 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-3">
                Congratulations! You're Active! 🎊
              </h2>
              <p className="text-[var(--color-warm-brown)] opacity-80 mb-4">
                Your application has been approved and you've completed training. You're now an active caregiver on Happy Nanny!
              </p>
              <p className="text-[var(--color-forest)] font-medium">
                You can now receive booking requests and start providing care services.
              </p>
            </div>
          );
        }

        // Training completed but not verified yet
        if (trainingUpper === "COMPLETED" && statusUpper === "APPROVED" && !isVerified) {
          return (
            <div className="bg-[var(--color-butter)] bg-opacity-50 rounded-2xl p-6">
              <h3 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                <span className="text-xl">⏳</span>
                Training Complete - Awaiting Verification
              </h3>
              <p className="text-[var(--color-warm-brown)] opacity-80">
                You've successfully completed the training program! Our team is now reviewing your completion and will verify your account shortly. You'll be notified once you're active.
              </p>
            </div>
          );
        }

        // Training in progress
        if (trainingUpper === "IN_PROGRESS" && statusUpper === "APPROVED") {
          return (
            <div className="bg-[var(--color-butter)] bg-opacity-50 rounded-2xl p-6">
              <h3 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                <span className="text-xl">📚</span>
                Training in Progress
              </h3>
              <p className="text-[var(--color-warm-brown)] opacity-80 mb-4">
                Great news! Your application has been approved. You're now in the training phase.
              </p>
              <div className="space-y-2 text-sm text-[var(--color-warm-brown)] opacity-70">
                <p>• Complete all training modules</p>
                <p>• Pass the assessment tests</p>
                <p>• Attend any required sessions</p>
                <p>• Once complete, you'll be verified and can start receiving bookings</p>
              </div>
            </div>
          );
        }

        // Screening approved - ready for training
        if (statusUpper === "APPROVED" && trainingUpper === "NOT_STARTED") {
          return (
            <div className="bg-[var(--color-butter)] bg-opacity-50 rounded-2xl p-6">
              <h3 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                <span className="text-xl">✅</span>
                Application Approved!
              </h3>
              <p className="text-[var(--color-warm-brown)] opacity-80 mb-4">
                Congratulations! Your application has been approved. You'll be contacted soon to begin the training program.
              </p>
              <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                Please wait for further instructions from our team regarding your training schedule.
              </p>
            </div>
          );
        }

        // Screening rejected
        if (statusUpper === "REJECTED") {
          return (
            <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-6">
              <h3 className="font-bold text-red-700 mb-3 flex items-center gap-2">
                <span className="text-xl">❌</span>
                Application Not Approved
              </h3>
              {rejectionReason && (
                <div className="bg-white rounded-lg p-4 mb-4 border border-red-200">
                  <p className="text-sm font-medium text-red-800 mb-2">Feedback from our team:</p>
                  <p className="text-red-700 whitespace-pre-wrap">{rejectionReason}</p>
                </div>
              )}
              <p className="text-red-700 opacity-80 mb-4">
                Unfortunately, your application was not approved at this time. Please review the feedback above and update your profile to address any concerns.
              </p>
              <p className="text-sm text-red-600 opacity-70">
                You can update your profile information below and resubmit for review.
              </p>
            </div>
          );
        }

        // Screening in progress or pending (after profile submission)
        if (profileSubmitted && (statusUpper === "PENDING" || statusUpper === "IN_PROGRESS")) {
          return (
            <div className="bg-[var(--color-butter)] bg-opacity-50 rounded-2xl p-6">
              <h3 className="font-bold text-[var(--color-warm-brown)] mb-3 flex items-center gap-2">
                <span className="text-xl">ℹ️</span>
                What happens next?
              </h3>
              <div className="space-y-3 text-[var(--color-warm-brown)] opacity-80">
                <div className="flex items-start gap-3">
                  <span className="font-bold text-[var(--color-coral)]">1.</span>
                  <p>Our team will review your application (1-2 business days)</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="font-bold text-[var(--color-coral)]">2.</span>
                  <p>You'll be invited for an in-person screening interview</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="font-bold text-[var(--color-coral)]">3.</span>
                  <p>Complete our professional training program</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="font-bold text-[var(--color-coral)]">4.</span>
                  <p>Receive your verification and start receiving bookings!</p>
                </div>
              </div>
            </div>
          );
        }

        return null;
      })()}

      {/* Profile View - Read-only or Edit mode */}
      {(() => {
        const profileSubmitted = Array.isArray(formData.specialization) && formData.specialization.length > 0;
        const shouldShowForm = !profileSubmitted || isEditing;

        if (!shouldShowForm) {
          // Read-only profile view
          return (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-[var(--color-warm-brown)]">Your Profile</h2>
                <button
                  onClick={() => setIsEditing(true)}
                  className="btn-primary"
                >
                  ✏️ Edit Profile
                </button>
              </div>

              {/* Services */}
              <div className="card-warm p-6">
                <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span className="text-xl">🎯</span>
                  Services Offered
                </h3>
                <div className="flex flex-wrap gap-2">
                  {formData.specialization.map((spec) => {
                    const specInfo = specializations.find(s => s.value === spec);
                    return specInfo ? (
                      <span key={spec} className="px-4 py-2 bg-[var(--color-peach)] rounded-lg text-[var(--color-warm-brown)] font-medium">
                        {specInfo.icon} {specInfo.label}
                      </span>
                    ) : null;
                  })}
                </div>
              </div>

              {/* Experience & Education */}
              <div className="card-warm p-6 space-y-4">
                <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span className="text-xl">🎓</span>
                  Experience & Education
                </h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">Years of Experience</p>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {formData.experience || "Not specified"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">Education Details</p>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {formData.educationDetails || "Not specified"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">Experience Level</p>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {formData.experienceLevel || "Not specified"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Languages */}
              <div className="card-warm p-6">
                <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span className="text-xl">🗣️</span>
                  Languages Spoken
                </h3>
                <div className="flex flex-wrap gap-2">
                  {formData.languages.filter(l => l !== "Other").map((lang) => (
                    <span key={lang} className="px-4 py-2 bg-[var(--color-peach)] rounded-lg text-[var(--color-warm-brown)] font-medium">
                      {lang}
                    </span>
                  ))}
                  {customLanguage && (
                    <span className="px-4 py-2 bg-[var(--color-peach)] rounded-lg text-[var(--color-warm-brown)] font-medium">
                      {customLanguage}
                    </span>
                  )}
                </div>
              </div>

              {/* About */}
              {formData.about && (
                <div className="card-warm p-6">
                  <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                    <span className="text-xl">📝</span>
                    About Me
                  </h3>
                  <p className="text-[var(--color-warm-brown)] whitespace-pre-wrap">{formData.about}</p>
                </div>
              )}

              {/* Verification Documents */}
              <div className="card-warm p-6 space-y-4">
                <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span className="text-xl">🔒</span>
                  Verification Documents
                </h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">National ID</p>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {formData.nationalId ? "✅ Uploaded" : "❌ Not uploaded"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">LC Letter</p>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {formData.lcLetter ? "✅ Uploaded" : "❌ Not uploaded"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">Family Member 1 Phone</p>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {formData.familyMember1Phone || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">Family Member 2 Phone</p>
                    <p className="font-medium text-[var(--color-warm-brown)]">
                      {formData.familyMember2Phone || "Not provided"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Service Radius */}
              <div className="card-warm p-6">
                <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
                  <span className="text-xl">📍</span>
                  Service Area
                </h3>
                <p className="text-[var(--color-warm-brown)]">
                  Service radius: <span className="font-medium">{formData.serviceRadius} km</span>
                </p>
              </div>
            </div>
          );
        }

        // Form view (editing or new profile)
        return (
          <div className="space-y-8">
            {profileSubmitted && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-[var(--color-warm-brown)] hover:bg-[var(--color-peach)] rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-8">
        {/* Specialization */}
        <div className="card-warm p-6">
          <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span className="text-xl">🎯</span>
            What services do you offer? (Select all that apply)
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {specializations.map((spec) => (
              <label
                key={spec.value}
                className={`cursor-pointer rounded-xl p-4 border-2 transition-all ${formData.specialization.includes(spec.value)
                  ? "border-[var(--color-coral)] bg-[var(--color-peach)]"
                  : "border-[var(--color-peach)] bg-white hover:border-[var(--color-coral)] hover:border-opacity-50"
                  }`}
              >
                <input
                  type="checkbox"
                  name="specialization"
                  value={spec.value}
                  checked={formData.specialization.includes(spec.value)}
                  onChange={() => handleSpecializationToggle(spec.value)}
                  className="sr-only"
                />
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{spec.icon}</span>
                  <span className="font-medium text-[var(--color-warm-brown)]">{spec.label}</span>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Experience & Education */}
        <div className="card-warm p-6 space-y-4">
          <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span className="text-xl">🎓</span>
            Experience & Education
          </h3>

          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              Years of Experience
            </label>
            <select
              value={formData.experience}
              onChange={(e) => setFormData(prev => ({ ...prev, experience: e.target.value }))}
              className="input-warm"
            >
              <option value="">Select experience</option>
              <option value="0-1">Less than 1 year</option>
              <option value="1-3">1-3 years</option>
              <option value="3-5">3-5 years</option>
              <option value="5+">5+ years</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              Highest Education Level
            </label>
            <select
              value={formData.education}
              onChange={(e) => setFormData(prev => ({ ...prev, education: e.target.value }))}
              className="input-warm"
            >
              <option value="">Select education</option>
              <option value="primary">Primary School</option>
              <option value="secondary">Secondary School</option>
              <option value="certificate">Certificate</option>
              <option value="diploma">Diploma</option>
              <option value="degree">University Degree</option>
              <option value="postgrad">Postgraduate</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              Education Details
            </label>
            <textarea
              value={formData.educationDetails}
              onChange={(e) => setFormData(prev => ({ ...prev, educationDetails: e.target.value }))}
              className="input-warm resize-none"
              rows={3}
              placeholder="School names, certificates, degrees earned, etc."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              Level of Experience with Children
            </label>
            <select
              value={formData.experienceLevel}
              onChange={(e) => setFormData(prev => ({ ...prev, experienceLevel: e.target.value }))}
              className="input-warm"
            >
              <option value="">Select level</option>
              <option value="beginner">Beginner (just starting)</option>
              <option value="some">Some experience (1-2 years)</option>
              <option value="experienced">Experienced (3-5 years)</option>
              <option value="very-experienced">Very Experienced (5+ years)</option>
            </select>
          </div>
        </div>

        {/* Verification & Security */}
        <div className="card-warm p-6 space-y-4">
          <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span className="text-xl">🔒</span>
            Verification & Security Information
          </h3>
          <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-4">
            This information is required for security and verification purposes. All information is kept confidential.
          </p>

          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              National ID Document *
            </label>
            <div className="space-y-2">
              <input
                type="file"
                required={!formData.nationalId}
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setNationalIdFile(file);
                }}
                className="input-warm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[var(--color-coral)] file:text-white hover:file:bg-[var(--color-terracotta)]"
              />
              {nationalIdFile && (
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                  Selected: {nationalIdFile.name} ({(nationalIdFile.size / 1024).toFixed(2)} KB)
                </p>
              )}
              {formData.nationalId && !nationalIdFile && (
                <p className="text-sm text-[var(--color-mint)] opacity-70">
                  ✓ Document already uploaded
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
              LC Letter (Local Council Letter)
            </label>
            <div className="space-y-2">
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setLcLetterFile(file);
                }}
                className="input-warm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[var(--color-coral)] file:text-white hover:file:bg-[var(--color-terracotta)]"
              />
              {lcLetterFile && (
                <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                  Selected: {lcLetterFile.name} ({(lcLetterFile.size / 1024).toFixed(2)} KB)
                </p>
              )}
              {formData.lcLetter && !lcLetterFile && (
                <p className="text-sm text-[var(--color-mint)] opacity-70">
                  ✓ Document already uploaded
                </p>
              )}
            </div>
            <p className="text-xs text-[var(--color-warm-brown)] opacity-60 mt-1">
              Upload a scanned copy or photo of your LC letter (PDF or image)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                Family Member 1 Phone *
              </label>
              <input
                type="tel"
                required
                value={formData.familyMember1Phone}
                onChange={(e) => setFormData(prev => ({ ...prev, familyMember1Phone: e.target.value }))}
                className="input-warm"
                placeholder="+256 700 123 456"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                Family Member 2 Phone *
              </label>
              <input
                type="tel"
                required
                value={formData.familyMember2Phone}
                onChange={(e) => setFormData(prev => ({ ...prev, familyMember2Phone: e.target.value }))}
                className="input-warm"
                placeholder="+256 700 123 456"
              />
            </div>
          </div>
        </div>

        {/* Languages */}
        <div className="card-warm p-6">
          <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span className="text-xl">🗣️</span>
            Languages Spoken
          </h3>
          <div className="flex flex-wrap gap-3 mb-4">
            {languageOptions.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => handleLanguageToggle(lang)}
                className={`px-4 py-2 rounded-full font-medium transition-all ${formData.languages.includes(lang)
                  ? "bg-[var(--color-coral)] text-white"
                  : "bg-white border-2 border-[var(--color-peach)] text-[var(--color-warm-brown)] hover:border-[var(--color-coral)]"
                  }`}
              >
                {lang}
              </button>
            ))}
          </div>
          {formData.languages.includes("Other") && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                Please specify the other language:
              </label>
              <input
                type="text"
                value={customLanguage}
                onChange={(e) => setCustomLanguage(e.target.value)}
                placeholder="Enter language name"
                className="input-warm"
              />
            </div>
          )}
        </div>

        {/* Service radius */}
        <div className="card-warm p-6">
          <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span className="text-xl">📍</span>
            Service Area
          </h3>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min="5"
              max="50"
              step="5"
              value={formData.serviceRadius}
              onChange={(e) => setFormData(prev => ({ ...prev, serviceRadius: Number(e.target.value) }))}
              className="flex-1 accent-[var(--color-coral)]"
            />
            <span className="text-xl font-bold text-[var(--color-coral)] w-24 text-right">
              {formData.serviceRadius} km
            </span>
          </div>
          <p className="text-xs text-[var(--color-warm-brown)] opacity-60 mt-2">
            How far are you willing to travel for work?
          </p>
        </div>

        {/* About */}
        <div className="card-warm p-6">
          <h3 className="font-bold text-[var(--color-warm-brown)] mb-4 flex items-center gap-2">
            <span className="text-xl">✍️</span>
            About You
          </h3>
          <textarea
            value={formData.about}
            onChange={(e) => setFormData(prev => ({ ...prev, about: e.target.value }))}
            placeholder="Tell families about yourself, your experience, and why you love caregiving..."
            rows={4}
            className="input-warm resize-none"
          />
        </div>

        {/* Submit */}
        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading || uploadingFiles}
            className="btn-primary flex-1 disabled:opacity-50"
          >
            {uploadingFiles ? "Uploading files..." : loading ? "Saving..." : "Save Profile & Apply"}
          </button>
        </div>
      </form>
    </div>
        );
      })()}
    </div>
  );
}