import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchDrivingRoute } from '../routingService';

describe('routingService Unit Tests (OSRM Driving Route)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('retourneert lege resultaatwaarden zonder fetch-call bij ongeldige of < 2 waypoints (regel 6)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const invalidResult = await fetchDrivingRoute(null);
    expect(invalidResult).toEqual({
      coordinates: [],
      durationMinutes: null,
      distanceKm: null,
    });

    const singleResult = await fetchDrivingRoute([[51.4416, 5.4697]]);
    expect(singleResult).toEqual({
      coordinates: [[51.4416, 5.4697]],
      durationMinutes: null,
      distanceKm: null,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('zet OSRM [lng, lat] coördinaten om naar Leaflet [lat, lng] en berekent minuten en km', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        routes: [
          {
            duration: 540,
            distance: 4320,
            geometry: {
              coordinates: [
                [5.4697, 51.4416],
                [5.475, 51.446],
                [5.4815, 51.4518],
              ],
            },
          },
        ],
      }),
    });

    const result = await fetchDrivingRoute([
      [51.4416, 5.4697],
      [51.4518, 5.4815],
    ]);

    expect(result).toEqual({
      coordinates: [
        [51.4416, 5.4697],
        [51.446, 5.475],
        [51.4518, 5.4815],
      ],
      durationMinutes: 9,
      distanceKm: '4.3',
    });
  });

  it('valt veilig terug op rechte lijn als OSRM een HTTP-fout of lege geometrie teruggeeft', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 503,
    });

    const waypoints = [
      [51.4416, 5.4697],
      [51.4518, 5.4815],
    ];
    const httpErrorResult = await fetchDrivingRoute(waypoints);
    expect(httpErrorResult).toEqual({
      coordinates: waypoints,
      durationMinutes: null,
      distanceKm: null,
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ routes: [{ geometry: { coordinates: [] } }] }),
    });

    const emptyGeomResult = await fetchDrivingRoute(waypoints);
    expect(emptyGeomResult).toEqual({
      coordinates: waypoints,
      durationMinutes: null,
      distanceKm: null,
    });
  });
});