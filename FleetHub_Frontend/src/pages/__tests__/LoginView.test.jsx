import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import LoginView from '../LoginView';
import * as authService from '../../services/authService';

vi.mock('../../services/authService', () => ({
  login: vi.fn(),
}));

describe('LoginView Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rendert het loginformulier en logt succesvol in', async () => {
    const mockUser = { id: 1, email: 'driver1@fleethub.nl', role: 'ROLE_COURIER' };
    authService.login.mockResolvedValueOnce(mockUser);
    const onLoginSuccess = vi.fn();

    render(<LoginView onLoginSuccess={onLoginSuccess} />);

    fireEvent.change(screen.getByLabelText(/E-mailadres/i), {
      target: { value: 'driver1@fleethub.nl' },
    });
    fireEvent.change(screen.getByLabelText(/Wachtwoord/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Inloggen bij FleetHub/i }));

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith('driver1@fleethub.nl', 'password123');
      expect(onLoginSuccess).toHaveBeenCalledWith(mockUser);
    });
  });

  it('toont een foutmelding bij ongeldige inloggegevens', async () => {
    authService.login.mockRejectedValueOnce(new Error('Ongeldige inloggegevens'));

    render(<LoginView onLoginSuccess={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/E-mailadres/i), {
      target: { value: 'fout@fleethub.nl' },
    });
    fireEvent.change(screen.getByLabelText(/Wachtwoord/i), {
      target: { value: 'verkeerd' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Inloggen bij FleetHub/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ongeldige inloggegevens/i)).toBeDefined();
    });
  });

  it('vult demo-gegevens in via de snelknoppen voor Chauffeur en Planner', () => {
    render(<LoginView onLoginSuccess={vi.fn()} />);

    const demoButtons = screen.getAllByRole('button').filter(
        (btn) => !/Inloggen bij FleetHub/i.test(btn.textContent || '')
    );

    demoButtons.forEach((btn) => {
      fireEvent.click(btn);
    });

    const emailInput = screen.getByLabelText(/E-mailadres/i);
    expect(emailInput.value).toContain('@');
  });
});