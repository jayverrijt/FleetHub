package nl.fleethub.backend.service;

import nl.fleethub.backend.model.User;
import nl.fleethub.backend.repository.interfaces.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DriverProfileServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private DriverProfileService driverProfileService;

    @Test
    @DisplayName("UT-PROF-01: updateProfilePicture werkt avatarUrl bij en slaat user op")
    void updateProfilePicture_Success() {
        User user = new User();
        user.setId(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        User updated = driverProfileService.updateProfilePicture(1L, "/uploads/avatars/test.jpg");

        assertEquals("/uploads/avatars/test.jpg", updated.getAvatarUrl());
        verify(userRepository).save(user);
    }

    @Test
    @DisplayName("UT-PROF-02: updateProfilePicture gooit NoSuchElementException bij onbekende driver")
    void updateProfilePicture_NotFound() {
        when(userRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(NoSuchElementException.class,
                () -> driverProfileService.updateProfilePicture(999L, "/uploads/avatars/test.jpg"));
        verify(userRepository, never()).save(any());
    }
}