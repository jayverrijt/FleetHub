import { useState, useEffect } from 'react';
import { fetchDriverRoutes, fetchStopsForRoute, updateStopStatus } from '../services/stopService';
import RouteMap from '../components/RouteMap';
import { useDriverLocationBroadcaster } from '../hooks/useDriverLocationBroadcaster';

export default function RouteView({ currentUser }) {
    const [currentScreen, setCurrentScreen] = useState('ROUTES'); // 'ROUTES', 'STOPS', 'DELIVERY'
    const [viewMode, setViewMode] = useState('LIST'); // 'LIST' of 'MAP'
    const [routes, setRoutes] = useState([]);
    const [selectedRoute, setSelectedRoute] = useState(null);
    const [stops, setStops] = useState([]);
    const [activeStop, setActiveStop] = useState(null);
    const [isTripStarted, setIsTripStarted] = useState(false);
    const [loading, setLoading] = useState(true);
    const [liveRouteInfo, setLiveRouteInfo] = useState({ durationMinutes: null, distanceKm: null });

    const driverId = currentUser?.userId || currentUser?.id || 1;
    const driverName = currentUser?.fullName || 'Jan de Vries';

    const isRouteInProgress = selectedRoute?.status === 'IN_PROGRESS';

    // Live GPS Status & huidige positie van de chauffeur
    const { isConnected, lastPosition, geoError } = useDriverLocationBroadcaster(isTripStarted);

    useEffect(() => {
        let isMounted = true;

        fetchDriverRoutes(driverId)
            .then((data) => {
                if (isMounted) {
                    setRoutes(data || []);
                }
            })
            .catch((err) => {
                console.error('Fout bij het ophalen van routes:', err);
            })
            .finally(() => {
                if (isMounted) {
                    setLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [driverId]);

    const handleSelectRoute = async (route) => {
        setSelectedRoute(route);
        setIsTripStarted(false);
        setLoading(true);
        try {
            const data = await fetchStopsForRoute(route.id);
            const sorted = (data || []).sort((a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0));
            setStops(sorted);
            setCurrentScreen('STOPS');
        } catch (err) {
            alert(`Fout bij het laden van stops: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleStartTrip = () => {
        setIsTripStarted(true);
        const nextPending = stops.find((s) => s.status === 'PENDING') || stops[0];
        if (nextPending) {
            setLiveRouteInfo({ durationMinutes: null, distanceKm: null });
            setActiveStop(nextPending);
            setCurrentScreen('DELIVERY');
        }
    };

    const handleStatusChange = async (newStatus) => {
        if (!isTripStarted) {
            alert('Start of hervat eerst de rit voordat je stops kunt afronden.');
            return;
        }
        if (!activeStop) return;

        try {
            await updateStopStatus(activeStop.id, newStatus);
            const updated = stops.map((s) => (s.id === activeStop.id ? { ...s, status: newStatus } : s));
            setStops(updated);

            const nextPending = updated.find((s) => s.status === 'PENDING' && s.id !== activeStop.id);
            if (nextPending) {
                setLiveRouteInfo({ durationMinutes: null, distanceKm: null });
                setActiveStop(nextPending);
            } else {
                alert('Gefeliciteerd! Alle stops van deze route zijn voltooid.');
                setCurrentScreen('STOPS');
            }
        } catch (err) {
            alert(`Bijwerken mislukt: ${err.message}`);
        }
    };

    const handleCardClick = (stop) => {
        if (!isTripStarted) {
            alert('Start of hervat eerst de rit via de knop onderaan om stops te openen.');
            return;
        }
        setLiveRouteInfo({ durationMinutes: null, distanceKm: null });
        setActiveStop(stop);
        setCurrentScreen('DELIVERY');
    };

    const handleStartNavigation = (stop) => {
        if (!stop) return;
        const destination = encodeURIComponent(`${stop.address}, ${stop.city}`);
        const originParam =
            lastPosition?.latitude && lastPosition?.longitude
                ? `&origin=${lastPosition.latitude},${lastPosition.longitude}`
                : '';
        window.open(
            `https://www.google.com/maps/dir/?api=1${originParam}&destination=${destination}&travelmode=driving`,
            '_blank',
            'noopener,noreferrer'
        );
    };

    const getStatusBadgeClass = (status) => {
        switch (status) {
            case 'DELIVERED':
                return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
            case 'FAILED_NOT_HOME':
                return 'bg-rose-500/20 text-rose-400 border border-rose-500/30';
            case 'PENDING':
            default:
                return 'bg-amber-500/20 text-amber-300 border border-amber-500/30';
        }
    };

    return (
        <div className="flex flex-col h-full min-h-[620px] bg-slate-900 text-slate-100">
            {/* Topbar */}
            <header className="flex justify-between items-center px-4 py-3 bg-slate-950 border-b border-slate-800">
                <div className="flex items-center gap-2">
                    <span className="bg-blue-600 text-white font-extrabold text-[11px] px-2 py-0.5 rounded">
                        INDRIVE
                    </span>
                    <span className="font-semibold text-xs sm:text-sm text-slate-200">
                        {selectedRoute ? selectedRoute.name : 'Chauffeursportaal'}
                    </span>
                </div>
                <span className="text-xs font-semibold text-blue-400">
                    {driverName}
                </span>
            </header>

            {/* Live GPS Statusbalk */}
            {isTripStarted && (
                <div className="flex items-center justify-between px-4 py-2 bg-slate-950/80 border-b border-slate-800 text-[11px]">
                    <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                        <span className="font-medium text-slate-300">
                            {isConnected ? 'GPS Live Streaming' : 'GPS Offline'}
                        </span>
                    </div>
                    {lastPosition && (
                        <span className="text-slate-400 text-[10px]">
                            {lastPosition.latitude.toFixed(4)}, {lastPosition.longitude.toFixed(4)} • {Math.round((lastPosition.speed || 0) * 3.6)} km/u
                        </span>
                    )}
                </div>
            )}

            {geoError && isTripStarted && (
                <div className="px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-[11px]">
                    ⚠️ Locatiefout: {geoError}
                </div>
            )}

            {/* 1. ROUTESELECTIE */}
            {currentScreen === 'ROUTES' && (
                <main className="flex-1 p-4 flex flex-col">
                    <h2 className="text-base font-bold text-white mb-1">Toegewezen Routes</h2>
                    <p className="text-xs text-slate-400 mb-4">Selecteer een route om stops te inspecteren</p>

                    {loading ? (
                        <div className="text-center py-10 text-xs text-slate-400">Routes laden...</div>
                    ) : routes.length === 0 ? (
                        <div className="text-center py-10 text-xs text-slate-400 bg-slate-950 rounded-xl border border-slate-800">
                            Geen toegewezen routes gevonden.
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {routes.map((r) => (
                                <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => handleSelectRoute(r)}
                                    className="w-full text-left bg-slate-950 border border-slate-800 hover:border-blue-500 rounded-xl p-4 cursor-pointer transition-all hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xs font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded">
                                            {r.status || 'GEPLAND'}
                                        </span>
                                        <span className="text-xs text-slate-400">ID: #{r.id}</span>
                                    </div>
                                    <h3 className="text-sm font-semibold text-white mb-1">{r.name}</h3>
                                    <p className="text-xs text-blue-400 font-medium">Bekijk stops &amp; kaart →</p>
                                </button>
                            ))}
                        </div>
                    )}
                </main>
            )}

            {/* 2. OVERZICHT (LIJST EN KAART) */}
            {currentScreen === 'STOPS' && (
                <>
                    <main className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
                        <button
                            type="button"
                            onClick={() => setCurrentScreen('ROUTES')}
                            className="self-start text-xs text-slate-400 hover:text-white transition-colors"
                        >
                            ← Kies een andere route
                        </button>

                        <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800">
                            <button
                                type="button"
                                onClick={() => setViewMode('LIST')}
                                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                                    viewMode === 'LIST' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                Stoppenlijst ({stops.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('MAP')}
                                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                                    viewMode === 'MAP' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                Kaart &amp; Route
                            </button>
                        </div>

                        <div className={`p-2.5 rounded-lg text-xs text-center border font-medium ${
                            isTripStarted
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : isRouteInProgress
                                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                    : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                        }`}>
                            {isTripStarted
                                ? '● Rit is actief'
                                : isRouteInProgress
                                    ? 'Route is al gestart. Druk op Continue om verder te gaan.'
                                    : 'Rit is nog niet gestart. Start hieronder om stops te openen.'}
                        </div>

                        {loading ? (
                            <div className="text-center py-10 text-xs text-slate-400">Route laden...</div>
                        ) : viewMode === 'LIST' ? (
                            <div className="flex flex-col gap-2.5">
                                {stops.map((stop, index) => {
                                    const isSelected = activeStop?.id === stop.id;
                                    return (
                                        <button
                                            key={stop.id}
                                            type="button"
                                            disabled={!isTripStarted}
                                            onClick={() => handleCardClick(stop)}
                                            className={`w-full text-left p-3 rounded-xl border transition-all focus:outline-none ${
                                                !isTripStarted ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:border-slate-600 focus:ring-2 focus:ring-blue-500'
                                            } ${
                                                isSelected
                                                    ? 'bg-blue-600/10 border-blue-500'
                                                    : 'bg-slate-950 border-slate-800'
                                            }`}
                                        >
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-xs font-bold text-blue-400">
                                                    Stop #{stop.sequenceOrder ?? index + 1}
                                                </span>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${getStatusBadgeClass(stop.status)}`}>
                                                    {stop.status}
                                                </span>
                                            </div>
                                            <div className="text-sm font-semibold text-white">{stop.recipientName}</div>
                                            <div className="text-xs text-slate-400 mt-0.5">{stop.address}, {stop.city}</div>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="h-80 rounded-xl overflow-hidden border border-slate-800">
                                <RouteMap
                                    stops={stops}
                                    driverLocation={lastPosition}
                                    minHeight="320px"
                                    onSelectStop={(stop) => {
                                        if (isTripStarted) {
                                            setActiveStop(stop);
                                            setCurrentScreen('DELIVERY');
                                        }
                                    }}
                                />
                            </div>
                        )}
                    </main>

                    <footer className="p-3 bg-slate-950 border-t border-slate-800">
                        {!isTripStarted ? (
                            <button
                                type="button"
                                onClick={handleStartTrip}
                                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl text-sm transition-colors"
                            >
                                {isRouteInProgress ? 'Continue' : 'Start Rit'}
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    const next = stops.find((s) => s.status === 'PENDING') || stops[0];
                                    setActiveStop(next);
                                    setCurrentScreen('DELIVERY');
                                }}
                                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl text-sm transition-colors"
                            >
                                Volgende stop: #{activeStop?.sequenceOrder ?? 1}
                            </button>
                        )}
                    </footer>
                </>
            )}

            {/* 3. INDIVIDUEEL STOP SCHERM (Live locatie chauffeur -> Huidige bestemming, nooit vorige klant) */}
            {currentScreen === 'DELIVERY' && activeStop && (
                <main className="flex-1 p-4 flex flex-col gap-3 justify-between">
                    <div className="flex flex-col gap-3">
                        <button
                            type="button"
                            onClick={() => setCurrentScreen('STOPS')}
                            className="self-start text-xs text-slate-400 hover:text-white inline-block transition-colors"
                        >
                            ← Terug naar overzicht
                        </button>

                        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-md border border-blue-500/20">
                                    Stop #{activeStop.sequenceOrder}
                                </span>
                                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${getStatusBadgeClass(activeStop.status)}`}>
                                    {activeStop.status}
                                </span>
                            </div>

                            <h2 className="text-lg font-bold text-white mb-0.5">{activeStop.recipientName}</h2>
                            <p className="text-xs text-slate-400 mb-3">Order: {activeStop.orderNumber}</p>

                            <div className="border-t border-slate-800 pt-2.5 space-y-1 text-xs text-slate-300">
                                <p>
                                    <span className="text-slate-500 font-medium">Adres:</span> {activeStop.address}
                                </p>
                                <p>
                                    <span className="text-slate-500 font-medium">Stad:</span> {activeStop.city}
                                </p>
                            </div>

                            <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                                <div>
                                    <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                                        Geschatte reistijd
                                    </span>
                                    <span className="text-sm font-bold text-emerald-400">
                                        {liveRouteInfo.durationMinutes
                                            ? `~${liveRouteInfo.durationMinutes} min`
                                            : lastPosition
                                                ? 'Route berekenen...'
                                                : 'Wachten op GPS'}
                                        {liveRouteInfo.distanceKm && (
                                            <span className="text-xs font-normal text-slate-400 ml-1">
                                                ({liveRouteInfo.distanceKm} km)
                                            </span>
                                        )}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => handleStartNavigation(activeStop)}
                                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 px-3 rounded-lg text-xs transition-colors"
                                >
                                    Start Navigatie ↗
                                </button>
                            </div>
                        </div>

                        {/* Kaart in de vrije ruimte: Echte wegroute vanaf live GPS chauffeur -> Bestemming */}
                        <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex flex-col">
                            <div className="px-3 py-1.5 bg-slate-950 border-b border-slate-800 flex justify-between items-center text-[11px] text-slate-400">
                                <span>
                                    {lastPosition
                                        ? `Jouw locatie → Stop #${activeStop.sequenceOrder}`
                                        : `Bestemming: Stop #${activeStop.sequenceOrder}`}
                                </span>
                                <span className="text-sky-400 font-medium">
                                    {lastPosition ? 'GPS gekoppeld' : 'Wachten op GPS...'}
                                </span>
                            </div>
                            <div className="w-full h-[240px]">
                                <RouteMap
                                    stops={[activeStop]}
                                    driverLocation={lastPosition}
                                    onRouteCalculated={setLiveRouteInfo}
                                    minHeight="240px"
                                />
                            </div>
                        </div>
                    </div>

                    {activeStop.status === 'PENDING' ? (
                        <div className="flex gap-3 pt-1">
                            <button
                                type="button"
                                onClick={() => handleStatusChange('DELIVERED')}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl text-sm transition-colors"
                            >
                                Geleverd
                            </button>
                            <button
                                type="button"
                                onClick={() => handleStatusChange('FAILED_NOT_HOME')}
                                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold py-3 rounded-xl text-sm transition-colors"
                            >
                                Niet Thuis
                            </button>
                        </div>
                    ) : (
                        <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-center text-xs text-slate-400">
                            Deze stop is al gemarkeerd als <strong className="text-white">{activeStop.status}</strong>.
                        </div>
                    )}
                </main>
            )}
        </div>
    );
}