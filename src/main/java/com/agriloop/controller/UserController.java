
package com.agriloop.controller;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import com.agriloop.model.User;
import com.agriloop.repository.UserRepository;
import com.agriloop.security.JwtUtil;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserController {

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public UserController(
            UserRepository repository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil) {

        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    // User registration
    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody User user) {

        if (user.getEmail() == null || user.getPassword() == null
                || user.getName() == null) {
            return ResponseEntity.badRequest()
                    .body("Name, email and password are required!");
        }

        if (repository.existsByEmail(user.getEmail())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body("Email already registered!");
        }

        if (user.getRole() == null ||
                !(user.getRole().equalsIgnoreCase("FARMER") ||
                  user.getRole().equalsIgnoreCase("INDUSTRY") ||
                  user.getRole().equalsIgnoreCase("COLLECTOR"))) {
            return ResponseEntity.badRequest()
                    .body("Invalid role!");
        }

        user.setPassword(passwordEncoder.encode(user.getPassword()));

        User savedUser = repository.save(user);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(savedUser);
    }

    // User login with JWT
    @PostMapping("/login")
    public ResponseEntity<?> loginUser(@RequestBody User user) {

        if (user.getEmail() == null || user.getPassword() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("Invalid email or password!");
        }

        User existingUser = repository.findByEmail(user.getEmail())
                .orElse(null);

        if (existingUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("Invalid email or password!");
        }

        String storedPassword = existingUser.getPassword();
        String enteredPassword = user.getPassword();

        boolean passwordMatches;

        if (storedPassword.startsWith("$2a$")
                || storedPassword.startsWith("$2b$")
                || storedPassword.startsWith("$2y$")) {

            passwordMatches = passwordEncoder.matches(
                    enteredPassword, storedPassword);

        } else {
            // Support accounts created before BCrypt was added
            passwordMatches = storedPassword.equals(enteredPassword);

            if (passwordMatches) {
                existingUser.setPassword(
                        passwordEncoder.encode(enteredPassword));

                repository.save(existingUser);
            }
        }

        if (!passwordMatches) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("Invalid email or password!");
        }

        // Generate JWT token after successful login
        String token = jwtUtil.generateToken(
                existingUser.getEmail(),
                existingUser.getRole()
        );

        return ResponseEntity.ok(Map.of(
                "message", "Login successful!",
                "token", token,
                "id", existingUser.getId(),
                "name", existingUser.getName(),
                "email", existingUser.getEmail(),
                "role", existingUser.getRole()
        ));
    }
}
