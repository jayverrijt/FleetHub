import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';

const driverIcon = L.divIcon({
    className: 'customer-driver-marker',
    html: `
    <div style="
      background: #2563eb;
      border: 2px solid #ffffff;
      border-radius: 50%;
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.6);
    ">
      <span style="font-size: 16px;">🚐</span>
    </div>
  `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
});

const destinationIcon = L.divIcon({
    className: 'customer-destination-marker',
    html: `
    <div style="
      background: #10b981;
      border: 2px solid #ffffff;
      border-radius: 50%;
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.45);
    ">
      <span style="font-size: 15px;">📍</span>
    </div>
  `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
});

function FitBoundsHelper({ driverPos, destPos }) {
    const map = useMap();

    useEffect(() => {
        map.invalidateSize();
        if (driverPos && destPos) {
            const bounds = L.latLngBounds([driverPos, destPos]);
            map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
        } else if (destPos) {
            map.setView(destPos, 15);
        }
    }, [driverPos, destPos, map]);

    return null;
}

export default function CustomerTrackingMap({
                                                driverLatitude,
                                                driverLongitude,
                                                destinationLatitude,
                                                destinationLongitude,
                                                address,
                                            }) {
    const hasDriver = driverLatitude != null && driverLongitude != null;
    const hasDest = destinationLatitude != null && destinationLongitude != null;

    if (!hasDriver || !hasDest) {
        return null;
    }

    const driverPos = [driverLatitude, driverLongitude];
    const destPos = [destinationLatitude, destinationLongitude];

    return (
        <div
            data-testid="customer-tracking-map"
            className="mx-5 sm:mx-7 mt-5 rounded-xl overflow-hidden border border-slate-800 bg-slate-950"
        >
            <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <span className="text-xs font-semibold text-blue-400 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          Chauffeur is nu onderweg naar jouw adres
        </span>
                <span className="text-[11px] text-slate-400">Live locatie</span>
            </div>

            <div style={{ height: '240px', width: '100%' }}>
                <MapContainer
                    center={destPos}
                    zoom={14}
                    style={{ height: '100%', width: '100%' }}
                    scrollWheelZoom={false}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    <FitBoundsHelper driverPos={driverPos} destPos={destPos} />

                    <Polyline
                        positions={[driverPos, destPos]}
                        color="#3b82f6"
                        weight={4}
                        dashArray="6, 8"
                        opacity={0.85}
                    />

                    <Marker position={driverPos} icon={driverIcon}>
                        <Popup>Bezorger onderweg</Popup>
                    </Marker>

                    <Marker position={destPos} icon={destinationIcon}>
                        <Popup>{address || 'Jouw bezorgadres'}</Popup>
                    </Marker>
                </MapContainer>
            </div>
        </div>
    );
}