package nl.fleethub.backend.service;

import nl.fleethub.backend.dto.CreateStopRequest;
import nl.fleethub.backend.dto.CustomerTrackingResponse;
import nl.fleethub.backend.dto.DriverLocationPayload;
import nl.fleethub.backend.model.DeliveryStop;
import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.model.StopStatus;
import nl.fleethub.backend.repository.interfaces.RouteRepository;
import nl.fleethub.backend.repository.interfaces.StopRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StopServiceTest {

    @Mock
    private StopRepository stopRepository;

    @Mock
    private RouteRepository routeRepository;

    @Mock
    private GeocodingService geocodingService;

    @Mock(lenient = true)
    private FleetTelemetryService fleetTelemetryService;

    @InjectMocks
    private StopService stopService;

    private DeliveryStop sampleStop;

    @BeforeEach
    void setUp() {
        sampleStop = new DeliveryStop(1L, "ORD-1001", "Jan de Vries", "Kerkstraat 12", "Eindhoven", 1, StopStatus.PENDING, 101L);
        when(fleetTelemetryService.getActiveFleetSnapshot()).thenReturn(List.of());
    }

    @Test
    @DisplayName("UT-01: Actieve stops ophalen voor chauffeur")
    void getActiveStopsForDriver_Success() {
        when(stopRepository.findActiveByDriverId(101L)).thenReturn(List.of(sampleStop));

        List<DeliveryStop> result = stopService.getActiveStopsForDriver(101L);

        assertEquals(1, result.size());
        assertEquals("ORD-1001", result.getFirst().getOrderNumber());
        verify(stopRepository, times(1)).findActiveByDriverId(101L);
    }

    @Test
    @DisplayName("UT-02: Lege lijst retourneren wanneer chauffeur geen actieve ritten heeft")
    void getActiveStopsForDriver_EmptyRoute_ReturnsEmptyList() {
        when(stopRepository.findActiveByDriverId(101L)).thenReturn(List.of());

        List<DeliveryStop> result = stopService.getActiveStopsForDriver(101L);

        assertNotNull(result);
        assertTrue(result.isEmpty());
        verify(stopRepository, times(1)).findActiveByDriverId(101L);
    }

    @Test
    @DisplayName("UT-03: Foutmelding gooien bij ongeldig driverId (null of negatief getal)")
    void getActiveStopsForDriver_ThrowsException_WhenDriverIdInvalid() {
        IllegalArgumentException exNull = assertThrows(
                IllegalArgumentException.class,
                () -> stopService.getActiveStopsForDriver(null)
        );
        assertEquals("Driver id must be a positive number", exNull.getMessage());

        IllegalArgumentException exNegative = assertThrows(
                IllegalArgumentException.class,
                () -> stopService.getActiveStopsForDriver(-5L)
        );
        assertEquals("Driver id must be a positive number", exNegative.getMessage());

        verify(stopRepository, never()).findActiveByDriverId(anyLong());
    }

    @Test
    @DisplayName("UT-04: Stopstatus succesvol bijwerken naar DELIVERED inclusief timestamp")
    void updateStopStatus_Success_Delivered() {
        DeliveryStop deliveredStop = new DeliveryStop(1L, "ORD-1001", "Jan de Vries", "Kerkstraat 12", "Eindhoven", 1, StopStatus.DELIVERED, 101L, LocalDateTime.now());
        when(stopRepository.findById(1L)).thenReturn(Optional.of(sampleStop));
        when(stopRepository.updateStatus(1L, StopStatus.DELIVERED)).thenReturn(deliveredStop);

        DeliveryStop result = stopService.updateStopStatus(1L, StopStatus.DELIVERED);

        assertNotNull(result);
        assertEquals(StopStatus.DELIVERED, result.getStatus());
        assertNotNull(result.getCompletedAt());
        verify(stopRepository, times(1)).findById(1L);
        verify(stopRepository, times(1)).updateStatus(1L, StopStatus.DELIVERED);
    }

    @Test
    @DisplayName("UT-05: Stopstatus succesvol bijwerken naar FAILED_NOT_HOME inclusief timestamp")
    void updateStopStatus_Success_FailedNotHome() {
        DeliveryStop failedStop = new DeliveryStop(1L, "ORD-1001", "Jan de Vries", "Kerkstraat 12", "Eindhoven", 1, StopStatus.FAILED_NOT_HOME, 101L, LocalDateTime.now());
        when(stopRepository.findById(1L)).thenReturn(Optional.of(sampleStop));
        when(stopRepository.updateStatus(1L, StopStatus.FAILED_NOT_HOME)).thenReturn(failedStop);

        DeliveryStop result = stopService.updateStopStatus(1L, StopStatus.FAILED_NOT_HOME);

        assertNotNull(result);
        assertEquals(StopStatus.FAILED_NOT_HOME, result.getStatus());
        assertNotNull(result.getCompletedAt());
        verify(stopRepository, times(1)).findById(1L);
        verify(stopRepository, times(1)).updateStatus(1L, StopStatus.FAILED_NOT_HOME);
    }

    @Test
    @DisplayName("UT-06: Foutmelding gooien als status null is")
    void updateStopStatus_ThrowsException_WhenStatusIsNull() {
        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> stopService.updateStopStatus(1L, null)
        );

        assertEquals("Status is required", ex.getMessage());
        verify(stopRepository, never()).findById(anyLong());
        verify(stopRepository, never()).updateStatus(anyLong(), any());
    }

    @Test
    @DisplayName("UT-07: Foutmelding gooien als status PENDING is")
    void updateStopStatus_ThrowsException_WhenStatusIsPending() {
        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> stopService.updateStopStatus(1L, StopStatus.PENDING)
        );

        assertEquals("Cannot reset stop status back to PENDING", ex.getMessage());
        verify(stopRepository, never()).findById(anyLong());
        verify(stopRepository, never()).updateStatus(anyLong(), any());
    }

    @Test
    @DisplayName("UT-08: Blokkeer mutatie als stop al eerder afgerond (DELIVERED) is")
    void updateStopStatus_ThrowsException_WhenAlreadyDelivered() {
        DeliveryStop alreadyDelivered = new DeliveryStop(1L, "ORD-1001", "Jan de Vries", "Kerkstraat 12", "Eindhoven", 1, StopStatus.DELIVERED, 101L, LocalDateTime.now().minusMinutes(5));
        when(stopRepository.findById(1L)).thenReturn(Optional.of(alreadyDelivered));

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> stopService.updateStopStatus(1L, StopStatus.FAILED_NOT_HOME)
        );

        assertEquals("Stop has already been finalized", ex.getMessage());
        verify(stopRepository, times(1)).findById(1L);
        verify(stopRepository, never()).updateStatus(anyLong(), any());
    }

    @Test
    @DisplayName("UT-09: Blokkeer mutatie als stop al eerder afgerond (FAILED_NOT_HOME) is")
    void updateStopStatus_ThrowsException_WhenAlreadyFailed() {
        DeliveryStop alreadyFailed = new DeliveryStop(1L, "ORD-1001", "Jan de Vries", "Kerkstraat 12", "Eindhoven", 1, StopStatus.FAILED_NOT_HOME, 101L, LocalDateTime.now().minusMinutes(10));
        when(stopRepository.findById(1L)).thenReturn(Optional.of(alreadyFailed));

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> stopService.updateStopStatus(1L, StopStatus.DELIVERED)
        );

        assertEquals("Stop has already been finalized", ex.getMessage());
        verify(stopRepository, times(1)).findById(1L);
        verify(stopRepository, never()).updateStatus(anyLong(), any());
    }

    @Test
    @DisplayName("UT-10: Exceptie gooien wanneer stop-ID niet gevonden wordt")
    void updateStopStatus_ThrowsException_WhenStopNotFound() {
        when(stopRepository.findById(999L)).thenReturn(Optional.empty());

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> stopService.updateStopStatus(999L, StopStatus.DELIVERED)
        );

        assertEquals("Stop with id 999 not found", ex.getMessage());
        verify(stopRepository, times(1)).findById(999L);
        verify(stopRepository, never()).updateStatus(anyLong(), any());
    }

    @Test
    void getTrackingInfo_CalculatesSequentialRouteEta_AndLiveDriverLocation_Success() {
        LocalDateTime futureStart = LocalDateTime.now().plusHours(2);
        Route route = new Route(104L, "Route #104", 1L, 1L, "PLANNED", futureStart);

        DeliveryStop stop1 = new DeliveryStop(1L, 104L, 1L, "ORD-1001", "Fontys", 1, "Rachelsmolen 1", "Eindhoven", 51.4518, 5.4815, StopStatus.PENDING, null);
        DeliveryStop stop2 = new DeliveryStop(2L, 104L, 1L, "ORD-1002", "Sophie Jansen", 2, "Kievitstraat 36", "Helmond", 51.48865, 5.6552, StopStatus.PENDING, null);

        DriverLocationPayload liveDriver = new DriverLocationPayload();
        liveDriver.setVehicleId(1L);
        liveDriver.setDriverId(1L);
        liveDriver.setLatitude(51.4490);
        liveDriver.setLongitude(5.4750);

        when(stopRepository.findByOrderNumber("ORD-1001")).thenReturn(Optional.of(stop1));
        when(stopRepository.findByOrderNumber("ORD-1002")).thenReturn(Optional.of(stop2));
        when(routeRepository.findById(104L)).thenReturn(Optional.of(route));
        when(stopRepository.findByRouteId(104L)).thenReturn(List.of(stop1, stop2));
        when(fleetTelemetryService.getActiveFleetSnapshot()).thenReturn(List.of(liveDriver));

        CustomerTrackingResponse res1 = stopService.getTrackingInfo("ORD-1001");
        CustomerTrackingResponse res2 = stopService.getTrackingInfo("ORD-1002");

        assertNotNull(res1.getEstimatedArrival());
        assertNotNull(res2.getEstimatedArrival());
        assertTrue(res1.getEstimatedArrival().isAfter(futureStart));
        assertTrue(res2.getEstimatedArrival().isAfter(res1.getEstimatedArrival()));

        // Stop 1 is aan de beurt: live chauffeurscoördinaten worden meegegeven
        assertEquals(1, res1.getStopsRemaining());
        assertEquals(51.4490, res1.getDriverLatitude());
        assertEquals(5.4750, res1.getDriverLongitude());

        // Stop 2 heeft nog 1 tussenstop: geen live chauffeurscoördinaten om privacyredenen
        assertEquals(2, res2.getStopsRemaining());
        assertNull(res2.getDriverLatitude());
        assertNull(res2.getDriverLongitude());
    }

    @Test
    void getTrackingInfo_ThrowsException_WhenOrderNumberNullOrBlank() {
        assertThrows(IllegalArgumentException.class, () -> stopService.getTrackingInfo(null));
        assertThrows(IllegalArgumentException.class, () -> stopService.getTrackingInfo("   "));
    }

    @Test
    void getTrackingInfo_ThrowsException_WhenOrderNotFound() {
        when(stopRepository.findByOrderNumber("ORD-UNKNOWN")).thenReturn(Optional.empty());

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> stopService.getTrackingInfo("ORD-UNKNOWN"));

        assertTrue(ex.getMessage().contains("not found"));
        verify(stopRepository, times(1)).findByOrderNumber("ORD-UNKNOWN");
    }

    @Test
    @DisplayName("UT-11: createStop - Succesvol nieuwe stop opslaan inclusief geocodering")
    void createStop_Success() {
        CreateStopRequest request = new CreateStopRequest();
        request.setRouteId(104L);
        request.setDriverId(1L);
        request.setOrderNumber("ORD-9999");
        request.setRecipientName("Test Klant");
        request.setSequenceOrder(9);
        request.setAddress("Kerkstraat 1");
        request.setCity("Eindhoven");

        when(geocodingService.geocode("Kerkstraat 1", "Eindhoven")).thenReturn(new double[]{51.44, 5.46});

        DeliveryStop expectedSavedStop = new DeliveryStop(
                10L, 104L, 1L, "ORD-9999", "Test Klant",
                9, "Kerkstraat 1", "Eindhoven", 51.44, 5.46,
                StopStatus.PENDING, null
        );

        when(stopRepository.save(any(DeliveryStop.class))).thenReturn(expectedSavedStop);

        DeliveryStop created = stopService.createStop(request);

        assertNotNull(created);
        assertEquals("ORD-9999", created.getOrderNumber());
        assertEquals(51.44, created.getLatitude());
        verify(geocodingService, times(1)).geocode("Kerkstraat 1", "Eindhoven");
        verify(stopRepository, times(1)).save(any(DeliveryStop.class));
    }
}