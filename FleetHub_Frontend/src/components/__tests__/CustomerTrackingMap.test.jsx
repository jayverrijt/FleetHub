import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CustomerTrackingMap from '../CustomerTrackingMap';

const mockInvalidateSize = vi.fn();
const mockFitBounds = vi.fn();
const mockSetView = vi.fn();

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="leaflet-map-container">{children}</div>,
  TileLayer: () => <div data-testid="leaflet-tile-layer" />,
  Marker: ({ children }) => <div data-testid="leaflet-marker">{children}</div>,
  Popup: ({ children }) => <div data-testid="leaflet-popup">{children}</div>,
  Polyline: () => <div data-testid="leaflet-polyline" />,
  useMap: () => ({
    invalidateSize: mockInvalidateSize,
    fitBounds: mockFitBounds,
    setView: mockSetView,
  }),
}));

vi.mock('leaflet', () => ({
  default: {
    divIcon: vi.fn((opts) => opts),
    latLngBounds: vi.fn((coords) => coords),
  },
}));

describe('CustomerTrackingMap (US2 Live Driver Map)', () => {
  it('rendert niets wanneer chauffeur- of bestemmings-coördinaten ontbreken', () => {
    const { container: missingDriver } = render(
      <CustomerTrackingMap
        driverLatitude={null}
        driverLongitude={null}
        destinationLatitude={51.4518}
        destinationLongitude={5.4815}
      />
    );
    expect(missingDriver.firstChild).toBeNull();

    const { container: missingDest } = render(
      <CustomerTrackingMap
        driverLatitude={51.449}
        driverLongitude={5.475}
        destinationLatitude={null}
        destinationLongitude={null}
      />
    );
    expect(missingDest.firstChild).toBeNull();
  });

  it('rendert de interactieve kaart, routelijn en markers wanneer chauffeur onderweg is', () => {
    render(
      <CustomerTrackingMap
        driverLatitude={51.449}
        driverLongitude={5.475}
        destinationLatitude={51.4518}
        destinationLongitude={5.4815}
        address="Rachelsmolen 1, Eindhoven"
      />
    );

    expect(screen.getByTestId('customer-tracking-map')).toBeDefined();
    expect(screen.getByText('Chauffeur is nu onderweg naar jouw adres')).toBeDefined();
    expect(screen.getByText('Rachelsmolen 1, Eindhoven')).toBeDefined();
    expect(screen.getAllByTestId('leaflet-marker')).toHaveLength(2);
    expect(mockInvalidateSize).toHaveBeenCalled();
    expect(mockFitBounds).toHaveBeenCalled();
  });

  it('toont fallback-tekst in de bestemmingspopup wanneer address ontbreekt', () => {
    render(
      <CustomerTrackingMap
        driverLatitude={51.449}
        driverLongitude={5.475}
        destinationLatitude={51.4518}
        destinationLongitude={5.4815}
      />
    );

    expect(screen.getByText('Jouw bezorgadres')).toBeDefined();
  });
});
