package nl.fleethub.backend.service;

import nl.fleethub.backend.dto.CreateStopRequest;
import nl.fleethub.backend.dto.CustomerTrackingResponse;
import nl.fleethub.backend.dto.DriverLocationPayload;
import nl.fleethub.backend.model.DeliveryStop;
import nl.fleethub.backend.model.Route;
import nl.fleethub.backend.model.StopStatus;
import nl.fleethub.backend.repository.interfaces.RouteRepository;
import nl.fleethub.backend.repository.interfaces.StopRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

@Service
@Transactional
public class StopService {

    private static final double DEPOT_LAT = 51.4518;
    private static final double DEPOT_LON = 5.4815;
    private static final double AVERAGE_SPEED_KMH = 40.0;
    private static final double DETOUR_FACTOR = 1.25;
    private static final int STOP_HANDLING_MINUTES = 3;

    private final StopRepository stopRepository;
    private final RouteRepository routeRepository;
    private final GeocodingService geocodingService;
    private final FleetTelemetryService fleetTelemetryService;

    public StopService(StopRepository stopRepository,
                       RouteRepository routeRepository,
                       GeocodingService geocodingService,
                       FleetTelemetryService fleetTelemetryService) {
        this.stopRepository = stopRepository;
        this.routeRepository = routeRepository;
        this.geocodingService = geocodingService;
        this.fleetTelemetryService = fleetTelemetryService;
    }

    @Transactional(readOnly = true)
    public List<DeliveryStop> getActiveStopsForDriver(Long driverId) {
        if (driverId == null || driverId <= 0) {
            throw new IllegalArgumentException("Driver id must be a positive number");
        }
        List<DeliveryStop> stops = stopRepository.findActiveByDriverId(driverId);
        return stops != null ? stops : Collections.emptyList();
    }

    @Transactional(readOnly = true)
    public List<DeliveryStop> getStopsForRoute(Long routeId) {
        if (routeId == null || routeId <= 0) {
            throw new IllegalArgumentException("Route id must be a positive number");
        }
        List<DeliveryStop> stops = stopRepository.findByRouteId(routeId);
        return stops != null ? stops : Collections.emptyList();
    }

    public DeliveryStop createStop(CreateStopRequest request) {
        if (request.getDriverId() == null || request.getDriverId() <= 0) {
            throw new IllegalArgumentException("Driver id must be a positive number");
        }
        if (request.getRouteId() == null || request.getRouteId() <= 0) {
            throw new IllegalArgumentException("Route id must be a positive number");
        }

        List<DeliveryStop> currentRouteStops = stopRepository.findByRouteId(request.getRouteId());
        for (DeliveryStop stop : currentRouteStops) {
            if (stop.getSequenceOrder() >= request.getSequenceOrder()) {
                stop.setSequenceOrder(stop.getSequenceOrder() + 1);
                stopRepository.save(stop);
            }
        }

        double[] coords = geocodingService.geocode(request.getAddress(), request.getCity());
        DeliveryStop newStop = buildNewStop(request, coords);
        return stopRepository.save(newStop);
    }

    private DeliveryStop buildNewStop(CreateStopRequest request, double[] coords) {
        DeliveryStop newStop = new DeliveryStop();
        newStop.setRouteId(request.getRouteId());
        newStop.setDriverId(request.getDriverId());
        newStop.setOrderNumber(request.getOrderNumber());
        newStop.setRecipientName(request.getRecipientName());
        newStop.setSequenceOrder(request.getSequenceOrder());
        newStop.setAddress(request.getAddress());
        newStop.setCity(request.getCity());
        newStop.setLatitude(coords[0]);
        newStop.setLongitude(coords[1]);
        newStop.setStatus(request.getStatus() != null ? request.getStatus() : StopStatus.PENDING);
        return newStop;
    }

    public DeliveryStop updateStopStatus(Long stopId, StopStatus newStatus) {
        if (newStatus == null) {
            throw new IllegalArgumentException("Status is required");
        }
        if (newStatus == StopStatus.PENDING) {
            throw new IllegalArgumentException("Cannot reset stop status back to PENDING");
        }

        DeliveryStop stop = stopRepository.findById(stopId)
                .orElseThrow(() -> new IllegalArgumentException("Stop with id " + stopId + " not found"));

        if (stop.getStatus() == StopStatus.DELIVERED || stop.getStatus() == StopStatus.FAILED_NOT_HOME) {
            throw new IllegalStateException("Stop has already been finalized");
        }

        stop.setStatus(newStatus);
        stop.setCompletedAt(LocalDateTime.now());
        return stopRepository.updateStatus(stopId, newStatus);
    }

    @Transactional(readOnly = true)
    public CustomerTrackingResponse getTrackingInfo(String orderNumber) {
        if (orderNumber == null || orderNumber.trim().isBlank()) {
            throw new IllegalArgumentException("Order number is required");
        }

        DeliveryStop targetStop = stopRepository.findByOrderNumber(orderNumber.trim())
                .orElseThrow(() -> new IllegalArgumentException("Order with number " + orderNumber + " not found"));

        LocalDateTime calculatedEta = calculateRouteBasedEta(targetStop);

        boolean isActiveOrder = targetStop.getStatus() == StopStatus.PENDING;
        int stopsRemaining = 0;
        Double driverLat = null;
        Double driverLon = null;

        if (isActiveOrder) {
            List<DeliveryStop> routeStops = targetStop.getRouteId() != null
                    ? stopRepository.findByRouteId(targetStop.getRouteId())
                    : List.of(targetStop);

            List<DeliveryStop> sortedStops = routeStops.stream()
                    .sorted(Comparator.comparingInt(DeliveryStop::getSequenceOrder))
                    .toList();

            List<DeliveryStop> pendingStops = sortedStops.stream()
                    .filter(s -> s.getStatus() == StopStatus.PENDING)
                    .toList();

            for (int i = 0; i < pendingStops.size(); i++) {
                if (pendingStops.get(i).getOrderNumber().equalsIgnoreCase(targetStop.getOrderNumber())) {
                    stopsRemaining = i + 1;
                    break;
                }
            }

            // Alleen live locatie tonen wanneer de chauffeur onderweg is naar deze klant
            if (stopsRemaining == 1) {
                double[] driverCoords = resolveCurrentDriverCoordinates(targetStop, sortedStops);
                driverLat = driverCoords[0];
                driverLon = driverCoords[1];
            }
        }

        return new CustomerTrackingResponse(
                targetStop.getOrderNumber(),
                targetStop.getRecipientName(),
                targetStop.getAddress(),
                targetStop.getCity(),
                targetStop.getStatus(),
                calculatedEta,
                targetStop.getCompletedAt(),
                stopsRemaining,
                targetStop.getLatitude(),
                targetStop.getLongitude(),
                driverLat,
                driverLon
        );
    }

    private double[] resolveCurrentDriverCoordinates(DeliveryStop targetStop, List<DeliveryStop> sortedStops) {
        Route route = targetStop.getRouteId() != null
                ? routeRepository.findById(targetStop.getRouteId()).orElse(null)
                : null;

        Long vehicleId = route != null ? route.getVehicleId() : null;
        DriverLocationPayload livePos = fleetTelemetryService.getActiveFleetSnapshot().stream()
                .filter(p -> (vehicleId != null && vehicleId.equals(p.getVehicleId()))
                        || (targetStop.getDriverId() != null && targetStop.getDriverId().equals(p.getDriverId())))
                .findFirst()
                .orElse(null);

        if (livePos != null && livePos.getLatitude() != null && livePos.getLongitude() != null) {
            return new double[]{livePos.getLatitude(), livePos.getLongitude()};
        }

        double fallbackLat = DEPOT_LAT;
        double fallbackLon = DEPOT_LON;
        for (DeliveryStop s : sortedStops) {
            if (s.getStatus() != StopStatus.PENDING && s.getLatitude() != null && s.getLongitude() != null) {
                fallbackLat = s.getLatitude();
                fallbackLon = s.getLongitude();
            }
        }
        return new double[]{fallbackLat, fallbackLon};
    }

    private LocalDateTime calculateRouteBasedEta(DeliveryStop targetStop) {
        if (targetStop.getStatus() == StopStatus.DELIVERED || targetStop.getStatus() == StopStatus.FAILED_NOT_HOME) {
            return targetStop.getCompletedAt();
        }

        LocalDateTime currentTime = LocalDateTime.now();
        if (targetStop.getRouteId() != null) {
            Route route = routeRepository.findById(targetStop.getRouteId()).orElse(null);
            if (route != null && route.getStartTime() != null && route.getStartTime().isAfter(currentTime)) {
                currentTime = route.getStartTime();
            }
        }

        List<DeliveryStop> routeStops = targetStop.getRouteId() != null
                ? stopRepository.findByRouteId(targetStop.getRouteId())
                : List.of(targetStop);

        routeStops = routeStops.stream()
                .sorted(Comparator.comparingInt(DeliveryStop::getSequenceOrder))
                .toList();

        double prevLat = DEPOT_LAT;
        double prevLon = DEPOT_LON;

        for (DeliveryStop s : routeStops) {
            if (s.getStatus() != StopStatus.PENDING && s.getLatitude() != null && s.getLongitude() != null) {
                prevLat = s.getLatitude();
                prevLon = s.getLongitude();
            }
        }

        for (DeliveryStop stop : routeStops) {
            if (stop.getStatus() != StopStatus.PENDING) {
                continue;
            }

            int legMinutes = estimateDriveMinutes(prevLat, prevLon, stop.getLatitude(), stop.getLongitude());
            currentTime = currentTime.plusMinutes(legMinutes);

            if (stop.getOrderNumber().equalsIgnoreCase(targetStop.getOrderNumber())) {
                return currentTime;
            }

            currentTime = currentTime.plusMinutes(STOP_HANDLING_MINUTES);

            if (stop.getLatitude() != null && stop.getLongitude() != null) {
                prevLat = stop.getLatitude();
                prevLon = stop.getLongitude();
            }
        }

        return currentTime;
    }

    private int estimateDriveMinutes(double lat1, double lon1, Double lat2, Double lon2) {
        if (lat2 == null || lon2 == null) {
            return 8;
        }
        double earthRadiusKm = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        double roadDistanceKm = Math.max(0.4, earthRadiusKm * c * DETOUR_FACTOR);
        return Math.max(3, (int) Math.round((roadDistanceKm / AVERAGE_SPEED_KMH) * 60.0));
    }
}