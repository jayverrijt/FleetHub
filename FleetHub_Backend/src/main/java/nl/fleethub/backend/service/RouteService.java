package nl.fleethub.backend.service;

import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.repository.interfaces.RouteRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class RouteService {

    private final RouteRepository routeRepository;

    public RouteService(RouteRepository routeRepository) {
        this.routeRepository = routeRepository;
    }

    public List<Route> getRoutes(Long driverId, String status) {
        if (driverId != null && status != null) {
            return routeRepository.findByDriverIdAndStatus(driverId, status);
        }
        if (driverId != null) {
            return routeRepository.findByDriverId(driverId);
        }
        if (status != null) {
            return routeRepository.findByStatus(status);
        }
        return routeRepository.findAll();
    }

    public Route getRouteById(Long id) {
        return routeRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Route not found with id: " + id));
    }
}