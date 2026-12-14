import { describe, it, expect, vi } from 'vitest';
import L from 'leaflet';
import { createDriverVanIcon, fitMapToPositions } from '../mapHelpers';

vi.mock('leaflet', () => ({
  default: {
    divIcon: vi.fn((opts) => opts),
    latLngBounds: vi.fn((coords) => ({ coords })),
  },
}));

describe('mapHelpers Unit Tests', () => {
  it('maakt een chauffeurs-icon met en zonder pulse-ring en rotatie', () => {
    const withPulse = createDriverVanIcon(45, true);
    expect(L.divIcon).toHaveBeenCalled();
    expect(withPulse.html).toContain('rotate(45deg)');
    expect(withPulse.html).toContain('rgba(14, 165, 233, 0.3)');

    const withoutPulse = createDriverVanIcon(0, false);
    expect(withoutPulse.html).toContain('rotate(0deg)');
    expect(withoutPulse.html).not.toContain('rgba(14, 165, 233, 0.3)');
  });

  it('stelt kaartweergave in voor 0, 1 of meerdere posities', () => {
    const mockMap = {
      invalidateSize: vi.fn(),
      setView: vi.fn(),
      fitBounds: vi.fn(),
    };

    // Veilig bij null map
    fitMapToPositions(null, [[51.45, 5.48]]);

    // Lege posities
    fitMapToPositions(mockMap, []);
    expect(mockMap.invalidateSize).toHaveBeenCalledTimes(1);
    expect(mockMap.setView).not.toHaveBeenCalled();

    // Eén positie -> setView op zoom 14
    fitMapToPositions(mockMap, [[51.4518, 5.4815]]);
    expect(mockMap.setView).toHaveBeenCalledWith([51.4518, 5.4815], 14);

    // Meerdere posities -> fitBounds
    const routeCoords = [
      [51.4518, 5.4815],
      [51.4728, 5.6542],
    ];
    fitMapToPositions(mockMap, routeCoords, 15);
    expect(L.latLngBounds).toHaveBeenCalledWith(routeCoords);
    expect(mockMap.fitBounds).toHaveBeenCalledWith(
      { coords: routeCoords },
      { padding: [45, 45], maxZoom: 15 }
    );
  });
});
