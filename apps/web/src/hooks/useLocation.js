import { useAppStore } from '../store/useStore';
import toast from 'react-hot-toast';

// Exported for backward compatibility; not hardcoded in UI
export const DAR_NEIGHBORHOODS = [];

async function reverseGeocode(lat, lng) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);
    try {
        const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
            {
                signal: controller.signal,
                headers: {
                    'User-Agent': 'Chapuu-App/1.0',
                    'Referer': 'http://localhost:5178/'
                }
            }
        );
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error('Reverse geocoding failed');
        const data = await res.json();
        
        const a = data.address || {};
        const street = a.road || a.pedestrian || a.suburb || a.neighbourhood || a.quarter || a.village || a.mtaa || '';
        const district = a.city_district || a.district || a.state_district || a.county || a.municipality || '';
        let region = a.state || a.region || a.province || a.city || '';
        if (a.city && a.region && a.region.includes('Zone')) {
            region = a.city;
        }
        const country = a.country || '';
        const name = street || district || a.city || a.town || data.display_name?.split(',')[0].trim() || 'Your Area';
        const hierarchy = [street, district, region].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);
        const subtitle = hierarchy.join('; ');

        return {
            name,
            street,
            district,
            region,
            country,
            countryCode: a.country_code || '',
            subtitle: subtitle || name,
            lat,
            lng
        };
    } catch {
        clearTimeout(timeoutId);
        return {
            name: 'Your Area',
            street: '',
            district: '',
            region: '',
            country: '',
            subtitle: 'Your Area',
            lat,
            lng
        };
    }
}

export async function searchLocations(query, userCoords = null) {
    if (!query || !query.trim()) return [];
    const q = query.trim();

    // Prefer coordinates bias if available, otherwise general regional bias without bounding
    let viewboxParam = '';
    if (Number.isFinite(userCoords?.lat) && Number.isFinite(userCoords?.lng)) {
        viewboxParam = `&viewbox=${userCoords.lng - 0.5},${userCoords.lat + 0.5},${userCoords.lng + 0.5},${userCoords.lat - 0.5}`;
    } else {
        viewboxParam = '&viewbox=29.3,-0.9,40.5,-11.8';
    }

    // 1. Primary: Nominatim OpenStreetMap with full address breakdown
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=8${viewboxParam}`,
            {
                signal: controller.signal,
                headers: {
                    'User-Agent': 'Chapuu-App/1.0',
                    'Referer': 'http://localhost:5178/'
                }
            }
        );
        clearTimeout(timeoutId);
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
                return data.map(item => {
                    const a = item.address || {};
                    const name = item.name || (item.display_name ? item.display_name.split(',')[0].trim() : 'Location');
                    const street = a.road || a.pedestrian || a.footway || a.street || a.residential || a.suburb || a.neighbourhood || a.quarter || a.village || a.ward || a.mtaa || name;
                    const district = a.city_district || a.district || a.state_district || a.county || a.subdistrict || a.municipality || '';
                    let region = a.state || a.region || a.province || a.city || '';
                    if (a.city && a.region && a.region.includes('Zone')) {
                        region = a.city;
                    }
                    const country = a.country || '';
                    const hierarchy = [street, district, region].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);
                    return {
                        name,
                        street,
                        district,
                        region,
                        country,
                        countryCode: a.country_code || '',
                        subtitle: hierarchy.join('; '),
                        lat: parseFloat(item.lat),
                        lng: parseFloat(item.lon)
                    };
                });
            }
        }
    } catch {
        // Fallback to Photon
    }

    // 2. High-speed Fallback: Photon Komoot API
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const latParam = userCoords?.lat ? `&lat=${userCoords.lat}&lon=${userCoords.lng}` : '&lat=-6.82&lon=39.28';
        const res = await fetch(
            `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8${latParam}`,
            { signal: controller.signal }
        );
        clearTimeout(timeoutId);
        if (res.ok) {
            const data = await res.json();
            if (data.features && data.features.length > 0) {
                return data.features.map(f => {
                    const p = f.properties || {};
                    const name = p.name || p.street || p.locality || 'Location';
                    const street = p.street || p.name || p.locality || '';
                    const district = p.district || p.locality || p.county || '';
                    let region = p.state || p.city || '';
                    if (p.city && p.state && p.state.includes('Zone')) {
                        region = p.city;
                    }
                    const country = p.country || '';
                    const hierarchy = [street, district !== street ? district : '', region].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);
                    return {
                        name,
                        street,
                        district,
                        region,
                        country,
                        countryCode: p.countrycode || '',
                        subtitle: hierarchy.join('; '),
                        lat: f.geometry.coordinates[1],
                        lng: f.geometry.coordinates[0]
                    };
                });
            }
        }
    } catch {
        // Network error handled
    }

    return [];
}

export function useLocation() {
    const { userLocation, setUserLocation, clearUserLocation, locationRadius, setLocationRadius } = useAppStore();

    const requestLocation = (silent = false) => {
        if (!navigator.geolocation) {
            if (!silent) toast.error('Geolocation is not supported by your browser.');
            return Promise.reject(new Error('Geolocation not supported'));
        }

        const options = {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 300000
        };

        return new Promise((resolve, reject) => {
            if (!silent) toast.loading('Locating...', { id: 'locating-toast', duration: 1500 });
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude, accuracy } = position.coords;
                    const locInfo = await reverseGeocode(latitude, longitude);
                    
                    const loc = {
                        lat: latitude,
                        lng: longitude,
                        name: locInfo.name,
                        address: locInfo.subtitle || locInfo.name,
                        street: locInfo.street || '',
                        district: locInfo.district || '',
                        region: locInfo.region || '',
                        country: locInfo.country || '',
                        countryCode: locInfo.countryCode || '',
                        subtitle: locInfo.subtitle || locInfo.name,
                        granted: true,
                        isManual: false
                    };
                    // A manual selection made while GPS/geocoding was pending wins.
                    if (silent && useAppStore.getState().userLocation?.isManual) {
                        resolve(useAppStore.getState().userLocation);
                        return;
                    }
                    setUserLocation({ ...loc, accuracy, updatedAt: Date.now() });
                    
                    if (!silent) toast.success(`Located at ${locInfo.name}`, { id: 'locating-toast' });
                    resolve(loc);
                },
                (error) => {
                    if (!silent) {
                        toast.error('Location permission was denied or unavailable. You can search your area manually.', { id: 'locating-toast' });
                    }
                    reject(error);
                },
                options
            );
        });
    };

    const setManualLocation = (item) => {
        const loc = {
            lat: item.lat,
            lng: item.lng,
            name: item.name,
            address: item.subtitle || item.name,
            street: item.street || '',
            district: item.district || '',
            region: item.region || '',
            country: item.country || '',
            countryCode: item.countryCode || '',
            subtitle: item.subtitle || item.name,
            granted: true,
            accuracy: null,
            isManual: true
        };
        setUserLocation(loc);
        toast.success(`Location set to ${item.name}`);
        return loc;
    };

    const boundSearchLocations = (query) => searchLocations(query, userLocation);

    return {
        location: userLocation,
        radius: locationRadius,
        setRadius: setLocationRadius,
        requestLocation,
        setManualLocation,
        searchLocations: boundSearchLocations,
        darNeighborhoods: DAR_NEIGHBORHOODS,
        hasLocation: Number.isFinite(userLocation?.lat) && Math.abs(userLocation.lat) <= 90 &&
            Number.isFinite(userLocation?.lng) && Math.abs(userLocation.lng) <= 180,
        clearLocation: clearUserLocation
    };
}
