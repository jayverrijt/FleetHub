import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RouteMap from '../RouteMap';
import * as routingService from '../../services/routingService';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="route-map-container">{children}</div>,
  TileLayer: () => <div data-testid="route-tile-layer" />,
  Marker: ({ children, eventHandlers }) => (
      <div
          data-testid="route-marker"
          onClick={() => eventHandlers?.click && eventHandlers.click()}
      >
        {children}
      </div>
  ),
  Popup: ({ children }) => <div data-testid="route-popup">{children}</div>,
  Polyline: () => <div data-testid="route-polyline" />,
  useMap: () => ({
    invalidateSize: vi.fn(),
    fitBounds: vi.fn(),
    setView: vi.fn(),
  }),
}));

vi.mock('leaflet', () => ({
  default: {
    divIcon: vi.fn((opts) => opts),
    latLngBounds: vi.fn((coords) => coords),
  },
}));

vi.mock('../../services/routingService', () => ({
  fetchDrivingRoute: vi.fn(),
}));

describe('RouteMap Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routingService.fetchDrivingRoute.mockResolvedValue({
      coordinates: [
        [51.449, 5.475],
        [51.4518, 5.4815],
      ],
      durationMinutes: 6,
      distanceKm: '2.4',
    });
  });

  it('rendert live chauffeurslocatie, echte wegroute en geeft route-info + stopklik door', async () => {
    const handleSelectStop = vi.fn();
    const handleRouteCalculated = vi.fn();

    const stops = [
      {
        id: 1,
        sequenceOrder: 1,
        recipientName: 'Fontys',
        address: 'Rachelsmolen 1',
        city: 'Eindhoven',
        latitude: 51.4518,
        longitude: 5.4815,
        status: 'PENDING',
      },
      {
        id: 2,
        sequenceOrder: 2,
        recipientName: 'Klant 2',
        address: 'Markt 1',
        city: 'Eindhoven',
        latitude: 51.4416,
        longitude: 5.4697,
        status: 'DELIVERED',
      },
      {
        id: 3,
        sequenceOrder: 3,
        recipientName: 'Klant 3',
        address: 'Kerkstraat 5',
        city: 'Eindhoven',
        latitude: 51.443,
        longitude: 5.471,
        status: 'FAILED_NOT_HOME',
      },
    ];

    render(
        <RouteMap
            stops={stops}
            driverLocation={{ latitude: 51.449, longitude: 5.475, speed: 12, heading: 90 }}
            onSelectStop={handleSelectStop}
            onRouteCalculated={handleRouteCalculated}
        />
    );

    await waitFor(() => {
      expect(routingService.fetchDrivingRoute).toHaveBeenCalled();
      expect(handleRouteCalculated).toHaveBeenCalledWith(
          expect.objectContaining({ durationMinutes: 6, distanceKm: '2.4' })
      );
      expect(screen.getByTestId('route-polyline')).toBeDefined();
      expect(screen.getByText('Jouw live locatie')).toBeDefined();
    });

    // 1 chauffeursmarker + 3 stopmarkers = 4 markers
    const markers = screen.getAllByTestId('route-marker');
    expect(markers).toHaveLength(4);

    // Klik op de eerste stopmarker (index 1, want index 0 is de chauffeur)
    fireEvent.click(markers[1]);
    expect(handleSelectStop).toHaveBeenCalledWith(stops[0]);
  });

  it('rendert veilig zonder polyline wanneer er minder dan 2 punten zijn', () => {
    render(<RouteMap stops={[]} driverLocation={null} />);

    expect(screen.getByTestId('route-map-container')).toBeDefined();
    expect(screen.queryByTestId('route-polyline')).toBeNull();
    expect(routingService.fetchDrivingRoute).not.toHaveBeenCalled();
  });
});