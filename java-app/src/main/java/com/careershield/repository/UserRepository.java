package com.careershield.repository;

import com.careershield.entity.User;
import com.careershield.entity.UserRole;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, String> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByProviderSubject(String providerSubject);
    boolean existsByEmailIgnoreCase(String email);
    long countByRole(UserRole role);
    List<User> findAllByOrderByCreatedAtDesc();
}
