package com.agriloop.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.agriloop.model.User;
import com.agriloop.repository.UserRepository;

@Service
public class CurrentUserService {

    private final UserRepository userRepository;

    public CurrentUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User getCurrentUser() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()
                || "anonymousUser".equals(authentication.getPrincipal())) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "User is not authenticated!");
        }

        String email = authentication.getName();
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "User is not authenticated!");
        }

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "User account not found!"));
    }

    /**
     * Verifies the currently authenticated user is a persisted account with FARMER role.
     */
    public static User resolveVerifiedFarmer(
            CurrentUserService currentUserService,
            UserRepository userRepository) {
        User user = currentUserService.getCurrentUser();
        if (user == null || user.getId() == null || !"FARMER".equalsIgnoreCase(user.getRole())) {
            return null;
        }
        return findVerifiedFarmerById(user.getId(), userRepository);
    }

    /**
     * Loads and confirms a user ID belongs to an existing account with FARMER role.
     */
    public static User findVerifiedFarmerById(Long farmerId, UserRepository userRepository) {
        if (farmerId == null) {
            return null;
        }
        User user = userRepository.findById(farmerId).orElse(null);
        if (user == null || !"FARMER".equalsIgnoreCase(user.getRole())) {
            return null;
        }
        return user;
    }
}