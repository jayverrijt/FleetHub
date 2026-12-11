package nl.fleethub.backend.dto;

import nl.fleethub.backend.model.StopStatus;
import java.time.LocalDateTime;

public class CustomerTrackingResponse {

    private String orderNumber;
    private String recipientName;
    private String address;
    private String city;
    private StopStatus status;
    private LocalDateTime estimatedArrival;
    private LocalDateTime completedAt;
    private Integer stopsRemaining;
    private Double destinationLatitude;
    private Double destinationLongitude;
    private Double driverLatitude;
    private Double driverLongitude;

    public CustomerTrackingResponse() {
    }

    public CustomerTrackingResponse(String orderNumber,
                                    String recipientName,
                                    String address,
                                    String city,
                                    StopStatus status,
                                    LocalDateTime estimatedArrival,
                                    LocalDateTime completedAt) {
        this(orderNumber, recipientName, address, city, status, estimatedArrival, completedAt,
                null, null, null, null, null);
    }

    public CustomerTrackingResponse(String orderNumber,
                                    String recipientName,
                                    String address,
                                    String city,
                                    StopStatus status,
                                    LocalDateTime estimatedArrival,
                                    LocalDateTime completedAt,
                                    Integer stopsRemaining,
                                    Double destinationLatitude,
                                    Double destinationLongitude,
                                    Double driverLatitude,
                                    Double driverLongitude) {
        this.orderNumber = orderNumber;
        this.recipientName = recipientName;
        this.address = address;
        this.city = city;
        this.status = status;
        this.estimatedArrival = estimatedArrival;
        this.completedAt = completedAt;
        this.stopsRemaining = stopsRemaining;
        this.destinationLatitude = destinationLatitude;
        this.destinationLongitude = destinationLongitude;
        this.driverLatitude = driverLatitude;
        this.driverLongitude = driverLongitude;
    }

    public String getOrderNumber() {
        return orderNumber;
    }

    public String getRecipientName() {
        return recipientName;
    }

    public String getAddress() {
        return address;
    }

    public String getCity() {
        return city;
    }

    public StopStatus getStatus() {
        return status;
    }

    public LocalDateTime getEstimatedArrival() {
        return estimatedArrival;
    }

    public LocalDateTime getCompletedAt() {
        return completedAt;
    }

    public Integer getStopsRemaining() {
        return stopsRemaining;
    }

    public Double getDestinationLatitude() {
        return destinationLatitude;
    }

    public Double getDestinationLongitude() {
        return destinationLongitude;
    }

    public Double getDriverLatitude() {
        return driverLatitude;
    }

    public Double getDriverLongitude() {
        return driverLongitude;
    }
}