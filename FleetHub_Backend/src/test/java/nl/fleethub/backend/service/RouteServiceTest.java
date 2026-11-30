package nl.fleethub.backend.service;

import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.repository.interfaces.RouteRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RouteServiceTest {

    @Mock
    private RouteRepository routeRepository;

    @InjectMocks
    private RouteService routeService;

    @Test
    @DisplayName("UT-ROUTE-01: getRoutes filtert op alle combinaties van driverId en status")
    void getRoutes_AllFilterCombinations() {
        Route r1 = new Route(104L, "Route 104", 1L, 1L, "IN_PROGRESS");
        when(routeRepository.findByDriverIdAndStatus(1L, "IN_PROGRESS")).thenReturn(List.of(r1));
        when(routeRepository.findByDriverId(1L)).thenReturn(List.of(r1));
        when(routeRepository.findByStatus("IN_PROGRESS")).thenReturn(List.of(r1));
        when(routeRepository.findAll()).thenReturn(List.of(r1));

        assertEquals(List.of(r1), routeService.getRoutes(1L, "IN_PROGRESS"));
        assertEquals(List.of(r1), routeService.getRoutes(1L, null));
        assertEquals(List.of(r1), routeService.getRoutes(null, "IN_PROGRESS"));
        assertEquals(List.of(r1), routeService.getRoutes(null, null));

        verify(routeRepository).findByDriverIdAndStatus(1L, "IN_PROGRESS");
        verify(routeRepository).findByDriverId(1L);
        verify(routeRepository).findByStatus("IN_PROGRESS");
        verify(routeRepository).findAll();
    }

    @Test
    @DisplayName("UT-ROUTE-02: getRouteById retourneert route of gooit IllegalArgumentException")
    void getRouteById_FoundAndNotFound() {
        Route r1 = new Route(104L, "Route 104", 1L, 1L, "IN_PROGRESS");
        when(routeRepository.findById(104L)).thenReturn(Optional.of(r1));
        when(routeRepository.findById(999L)).thenReturn(Optional.empty());

        assertEquals(104L, routeService.getRouteById(104L).getId());
        assertThrows(IllegalArgumentException.class, () -> routeService.getRouteById(999L));
    }
}