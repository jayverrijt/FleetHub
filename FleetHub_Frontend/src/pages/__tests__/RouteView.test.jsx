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
  default: ({ stops, onSelectStop, onRouteCalculated }) => (
    <div data-testid="mock-route-map">
      Kaart ({stops?.length || 0} stops)
      {stops?.[0] && onSelectStop && (
        <button type="button" onClick={() => onSelectStop(stops[0])}>
          Selecteer kaartstop
        </button>
      )}
      {onRouteCalculated && (
        <button
          type="button"
          onClick={() => onRouteCalculated({ durationMinutes: 14, distanceKm: '9.2' })}
        >
          Simuleer route info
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
    {
      id: 3,
      sequenceOrder: 3,
      status: 'PENDING',
      recipientName: 'Karel Jansen',
      orderNumber: 'ORD-1003',
      address: 'Kerkstraat 5',
      city: 'Helmond',
      latitude: 51.4728,
      longitude: 5.6542,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'open').mockImplementation(() => null);
    stopService.fetchDriverRoutes.mockResolvedValue(mockRoutes);
    stopService.fetchStopsForRoute.mockResolvedValue(mockStops);
    stopService.updateStopStatus.mockImplementation(async (id, status) => ({ id, status }));
  });

  it('selecteert route, wisselt tussen lijst en kaart, opent navigatie en rondt stops af', async () => {
    render(<RouteView currentUser={{ userId: 1, fullName: 'Jan de Vries' }} />);

    const routeCard = await screen.findByText(/Route #104 - Eindhoven & Helmond/i);
    fireEvent.click(routeCard);

    await waitFor(() => {
      expect(stopService.fetchStopsForRoute).toHaveBeenCalledWith(104);
      expect(screen.getByText(/Stoppenlijst \(3\)/i)).toBeDefined();
    });

    // Klikken op een stopkaart vóór het starten van de rit is geblokkeerd (disabled)
    const firstStopCard = screen.getByText('Piet Bakker').closest('button');
    expect(firstStopCard.disabled).toBe(true);

    // Tabwissel naar Kaart & Route en weer terug
    fireEvent.click(screen.getByRole('button', { name: /Kaart & Route/i }));
    expect(screen.getByTestId('mock-route-map')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Stoppenlijst/i }));

    // Start / hervat rit -> opent Stop #2
    fireEvent.click(screen.getByRole('button', { name: /Continue|Start Rit/i }));
    expect(screen.getByText(/ORD-1002/i)).toBeDefined();

    // Simuleer berekende OSRM-route en open Google Maps navigatie
    fireEvent.click(screen.getByText('Simuleer route info'));
    expect(screen.getByText(/~14 min/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Start Navigatie/i }));
    expect(window.open).toHaveBeenCalledWith(
      expect.stringContaining('https://www.google.com/maps/dir/?api=1&origin=51.45,5.48'),
      '_blank',
      'noopener,noreferrer'
    );

    // Markeer Stop #2 als Niet Thuis -> gaat automatisch door naar Stop #3
    fireEvent.click(screen.getByRole('button', { name: /^Niet Thuis$/i }));
    await waitFor(() => {
      expect(stopService.updateStopStatus).toHaveBeenCalledWith(2, 'FAILED_NOT_HOME');
      expect(screen.getByText(/ORD-1003/i)).toBeDefined();
    });

    // Markeer Stop #3 als Geleverd -> route voltooid
    fireEvent.click(screen.getByRole('button', { name: /^Geleverd$/i }));
    await waitFor(() => {
      expect(stopService.updateStopStatus).toHaveBeenCalledWith(3, 'DELIVERED');
      expect(window.alert).toHaveBeenCalledWith(
        'Gefeliciteerd! Alle stops van deze route zijn voltooid.'
      );
    });
  });

  it('kan vanuit het bezorgscherm terugkeren naar overzicht, via lijstkaart of kaartstop heropenen en naar routes terugkeren', async () => {
    render(<RouteView currentUser={{ userId: 1, fullName: 'Jan de Vries' }} />);

    fireEvent.click(await screen.findByText(/Route #104 - Eindhoven & Helmond/i));
    await screen.findByText(/Stoppenlijst \(3\)/i);

    fireEvent.click(screen.getByRole('button', { name: /Continue|Start Rit/i }));
    fireEvent.click(screen.getByRole('button', { name: /← Terug naar overzicht/i }));

    // Nu rit actief is, klik op Stop #3 in de stoppenlijst
    fireEvent.click(screen.getByText('Karel Jansen').closest('button'));
    expect(screen.getByText(/ORD-1003/i)).toBeDefined();

    // Terug naar overzicht en test 'Volgende stop' footerknop
    fireEvent.click(screen.getByRole('button', { name: /← Terug naar overzicht/i }));
    fireEvent.click(screen.getByRole('button', { name: /Volgende stop:/i }));
    expect(screen.getByText(/ORD-1002/i)).toBeDefined();

    // Terug naar overzicht -> kaart-tab -> klik op kaartmarker -> terug naar routes
    fireEvent.click(screen.getByRole('button', { name: /← Terug naar overzicht/i }));
    fireEvent.click(screen.getByRole('button', { name: /Kaart & Route/i }));
    fireEvent.click(screen.getByText('Selecteer kaartstop'));
    expect(screen.getByText(/ORD-1001/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /← Terug naar overzicht/i }));
    fireEvent.click(screen.getByRole('button', { name: /← Kies een andere route/i }));
    expect(screen.getByText(/Toegewezen Routes/i)).toBeDefined();
  });

  it('toont lege melding als er geen routes zijn en vangt fouten af bij ophalen van stops', async () => {
    stopService.fetchDriverRoutes.mockResolvedValueOnce([]);
    const { unmount } = render(<RouteView currentUser={{ userId: 1, fullName: 'Jan de Vries' }} />);

    expect(await screen.findByText(/Geen toegewezen routes gevonden/i)).toBeDefined();
    unmount();

    stopService.fetchDriverRoutes.mockResolvedValueOnce(mockRoutes);
    stopService.fetchStopsForRoute.mockRejectedValueOnce(new Error('Server timeout'));
    render(<RouteView currentUser={{ userId: 1, fullName: 'Jan de Vries' }} />);

    fireEvent.click(await screen.findByText(/Route #104 - Eindhoven & Helmond/i));
    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('Fout bij het laden van stops: Server timeout');
    });
  });
});
