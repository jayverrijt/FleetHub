import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchTrackingInfo } from '../trackingService';
import * as apiClient from '../apiClient';

vi.mock('../apiClient', () => ({
  apiFetch: vi.fn()
}));

describe('trackingService Unit Tests (US2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('UT-TRK-01: haalt track & trace informatie op voor een geldig ordernummer', async () => {
    const mockData = {
      orderNumber: 'ORD-1001',
      recipientName: 'Jan de Vries',
      status: 'PENDING'
    };
    apiClient.apiFetch.mockResolvedValueOnce(mockData);

    const result = await fetchTrackingInfo('  ORD-1001  ');

    expect(result).toEqual(mockData);
    expect(apiClient.apiFetch).toHaveBeenCalledWith(
        '/tracking/ORD-1001',
        { method: 'GET' },
        'Bestelling   ORD-1001   niet gevonden'
    );
  });

  it('UT-TRK-02: gooit een foutmelding bij een leeg of ongeldig ordernummer', async () => {
    await expect(fetchTrackingInfo('')).rejects.toThrow('Vul een geldig ordernummer in.');
    await expect(fetchTrackingInfo('   ')).rejects.toThrow('Vul een geldig ordernummer in.');
    await expect(fetchTrackingInfo(null)).rejects.toThrow('Vul een geldig ordernummer in.');

    expect(apiClient.apiFetch).not.toHaveBeenCalled();
  });
});