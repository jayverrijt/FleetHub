package nl.fleethub.backend.controller;

import nl.fleethub.backend.model.DeliveryStop;
import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.service.RouteService;
import nl.fleethub.backend.service.StopService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/routes")
public class RouteController {

    private final RouteService routeService;
    private final StopService stopService;

    public RouteController(RouteService routeService, StopService stopService) {
        this.routeService = routeService;
        this.stopService = stopService;
    }

    @GetMapping
    public ResponseEntity<List<Route>> getRoutes(
            @RequestParam(required = false) Long driverId,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(routeService.getRoutes(driverId, status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Route> getRouteById(@PathVariable Long id) {
        return ResponseEntity.ok(routeService.getRouteById(id));
    }

    @GetMapping("/{id}/stops")
    public ResponseEntity<List<DeliveryStop>> getStopsForRoute(@PathVariable Long id) {
        routeService.getRouteById(id);
        return ResponseEntity.ok(stopService.getStopsForRoute(id));
    }
}