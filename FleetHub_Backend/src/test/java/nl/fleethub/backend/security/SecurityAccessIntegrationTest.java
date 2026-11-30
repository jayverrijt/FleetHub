package nl.fleethub.backend.security;

import nl.fleethub.backend.controller.StopController;
import nl.fleethub.backend.controller.TrackingController;
import nl.fleethub.backend.controller.VehicleController;
import nl.fleethub.backend.dto.CustomerTrackingResponse;
import nl.fleethub.backend.model.StopStatus;
import nl.fleethub.backend.service.StopService;
import nl.fleethub.backend.service.VehicleService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.Collections;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({TrackingController.class, StopController.class, VehicleController.class})
@Import(SecurityConfig.class)
@TestPropertySource(properties = "app.cors.allowed-origins=http://localhost:5173")
class SecurityAccessIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtTokenProvider jwtTokenProvider;

    @MockitoBean
    private StopService stopService;

    @MockitoBean
    private VehicleService vehicleService;

    @Test
    @DisplayName("SEC-ACC-01: Publiek endpoint (/api/tracking) is toegankelijk ZONDER login")
    void publicTracking_AccessibleWithoutLogin() throws Exception {
        CustomerTrackingResponse response = new CustomerTrackingResponse(
                "ORD-1001", "Klant", "Adres 1", "Stad", StopStatus.PENDING, LocalDateTime.now(), null
        );
        when(stopService.getTrackingInfo("ORD-1001")).thenReturn(response);

        mockMvc.perform(get("/api/tracking/ORD-1001"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("SEC-ACC-02: Interne stops weigeren anonieme gebruikers met 401 Unauthorized")
    void stops_RejectedWhenAnonymous() throws Exception {
        mockMvc.perform(patch("/api/stops/1/status"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("SEC-ACC-03: Ingelogde Chauffeur (ROLE_COURIER) heeft toegang tot stops")
    void stops_AccessibleForCourier() throws Exception {
        mockMvc.perform(patch("/api/stops/1/status")
                        .with(user("driver1@fleethub.nl").authorities(new SimpleGrantedAuthority("ROLE_COURIER"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("SEC-ACC-04: Dispatcher (ROLE_DISPATCHER) wordt geweigerd op chauffeursmutaties (403 Forbidden)")
    void stops_ForbiddenForDispatcher() throws Exception {
        mockMvc.perform(patch("/api/stops/1/status")
                        .with(user("dispatcher@fleethub.nl").authorities(new SimpleGrantedAuthority("ROLE_DISPATCHER"))))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("SEC-ACC-05: Chauffeur (ROLE_COURIER) wordt geweigerd op wagenparkbeheer (403 Forbidden)")
    void vehicles_ForbiddenForCourier() throws Exception {
        mockMvc.perform(get("/api/vehicles")
                        .with(user("driver1@fleethub.nl").authorities(new SimpleGrantedAuthority("ROLE_COURIER"))))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("SEC-ACC-06: Dispatcher (ROLE_DISPATCHER) heeft toegang tot wagenparkbeheer")
    void vehicles_AccessibleForDispatcher() throws Exception {
        when(vehicleService.getAllVehicles()).thenReturn(Collections.emptyList());

        mockMvc.perform(get("/api/vehicles")
                        .with(user("dispatcher@fleethub.nl").authorities(new SimpleGrantedAuthority("ROLE_DISPATCHER"))))
                .andExpect(status().isOk());
    }
}