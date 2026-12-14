/**
 * Haalt een echte autoroute (coördinaten + rijtijd + afstand) op via OSRM (OpenStreetMap).
 * Valt bij netwerkfouten veilig terug op een rechte lijn met geschatte rijtijd.
 */
export async function fetchDrivingRoute(waypoints) {
    const validPoints = (waypoints || []).filter(
        (p) => Array.isArray(p) && p.length === 2 && typeof p[0] === 'number' && typeof p[1] === 'number'
    );

    if (validPoints.length < 2) {
        return { coordinates: validPoints, durationMinutes: null, distanceKm: null };
    }

    // OSRM verwacht longitude,latitude gescheiden door puntkomma's
    const coordString = validPoints.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`OSRM status ${response.status}`);
        }

        const data = await response.json();
        const route = data?.routes?.[0];
        if (!route?.geometry?.coordinates?.length) {
            throw new Error('Geen routegeometrie ontvangen');
        }

        // Zet GeoJSON [lng, lat] terug naar Leaflet [lat, lng]
        const leafletCoords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        const durationMinutes = Math.max(1, Math.round(route.duration / 60));
        const distanceKm = (route.distance / 1000).toFixed(1);

        return {
            coordinates: leafletCoords,
            durationMinutes,
            distanceKm
        };
    } catch {
        // Fallback bij offline / rate-limit
        return {
            coordinates: validPoints,
            durationMinutes: null,
            distanceKm: null
        };
    }
}
