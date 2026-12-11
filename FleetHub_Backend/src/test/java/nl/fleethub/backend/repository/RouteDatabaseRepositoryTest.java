package nl.fleethub.backend.repository;

import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.repository.jpa.SpringDataRouteRepository;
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
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RouteDatabaseRepositoryTest {

    @Mock
    private SpringDataRouteRepository jpaRepository;

    @InjectMocks
    private RouteDatabaseRepository routeDatabaseRepository;

    @Test
    @DisplayName("UT-REPO-ROUTE-01: Delegeert findAll en findById naar JPA repository")
    void findAllAndFindById_DelegatesCorrectly() {
        Route route = new Route(104L, "Route #104", 1L, 1L, "IN_PROGRESS", LocalDateTime.now());
        when(jpaRepository.findAll()).thenReturn(List.of(route));
        when(jpaRepository.findById(104L)).thenReturn(Optional.of(route));

        List<Route> allRoutes = routeDatabaseRepository.findAll();
        Optional<Route> foundRoute = routeDatabaseRepository.findById(104L);

        assertEquals(1, allRoutes.size());
        assertTrue(foundRoute.isPresent());
        assertEquals("Route #104", foundRoute.get().getName());
        verify(jpaRepository).findAll();
        verify(jpaRepository).findById(104L);
    }

    @Test
    @DisplayName("UT-REPO-ROUTE-02: Delegeert filtermethodes op driverId en status")
    void filterMethods_DelegateCorrectly() {
        Route route = new Route(104L, "Route #104", 1L, 1L, "IN_PROGRESS");
        when(jpaRepository.findByDriverId(1L)).thenReturn(List.of(route));
        when(jpaRepository.findByStatus("IN_PROGRESS")).thenReturn(List.of(route));
        when(jpaRepository.findByDriverIdAndStatus(1L, "IN_PROGRESS")).thenReturn(List.of(route));

        assertEquals(1, routeDatabaseRepository.findByDriverId(1L).size());
        assertEquals(1, routeDatabaseRepository.findByStatus("IN_PROGRESS").size());
        assertEquals(1, routeDatabaseRepository.findByDriverIdAndStatus(1L, "IN_PROGRESS").size());

        verify(jpaRepository).findByDriverId(1L);
        verify(jpaRepository).findByStatus("IN_PROGRESS");
        verify(jpaRepository).findByDriverIdAndStatus(1L, "IN_PROGRESS");
    }
}
