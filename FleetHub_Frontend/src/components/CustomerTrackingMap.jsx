import { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { fetchDrivingRoute } from '../services/routingService';

const driverVanIcon = L.divIcon({
    className: 'customer-driver-pin',
    html: `
        <div style="
            background-color: #2563eb;
            color: #ffffff;
            border-radius: 50%;
            width: 36px;
            height: 36px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 18px;
            border: 3px solid #ffffff;
            box-shadow: 0 4px 12px rgba(37, 99, 235, 0.55);
        ">🚐</div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18]
});

const destinationHomeIcon = L.divIcon({
    className: 'customer-home-pin',
    html: `
        <div style="
            background-color: #16a34a;
            color: #ffffff;
            border-radius: 50%;
            width: 32px;
            height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            border: 2.5px solid #ffffff;
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.45);
        ">📍</div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
});

function AutoFitLiveLeg({ positions }) {
    const map = useMap();

    useEffect(() => {
        map.invalidateSize();
        if (positions && positions.length === 2) {
            const bounds = L.latLngBounds(positions);
            map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
        } else if (positions && positions.length === 1) {
            map.setView(positions[0], 14);
        }
    }, [positions, map]);

    return null;
}

export default function CustomerTrackingMap({
    driverLatitude,
    driverLongitude,
    destinationLatitude,
    destinationLongitude,
    address,
    onRouteCalculated
}) {
    const [roadCoords, setRoadCoords] = useState([]);

    const hasValidDriver =
        typeof driverLatitude === 'number' && typeof driverLongitude === 'number';
    const hasValidDestination =
        typeof destinationLatitude === 'number' && typeof destinationLongitude === 'number';

    const endpointPositions = useMemo(() => {
        if (!hasValidDriver || !hasValidDestination) return [];
        return [
            [driverLatitude, driverLongitude],
            [destinationLatitude, destinationLongitude]
        ];
    }, [hasValidDriver, hasValidDestination, driverLatitude, driverLongitude, destinationLatitude, destinationLongitude]);

    const endpointKey = JSON.stringify(endpointPositions);

    useEffect(() => {
        if (endpointPositions.length < 2) {
            return undefined;
        }

        let active = true;
        fetchDrivingRoute(endpointPositions).then((result) => {
            if (!active) return;
            setRoadCoords(result.coordinates);
            if (onRouteCalculated && result.durationMinutes) {
                onRouteCalculated(result);
            }
        });

        return () => {
            active = false;
        };
    }, [endpointKey]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!hasValidDriver || !hasValidDestination) {
        return null;
    }

    const driverPos = [driverLatitude, driverLongitude];
    const destPos = [destinationLatitude, destinationLongitude];
    const polylinePositions = roadCoords.length > 1 ? roadCoords : [driverPos, destPos];

    return (
        <div
            data-testid="customer-tracking-map"
            className="mt-4 rounded-xl overflow-hidden border border-slate-800 bg-slate-950"
        >
            <div className="px-3.5 py-2 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-400 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Chauffeur is nu onderweg naar jouw adres
                </span>
                <span className="text-slate-400 text-[11px]">Live kaart</span>
            </div>

            <div style={{ height: '240px', width: '100%' }}>
                <MapContainer
                    center={driverPos}
                    zoom={13}
                    style={{ height: '100%', width: '100%' }}
                    scrollWheelZoom={false}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    <AutoFitLiveLeg positions={[driverPos, destPos]} />

                    <Polyline
                        positions={polylinePositions}
                        pathOptions={{
                            color: '#3b82f6',
                            weight: 5,
                            opacity: 0.9
                        }}
                    />

                    <Marker position={driverPos} icon={driverVanIcon}>
                        <Popup>
                            <strong>Bezorgbus</strong>
                            <br />
                            Onderweg naar jouw adres
                        </Popup>
                    </Marker>

                    <Marker position={destPos} icon={destinationHomeIcon}>
                        <Popup>
                            <strong>Jouw bezorgadres</strong>
                            <br />
                            {address || 'Bestemming'}
                        </Popup>
                    </Marker>
                </MapContainer>
            </div>
        </div>
    );
}
