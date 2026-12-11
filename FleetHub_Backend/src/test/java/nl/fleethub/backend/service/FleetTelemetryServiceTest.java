package nl.fleethub.backend.service;

import nl.fleethub.backend.dto.DriverLocationPayload;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Collection;

import static org.junit.jupiter.api.Assertions.*;

class FleetTelemetryServiceTest {

    private FleetTelemetryService fleetTelemetryService;

    @BeforeEach
    void setUp() {
        fleetTelemetryService = new FleetTelemetryService();
    }

    @Test
    @DisplayName("UT-TEL-SVC-01: Slaat geldige telemetrie op per vehicleId en geeft snapshot terug")
    void recordTelemetry_ValidPayload_StoresInSnapshot() {
        DriverLocationPayload payload = new DriverLocationPayload(
                1L,
                "Jan de Vries",
                10L,
                51.4416,
                5.4697,
                14.0,
                90.0,
                Instant.now()
        );

        DriverLocationPayload result = fleetTelemetryService.recordTelemetry(payload);
        Collection<DriverLocationPayload> snapshot = fleetTelemetryService.getActiveFleetSnapshot();

        assertEquals(payload, result);
        assertEquals(1, snapshot.size());
        assertEquals(51.4416, snapshot.iterator().next().getLatitude());
    }

    @Test
    @DisplayName("UT-TEL-SVC-02: Negeert null payload of payload zonder vehicleId")
    void recordTelemetry_NullOrMissingVehicleId_DoesNotStore() {
        assertNull(fleetTelemetryService.recordTelemetry(null));

        DriverLocationPayload withoutVehicle = new DriverLocationPayload();
        withoutVehicle.setDriverId(1L);
        withoutVehicle.setLatitude(51.45);
        withoutVehicle.setLongitude(5.48);

        fleetTelemetryService.recordTelemetry(withoutVehicle);
        assertTrue(fleetTelemetryService.getActiveFleetSnapshot().isEmpty());
    }
}
