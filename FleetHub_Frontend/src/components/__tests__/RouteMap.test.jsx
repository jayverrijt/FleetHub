import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import RouteMap from '../RouteMap';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="route-map-container">{children}</div>,
  TileLayer: () => <div data-testid="route-tile-layer" />,
  Marker: ({ children }) => <div data-testid="route-marker">{children}</div>,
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

vi.mock('../../services/geocodeService', () => ({
  geocodeAddress: vi.fn().mockResolvedValue({ lat: 51.4518, lng: 5.4815 }),
}));

describe('RouteMap Unit Tests', () => {
  it('rendert kaartcontainer, markers en polyline voor actieve stops', async () => {
    const stops = [
      {
        id: 1,
        sequenceOrder: 1,
        orderNumber: 'ORD-1001',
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
        orderNumber: 'ORD-1002',
        recipientName: 'Klant 2',
        address: 'Markt 1',
        city: 'Helmond',
        status: 'PENDING',
      },
    ];

    render(<RouteMap stops={stops} />);

    await waitFor(() => {
      expect(screen.getByTestId('route-map-container')).toBeDefined();
      expect(screen.getAllByTestId('route-marker').length).toBeGreaterThanOrEqual(1);
    });
  });
});
