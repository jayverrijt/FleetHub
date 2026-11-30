package nl.fleethub.backend.controller;

import nl.fleethub.backend.exception.GlobalExceptionHandler;
import nl.fleethub.backend.model.DeliveryStop;
import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.model.StopStatus;
import nl.fleethub.backend.service.RouteService;
import nl.fleethub.backend.service.StopService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(RouteController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class RouteControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private RouteService routeService;

    @MockitoBean
    private StopService stopService;

    @Test
    @DisplayName("GET /api/routes - Haalt alle routes op (Dispatcher view)")
    void getRoutes_ReturnsAllRoutes() throws Exception {
        Route route = new Route();
        route.setId(104L);
        route.setName("Eindhoven Centrum");
        when(routeService.getRoutes(null, null)).thenReturn(List.of(route));

        mockMvc.perform(get("/api/routes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(104L));
    }

    @Test
    @DisplayName("GET /api/routes?driverId=1 - Filtert uitsluitend op chauffeur")
    void getRoutes_FilterByDriverId_ReturnsMatchingRoutes() throws Exception {
        Route route = new Route();
        route.setId(104L);
        when(routeService.getRoutes(1L, null)).thenReturn(List.of(route));

        mockMvc.perform(get("/api/routes").param("driverId", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(104L));
    }

    @Test
    @DisplayName("GET /api/routes?driverId=1&status=IN_PROGRESS - Filtert op chauffeur én status")
    void getRoutes_FilterByDriverIdAndStatus_ReturnsActiveRoute() throws Exception {
        Route route = new Route();
        route.setId(104L);
        when(routeService.getRoutes(1L, "IN_PROGRESS")).thenReturn(List.of(route));

        mockMvc.perform(get("/api/routes").param("driverId", "1").param("status", "IN_PROGRESS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(104L));
    }

    @Test
    @DisplayName("GET /api/routes/{id} - 200 OK bij bestaande route")
    void getRouteById_Success() throws Exception {
        Route route = new Route();
        route.setId(104L);
        when(routeService.getRouteById(104L)).thenReturn(route);

        mockMvc.perform(get("/api/routes/104"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(104L));
    }

    @Test
    @DisplayName("GET /api/routes/{id} - 404 Not Found bij niet-bestaande route")
    void getRouteById_NotFound() throws Exception {
        when(routeService.getRouteById(999L)).thenThrow(new IllegalArgumentException("Route not found with id: 999"));

        mockMvc.perform(get("/api/routes/999"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("GET /api/routes/{id}/stops - Haalt stops op via de dekkende subresource")
    void getStopsForRoute_Success() throws Exception {
        Route route = new Route();
        route.setId(104L);
        DeliveryStop stop = new DeliveryStop(1L, "ORD-1001", "Klant", "Straat 1", "Eindhoven", 1, StopStatus.PENDING, 1L);

        when(routeService.getRouteById(104L)).thenReturn(route);
        when(stopService.getStopsForRoute(104L)).thenReturn(List.of(stop));

        mockMvc.perform(get("/api/routes/104/stops"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].orderNumber").value("ORD-1001"));
    }
}