import { useState, useEffect } from 'react';
import { fetchTrackingInfo } from '../services/trackingService';
import CustomerTrackingMap from '../components/CustomerTrackingMap';

export default function CustomerTrackingView({ initialOrderNumber = '' }) {
    const [searchInput, setSearchInput] = useState(initialOrderNumber);
    const [trackingData, setTrackingData] = useState(null);
    const [loading, setLoading] = useState(() => Boolean(initialOrderNumber));
    const [error, setError] = useState(null);
    const [copiedLink, setCopiedLink] = useState(false);
    const [referenceTime, setReferenceTime] = useState(() => Date.now());

    const applyTrackingResult = (data) => {
        setTrackingData(data);
        setReferenceTime(Date.now());
        const shareUrl = `${window.location.origin}/?track=${encodeURIComponent(data.orderNumber)}`;
        window.history.replaceState({}, '', shareUrl);
    };

    useEffect(() => {
        if (!initialOrderNumber || !initialOrderNumber.trim()) return;

        let isMounted = true;

        fetchTrackingInfo(initialOrderNumber.trim())
            .then((data) => {
                if (isMounted) {
                    applyTrackingResult(data);
                    setError(null);
                }
            })
            .catch((err) => {
                if (isMounted) {
                    setTrackingData(null);
                    setError(err.message || 'Kon geen gegevens ophalen voor dit ordernummer.');
                }
            })
            .finally(() => {
                if (isMounted) {
                    setLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [initialOrderNumber]);

    // Poll elke 5 seconden zolang de levering actief is, zodat de kaart meebeweegt en verdwijnt na bezorging
    useEffect(() => {
        if (!trackingData?.orderNumber) return;
        if (trackingData.status === 'DELIVERED' || trackingData.status === 'FAILED_NOT_HOME') return;

        const intervalId = setInterval(() => {
            fetchTrackingInfo(trackingData.orderNumber)
                .then((updated) => {
                    setTrackingData(updated);
                    setReferenceTime(Date.now());
                })
                .catch(() => {
                    // Negeer tijdelijke netwerkfout tijdens achtergrond-refresh
                });
        }, 5000);

        return () => clearInterval(intervalId);
    }, [trackingData?.orderNumber, trackingData?.status]);

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchInput || !searchInput.trim()) return;

        setLoading(true);
        setError(null);
        setCopiedLink(false);

        try {
            const data = await fetchTrackingInfo(searchInput.trim());
            applyTrackingResult(data);
        } catch (err) {
            setTrackingData(null);
            setError(err.message || 'Kon geen gegevens ophalen voor dit ordernummer.');
        } finally {
            setLoading(false);
        }
    };

    const handleCopyShareLink = async () => {
        if (!trackingData?.orderNumber) return;
        const shareUrl = `${window.location.origin}/?track=${encodeURIComponent(trackingData.orderNumber)}`;
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2500);
        } catch {
            setCopiedLink(false);
        }
    };

    const getEtaDetails = (data) => {
        if (!data || data.status === 'DELIVERED' || data.status === 'FAILED_NOT_HOME') {
            return null;
        }

        const etaDate = data.estimatedArrival
            ? new Date(data.estimatedArrival)
            : new Date(referenceTime + 35 * 60000);

        const endWindow = new Date(etaDate.getTime() + 30 * 60000);
        const formatTime = (date) =>
            date.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

        const diffMinutes = Math.max(1, Math.round((etaDate.getTime() - referenceTime) / 60000));
        const isArrivingSoon = diffMinutes <= 60;

        return {
            windowText: `${formatTime(etaDate)} - ${formatTime(endWindow)}`,
            minutesLeft: diffMinutes,
            isArrivingSoon,
        };
    };

    const eta = getEtaDetails(trackingData);

    const isActivelyEnRouteToCustomer =
        trackingData &&
        (trackingData.status === 'PENDING' || trackingData.status === 'IN_PROGRESS') &&
        trackingData.stopsRemaining === 1 &&
        trackingData.driverLatitude != null &&
        trackingData.destinationLatitude != null;

    const getStatusStep = (status) => {
        switch (status) {
            case 'DELIVERED':
            case 'FAILED_NOT_HOME':
                return 3;
            case 'IN_PROGRESS':
            case 'PENDING':
                return 2;
            default:
                return 1;
        }
    };

    const currentStep = trackingData ? getStatusStep(trackingData.status) : 0;

    return (
        <div className="w-full space-y-5 py-2 sm:py-4">
            {/* Intro & Zoekkaart */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 shadow-2xl">
                <div className="mb-5">
                    <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                        Volg je zending
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1">
                        Voer je unieke ordernummer in om de actuele bezorgstatus en verwachte aankomsttijd te bekijken.
                    </p>
                </div>

                <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Bijv. ORD-1001"
                        aria-label="Ordernummer"
                        className="flex-1 bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-sm px-6 py-3 rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-lg shadow-blue-600/20"
                    >
                        {loading ? 'Zoeken...' : 'Zoek pakket'}
                    </button>
                </form>
            </div>

            {/* Foutmelding */}
            {error && (
                <div
                    role="alert"
                    className="bg-rose-500/10 border border-rose-500/30 text-rose-200 px-5 py-4 rounded-2xl text-sm"
                >
                    <p className="font-semibold text-rose-300">Zending niet gevonden</p>
                    <p className="text-xs text-rose-200/80 mt-1">{error}</p>
                </div>
            )}

            {/* Lege beginstaat */}
            {!trackingData && !loading && !error && (
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-8 text-center">
                    <p className="text-sm font-medium text-slate-300">
                        Nog geen order geselecteerd
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        Gebruik het zoekveld hierboven of open een directe tracking-link.
                    </p>
                </div>
            )}

            {/* Tracking Resultaat */}
            {trackingData && !loading && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
                    {/* Status Header */}
                    <div className="p-5 sm:p-7 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Zendingnummer
                            </span>
                            <div className="flex items-center gap-3 mt-0.5">
                                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                                    {trackingData.orderNumber}
                                </h2>
                                <button
                                    type="button"
                                    onClick={handleCopyShareLink}
                                    className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                >
                                    {copiedLink ? 'Link gekopieerd' : 'Kopieer link'}
                                </button>
                            </div>
                        </div>

                        <div>
                            {trackingData.status === 'DELIVERED' && (
                                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                    Bezorgd
                                </span>
                            )}
                            {trackingData.status === 'FAILED_NOT_HOME' && (
                                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                    <span className="w-2 h-2 rounded-full bg-rose-400" />
                                    Niet thuis — nieuwe poging volgt
                                </span>
                            )}
                            {(trackingData.status === 'PENDING' || trackingData.status === 'IN_PROGRESS') && (
                                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                                    <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                                    Chauffeur is onderweg
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Dynamische E.T.A. Kaart */}
                    {eta && (
                        <div
                            data-testid="eta-banner"
                            className="mx-5 sm:mx-7 mt-6 p-5 rounded-xl bg-gradient-to-r from-blue-600/20 to-sky-500/10 border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
                                        Verwachte bezorgtijd (E.T.A.)
                                    </span>
                                    {eta.isArrivingSoon && (
                                        <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-full bg-blue-600 text-white">
                                            Binnenkort bezorgd
                                        </span>
                                    )}
                                </div>
                                <p className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
                                    {eta.windowText}
                                </p>
                                {trackingData.stopsRemaining > 1 && (
                                    <p className="text-xs text-slate-300 mt-1">
                                        Nog {trackingData.stopsRemaining - 1}{' '}
                                        {trackingData.stopsRemaining - 1 === 1 ? 'tussenstop' : 'tussenstops'} voor jouw bezorging
                                    </p>
                                )}
                            </div>

                            {eta.isArrivingSoon && (
                                <div className="sm:text-right bg-slate-950/80 px-4 py-3 rounded-xl border border-blue-500/20">
                                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                                        Aankomst over
                                    </p>
                                    <p className="text-lg font-extrabold text-blue-300 mt-0.5">
                                        ca. {eta.minutesLeft} min.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Live Kaart: Alleen zichtbaar wanneer bezorger onderweg is naar deze klant, en verdwijnt na bezorging */}
                    {isActivelyEnRouteToCustomer && (
                        <CustomerTrackingMap
                            driverLatitude={trackingData.driverLatitude}
                            driverLongitude={trackingData.driverLongitude}
                            destinationLatitude={trackingData.destinationLatitude}
                            destinationLongitude={trackingData.destinationLongitude}
                            address={`${trackingData.address}, ${trackingData.city}`}
                        />
                    )}

                    {/* Visuele Voortgangs-stepper */}
                    <div className="px-5 sm:px-7 py-6 border-b border-slate-800">
                        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                            {[
                                {
                                    step: 1,
                                    label: 'Aangemeld',
                                    sub: 'Sorteercentrum',
                                },
                                {
                                    step: 2,
                                    label: 'Onderweg',
                                    sub: 'Met koerier',
                                },
                                {
                                    step: 3,
                                    label:
                                        trackingData.status === 'FAILED_NOT_HOME'
                                            ? 'Niet thuis'
                                            : 'Bezorgd',
                                    sub: trackingData.completedAt
                                        ? new Date(trackingData.completedAt).toLocaleTimeString('nl-NL', {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })
                                        : 'Eindbestemming',
                                },
                            ].map((item) => {
                                const isCompleted = currentStep >= item.step;
                                const isFailed =
                                    item.step === 3 && trackingData.status === 'FAILED_NOT_HOME';

                                return (
                                    <div
                                        key={item.step}
                                        className="flex flex-col items-center text-center p-3 rounded-xl bg-slate-950 border border-slate-800/80"
                                    >
                                        <div
                                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-2 ${
                                                isFailed
                                                    ? 'bg-rose-500 text-white'
                                                    : isCompleted
                                                        ? 'bg-blue-600 text-white'
                                                        : 'bg-slate-800 text-slate-500'
                                            }`}
                                        >
                                            {isFailed ? '!' : isCompleted ? '✓' : item.step}
                                        </div>
                                        <span
                                            className={`text-xs font-semibold ${
                                                isCompleted ? 'text-white' : 'text-slate-500'
                                            }`}
                                        >
                                            {item.label}
                                        </span>
                                        <span className="text-[11px] text-slate-400 mt-0.5">
                                            {item.sub}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Bezorggegevens */}
                    <div className="p-5 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-5 bg-slate-950/60">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Ontvanger
                            </span>
                            <p className="text-sm font-semibold text-slate-100 mt-1">
                                {trackingData.recipientName}
                            </p>
                        </div>
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Bezorgadres
                            </span>
                            <p className="text-sm font-semibold text-slate-100 mt-1">
                                {trackingData.address}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                                {trackingData.city}
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}