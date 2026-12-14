import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import CustomerTrackingView from '../CustomerTrackingView';
import * as trackingService from '../../services/trackingService';

vi.mock('../../services/trackingService', () => ({
  fetchTrackingInfo: vi.fn(),
}));

vi.mock('../../components/CustomerTrackingMap', () => ({
  default: ({ address, onRouteCalculated }) => (
    <div data-testid="customer-tracking-map">
      Live Map voor {address}
      {onRouteCalculated && (
        <button
          type="button"
          onClick={() => onRouteCalculated({ durationMinutes: 24, distanceKm: '16.5' })}
        >
          Simuleer OSRM route
        </button>
      )}
    </div>
  ),
}));

describe('CustomerTrackingView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('toont initiële lege staat wanneer geen ordernummer is opgegeven', () => {
    render(<CustomerTrackingView />);
    expect(screen.getByText('Volg je zending')).toBeDefined();
    expect(screen.getByText('Nog geen order geselecteerd')).toBeDefined();
  });

  it('laadt ordergegevens, toont ETA + live map bij stopsRemaining=1, en kopieert share-link', async () => {
    const futureEta = new Date(Date.now() + 25 * 60000).toISOString();
    trackingService.fetchTrackingInfo.mockResolvedValueOnce({
      orderNumber: 'ORD-1001',
      recipientName: 'Fontys Rachelsmolen R1',
      address: 'Rachelsmolen 1',
      city: 'Eindhoven',
      status: 'PENDING',
      estimatedArrival: futureEta,
      stopsRemaining: 1,
      driverLatitude: 51.4518,
      driverLongitude: 5.4815,
      destinationLatitude: 51.4728,
      destinationLongitude: 5.6542,
    });

    Object.assign(navigator, {
      clipboard: { writeText: vi.fn() },
    });

    render(<CustomerTrackingView />);

    fireEvent.change(screen.getByPlaceholderText(/Voer je ordernummer in/i), {
      target: { value: 'ORD-1001' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Zoek pakket' }));

    await waitFor(() => {
      expect(screen.getByText('ORD-1001')).toBeDefined();
      expect(screen.getByText('Fontys Rachelsmolen R1')).toBeDefined();
      expect(screen.getByTestId('eta-banner')).toBeDefined();
      expect(screen.getByTestId('customer-tracking-map')).toBeDefined();
    });

    // Controleer OSRM-rijtijd update (ca. 24 min.)
    fireEvent.click(screen.getByText('Simuleer OSRM route'));
    expect(screen.getByText(/ca\.\s*24\s*min\./i)).toBeDefined();

    // Kopieer link
    fireEvent.click(screen.getByRole('button', { name: 'Kopieer link' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining('/?track=ORD-1001')
    );
  });

  it('verbergt de live kaart wanneer er nog tussenstops zijn en toont tussenstop-teller', async () => {
    const futureEta = new Date(Date.now() + 90 * 60000).toISOString();
    trackingService.fetchTrackingInfo.mockResolvedValueOnce({
      orderNumber: 'ORD-1003',
      recipientName: 'Klant Helmond',
      address: 'Kievitstraat 36',
      city: 'Helmond',
      status: 'PENDING',
      estimatedArrival: futureEta,
      stopsRemaining: 3,
      driverLatitude: null,
      driverLongitude: null,
      destinationLatitude: 51.47,
      destinationLongitude: 5.65,
    });

    render(<CustomerTrackingView initialOrderNumber="ORD-1003" />);

    await waitFor(() => {
      expect(screen.getByText('ORD-1003')).toBeDefined();
      expect(screen.getByText('Nog 2 tussenstops voor jouw bezorging')).toBeDefined();
      expect(screen.queryByTestId('customer-tracking-map')).toBeNull();
    });
  });

  it('verbergt de kaart automatisch na polling wanneer bezorging is voltooid (DELIVERED)', async () => {
    vi.useFakeTimers();

    const futureEta = new Date(Date.now() + 15 * 60000).toISOString();
    trackingService.fetchTrackingInfo
      .mockResolvedValueOnce({
        orderNumber: 'ORD-1001',
        recipientName: 'Fontys',
        address: 'Rachelsmolen 1',
        city: 'Eindhoven',
        status: 'PENDING',
        estimatedArrival: futureEta,
        stopsRemaining: 1,
        driverLatitude: 51.45,
        driverLongitude: 5.48,
        destinationLatitude: 51.4518,
        destinationLongitude: 5.4815,
      })
      .mockResolvedValueOnce({
        orderNumber: 'ORD-1001',
        recipientName: 'Fontys',
        address: 'Rachelsmolen 1',
        city: 'Eindhoven',
        status: 'DELIVERED',
        completedAt: new Date().toISOString(),
        stopsRemaining: 0,
      });

    render(<CustomerTrackingView initialOrderNumber="ORD-1001" />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(screen.getByTestId('customer-tracking-map')).toBeDefined();

    // Spoel 5 seconden vooruit voor de live status-poll
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(screen.queryByTestId('customer-tracking-map')).toBeNull();
    expect(screen.getByText(/Je pakket is succesvol afgeleverd/i)).toBeDefined();
  });

  it('toont FAILED_NOT_HOME status correct zonder ETA-banner of live kaart', async () => {
    trackingService.fetchTrackingInfo.mockResolvedValueOnce({
      orderNumber: 'ORD-1004',
      recipientName: 'Piet',
      address: 'Kerkstraat 1',
      city: 'Eindhoven',
      status: 'FAILED_NOT_HOME',
      stopsRemaining: 0,
    });

    render(<CustomerTrackingView initialOrderNumber="ORD-1004" />);

    await waitFor(() => {
      expect(screen.getByText('Niet thuis — nieuwe poging volgt')).toBeDefined();
      expect(screen.queryByTestId('eta-banner')).toBeNull();
      expect(screen.queryByTestId('customer-tracking-map')).toBeNull();
    });
  });

  it('toont een foutmelding wanneer het ordernummer niet bestaat', async () => {
    trackingService.fetchTrackingInfo.mockRejectedValueOnce(new Error('Zending niet gevonden'));

    render(<CustomerTrackingView initialOrderNumber="ORD-9999" />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeDefined();
      expect(screen.getByText('Zending niet gevonden')).toBeDefined();
    });
  });
});
