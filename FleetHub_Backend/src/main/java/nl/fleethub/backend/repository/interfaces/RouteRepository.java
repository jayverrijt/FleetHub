package nl.fleethub.backend.repository.interfaces;

import nl.fleethub.backend.model.Route;

import java.util.List;
import java.util.Optional;

public interface RouteRepository {
    List<Route> findAll();
    Optional<Route> findById(Long id);
    List<Route> findByDriverId(Long driverId);
    List<Route> findByStatus(String status);
    List<Route> findByDriverIdAndStatus(Long driverId, String status);
}