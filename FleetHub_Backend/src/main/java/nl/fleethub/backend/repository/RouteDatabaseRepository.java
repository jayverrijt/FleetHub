package nl.fleethub.backend.repository;

import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.repository.interfaces.RouteRepository;
import nl.fleethub.backend.repository.jpa.SpringDataRouteRepository;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
@Primary
public class RouteDatabaseRepository implements RouteRepository {

    private final SpringDataRouteRepository jpaRepository;

    public RouteDatabaseRepository(SpringDataRouteRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<Route> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public Optional<Route> findById(Long id) {
        return jpaRepository.findById(id);
    }

    @Override
    public List<Route> findByDriverId(Long driverId) {
        return jpaRepository.findByDriverId(driverId);
    }

    @Override
    public List<Route> findByStatus(String status) {
        return jpaRepository.findByStatus(status);
    }

    @Override
    public List<Route> findByDriverIdAndStatus(Long driverId, String status) {
        return jpaRepository.findByDriverIdAndStatus(driverId, status);
    }
}