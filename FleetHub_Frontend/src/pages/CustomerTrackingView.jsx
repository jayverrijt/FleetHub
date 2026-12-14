import { useState, useEffect, useCallback } from 'react';
import { fetchTrackingInfo } from '../services/trackingService';
import CustomerTrackingMap from '../components/CustomerTrackingMap';

function formatTime(isoString) {
    if (!isoString) return null;
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(isoString) {
    if (!isoString) return null;
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString('nl-NL', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export default function CustomerTrackingView({ initialOrderNumber = '' }) {
    const [orderInput, setOrderInput] = useState(initialOrderNumber || '');
    const [trackingData, setTrackingData] = useState(null);
    const [liveRouteMinutes, setLiveRouteMinutes] = useState(null);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    const loadOrder = useCallback(async (orderNr, silent = false) => {
        if (!orderNr || !orderNr.trim()) {
            if (!silent) setError('Voer een geldig ordernummer in (bijv. ORD-1001).');
            return;
        }

        if (!silent) {
            setLoading(true);
            setError('');
            setLiveRouteMinutes(null);
        }

        try {
            const data = await fetchTrackingInfo(orderNr.trim());
            setTrackingData(data);
            setNowMs(Date.now());
            setError('');
        } catch (err) {
            if (!silent) {
                setTrackingData(null);
                setError(err.message || 'Zending niet gevonden');
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!initialOrderNumber) return undefined;
        const timer = setTimeout(() => {
            setOrderInput(initialOrderNumber);
            void loadOrder(initialOrderNumber);
        }, 0);
        return () => clearTimeout(timer);
    }, [initialOrderNumber, loadOrder]);

    // Periodieke live-polling elke 5 seconden zolang de bestelling nog onderweg is
    useEffect(() => {
        if (!trackingData || trackingData.status !== 'PENDING') {
            return undefined;
        }

        const interval = setInterval(() => {
            setNowMs(Date.now());
            void loadOrder(trackingData.orderNumber, true);
        }, 5000);

        return () => clearInterval(interval);
    }, [trackingData, loadOrder]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        void loadOrder(orderInput);
    };

    const handleCopyShareLink = () => {
        if (!trackingData?.orderNumber) return;
        const shareUrl = `${window.location.origin}/?track=${encodeURIComponent(trackingData.orderNumber)}`;
        if (navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(shareUrl)?.catch?.(() => {});
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    const handleRouteCalculated = useCallback((info) => {
        if (info?.durationMinutes) {
            setLiveRouteMinutes(info.durationMinutes);
            setNowMs(Date.now());
        }
    }, []);

    const isDelivered = trackingData?.status === 'DELIVERED';
    const isFailed = trackingData?.status === 'FAILED_NOT_HOME';
    const isPending = trackingData?.status === 'PENDING';
    const showLiveMap =
        isPending &&
        trackingData?.stopsRemaining === 1 &&
        typeof trackingData?.driverLatitude === 'number' &&
        typeof trackingData?.driverLongitude === 'number' &&
        typeof trackingData?.destinationLatitude === 'number' &&
        typeof trackingData?.destinationLongitude === 'number';

    const backendEtaDate = trackingData?.estimatedArrival ? new Date(trackingData.estimatedArrival) : null;

    // Gebruik de werkelijke OSRM-rijtijd wanneer beschikbaar; anders de backend E.T.A.
    const effectiveArrivalDate =
        showLiveMap && liveRouteMinutes !== null
            ? new Date(nowMs + liveRouteMinutes * 60000)
            : backendEtaDate;

    const effectiveMinutes =
        showLiveMap && liveRouteMinutes !== null
            ? liveRouteMinutes
            : backendEtaDate && !Number.isNaN(backendEtaDate.getTime())
                ? Math.max(1, Math.round((backendEtaDate.getTime() - nowMs) / 60000))
                : null;

    const etaWindowStart =
        effectiveArrivalDate && !Number.isNaN(effectiveArrivalDate.getTime())
            ? formatTime(new Date(effectiveArrivalDate.getTime() - 15 * 60000).toISOString())
            : null;
    const etaWindowEnd =
        effectiveArrivalDate && !Number.isNaN(effectiveArrivalDate.getTime())
            ? formatTime(new Date(effectiveArrivalDate.getTime() + 15 * 60000).toISOString())
            : null;

    const intermediateStops = Math.max(0, (trackingData?.stopsRemaining ?? 1) - 1);

    return (
        <div className="w-full max-w-3xl mx-auto flex flex-col gap-5">
            {/* Header + Zoekbalk */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col gap-3">
                <div>
                    <h2 className="text-base sm:text-lg font-bold text-white">Volg je zending</h2>
                    <p className="text-xs text-slate-400">
                        Bekijk de actuele bezorgstatus en verwachte aankomsttijd van je pakket
                    </p>
                </div>

                <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                        <label htmlFor="track-order-input" className="sr-only">
                            Ordernummer
                        </label>
                        <input
                            id="track-order-input"
                            type="text"
                            value={orderInput}
                            onChange={(e) => setOrderInput(e.target.value)}
                            placeholder="Voer je ordernummer in (bijv. ORD-1001)"
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                        {loading ? 'Zoeken...' : 'Zoek pakket'}
                    </button>
                </form>
            </div>

            {error && (
                <div
                    role="alert"
                    className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm px-4 py-3 rounded-xl"
                >
                    {error}
                </div>
            )}

            {!trackingData && !error && !loading && (
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center">
                    <p className="text-sm font-semibold text-slate-300">Nog geen order geselecteerd</p>
                    <p className="text-xs text-slate-500 mt-1">
                        Vul hierboven een zendingnummer in om je bezorging te volgen.
                    </p>
                </div>
            )}

            {trackingData && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 shadow-2xl">
                    {/* Header met zendingnummer & statusbadge */}
                    <div className="flex flex-wrap justify-between items-start gap-3 pb-5 border-b border-slate-800">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Zendingnummer
                            </span>
                            <div className="flex items-center gap-2.5 mt-1">
                                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                                    {trackingData.orderNumber}
                                </h1>
                                <button
                                    type="button"
                                    onClick={handleCopyShareLink}
                                    className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                >
                                    {copied ? 'Gekopieerd!' : 'Kopieer link'}
                                </button>
                            </div>
                        </div>

                        <span
                            className={`text-xs font-bold px-3 py-1.5 rounded-full border ${
                                isDelivered
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                    : isFailed
                                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                        : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                            }`}
                        >
                            {isDelivered
                                ? '● Bezorgd'
                                : isFailed
                                    ? '● Niet thuis — nieuwe poging volgt'
                                    : '● Chauffeur is onderweg'}
                        </span>
                    </div>

                    {/* E.T.A. Banner */}
                    {isPending && (
                        <div
                            data-testid="eta-banner"
                            className="mt-5 bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-wrap justify-between items-center gap-4"
                        >
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                        Verwachte bezorgtijd (E.T.A.)
                                    </span>
                                    {trackingData.stopsRemaining === 1 && (
                                        <span className="text-[10px] font-extrabold uppercase bg-blue-600 text-white px-2 py-0.5 rounded-full">
                                            Binnenkort bezorgd
                                        </span>
                                    )}
                                </div>
                                <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                                    {etaWindowStart && etaWindowEnd
                                        ? `${etaWindowStart} - ${etaWindowEnd}`
                                        : 'Wordt berekend...'}
                                </div>
                            </div>

                            {effectiveMinutes !== null && (
                                <div className="bg-slate-900 border border-slate-800 px-4 py-2.5 rounded-xl text-right">
                                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Aankomst over
                                    </span>
                                    <span className="text-base sm:text-lg font-extrabold text-blue-400">
                                        ca. {effectiveMinutes} min.
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {isDelivered && (
                        <div className="mt-5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-sm text-emerald-200">
                            Je pakket is succesvol afgeleverd
                            {trackingData.completedAt ? ` op ${formatDateTime(trackingData.completedAt)}` : ''}.
                        </div>
                    )}

                    {isFailed && (
                        <div className="mt-5 bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 text-sm text-rose-200">
                            <span>Niet thuis — nieuwe poging volgt</span>. We hebben je helaas niet op het bezorgadres aangetroffen.
                        </div>
                    )}

                    {/* Privacy-melding wanneer chauffeur nog eerdere stops afhandelt */}
                    {isPending && trackingData.stopsRemaining > 1 && (
                        <div className="mt-4 bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-300 flex items-center justify-between gap-3">
                            <span>
                                De chauffeur werkt momenteel nog eerdere stops op de route af. Uit privacyoverwegingen
                                wordt de live kaart zichtbaar zodra jouw adres de eerstvolgende stop is.
                            </span>
                            <span className="bg-slate-900 border border-slate-700 text-blue-400 font-bold px-3 py-1.5 rounded-lg whitespace-nowrap">
                                Nog {intermediateStops} tussenstops voor jouw bezorging
                            </span>
                        </div>
                    )}

                    {/* Live Kaart (alleen bij stopsRemaining === 1) */}
                    {showLiveMap && (
                        <CustomerTrackingMap
                            driverLatitude={trackingData.driverLatitude}
                            driverLongitude={trackingData.driverLongitude}
                            destinationLatitude={trackingData.destinationLatitude}
                            destinationLongitude={trackingData.destinationLongitude}
                            address={`${trackingData.address}, ${trackingData.city}`}
                            onRouteCalculated={handleRouteCalculated}
                        />
                    )}

                    {/* 3-staps voortgangsbalk */}
                    <div className="grid grid-cols-3 gap-3 mt-5">
                        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-center">
                            <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center mx-auto mb-2">
                                ✓
                            </div>
                            <div className="text-xs font-bold text-white">Aangemeld</div>
                            <div className="text-[11px] text-slate-400">Sorteercentrum</div>
                        </div>

                        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-center">
                            <div
                                className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center mx-auto mb-2 ${
                                    isPending || isDelivered || isFailed
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-800 text-slate-400'
                                }`}
                            >
                                ✓
                            </div>
                            <div className="text-xs font-bold text-white">Onderweg</div>
                            <div className="text-[11px] text-slate-400">Met koerier</div>
                        </div>

                        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-center">
                            <div
                                className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center mx-auto mb-2 ${
                                    isDelivered
                                        ? 'bg-emerald-600 text-white'
                                        : isFailed
                                            ? 'bg-rose-600 text-white'
                                            : 'bg-slate-800 text-slate-400'
                                }`}
                            >
                                {isDelivered ? '✓' : isFailed ? '!' : '3'}
                            </div>
                            <div className="text-xs font-bold text-white">
                                {isFailed ? 'Niet thuis' : 'Bezorgd'}
                            </div>
                            <div className="text-[11px] text-slate-400">Eindbestemming</div>
                        </div>
                    </div>

                    {/* Ontvanger & Bezorgadres */}
                    <div className="mt-5 pt-5 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                Ontvanger
                            </span>
                            <span className="text-sm font-bold text-white mt-0.5 block">
                                {trackingData.recipientName}
                            </span>
                        </div>
                        <div>
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                Bezorgadres
                            </span>
                            <span className="text-sm font-bold text-white mt-0.5 block">
                                {trackingData.address}
                            </span>
                            <span className="text-slate-400 block">{trackingData.city}</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}