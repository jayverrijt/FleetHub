import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    initTelemetrySocket,
    sendDriverLocation,
    disconnectTelemetrySocket
} from '../telemetryService';

let capturedConfig = null;
const mockPublish = vi.fn();
const mockDeactivate = vi.fn();

vi.mock('@stomp/stompjs', () => {
    class MockClient {
        constructor(config) {
            capturedConfig = config;
            Object.assign(this, config);
            this.activate = vi.fn(() => {
                if (config.onConnect) config.onConnect();
            });
            this.deactivate = mockDeactivate;
            this.publish = mockPublish;
            this.connected = true;
        }
    }

    return { Client: MockClient };
});

describe('telemetryService Unit Tests (US3a)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        capturedConfig = null;
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('UT-FE-TEL-01: initialiseert STOMP client en vangt onStompError met message en body af (regels 12, 28-32)', () => {
        const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const onConnectedMock = vi.fn();

        initTelemetrySocket(onConnectedMock);

        expect(onConnectedMock).toHaveBeenCalledTimes(1);
        expect(logSpy).toHaveBeenCalled();

        capturedConfig.onStompError({ headers: { message: 'Broker Crash Fout' }, body: 'Details' });
        capturedConfig.onStompError({ headers: {}, body: 'Alleen body melding' });

        expect(errorSpy).toHaveBeenCalledTimes(2);

        logSpy.mockRestore();
        errorSpy.mockRestore();
    });

    it('UT-FE-TEL-02: sendDriverLocation publiceert payload naar /app/driver/location', () => {
        initTelemetrySocket();

        const samplePayload = {
            driverId: 101,
            latitude: 51.4416,
            longitude: 5.4697,
            speed: 12.5
        };

        sendDriverLocation(samplePayload);

        expect(mockPublish).toHaveBeenCalledWith({
            destination: '/app/driver/location',
            body: JSON.stringify(samplePayload)
        });
    });

    it('UT-FE-TEL-03: sendDriverLocation waarschuwt indien STOMP socket niet verbonden is', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        disconnectTelemetrySocket();

        sendDriverLocation({ latitude: 51.44 });

        expect(warnSpy).toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    it('UT-FE-TEL-04: disconnectTelemetrySocket deactiveert actieve client', () => {
        initTelemetrySocket();
        disconnectTelemetrySocket();

        expect(mockDeactivate).toHaveBeenCalledTimes(1);
    });

    it('UT-FE-TEL-05: disconnectTelemetrySocket is idempotent wanneer client reeds null is', () => {
        disconnectTelemetrySocket();
        expect(() => disconnectTelemetrySocket()).not.toThrow();
    });
});