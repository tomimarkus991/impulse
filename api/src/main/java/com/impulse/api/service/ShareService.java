package com.impulse.api.service;

import com.impulse.api.repository.AppUserRepository;
import com.impulse.api.repository.SharedWorkoutRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/** Send workouts: stores a phone's share package under a hard-to-guess code anyone can read. */
@Service
@RequiredArgsConstructor
public class ShareService {

    public static final String APP = "impulse-share";
    public static final int VERSION = 1;

    // Lowercase letters and digits without look-alikes (0 o 1 l i), so a code can be typed by hand.
    // 31^12 is about 8 * 10^17 codes
    private static final String ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final int CODE_LENGTH = 12;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SharedWorkoutRepository repository;
    private final AppUserRepository userRepository;
    private final JsonMapper jsonMapper;

    @Transactional
    public String create(Long userId, JsonNode body) {
        ObjectNode pkg = validate(body);
        if (!userRepository.existsById(userId)) {
            // The token outlived its account, so the phone should sign in again
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found");
        }
        // The name shown to receivers comes from the account on every read
        pkg.remove("sender");

        String json = jsonMapper.writeValueAsString(pkg);
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        while (true) {
            String code = newCode();
            if (repository.insert(code, userId, VERSION, json, now)) {
                return code;
            }
        }
    }

    /** The package with the sender's current name. */
    @Transactional(readOnly = true)
    public Optional<ObjectNode> find(String code) {
        return repository.find(code.toLowerCase(Locale.ROOT)).map(stored -> {
            ObjectNode pkg = (ObjectNode) jsonMapper.readTree(stored.packageJson());
            pkg.put("sender", stored.senderName());
            return pkg;
        });
    }

    private ObjectNode validate(JsonNode body) {
        if (!(body instanceof ObjectNode pkg)) {
            throw bad("Malformed request body");
        }
        if (!APP.equals(pkg.path("app").asString(null))) {
            throw bad("app must be " + APP);
        }
        if (!pkg.path("version").isInt() || pkg.path("version").asInt() != VERSION) {
            throw bad("version must be " + VERSION);
        }
        JsonNode preset = pkg.path("preset");
        if (!preset.path("title").isString()) {
            throw bad("preset.title must be a string");
        }
        if (!preset.path("color").isString()) {
            throw bad("preset.color must be a string");
        }
        for (String list : List.of("items", "exercises", "bands")) {
            if (!pkg.path(list).isArray()) {
                throw bad(list + " must be an array");
            }
        }
        JsonNode items = pkg.path("items");
        for (int i = 0; i < items.size(); i++) {
            if (!items.get(i).path("exerciseId").isString()) {
                throw bad("items[" + i + "].exerciseId must be a string");
            }
            if (!items.get(i).path("sets").isNumber()) {
                throw bad("items[" + i + "].sets must be a number");
            }
        }
        JsonNode exercises = pkg.path("exercises");
        for (int i = 0; i < exercises.size(); i++) {
            if (!exercises.get(i).path("id").isString()) {
                throw bad("exercises[" + i + "].id must be a string");
            }
        }
        return pkg;
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static String newCode() {
        StringBuilder code = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return code.toString();
    }
}
