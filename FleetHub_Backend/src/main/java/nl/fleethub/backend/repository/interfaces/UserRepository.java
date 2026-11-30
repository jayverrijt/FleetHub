package nl.fleethub.backend.repository.interfaces;

import nl.fleethub.backend.model.User;
import java.util.Optional;

public interface UserRepository {
    Optional<User> findById(Long id);
    Optional<User> findByEmail(String email);
    User save(User user);
}