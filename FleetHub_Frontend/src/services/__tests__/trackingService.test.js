import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchTrackingInfo } from '../trackingService';
import * as apiClient from '../apiClient';

vi.mock('../apiClient', () => ({
  apiFetch: vi.fn(),
}));

describe('trackingService Unit Tests (US2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('roept /tracking/{orderNumber} aan met GET en foutmelding', async () => {
    const mockResponse = { orderNumber: 'ORD-1001', status: 'PENDING' };
    apiClient.apiFetch.mockResolvedValueOnce(mockResponse);

    const result = await fetchTrackingInfo('ORD-1001');

    expect(apiClient.apiFetch).toHaveBeenCalledWith(
      '/tracking/ORD-1001',
      { method: 'GET' },
      'Bestelling ORD-1001 niet gevonden'
    );
    expect(result).toEqual(mockResponse);
  });

  it('geeft foutmeldingen van apiFetch door bij ongeldig of onbekend ordernummer', async () => {
    apiClient.apiFetch.mockRejectedValueOnce(new Error('Order not found'));

    await expect(fetchTrackingInfo('ORD-9999')).rejects.toThrow('Order not found');
  });
});
