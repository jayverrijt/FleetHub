import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';

vi.mock('../services/authService', () => ({
  getCurrentUser: vi.fn(),
  logout: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../pages/CustomerTrackingView', () => ({
  default: ({ initialOrderNumber }) => (
    <div data-testid="tracking-view">Track & Trace: {initialOrderNumber || 'leeg'}</div>
  ),
}));

vi.mock('../pages/RouteView', () => ({
  default: () => <div data-testid="route-view">Chauffeur Route View</div>,
}));

vi.mock('../pages/LoginView', () => ({
  default: ({ onLoginSuccess }) => (
    <div data-testid="login-view">
      <button
        type="button"
        onClick={() =>
          onLoginSuccess({
            email: 'dispatcher@fleethub.nl',
            fullName: 'Planner',
            role: 'ROLE_DISPATCHER',
          })
        }
      >
        Mock Dispatcher Login
      </button>
    </div>
  ),
}));

describe('App Navigation & Role Routing Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, '', '/');
  });

  it('toont LoginView wanneer er geen gebruiker is ingelogd en schakelt naar Track & Trace', () => {
    authService.getCurrentUser.mockReturnValue(null);

    render(<App />);

    expect(screen.getByTestId('login-view')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Track & Trace/i }));
    expect(screen.getByTestId('tracking-view')).toBeDefined();
  });

  it('opent direct Track & Trace wanneer ?track=ORD-1001 in de URL staat', () => {
    window.history.replaceState({}, '', '/?track=ORD-1001');
    authService.getCurrentUser.mockReturnValue(null);

    render(<App />);

    expect(screen.getByText('Track & Trace: ORD-1001')).toBeDefined();
  });

  it('rendert RouteView voor ROLE_COURIER en logt netjes uit', async () => {
    authService.getCurrentUser.mockReturnValue({
      email: 'driver1@fleethub.nl',
      fullName: 'Jan de Vries',
      role: 'ROLE_COURIER',
    });

    render(<App />);

    expect(screen.getByTestId('route-view')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Uitloggen/i }));
    await waitFor(() => {
      expect(authService.logout).toHaveBeenCalled();
      expect(screen.getByTestId('login-view')).toBeDefined();
    });
  });

  it('rendert het Dispatcher Dashboard na inloggen als ROLE_DISPATCHER', () => {
    authService.getCurrentUser.mockReturnValue(null);

    render(<App />);

    fireEvent.click(screen.getByText('Mock Dispatcher Login'));
    expect(screen.getByText(/Fleet Dashboard — Dispatcher Overzicht/i)).toBeDefined();
  });
});
