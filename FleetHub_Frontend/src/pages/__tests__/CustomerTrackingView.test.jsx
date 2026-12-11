import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import CustomerTrackingView from '../CustomerTrackingView';
import * as trackingService from '../../services/trackingService';

vi.mock('../../services/trackingService', () => ({
  fetchTrackingInfo: vi.fn(),
}));

vi.mock('../../components/CustomerTrackingMap', () => ({
  default: ({ address }) => (
    <div data-testid="customer-tracking-map">Live Map voor {address}</div>
  ),
}));

describe('CustomerTrackingView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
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
      completedAt: null,
      stopsRemaining: 1,
      destinationLatitude: 51.4518,
      destinationLongitude: 5.4815,
      driverLatitude: 51.449,
      driverLongitude: 5.475,
    });

    render(<CustomerTrackingView />);

    const input = screen.getByLabelText('Ordernummer');
    fireEvent.change(input, { target: { value: 'ORD-1001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Zoek pakket' }));

    await waitFor(() => {
      expect(screen.getByText('ORD-1001')).toBeDefined();
      expect(screen.getByText('Fontys Rachelsmolen R1')).toBeDefined();
      expect(screen.getByTestId('eta-banner')).toBeDefined();
      expect(screen.getByTestId('customer-tracking-map')).toBeDefined();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Kopieer link' }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
      expect(screen.getByText('Link gekopieerd')).toBeDefined();
    });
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
      completedAt: null,
      stopsRemaining: 3,
      destinationLatitude: 51.4886,
      destinationLongitude: 5.6552,
      driverLatitude: null,
      driverLongitude: null,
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

    trackingService.fetchTrackingInfo
      .mockResolvedValueOnce({
        orderNumber: 'ORD-1001',
        recipientName: 'Fontys',
        address: 'Rachelsmolen 1',
        city: 'Eindhoven',
        status: 'PENDING',
        estimatedArrival: new Date(Date.now() + 15 * 60000).toISOString(),
        completedAt: null,
        stopsRemaining: 1,
        destinationLatitude: 51.4518,
        destinationLongitude: 5.4815,
        driverLatitude: 51.449,
        driverLongitude: 5.475,
      })
      .mockResolvedValueOnce({
        orderNumber: 'ORD-1001',
        recipientName: 'Fontys',
        address: 'Rachelsmolen 1',
        city: 'Eindhoven',
        status: 'DELIVERED',
        estimatedArrival: null,
        completedAt: new Date().toISOString(),
        stopsRemaining: 0,
        destinationLatitude: 51.4518,
        destinationLongitude: 5.4815,
        driverLatitude: null,
        driverLongitude: null,
      });

    render(<CustomerTrackingView initialOrderNumber="ORD-1001" />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('customer-tracking-map')).toBeDefined();

    // Spoel 5 seconden vooruit voor de live status-poll
    await act(async () => {
      vi.advanceTimersByTime(5000);
      await Promise.resolve();
    });

    expect(screen.queryByTestId('customer-tracking-map')).toBeNull();
    expect(screen.getAllByText('Bezorgd').length).toBeGreaterThan(0);
  });

  it('toont FAILED_NOT_HOME status correct zonder ETA-banner of live kaart', async () => {
    trackingService.fetchTrackingInfo.mockResolvedValueOnce({
      orderNumber: 'ORD-1004',
      recipientName: 'Piet Bakker',
      address: 'Markt 5',
      city: 'Eindhoven',
      status: 'FAILED_NOT_HOME',
      estimatedArrival: null,
      completedAt: new Date().toISOString(),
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
    trackingService.fetchTrackingInfo.mockRejectedValueOnce(
      new Error('Order with number ORD-9999 not found')
    );

    render(<CustomerTrackingView initialOrderNumber="ORD-9999" />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeDefined();
      expect(screen.getByText('Zending niet gevonden')).toBeDefined();
    });
  });
});
