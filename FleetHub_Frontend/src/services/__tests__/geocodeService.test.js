import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { geocodeAddress } from '../geocodeService';

describe('geocodeService Unit Tests (LO4 Quality & Coverage)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        global.fetch = vi.fn();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('UT-GEO-01: zet adres en stad succesvol om naar GPS-coördinaten via primair adres', async () => {
        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => [{ lat: '51.4518', lon: '5.4815' }]
        });

        const coords = await geocodeAddress('Rachelsmolen 1', 'Eindhoven');

        expect(coords).toEqual([51.4518, 5.4815]);
        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('UT-GEO-02: retourneert gecachete coördinaten zonder extra netwerkverzoek (regel 27)', async () => {
        const cachedCoords = await geocodeAddress('Rachelsmolen 1', 'Eindhoven');

        expect(cachedCoords).toEqual([51.4518, 5.4815]);
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('UT-GEO-03: valt terug op stadsnaam als specifiek straatadres niet wordt gevonden (regels 33-60)', async () => {
        global.fetch
            .mockResolvedValueOnce({
                ok: true,
                json: async () => []
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => [{ lat: '51.9244', lon: '4.4777' }]
            });

        const coords = await geocodeAddress('OnbekendeStraat 999', 'Rotterdam');

        expect(coords).toEqual([51.9244, 4.4777]);
        expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('UT-GEO-04: hanteert netwerkfout bij primair adres en slaagt via stadsfallback', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        global.fetch
            .mockRejectedValueOnce(new Error('Netwerk timeout'))
            .mockResolvedValueOnce({
                ok: true,
                json: async () => [{ lat: '52.3676', lon: '4.9041' }]
            });

        const coords = await geocodeAddress('FoutieveStraat 12', 'Amsterdam');

        expect(coords).toEqual([52.3676, 4.9041]);
        warnSpy.mockRestore();
    });

    it('UT-GEO-05: retourneert standaard Eindhoven centrum coördinaten als alle providers falen', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        global.fetch.mockRejectedValue(new Error('Offline'));

        const coords = await geocodeAddress('NietBestaand 404', 'OnbekendeStad');

        expect(coords).toEqual([51.4416, 5.4697]);
        warnSpy.mockRestore();
        errorSpy.mockRestore();
    });
});