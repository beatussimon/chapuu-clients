import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from '../hooks/useLocation';
import { Search, X, Check, Navigation, Clock, Loader2 } from 'lucide-react';

interface LocationItem {
    name: string;
    street?: string;
    district?: string;
    region?: string;
    country?: string;
    countryCode?: string;
    subtitle?: string;
    lat: number;
    lng: number;
}

interface LocationModalProps {
    isOpen: boolean;
    defaultNearby?: boolean;
    onClose: () => void;
}

const RECENT_KEY = 'chapuu_recent_locations';

function getRecentLocations(): LocationItem[] {
    try {
        const raw = localStorage.getItem(RECENT_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function saveRecentLocation(area: LocationItem) {
    try {
        const existing = getRecentLocations();
        const filtered = existing.filter(l => 
            l.name.toLowerCase() !== area.name.toLowerCase() ||
            (l.subtitle && area.subtitle && l.subtitle.toLowerCase() !== area.subtitle.toLowerCase())
        );
        const updated = [{
            name: area.name,
            street: area.street || '',
            district: area.district || '',
            region: area.region || '',
            country: area.country || '',
            countryCode: area.countryCode || '',
            subtitle: area.subtitle || [area.street, area.district, area.region].filter(Boolean).join('; '),
            lat: area.lat,
            lng: area.lng
        }, ...filtered].slice(0, 5);
        localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
    } catch {}
}

export const LocationModal: React.FC<LocationModalProps> = ({ isOpen, onClose, defaultNearby = false }) => {
    const { location, radius: savedRadius, setRadius: saveRadius, requestLocation, setManualLocation, searchLocations } = useLocation();
    const [nearbyRadius, setNearbyRadius] = useState<number | null>(5);
    const radius = defaultNearby ? nearbyRadius : savedRadius;
    const setRadius = defaultNearby ? setNearbyRadius : saveRadius;
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<LocationItem[]>([]);
    const [isSearchingLoading, setIsSearchingLoading] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const [recentLocations, setRecentLocations] = useState<LocationItem[]>([]);
    const [isCustomRadius, setIsCustomRadius] = useState<boolean>(false);
    const [customRadiusInput, setCustomRadiusInput] = useState<string>('');
    const inputRef = useRef<HTMLInputElement>(null);
    const backdropRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen) {
            if (defaultNearby) setNearbyRadius(savedRadius || 5);
            setSearchQuery('');
            setSearchResults([]);
            setIsSearchingLoading(false);
            setRecentLocations(getRecentLocations());
            const initialRadius = defaultNearby ? savedRadius || 5 : savedRadius;
            const custom = initialRadius != null && ![1, 5, 10, 15, 20, 30, 50, 100, 500].includes(initialRadius);
            setIsCustomRadius(custom);
            setCustomRadiusInput(custom ? String(initialRadius) : '');
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setSearchResults([]);
            setIsSearchingLoading(false);
            return;
        }
        let isMounted = true;
        setIsSearchingLoading(true);
        const debounce = setTimeout(async () => {
            const results = await searchLocations(searchQuery);
            if (isMounted) {
                setSearchResults(results);
                setIsSearchingLoading(false);
            }
        }, 250);
        return () => {
            isMounted = false;
            clearTimeout(debounce);
        };
    }, [searchQuery]);

    if (!isOpen) return null;

    const handleUseCurrentLocation = async () => {
        try {
            setIsLocating(true);
            const loc = await requestLocation(false);
            if (loc) {
                if (defaultNearby) saveRadius(nearbyRadius);
                saveRecentLocation(loc as LocationItem);
            }
            onClose();
        } catch (e) {
            // Error toast handled inside requestLocation
        } finally {
            setIsLocating(false);
        }
    };

    const handleSelectLocation = (item: LocationItem) => {
        saveRecentLocation(item);
        if (defaultNearby) saveRadius(nearbyRadius);
        setManualLocation(item);
        onClose();
    };

    const handleClearRecent = (e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            localStorage.removeItem(RECENT_KEY);
        } catch {}
        setRecentLocations([]);
    };

    const isSearching = searchQuery.trim().length > 0;

    const checkIsSelected = (area: LocationItem) => {
        if (!location?.lat || !location?.lng) {
            return location?.name?.toLowerCase() === area.name.toLowerCase();
        }
        const coordsMatch = Math.abs(location.lat - area.lat) < 0.002 && Math.abs(location.lng - area.lng) < 0.002;
        const nameMatch = location.name?.toLowerCase() === area.name.toLowerCase();
        return coordsMatch || nameMatch;
    };

    return (
        <div 
            ref={backdropRef}
            className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={(e) => { if (e.target === backdropRef.current) onClose(); }}
        >
            <div 
                className="relative w-full sm:max-w-md bg-white dark:bg-neutral-900 sm:rounded-2xl rounded-t-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh] sm:max-h-[72vh]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 pt-6 pb-4">
                    <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
                        Change location
                    </h3>
                    <button 
                        onClick={onClose}
                        className="p-1.5 -mr-1.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                        aria-label="Close"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Search */}
                <div className="px-6 pb-3">
                    <div className="relative flex items-center">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ui-muted w-4 h-4 pointer-events-none" />
                        <input
                            ref={inputRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search street, district, region..."
                            className="w-full pl-10 pr-10 py-2.5 bg-neutral-100 dark:bg-neutral-800 rounded-full text-sm text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none transition-all"
                        />
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
                            {isSearchingLoading ? (
                                <Loader2 className="w-4 h-4 text-neutral-400 animate-spin" />
                            ) : searchQuery ? (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 cursor-pointer"
                                    aria-label="Clear search"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            ) : null}
                        </div>
                    </div>
                </div>

                {/* List Body */}
                <div className="flex-1 overflow-y-auto pb-4">
                    {/* Use current location */}
                    <button
                        onClick={handleUseCurrentLocation}
                        disabled={isLocating}
                        className="w-full flex items-center gap-3 px-6 py-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors cursor-pointer"
                    >
                        <Navigation className={`w-4 h-4 text-neutral-400 shrink-0 ${isLocating ? 'animate-spin' : ''}`} />
                        <span className="text-sm font-medium text-neutral-900 dark:text-white">
                            {isLocating ? 'Detecting...' : 'Use current location'}
                        </span>
                    </button>

                    {location?.name && <p className="px-6 pb-2 text-sm text-ui-muted">
                        {location.subtitle || location.name}
                        {!location.isManual && location.accuracy > 0 && ' · GPS ±' + Math.round(location.accuracy) + ' m'}
                    </p>}
                    <div className="px-6 py-2.5 space-y-2">
                        <div className="flex items-center justify-between text-sm font-bold">
                            <span className="text-xs font-black uppercase tracking-wider text-ui-muted">
                                Location Radius
                            </span>
                            <span className="font-semibold text-neutral-900 dark:text-neutral-200">
                                {radius != null ? `${radius} km` : 'Everywhere'}
                            </span>
                        </div>

                        <select aria-label="Location radius"
                            value={isCustomRadius ? 'custom' : (radius == null ? 'any' : String(radius))}
                            onChange={(e) => {
                                const val = e.target.value;
                                if (val === 'any') {
                                    setRadius(null);
                                    setIsCustomRadius(false);
                                } else if (val === 'custom') {
                                    setIsCustomRadius(true);
                                } else {
                                    setRadius(Number(val));
                                    setIsCustomRadius(false);
                                }
                            }}
                            className="w-full pl-4 pr-6 py-2.5 bg-ui-inset rounded-full text-sm font-semibold text-ui-text cursor-pointer"
                        >
                            <option value="any">Everywhere (Any distance)</option>
                            <option value="1">Within 1 km</option>
                            <option value="5">Within 5 km</option>
                            <option value="10">Within 10 km</option>
                            <option value="15">Within 15 km</option>
                            <option value="20">Within 20 km</option>
                            <option value="30">Within 30 km</option>
                            <option value="50">Within 50 km</option>
                            <option value="100">Within 100 km</option>
                            <option value="500">Within 500 km</option>
                            <option value="custom">Custom radius...</option>
                        </select>

                        {isCustomRadius && (
                            <div className="space-y-1 pt-1">
                                <input
                                    type="number" step="any" aria-label="Custom radius in kilometres"
                                    min="1"
                                    max="2000"
                                    placeholder="Radius in km"
                                    value={customRadiusInput}
                                    onChange={(event) => {
                                        setCustomRadiusInput(event.target.value);
                                        if (event.target.checkValidity() && event.target.value) setRadius(event.target.valueAsNumber);
                                    }}
                                    className="min-h-11 w-full rounded-full bg-ui-inset px-3 text-base text-ui-text"
                                />
                                <p className="text-xs text-ui-muted">Enter a distance from 1 to 2,000 km.</p>
                            </div>
                        )}
                    </div>

                    {isSearching ? (
                        /* Search results with street, district, region breakdown */
                        searchResults.length === 0 ? (
                            <div className="px-6 py-8 text-center text-ui-muted text-sm">
                                {isSearchingLoading ? 'Searching locations...' : `No results for "${searchQuery}"`}
                            </div>
                        ) : (
                            searchResults.map((area, idx) => {
                                const isSelected = checkIsSelected(area);
                                const subtitle = area.subtitle || [area.street, area.district, area.region].filter(Boolean).join('; ');

                                return (
                                    <button
                                        key={`${area.name}-${area.lat}-${area.lng}-${idx}`}
                                        onClick={() => handleSelectLocation(area)}
                                        className={`w-full flex items-center justify-between px-6 py-2.5 text-left transition-colors cursor-pointer ${
                                            isSelected 
                                                ? 'bg-neutral-50 dark:bg-neutral-800/60' 
                                                : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                                        }`}
                                    >
                                        <div className="flex flex-col min-w-0 pr-3">
                                            <span className={`text-sm truncate ${isSelected ? 'font-semibold text-neutral-900 dark:text-white' : 'font-medium text-neutral-900 dark:text-neutral-100'}`}>
                                                {area.name}
                                            </span>
                                            {subtitle && (
                                                <span className="text-sm text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                                                    {subtitle}
                                                </span>
                                            )}
                                        </div>
                                        {isSelected && (
                                            <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0" />
                                        )}
                                    </button>
                                );
                            })
                        )
                    ) : (
                        /* Default: recent user locations */
                        recentLocations.length > 0 ? (
                            <div>
                                <div className="flex items-center justify-between px-6 pt-3 pb-1">
                                    <span className="text-xs font-bold uppercase tracking-wider text-ui-muted">
                                        Recent
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleClearRecent}
                                        className="text-xs font-bold text-neutral-400 hover:text-[#EB4D2D] dark:hover:text-[#EB4D2D] transition-colors cursor-pointer"
                                    >
                                        Clear
                                    </button>
                                </div>
                                {recentLocations.map((area, idx) => {
                                    const isSelected = checkIsSelected(area);
                                    const subtitle = area.subtitle || [area.street, area.district, area.region].filter(Boolean).join('; ');

                                    return (
                                        <button
                                            key={`recent-${area.name}-${area.lat}-${idx}`}
                                            onClick={() => handleSelectLocation(area)}
                                            className={`w-full flex items-center justify-between px-6 py-2.5 text-left transition-colors cursor-pointer ${
                                                isSelected 
                                                    ? 'bg-neutral-50 dark:bg-neutral-800/60' 
                                                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3 min-w-0 pr-3">
                                                <Clock className="w-3.5 h-3.5 text-ui-muted shrink-0" />
                                                <div className="flex flex-col min-w-0">
                                                    <span className={`text-sm truncate ${isSelected ? 'font-semibold text-neutral-900 dark:text-white' : 'font-medium text-neutral-900 dark:text-neutral-100'}`}>
                                                        {area.name}
                                                    </span>
                                                    {subtitle && (
                                                        <span className="text-sm text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                                                            {subtitle}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {isSelected && (
                                                <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : null
                    )}
                </div>
            </div>
        </div>
    );
};
