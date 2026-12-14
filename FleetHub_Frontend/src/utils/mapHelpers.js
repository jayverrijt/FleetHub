import L from 'leaflet';

export const createDriverVanIcon = (heading = 0, pulseRing = true) =>
    L.divIcon({
        className: 'driver-live-pin',
        html: `
            <div style="transform: rotate(${heading}deg); transition: transform 0.3s ease-out; display: flex; align-items: center; justify-content: center;">
                <div style="background-color: #2563eb; color: #ffffff; border-radius: 50%; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 2.5px solid #ffffff; box-shadow: ${pulseRing ? '0 0 0 4px rgba(14, 165, 233, 0.3), ' : ''}0 4px 10px rgba(0,0,0,0.5);">
                    🚐
                </div>
            </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -17]
    });

export function fitMapToPositions(map, positions, maxZoom = 15) {
    if (!map) return;
    map.invalidateSize();
    if (!positions || positions.length === 0) return;

    if (positions.length === 1) {
        map.setView(positions[0], 14);
    } else {
        const bounds = L.latLngBounds(positions);
        map.fitBounds(bounds, { padding: [45, 45], maxZoom });
    }
}
