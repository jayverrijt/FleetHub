import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import StopList from '../StopList';
import StopCard from '../StopCard';

describe('StopList & StopCard Unit Tests', () => {
  const sampleStops = [
    {
      id: 1,
      sequenceOrder: 1,
      orderNumber: 'ORD-1001',
      recipientName: 'Jan de Vries',
      address: 'Kerkstraat 12',
      city: 'Eindhoven',
      status: 'PENDING',
    },
    {
      id: 2,
      sequenceOrder: 2,
      orderNumber: 'ORD-1002',
      recipientName: 'Sophie Jansen',
      address: 'Kievitstraat 36',
      city: 'Helmond',
      status: 'DELIVERED',
    },
  ];

  it('StopList toont lege melding wanneer er geen stops zijn', () => {
    render(<StopList stops={[]} onStatusUpdate={vi.fn()} />);
    expect(
      screen.getByText('Er zijn momenteel geen actieve stops toegewezen aan deze rit.')
    ).toBeDefined();
  });

  it('StopList rendert alle stops en geeft statuswijzigingen door via onStatusUpdate', () => {
    const handleStatusUpdate = vi.fn();
    render(<StopList stops={sampleStops} onStatusUpdate={handleStatusUpdate} />);

    expect(screen.getByText(/Jan de Vries/i)).toBeDefined();
    expect(screen.getByText(/Sophie Jansen/i)).toBeDefined();

    const deliverBtn = screen.getByRole('button', { name: /Geleverd/i });
    fireEvent.click(deliverBtn);
    expect(handleStatusUpdate).toHaveBeenCalledWith(1, 'DELIVERED');
  });

  it('StopCard roept onStatusUpdate aan voor FAILED_NOT_HOME en toont Afgehandeld na afronding', () => {
    const handleStatusUpdate = vi.fn();
    const { rerender } = render(
      <StopCard stop={sampleStops[0]} onStatusUpdate={handleStatusUpdate} />
    );

    const failedBtn = screen.getByRole('button', { name: /Niet Thuis/i });
    fireEvent.click(failedBtn);
    expect(handleStatusUpdate).toHaveBeenCalledWith(1, 'FAILED_NOT_HOME');

    rerender(<StopCard stop={sampleStops[1]} onStatusUpdate={handleStatusUpdate} />);
    expect(screen.getByText('Afgehandeld')).toBeDefined();
  });
});
