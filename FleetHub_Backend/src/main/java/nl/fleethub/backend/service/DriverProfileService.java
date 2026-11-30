package nl.fleethub.backend.service;

import nl.fleethub.backend.model.User;
import nl.fleethub.backend.repository.interfaces.UserRepository;
import org.springframework.stereotype.Service;

import java.util.NoSuchElementException;

@Service
public class DriverProfileService {

    private final UserRepository userRepository;

    public DriverProfileService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User updateProfilePicture(Long driverId, String avatarUrl) {
        User user = userRepository.findById(driverId)
                .orElseThrow(() -> new NoSuchElementException("Driver not found with id: " + driverId));
        user.setAvatarUrl(avatarUrl);
        return userRepository.save(user);
    }
}