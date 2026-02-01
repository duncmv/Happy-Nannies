"use client";

import React, { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";

interface Location {
    id: string;
    name: string;
    address?: string; // Combined address string stored in database
    streetName?: string; // Street name (auto-filled from map)
    buildingName?: string; // Building name (optional)
    floorNumber?: string; // Floor number (optional)
    additionalInfo?: string; // Additional information (optional)
    latitude?: number;
    longitude?: number;
    city?: string; // Deprecated - kept for backwards compatibility
    district?: string; // Deprecated - kept for backwards compatibility
    is_primary?: boolean;
}

export default function ProfilePage() {
    const { data: session } = useSession();
    const role = (session?.user as any)?.role;
    const userId = (session?.user as any)?.id;

    const [locations, setLocations] = useState<Location[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingLocation, setEditingLocation] = useState<Location | null>(null);

    // Form state
    const [locationName, setLocationName] = useState("");
    const [streetName, setStreetName] = useState("");
    const [buildingName, setBuildingName] = useState("");
    const [floorNumber, setFloorNumber] = useState("");
    const [additionalInfo, setAdditionalInfo] = useState("");
    const [latitude, setLatitude] = useState<number | undefined>();
    const [longitude, setLongitude] = useState<number | undefined>();
    const [isPrimary, setIsPrimary] = useState(false);

    // Map state
    const mapRef = useRef<HTMLDivElement>(null);
    const mapElementRef = useRef<any>(null);
    const placePickerRef = useRef<any>(null);
    const markerRef = useRef<any>(null);
    const apiLoaderRef = useRef<any>(null);
    const [mapLoaded, setMapLoaded] = useState(false);
    const [apiReady, setApiReady] = useState(false);
    const [mapError, setMapError] = useState<string | null>(null);
    const [canRetry, setCanRetry] = useState(false);
    const mapLoadingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const updateTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const geocoderRef = useRef<any>(null);

    // Reviews state
    const [reviews, setReviews] = useState<any[]>([]);
    const [reviewsLoading, setReviewsLoading] = useState(true);
    const [averageRating, setAverageRating] = useState<number>(0);

    useEffect(() => {
        fetchLocations();
        fetchReviews();
    }, [userId]);

    const fetchReviews = async () => {
        try {
            const res = await fetch(`/api/reviews?revieweeId=${userId}`);
            if (res.ok) {
                const data = await res.json();
                setReviews(data.reviews || []);
                // Calculate average rating
                if (data.reviews && data.reviews.length > 0) {
                    const sum = data.reviews.reduce((acc: number, r: any) => acc + r.rating, 0);
                    setAverageRating(sum / data.reviews.length);
                }
            }
        } catch (error) {
            console.error("Error fetching reviews:", error);
        } finally {
            setReviewsLoading(false);
        }
    };

    // Handle retry event
    useEffect(() => {
        const handleRetry = () => {
            if (showAddModal) {
                // Re-run the loading logic
                const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
                if (apiKey && mapRef.current) {
                    const loader = mapRef.current.querySelector('gmpx-api-loader');
                    if (loader) {
                        loader.setAttribute('key', apiKey);
                        // Wait a bit then check for API
                        setTimeout(() => {
                            if ((window as any).google && (window as any).google.maps) {
                                setApiReady(true);
                                setTimeout(() => {
                                    initializeMap();
                                }, 200);
                            }
                        }, 500);
                    }
                }
            }
        };
        
        window.addEventListener('retry-map-load', handleRetry);
        return () => {
            window.removeEventListener('retry-map-load', handleRetry);
        };
    }, [showAddModal]);

    // Load Google Maps Extended Component Library
    useEffect(() => {
        if (showAddModal) {
            const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

            if (!apiKey) {
                setMapError("Google Maps API key not configured. Please set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env");
                return;
            }

            // Reset states
            setApiReady(false);
            setMapLoaded(false);
            setMapError(null);
            setCanRetry(false);
            
            // Clear any existing timeout
            if (mapLoadingTimeoutRef.current) {
                clearTimeout(mapLoadingTimeoutRef.current);
                mapLoadingTimeoutRef.current = null;
            }

            // Load Extended Component Library if not already loaded
            const loadExtendedLibrary = async () => {
                try {
                    // Load the module script if not already loaded
                    if (!document.querySelector('script[src*="@googlemaps/extended-component-library"]')) {
                        const script = document.createElement('script');
                        script.type = 'module';
                        script.src = 'https://ajax.googleapis.com/ajax/libs/@googlemaps/extended-component-library/0.6.11/index.min.js';
                        script.onerror = () => {
                            setMapError("Failed to load Google Maps Extended Component Library.");
                        };
                        document.head.appendChild(script);
                    }

                    // Wait for API loader and map elements to be defined
                    if ((window as any).customElements) {
                        await (window as any).customElements.whenDefined('gmpx-api-loader');
                        await (window as any).customElements.whenDefined('gmp-map');
                        
                        // Wait for elements to be in the DOM
                        const waitForElements = () => {
                            const loader = mapRef.current?.querySelector('gmpx-api-loader');
                            if (loader) {
                                apiLoaderRef.current = loader;
                                
                                // Ensure API key is set
                                if (!loader.getAttribute('key') && apiKey) {
                                    loader.setAttribute('key', apiKey);
                                }
                                
                                // Single attempt to load - check periodically
                                let checkCount = 0;
                                const maxChecks = 50; // 5 seconds (100ms * 50)
                                
                                const checkApiReady = () => {
                                    checkCount++;
                                    
                                    const currentLoader = apiLoaderRef.current || mapRef.current?.querySelector('gmpx-api-loader');
                                    
                                    // Check if API is ready
                                    if ((window as any).google && (window as any).google.maps) {
                                        // Clear timeout if set
                                        if (mapLoadingTimeoutRef.current) {
                                            clearTimeout(mapLoadingTimeoutRef.current);
                                            mapLoadingTimeoutRef.current = null;
                                        }
                                        setApiReady(true);
                                        setTimeout(() => {
                                            initializeMap();
                                        }, 200);
                                        return;
                                    }
                                    
                                    // Check loader status
                                    if (currentLoader) {
                                        const loading = currentLoader.loading;
                                        
                                        if (loading === 'done') {
                                            // API loader says done, wait for google.maps
                                            if ((window as any).google && (window as any).google.maps) {
                                                if (mapLoadingTimeoutRef.current) {
                                                    clearTimeout(mapLoadingTimeoutRef.current);
                                                    mapLoadingTimeoutRef.current = null;
                                                }
                                                setApiReady(true);
                                                setTimeout(() => {
                                                    initializeMap();
                                                }, 200);
                                                return;
                                            }
                                        } else if (loading === 'failed') {
                                            if (mapLoadingTimeoutRef.current) {
                                                clearTimeout(mapLoadingTimeoutRef.current);
                                                mapLoadingTimeoutRef.current = null;
                                            }
                                            setMapError("Failed to load Google Maps API. Please check your API key and console for errors.");
                                            setCanRetry(true);
                                            return;
                                        }
                                    }
                                    
                                    // Continue checking if we haven't exceeded max checks
                                    if (checkCount < maxChecks) {
                                        setTimeout(checkApiReady, 100);
                                    } else {
                                        // Timeout reached - stop checking and show retry option
                                        if (mapLoadingTimeoutRef.current) {
                                            clearTimeout(mapLoadingTimeoutRef.current);
                                            mapLoadingTimeoutRef.current = null;
                                        }
                                        setMapError("Map loading is taking longer than expected. You can try again manually.");
                                        setCanRetry(true);
                                    }
                                };
                                
                                // Set a 10-second timeout
                                const timeout = setTimeout(() => {
                                    if (!apiReady && !mapError) {
                                        setMapError("Map loading timeout. You can try again manually.");
                                        setCanRetry(true);
                                    }
                                }, 10000);
                                mapLoadingTimeoutRef.current = timeout;
                                
                                // Start checking after a short delay
                                setTimeout(checkApiReady, 300);
                            } else {
                                setTimeout(waitForElements, 100);
                            }
                        };
                        
                        // Wait a bit for elements to render in DOM
                        setTimeout(waitForElements, 100);
                    }
                } catch (error) {
                    console.error("Error loading Extended Component Library:", error);
                    setMapError("Failed to initialize Google Maps. Please check the console for details.");
                }
            };

            loadExtendedLibrary();
        } else {
            // Reset when modal closes
            setApiReady(false);
            setMapLoaded(false);
            setMapError(null);
        }
    }, [showAddModal]);

    // Update map center when coordinates change (e.g., when editing)
    useEffect(() => {
        if (mapLoaded && mapElementRef.current && latitude && longitude) {
            const lat = typeof latitude === 'number' ? latitude : parseFloat(String(latitude));
            const lng = typeof longitude === 'number' ? longitude : parseFloat(String(longitude));
            
            if (!isNaN(lat) && !isNaN(lng)) {
                const mapElement = mapElementRef.current;
                // Set center as LatLng object with numeric values
                mapElement.center = { lat, lng };
                mapElement.zoom = 16;
                
                const map = mapElement.innerMap;
                if (map) {
                    map.setCenter({ lat, lng });
                    map.setZoom(16);
                    updateLocationFromCoordinates(lat, lng);
                }
            }
        }
    }, [latitude, longitude, mapLoaded]);

    const initializeMap = async () => {
        if (!mapRef.current) return;

        try {
            // Wait for gmp-map to be defined (matching reference code)
            await (window as any).customElements.whenDefined('gmp-map');

            const mapElement = mapRef.current.querySelector('gmp-map') as any;
            const placePicker = mapRef.current.querySelector('gmpx-place-picker') as any;
            const marker = mapRef.current.querySelector('gmp-advanced-marker') as any;

            if (!mapElement) {
                console.error("gmp-map element not found");
                setMapError("Map element not found. Please try refreshing the page.");
                return;
            }

            mapElementRef.current = mapElement;
            if (placePicker) placePickerRef.current = placePicker;
            if (marker) markerRef.current = marker;

            // Wait for innerMap to be available (API needs to finish loading)
            let map = mapElement.innerMap;
            let retries = 0;
            const maxRetries = 30; // 3 seconds total (100ms * 30)
            
            while (!map && retries < maxRetries) {
                await new Promise(resolve => setTimeout(resolve, 100));
                map = mapElement.innerMap;
                retries++;
            }
            
            if (!map) {
                console.error("Map innerMap is still null after waiting");
                setMapError("Map failed to initialize. Please check your API key and network connection.");
                return;
            }

            // Configure map options (matching reference code)
            if (map && typeof map.setOptions === 'function') {
                map.setOptions({
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true,
                });
            }

            // Initialize geocoder for reverse geocoding
            if ((window as any).google && (window as any).google.maps && (window as any).google.maps.Geocoder) {
                geocoderRef.current = new (window as any).google.maps.Geocoder();
            }

            // Set initial center (must be LatLng object with numeric values)
            if (latitude && longitude) {
                const lat = typeof latitude === 'number' ? latitude : parseFloat(String(latitude));
                const lng = typeof longitude === 'number' ? longitude : parseFloat(String(longitude));
                if (!isNaN(lat) && !isNaN(lng)) {
                    mapElement.center = { lat, lng };
                    mapElement.zoom = 16;
                } else {
                    // Fallback to Kampala if invalid coordinates
                    mapElement.center = { lat: 0.3476, lng: 32.5825 };
                    mapElement.zoom = 13;
                }
            } else {
                // Kampala coordinates as LatLng object
                mapElement.center = { lat: 0.3476, lng: 32.5825 };
                mapElement.zoom = 13;
            }

            // Handle place picker selection (matching reference code pattern)
            if (placePicker) {
                placePicker.addEventListener('gmpx-placechange', () => {
                const place = placePicker.value;

                if (!place.location) {
                    window.alert(
                        "No details available for input: '" + place.name + "'"
                    );
                    marker.position = null;
                    return;
                }

                // Extract and validate lat/lng values
                let lat: number;
                let lng: number;

                if (typeof place.location.lat === 'function') {
                    lat = place.location.lat();
                    lng = place.location.lng();
                } else {
                    lat = typeof place.location.lat === 'number' 
                        ? place.location.lat 
                        : parseFloat(String(place.location.lat));
                    lng = typeof place.location.lng === 'number' 
                        ? place.location.lng 
                        : parseFloat(String(place.location.lng));
                }

                // Validate coordinates are numbers
                if (isNaN(lat) || isNaN(lng)) {
                    console.error("Invalid coordinates from place picker:", place.location);
                    return;
                }

                // Create valid LatLng object
                const validLocation = { lat, lng };

                // Center map on selected place (matching reference code)
                if (place.viewport) {
                    map.fitBounds(place.viewport);
                } else {
                    mapElement.center = validLocation;
                    mapElement.zoom = 17;
                }

                // Update marker position with validated location
                marker.position = validLocation;

                // Update coordinates which will trigger reverse geocoding
                updateLocationFromCoordinates(lat, lng);
            });
            }

            // Listen to map center changes (when user drags/zooms) - wait for map to be ready
            if (map && typeof map.addListener === 'function') {
                map.addListener('idle', () => {
                if (updateTimeoutRef.current) clearTimeout(updateTimeoutRef.current);
                updateTimeoutRef.current = setTimeout(() => {
                    const center = map.getCenter();
                    if (center) {
                        const lat = center.lat();
                        const lng = center.lng();
                        updateLocationFromCoordinates(lat, lng);
                    }
                }, 300); // Wait 300ms after map stops moving
                });
            }

            // Initialize with current coordinates if available
            if (latitude && longitude) {
                updateLocationFromCoordinates(latitude, longitude);
            }

            setMapLoaded(true);
            setMapError(null);
        } catch (error) {
            console.error("Map initialization error:", error);
            setMapError("Failed to initialize map: " + ((error as Error).message || "Unknown error"));
        }
    };

    const updateLocationFromCoordinates = async (lat: number, lng: number) => {
        setLatitude(lat);
        setLongitude(lng);

        if (!geocoderRef.current) return;

        try {
            const results = await new Promise<any[]>((resolve, reject) => {
                geocoderRef.current!.geocode(
                    { location: { lat, lng } },
                    (results: any[] | null, status: string) => {
                        if (status === 'OK' && results) {
                            resolve(results);
                        } else {
                            reject(new Error(`Geocoding failed: ${status}`));
                        }
                    }
                );
            });

            if (results && results[0]) {
                const result = results[0];
                const components = result.address_components || [];

                // Extract street name from address components
                let streetNumber = '';
                let route = '';

                components.forEach((component: any) => {
                    const types = component.types || [];

                    if (types.includes('street_number')) {
                        streetNumber = component.long_name;
                    }
                    if (types.includes('route')) {
                        route = component.long_name;
                    }
                });

                // Set street name (number + route) - always update when map moves
                const street = [streetNumber, route].filter(Boolean).join(' ') ||
                    (result.formatted_address ? result.formatted_address.split(',')[0] : '');
                if (street) {
                    setStreetName(street);
                }
            }
        } catch (error) {
            console.error("Reverse geocoding error:", error);
        }
    };

    const fetchLocations = async () => {
        try {
            const res = await fetch("/api/profile/locations");
            if (res.ok) {
                const data = await res.json();
                // Normalize is_primary to boolean for consistency
                const normalizedLocations = (data.locations || []).map((loc: any) => ({
                    ...loc,
                    is_primary: loc.is_primary === true || loc.is_primary === 'true' || String(loc.is_primary) === 'true' || loc.is_primary === 1
                }));
                setLocations(normalizedLocations);
            }
        } catch (error) {
            console.error("Error fetching locations:", error);
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setLocationName("");
        setStreetName("");
        setBuildingName("");
        setFloorNumber("");
        setAdditionalInfo("");
        setLatitude(undefined);
        setLongitude(undefined);
        setIsPrimary(false);
        setEditingLocation(null);
        setMapLoaded(false);
        setApiReady(false);
        setMapError(null);
        mapElementRef.current = null;
        markerRef.current = null;
        placePickerRef.current = null;
        geocoderRef.current = null;
        if (updateTimeoutRef.current) {
            clearTimeout(updateTimeoutRef.current);
            updateTimeoutRef.current = null;
        }
    };

    const openAddModal = () => {
        resetForm();
        setIsPrimary(locations.length === 0); // Auto-set as primary if no locations
        setShowAddModal(true);
    };

    const openEditModal = (location: Location) => {
        setEditingLocation(location);
        setLocationName(location.name);
        // Parse address into fields - for existing locations, try to extract
        const addr = location.address || "";
        setStreetName(addr);
        setBuildingName("");
        setFloorNumber("");
        setAdditionalInfo("");
        setLatitude(location.latitude);
        setLongitude(location.longitude);
        setIsPrimary(location.is_primary || false);
        // Don't reset mapLoaded - let useEffect handle updating the map with new coordinates
        setShowAddModal(true);
    };


    const handleSave = async () => {
        if (!locationName.trim()) {
            alert("Please enter a location name");
            return;
        }

        if (!latitude || !longitude) {
            alert("Please select a location on the map");
            return;
        }

        setSaving(true);
        try {
            const url = editingLocation
                ? `/api/profile/locations/${editingLocation.id}`
                : "/api/profile/locations";

            const method = editingLocation ? "PATCH" : "POST";

            // Combine all address fields into a single address string
            const addressParts = [
                streetName,
                buildingName ? `Building: ${buildingName}` : '',
                floorNumber ? `Floor: ${floorNumber}` : '',
                additionalInfo
            ].filter(Boolean);
            const fullAddress = addressParts.join(', ') || streetName || undefined;

            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: locationName,
                    address: fullAddress,
                    city: undefined, // Not using city/district anymore
                    district: undefined,
                    latitude,
                    longitude,
                    is_primary: isPrimary,
                }),
            });

            if (res.ok) {
                await fetchLocations();
                setShowAddModal(false);
                resetForm();
            } else {
                const data = await res.json();
                alert(data.error || "Failed to save location");
            }
        } catch (error) {
            console.error("Error saving location:", error);
            alert("Failed to save location");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (locationId: string) => {
        if (!confirm("Are you sure you want to delete this location?")) return;

        try {
            const res = await fetch(`/api/profile/locations/${locationId}`, {
                method: "DELETE",
            });

            if (res.ok) {
                await fetchLocations();
            } else {
                alert("Failed to delete location");
            }
        } catch (error) {
            console.error("Error deleting location:", error);
            alert("Failed to delete location");
        }
    };

    const handleSetPrimary = async (locationId: string) => {
        try {
            const res = await fetch(`/api/profile/locations/${locationId}/primary`, {
                method: "POST",
            });

            if (res.ok) {
                await fetchLocations();
            } else {
                alert("Failed to set primary location");
            }
        } catch (error) {
            console.error("Error setting primary location:", error);
            alert("Failed to set primary location");
        }
    };

    // Find primary location (already normalized to boolean in fetchLocations)
    const primaryLocation = locations.find(l => l.is_primary === true);
    const secondaryLocations = locations.filter(l => l.is_primary !== true);

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div className="glass rounded-3xl p-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-[var(--color-lavender)] to-[var(--color-blush)] rounded-full blur-3xl opacity-20 -translate-y-1/2 translate-x-1/2"></div>
                <div className="relative z-10">
                    <h1 className="text-3xl font-bold text-[var(--color-warm-brown)] mb-2">
                        My Profile 👤
                    </h1>
                    <p className="text-[var(--color-warm-brown)] opacity-70">
                        Manage your locations for location-based matching
                    </p>
                </div>
            </div>

            {/* Primary Location Section */}
            <div className="card-warm p-6">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-1">
                            Primary Location
                        </h2>
                        <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                            Your main location used for worker matching
                        </p>
                    </div>
                    <button
                        onClick={openAddModal}
                        className="btn-primary"
                    >
                        {primaryLocation ? "Change Primary" : "Set Primary"}
                    </button>
                </div>

                {loading ? (
                    <div className="text-center py-8">
                        <div className="animate-pulse">Loading...</div>
                    </div>
                ) : primaryLocation ? (
                    <div className="bg-gradient-to-r from-[var(--color-mint)] to-[var(--color-sage)] rounded-xl p-6">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-2xl">📍</span>
                                    <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
                                        {primaryLocation.name}
                                    </h3>
                                    <span className="bg-[var(--color-forest)] text-white text-xs px-2 py-1 rounded-full">
                                        Primary
                                    </span>
                                </div>
                                {primaryLocation.address && (
                                    <p className="text-[var(--color-warm-brown)] opacity-80 mb-1">
                                        {primaryLocation.address}
                                    </p>
                                )}
                                {(primaryLocation.city || primaryLocation.district) && (
                                    <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                                        {[primaryLocation.district, primaryLocation.city].filter(Boolean).join(", ")}
                                    </p>
                                )}
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => openEditModal(primaryLocation)}
                                    className="px-3 py-1 bg-white/50 hover:bg-white/80 text-[var(--color-warm-brown)] rounded-lg text-sm font-medium transition-colors"
                                >
                                    Edit
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-[var(--color-cream)] rounded-xl p-8 text-center border-2 border-dashed border-[var(--color-peach)]">
                        <span className="text-4xl mb-3 block">📍</span>
                        <p className="text-[var(--color-warm-brown)] opacity-70 mb-4">
                            No primary location set. Set one to get better worker matches!
                        </p>
                        <button onClick={openAddModal} className="btn-primary">
                            Set Primary Location
                        </button>
                    </div>
                )}
            </div>

            {/* Secondary Locations (Clients only) */}
            {role === "PARENT" && (
                <div className="card-warm p-6">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-[var(--color-warm-brown)] mb-1">
                                Saved Locations
                            </h2>
                            <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                                Add secondary locations for quick booking
                            </p>
                        </div>
                        <button
                            onClick={openAddModal}
                            className="btn-primary"
                        >
                            + Add Location
                        </button>
                    </div>

                    {secondaryLocations.length > 0 ? (
                        <div className="grid sm:grid-cols-2 gap-4">
                            {secondaryLocations.map((location) => (
                                <div
                                    key={location.id}
                                    className="bg-[var(--color-cream)] rounded-xl p-4 border-2 border-[var(--color-peach)]"
                                >
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="flex-1">
                                            <h3 className="font-bold text-[var(--color-warm-brown)] mb-1">
                                                {location.name}
                                            </h3>
                                            {location.address && (
                                                <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">
                                                    {location.address}
                                                </p>
                                            )}
                                            {(location.city || location.district) && (
                                                <p className="text-xs text-[var(--color-warm-brown)] opacity-60">
                                                    {[location.district, location.city].filter(Boolean).join(", ")}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex gap-2 mt-3">
                                        <button
                                            onClick={() => handleSetPrimary(location.id)}
                                            className="flex-1 px-3 py-2 bg-[var(--color-peach)] hover:bg-[var(--color-coral)] text-[var(--color-warm-brown)] hover:text-white rounded-lg text-xs font-medium transition-colors"
                                        >
                                            Set Primary
                                        </button>
                                        <button
                                            onClick={() => openEditModal(location)}
                                            className="px-3 py-2 bg-[var(--color-butter)] hover:bg-[var(--color-warm-brown)] hover:text-white text-[var(--color-warm-brown)] rounded-lg text-xs font-medium transition-colors"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() => handleDelete(location.id)}
                                            disabled={location.id === 'primary_from_user' || location.id === 'worker_primary'}
                                            className="px-3 py-2 bg-[var(--color-blush)] hover:bg-[var(--color-terracotta)] text-[var(--color-terracotta)] hover:text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-[var(--color-cream)] rounded-xl p-8 text-center border-2 border-dashed border-[var(--color-peach)]">
                            <span className="text-4xl mb-3 block">🏠</span>
                            <p className="text-[var(--color-warm-brown)] opacity-70 mb-4">
                                No saved locations yet. Add locations to make booking faster!
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* Reviews Section */}
            <div className="card-warm p-6">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-[var(--color-warm-brown)] flex items-center gap-2">
                            <span>⭐</span> Reviews & Ratings
                        </h2>
                        {averageRating > 0 && (
                            <div className="flex items-center gap-2 mt-2">
                                <span className="text-3xl font-bold text-[var(--color-coral)]">
                                    {averageRating.toFixed(1)}
                                </span>
                                <div className="flex gap-1">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <span
                                            key={star}
                                            className={`text-xl ${star <= Math.round(averageRating)
                                                ? "text-[var(--color-butter)]"
                                                : "text-gray-300"
                                                }`}
                                        >
                                            ⭐
                                        </span>
                                    ))}
                                </div>
                                <span className="text-sm text-[var(--color-warm-brown)] opacity-70">
                                    ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {reviewsLoading ? (
                    <div className="text-center py-8">
                        <div className="animate-pulse text-[var(--color-warm-brown)]">Loading reviews...</div>
                    </div>
                ) : reviews.length === 0 ? (
                    <div className="bg-[var(--color-cream)] rounded-xl p-8 text-center border-2 border-dashed border-[var(--color-peach)]">
                        <div className="w-16 h-16 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-3xl mx-auto mb-4">
                            ⭐
                        </div>
                        <h3 className="text-lg font-bold text-[var(--color-warm-brown)] mb-2">
                            No Reviews Yet
                        </h3>
                        <p className="text-sm text-[var(--color-warm-brown)] opacity-70">
                            {role === "WORKER"
                                ? "You'll receive reviews from clients after completed bookings."
                                : "Your reviews will appear here after workers complete your bookings."}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {reviews.map((review) => (
                            <div
                                key={review.id}
                                className="bg-white rounded-xl p-4 border border-[var(--color-peach)]"
                            >
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-10 h-10 bg-[var(--color-peach)] rounded-full flex items-center justify-center text-lg">
                                            {review.reviewer_role === "PARENT" ? "👨‍👩‍👧" : "👩‍💼"}
                                        </div>
                                        <div>
                                            <p className="font-medium text-[var(--color-warm-brown)]">
                                                {review.reviewer_role === "PARENT" ? "Client" : "Worker"} Review
                                            </p>
                                            <p className="text-xs text-[var(--color-warm-brown)] opacity-70">
                                                {new Date(review.created_at).toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <span
                                                key={star}
                                                className={`text-lg ${star <= review.rating
                                                    ? "text-[var(--color-butter)]"
                                                    : "text-gray-300"
                                                    }`}
                                            >
                                                ⭐
                                            </span>
                                        ))}
                                    </div>
                                </div>
                                {review.comment && (
                                    <p className="text-sm text-[var(--color-warm-brown)] mt-2">
                                        {review.comment}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Add/Edit Location Modal */}
            {showAddModal && (
                <>
                    <style jsx global>{`
            gmpx-place-picker {
              width: 256px;
              --gmpx-color-surface: white;
              --gmpx-color-on-surface: #5d4e37;
              --gmpx-color-outline: #f9d7c2;
              --gmpx-color-primary: #f06449;
            }
            gmpx-place-picker::part(input) {
              border: 2px solid var(--color-peach);
              border-radius: 8px;
              padding: 8px 12px;
              font-size: 14px;
            }
          `}</style>
                    <div className="fixed inset-x-0 top-[73px] bottom-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in lg:left-72">
                        <div className="glass-strong rounded-3xl p-6 max-w-2xl w-full shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto scrollbar-hide">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-xl font-bold text-[var(--color-warm-brown)]">
                                    {editingLocation ? "Edit Location" : "Add Location"}
                                </h3>
                                <button
                                    onClick={() => {
                                        setShowAddModal(false);
                                        resetForm();
                                    }}
                                    className="w-8 h-8 rounded-full bg-[var(--color-peach)] flex items-center justify-center hover:bg-[var(--color-coral)] hover:text-white transition-colors"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="space-y-4">
                                {/* Show existing primary location if it exists */}
                                {primaryLocation && !editingLocation && (
                                    <div className="bg-[var(--color-cream)] rounded-xl p-4 border-2 border-[var(--color-peach)]">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="text-xs bg-[var(--color-forest)] text-white px-2 py-1 rounded-full font-medium">
                                                Current Primary
                                            </span>
                                        </div>
                                        <h4 className="font-bold text-[var(--color-warm-brown)] mb-1">
                                            {primaryLocation.name}
                                        </h4>
                                        {primaryLocation.address && (
                                            <p className="text-sm text-[var(--color-warm-brown)] opacity-70 mb-1">
                                                {primaryLocation.address}
                                            </p>
                                        )}
                                        {(primaryLocation.city || primaryLocation.district) && (
                                            <p className="text-xs text-[var(--color-warm-brown)] opacity-60">
                                                {[primaryLocation.district, primaryLocation.city].filter(Boolean).join(", ")}
                                            </p>
                                        )}
                                    </div>
                                )}
                                
                                <div>
                                    <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                                        Location Name <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={locationName}
                                        onChange={(e) => setLocationName(e.target.value)}
                                        placeholder="e.g., Home, Office, Grandma's House"
                                        className="w-full px-4 py-3 rounded-xl border-2 border-[var(--color-peach)] focus:border-[var(--color-coral)] focus:outline-none bg-white text-[var(--color-warm-brown)]"
                                    />
                                </div>

                                {/* Google Map Picker - Show after location name is entered */}
                                {locationName.trim() && (
                                    <div>
                                        <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                                            📍 Pick Location on Map
                                        </label>
                                        {mapLoaded && (
                                            <div className="mb-2 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-lg text-xs text-[var(--color-warm-brown)] shadow-sm">
                                                <span className="font-medium">📍</span> Move the map until your location is centered
                                            </div>
                                        )}
                                        {mapError ? (
                                            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-600">
                                                ⚠️ {mapError}
                                                <p className="text-xs mt-2 text-red-500">
                                                    You can still enter address manually below.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="relative">
                                                <div
                                                    ref={mapRef}
                                                    className="w-full h-80 rounded-xl border-2 border-[var(--color-peach)] overflow-hidden relative"
                                                    style={{ minHeight: '320px' }}
                                                >
                                                    {/* Google Maps API Loader - Always render first (matching reference code) */}
                                                    {process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && (
                                                        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                                                        // @ts-ignore - Web component from Google Maps Extended Library
                                                        <gmpx-api-loader
                                                            ref={(el: any) => {
                                                                apiLoaderRef.current = el;
                                                                if (el && process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
                                                                    el.setAttribute('key', process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
                                                                }
                                                            }}
                                                            solution-channel="GMP_GE_mapsandplacesautocomplete_v2"
                                                        />
                                                    )}

                                                    {/* Google Map with Place Picker - Always render (matching reference code) */}
                                                    {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
                                                    {/* @ts-ignore - Web component from Google Maps Extended Library */}
                                                    <gmp-map
                                                        center={(() => {
                                                            if (latitude && longitude) {
                                                                const lat = typeof latitude === 'number' ? latitude : parseFloat(String(latitude));
                                                                const lng = typeof longitude === 'number' ? longitude : parseFloat(String(longitude));
                                                                if (!isNaN(lat) && !isNaN(lng)) {
                                                                    return { lat, lng };
                                                                }
                                                            }
                                                            return { lat: 0.3476, lng: 32.5825 };
                                                        })()}
                                                        zoom={latitude && longitude ? 16 : 13}
                                                        map-id="HAPPY_NANNY_MAP"
                                                        style={{ width: '100%', height: '100%' }}
                                                    >
                                                        {/* Place Picker - matching reference code slot */}
                                                        <div slot="control-block-start-inline-start" style={{ padding: '12px' }}>
                                                            {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
                                                            {/* @ts-ignore - Web component from Google Maps Extended Library */}
                                                            <gmpx-place-picker
                                                                placeholder="Search for a place"
                                                            />
                                                        </div>

                                                        {/* Advanced Marker */}
                                                        {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
                                                        {/* @ts-ignore - Web component from Google Maps Extended Library */}
                                                        <gmp-advanced-marker />
                                                    </gmp-map>

                                                    {mapError && (
                                                        <div className="absolute inset-0 flex items-center justify-center bg-red-50 rounded-xl z-10 p-4">
                                                            <div className="text-center">
                                                                <p className="text-sm text-red-700 font-medium mb-2">⚠️ {mapError}</p>
                                                                {!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && (
                                                                    <p className="text-xs text-red-600 mb-3">
                                                                        Please add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to your .env file
                                                                    </p>
                                                                )}
                                                                {canRetry && (
                                                                    <button
                                                                        onClick={() => {
                                                                            setMapError(null);
                                                                            setCanRetry(false);
                                                                            setApiReady(false);
                                                                            setMapLoaded(false);
                                                                            // Re-trigger loading by resetting the modal state briefly
                                                                            const currentName = locationName;
                                                                            setLocationName("");
                                                                            setTimeout(() => {
                                                                                setLocationName(currentName);
                                                                            }, 100);
                                                                        }}
                                                                        className="btn-primary text-sm px-4 py-2 mt-2"
                                                                    >
                                                                        Try Again
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {!mapError && (!apiReady || !mapLoaded) && (
                                                        <div className="absolute inset-0 flex items-center justify-center bg-[var(--color-cream)] rounded-xl z-10">
                                                            <div className="text-center">
                                                                <div className="w-12 h-12 border-4 border-[var(--color-coral)] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                                                                <p className="text-sm text-[var(--color-warm-brown)]">
                                                                    {!apiReady ? "Loading Google Maps API..." : "Loading map..."}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Fixed center pin overlay */}
                                                {mapLoaded && (
                                                    <div
                                                        className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none"
                                                        style={{ marginTop: '-20px' }}
                                                    >
                                                        <div className="w-10 h-10 bg-[var(--color-coral)] rounded-full border-4 border-white shadow-lg flex items-center justify-center">
                                                            <span className="text-white text-xl">📍</span>
                                                        </div>
                                                        <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-8 border-transparent border-t-[var(--color-coral)]"></div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        {(latitude && longitude) && (
                                            <div className="mt-2 text-xs text-[var(--color-warm-brown)] opacity-70 flex items-center gap-2">
                                                <span>✓</span>
                                                <span>Location set: {Number(latitude).toFixed(6)}, {Number(longitude).toFixed(6)}</span>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Address Details Fields - Only show after location is selected on map */}
                                {locationName.trim() && (
                                    <>
                                        <div>
                                            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                                                Street Name
                                            </label>
                                            <input
                                                type="text"
                                                value={streetName}
                                                onChange={(e) => setStreetName(e.target.value)}
                                                placeholder="Street name (auto-filled from map)"
                                                className="w-full px-4 py-3 rounded-xl border-2 border-[var(--color-peach)] focus:border-[var(--color-coral)] focus:outline-none bg-white text-[var(--color-warm-brown)]"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                                                    Building Name
                                                </label>
                                                <input
                                                    type="text"
                                                    value={buildingName}
                                                    onChange={(e) => setBuildingName(e.target.value)}
                                                    placeholder="e.g., Acacia Mall, Garden City"
                                                    className="w-full px-4 py-3 rounded-xl border-2 border-[var(--color-peach)] focus:border-[var(--color-coral)] focus:outline-none bg-white text-[var(--color-warm-brown)]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                                                    Floor Number
                                                </label>
                                                <input
                                                    type="text"
                                                    value={floorNumber}
                                                    onChange={(e) => setFloorNumber(e.target.value)}
                                                    placeholder="e.g., 3rd Floor, Ground Floor"
                                                    className="w-full px-4 py-3 rounded-xl border-2 border-[var(--color-peach)] focus:border-[var(--color-coral)] focus:outline-none bg-white text-[var(--color-warm-brown)]"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-[var(--color-warm-brown)] mb-2">
                                                Additional Information
                                            </label>
                                            <textarea
                                                value={additionalInfo}
                                                onChange={(e) => setAdditionalInfo(e.target.value)}
                                                placeholder="Any additional details (e.g., apartment number, landmarks, directions)"
                                                rows={3}
                                                className="w-full px-4 py-3 rounded-xl border-2 border-[var(--color-peach)] focus:border-[var(--color-coral)] focus:outline-none bg-white text-[var(--color-warm-brown)] resize-none"
                                            />
                                        </div>
                                    </>
                                )}

                                {!editingLocation && (
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            id="isPrimary"
                                            checked={isPrimary}
                                            onChange={(e) => setIsPrimary(e.target.checked)}
                                            className="w-4 h-4 text-[var(--color-coral)] rounded focus:ring-[var(--color-coral)]"
                                        />
                                        <label htmlFor="isPrimary" className="text-sm text-[var(--color-warm-brown)]">
                                            Set as primary location
                                        </label>
                                    </div>
                                )}

                                <div className="bg-[var(--color-butter)] rounded-xl p-3 text-sm text-[var(--color-warm-brown)]">
                                    <span className="font-medium">ℹ️ Note:</span> {locationName.trim()
                                        ? "Move the map until your location is centered under the pin. Use the search box to find places. Street name will be auto-filled. Coordinates are automatically saved."
                                        : "Enter a location name first, then move the map until your location is centered under the pin. You can use the search box to find places."}
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={() => {
                                        setShowAddModal(false);
                                        resetForm();
                                    }}
                                    className="flex-1 px-4 py-3 bg-[var(--color-cream)] text-[var(--color-warm-brown)] rounded-xl font-medium hover:bg-[var(--color-peach)] transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSave}
                                    disabled={saving || !locationName.trim()}
                                    className="flex-1 btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {saving ? "Saving..." : "Save Location"}
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

