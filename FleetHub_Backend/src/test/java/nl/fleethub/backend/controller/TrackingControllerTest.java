package nl.fleethub.backend.controller;

import nl.fleethub.backend.dto.CustomerTrackingResponse;
import nl.fleethub.backend.exception.GlobalExceptionHandler;
import nl.fleethub.backend.model.StopStatus;
import nl.fleethub.backend.service.StopService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TrackingController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class TrackingControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private StopService stopService;

    @Test
    @DisplayName("API-TRACK-01: trackOrder retourneert 200 OK en tracking details inclusief live map velden")
    void trackOrder_Returns200AndTrackingDetails() throws Exception {
        CustomerTrackingResponse response = new CustomerTrackingResponse(
                "ORD-1001",
                "Sophie Jansen",
                "Frederiklaan 10",
                "Eindhoven",
                StopStatus.PENDING,
                LocalDateTime.of(2026, 10, 14, 16, 30),
                null,
                1,
                51.4419,
                5.4674,
                51.4518,
                5.4815
        );

        when(stopService.getTrackingInfo("ORD-1001")).thenReturn(response);

        mockMvc.perform(get("/api/tracking/ORD-1001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderNumber").value("ORD-1001"))
                .andExpect(jsonPath("$.recipientName").value("Sophie Jansen"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.stopsRemaining").value(1))
                .andExpect(jsonPath("$.driverLatitude").value(51.4518))
                .andExpect(jsonPath("$.driverLongitude").value(5.4815));

        verify(stopService, times(1)).getTrackingInfo("ORD-1001");
    }

    @Test
    @DisplayName("API-TRACK-02: trackOrder retourneert 404 als order onbekend is")
    void trackOrder_Returns404_WhenOrderNotFound() throws Exception {
        when(stopService.getTrackingInfo("ORD-9999"))
                .thenThrow(new IllegalArgumentException("Order with number ORD-9999 not found"));

        mockMvc.perform(get("/api/tracking/ORD-9999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Order with number ORD-9999 not found"));

        verify(stopService, times(1)).getTrackingInfo("ORD-9999");
    }
}