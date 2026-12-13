let leafletRequest;

export default function loadLeaflet() {
    if (window.L) return Promise.resolve();
    if (leafletRequest) return leafletRequest;

    leafletRequest = new Promise((resolve, reject) => {
        // Inject stylesheet
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        link.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
        link.crossOrigin = '';
        document.head.appendChild(link);

        // Inject script
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
        script.crossOrigin = '';
        script.onload = resolve;
        script.onerror = () => {
            script.remove();
            link.remove();
            reject(new Error("Leaflet script failed to load"));
        };
        document.body.appendChild(script);
    }).catch(error => {
        leafletRequest = undefined;
        throw error;
    });
    return leafletRequest;
}
