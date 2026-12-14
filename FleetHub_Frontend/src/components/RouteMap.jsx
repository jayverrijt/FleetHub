import { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { fetchDrivingRoute } from '../services/routingService';
import { createDriverVanIcon, fitMapToPositions } from '../utils/mapHelpers';

const customPinIcon = (sequence, status) => {
    const color =
        status === 'DELIVERED'
            ? '#16a34a'
            : status === 'FAILED_NOT_HOME'
                ? '#dc2626'
                : '#2563eb';

    return L.divIcon({
        className: 'custom-pin',
        html: `<div style="background-color: ${color}; color: #ffffff; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; border: 2px solid #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.45);">${sequence}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
    });
};

function AutoFitRoute({ positions }) {
    const map = useMap();

    useEffect(() => {
        fitMapToPositions(map, positions, 16);
    }, [positions, map]);

    return null;
}

export default function RouteMap({
                                     stops = [],
                                     driverLocation = null,
                                     onSelectStop,
                                     onRouteCalculated,
                                     minHeight = '350px'
                                 }) {
    const [roadPolyline, setRoadPolyline] = useState([]);

    const validSortedStops = useMemo(
        () =>
            [...stops]
                .filter((s) => s.latitude && s.longitude)
                .sort((a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0)),
        [stops]
    );

    const driverCoords = useMemo(() => {
        if (
            driverLocation &&
            typeof driverLocation.latitude === 'number' &&
            typeof driverLocation.longitude === 'number'
        ) {
            return [driverLocation.latitude, driverLocation.longitude];
        }
        return null;
    }, [driverLocation]);

    const waypoints = useMemo(() => {
        const stopPoints = validSortedStops.map((s) => [s.latitude, s.longitude]);
        return driverCoords ? [driverCoords, ...stopPoints] : stopPoints;
    }, [driverCoords, validSortedStops]);

    const waypointsKey = JSON.stringify(waypoints);

    useEffect(() => {
        if (waypoints.length < 2) {
            return undefined;
        }

        let active = true;
        void fetchDrivingRoute(waypoints)
            .then((result) => {
                if (!active) return;
                setRoadPolyline(result.coordinates);
                if (onRouteCalculated) {
                    onRouteCalculated(result);
                }
            })
            .catch(() => {});

        return () => {
            active = false;
        };
    }, [waypointsKey]); // eslint-disable-line react-hooks/exhaustive-deps

    const activePolyline = waypoints.length >= 2 ? roadPolyline : [];
    const boundsPositions = activePolyline.length > 0 ? activePolyline : waypoints;
    const defaultCenter = boundsPositions.length > 0 ? boundsPositions[0] : [51.4416, 5.4697];

    return (
        <div style={{ height: minHeight, width: '100%', minHeight }}>
            <MapContainer
                center={defaultCenter}
                zoom={12}
                style={{ height: '100%', width: '100%' }}
                scrollWheelZoom={true}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <AutoFitRoute positions={boundsPositions} />

                {activePolyline.length > 1 && (
                    <Polyline
                        positions={activePolyline}
                        pathOptions={{
                            color: '#3b82f6',
                            weight: 5,
                            opacity: 0.9
                        }}
                    />
                )}

                {driverCoords && (
                    <Marker
                        position={driverCoords}
                        icon={createDriverVanIcon(driverLocation.heading || 0, true)}
                    >
                        <Popup>
                            <div style={{ color: '#0f172a', fontSize: '12px' }}>
                                <strong>Jouw live locatie</strong>
                                <div style={{ color: '#475569' }}>
                                    Snelheid: {Math.round((driverLocation.speed || 0) * 3.6)} km/u
                                </div>
                            </div>
                        </Popup>
                    </Marker>
                )}

                {validSortedStops.map((stop, idx) => (
                    <Marker
                        key={stop.id}
                        position={[stop.latitude, stop.longitude]}
                        icon={customPinIcon(stop.sequenceOrder ?? idx + 1, stop.status)}
                        eventHandlers={{
                            click: () => {
                                if (onSelectStop) {
                                    onSelectStop(stop);
                                }
                            }
                        }}
                    >
                        <Popup>
                            <div style={{ color: '#0f172a', fontSize: '12px', lineHeight: '1.4' }}>
                                <strong>
                                    Stop #{stop.sequenceOrder ?? idx + 1}: {stop.recipientName}
                                </strong>
                                <div>
                                    {stop.address}, {stop.city}
                                </div>
                                <div style={{ marginTop: '4px', fontWeight: 600 }}>
                                    Status: {stop.status}
                                </div>
                            </div>
                        </Popup>
                    </Marker>
                ))}
            </MapContainer>
        </div>
    );
}