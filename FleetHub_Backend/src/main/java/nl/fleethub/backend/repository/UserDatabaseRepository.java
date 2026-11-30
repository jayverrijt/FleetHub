package nl.fleethub.backend.repository;

import nl.fleethub.backend.model.User;
import nl.fleethub.backend.repository.interfaces.UserRepository;
import nl.fleethub.backend.repository.jpa.SpringDataUserRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class UserDatabaseRepository implements UserRepository {

    private final SpringDataUserRepository jpaRepository;

    public UserDatabaseRepository(SpringDataUserRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public Optional<User> findById(Long id) {
        return jpaRepository.findById(id);
    }

    @Override
    public Optional<User> findByEmail(String email) {
        return jpaRepository.findByEmail(email);
    }

    @Override
    public User save(User user) {
        return jpaRepository.save(user);
    }
}