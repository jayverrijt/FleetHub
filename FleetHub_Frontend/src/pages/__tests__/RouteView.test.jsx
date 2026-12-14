import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RouteView from '../RouteView';
import * as stopService from '../../services/stopService';

vi.mock('../../services/stopService', () => ({
  fetchDriverRoutes: vi.fn(),
  fetchStopsForRoute: vi.fn(),
  updateStopStatus: vi.fn(),
}));

vi.mock('../../components/RouteMap', () => ({
  default: ({ stops, onSelectStop }) => (
      <div data-testid="mock-route-map">
        Kaart ({stops?.length || 0} stops)
        {stops?.[0] && onSelectStop && (
            <button type="button" onClick={() => onSelectStop(stops[0])}>
              Selecteer kaartstop
            </button>
        )}
      </div>
  ),
}));

vi.mock('../../hooks/useDriverLocationBroadcaster', () => ({
  useDriverLocationBroadcaster: vi.fn(() => ({
    isConnected: true,
    lastPosition: { latitude: 51.45, longitude: 5.48, speed: 10 },
    geoError: null,
  })),
}));

describe('RouteView Unit Tests', () => {
  const mockRoutes = [
    {
      id: 104,
      name: 'Route #104 - Eindhoven & Helmond',
      status: 'IN_PROGRESS',
    },
  ];

  const mockStops = [
    {
      id: 1,
      sequenceOrder: 1,
      status: 'DELIVERED',
      recipientName: 'Piet Bakker',
      orderNumber: 'ORD-1001',
      address: 'Markt 12',
      city: 'Eindhoven',
      latitude: 51.4416,
      longitude: 5.4697,
    },
    {
      id: 2,
      sequenceOrder: 2,
      status: 'PENDING',
      recipientName: 'Jan de Vries',
      orderNumber: 'ORD-1002',
      address: 'Rachelsmolen 1',
      city: 'Eindhoven',
      latitude: 51.4518,
      longitude: 5.4815,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    stopService.fetchDriverRoutes.mockResolvedValue(mockRoutes);
    stopService.fetchStopsForRoute.mockResolvedValue(mockStops);
    stopService.updateStopStatus.mockResolvedValue({ ...mockStops[1], status: 'DELIVERED' });
  });

  it('selecteert route, wisselt tussen lijst en kaart, opent actieve stop en rondt bezorging af', async () => {
    render(<RouteView currentUser={{ userId: 1, fullName: 'Jan de Vries' }} />);

    // 1. Klik op Route #104 in het route-overzicht
    const routeCard = await screen.findByText(/Route #104 - Eindhoven & Helmond/i);
    fireEvent.click(routeCard);

    await waitFor(() => {
      expect(stopService.fetchStopsForRoute).toHaveBeenCalledWith(104);
      expect(screen.getByText(/Stoppenlijst \(2\)/i)).toBeDefined();
    });

    // 2. Test tabwissel naar Kaart & Route en weer terug naar Stoppenlijst
    fireEvent.click(screen.getByRole('button', { name: /Kaart & Route/i }));
    expect(screen.getByTestId('mock-route-map')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Stoppenlijst/i }));

    // 3. Klik op 'Continue' om direct het bezorgscherm voor Stop #2 te openen
    fireEvent.click(screen.getByRole('button', { name: /Continue|Start Rit/i }));

    expect(screen.getByText(/ORD-1002/i)).toBeDefined();
    expect(screen.getByText(/GPS Live Streaming/i)).toBeDefined();

    // 4. Rond de actieve stop af als Geleverd
    const deliveredBtn = screen.getByRole('button', { name: /^Geleverd$/i });
    fireEvent.click(deliveredBtn);

    await waitFor(() => {
      expect(stopService.updateStopStatus).toHaveBeenCalledWith(2, 'DELIVERED');
      expect(window.alert).toHaveBeenCalledWith(
          'Gefeliciteerd! Alle stops van deze route zijn voltooid.'
      );
      expect(screen.getAllByText('DELIVERED')).toHaveLength(2);
    });
  });

  it('kan vanuit het bezorgscherm terugkeren naar het overzicht en route-selectie', async () => {
    render(<RouteView currentUser={{ userId: 1, fullName: 'Jan de Vries' }} />);

    fireEvent.click(await screen.findByText(/Route #104 - Eindhoven & Helmond/i));
    await screen.findByText(/Stoppenlijst \(2\)/i);

    fireEvent.click(screen.getByRole('button', { name: /Continue|Start Rit/i }));
    expect(screen.getByText(/ORD-1002/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /← Terug naar overzicht/i }));
    expect(screen.getByText(/Stoppenlijst \(2\)/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /← Kies een andere route/i }));
    expect(screen.getByText(/Toegewezen Routes/i)).toBeDefined();
  });
});