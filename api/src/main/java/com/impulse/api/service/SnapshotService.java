package com.impulse.api.service;

import com.impulse.api.dto.*;
import com.impulse.api.model.AppUser;
import com.impulse.api.model.Event;
import com.impulse.api.model.Preset;
import com.impulse.api.repository.AppUserRepository;
import com.impulse.api.repository.EventRepository;
import com.impulse.api.repository.PresetRepository;
import com.impulse.api.repository.SnapshotBodyRepository;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

/** The phone uploads all its data at once; the server copy is replaced, never merged. */
@Service
@RequiredArgsConstructor
public class SnapshotService {

    public static final String APP = "impulse";

    // Same shape as JavaScript's Date.toISOString(), so dates round-trip unchanged
    private static final DateTimeFormatter JS_ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC);

    private final AppUserRepository userRepository;
    private final EventRepository eventRepository;
    private final PresetRepository presetRepository;

    private static final List<String> V2_LISTS = List.of(
            "equipment", "exercises", "templateItems", "workouts",
            "workoutExercises", "workoutSets", "workoutSetSegments");

    private final SnapshotBodyRepository snapshotBodyRepository;
    private final JsonMapper jsonMapper;
    private final Validator validator;

    @Transactional
    public SnapshotInfoDto replace(Long userId, JsonNode body) {
        SnapshotDto snapshot = validate(body);
        AppUser user = getUser(userId);

        // Build everything first so a bad row fails before anything is deleted
        List<Event> events = toEvents(userId, snapshot.events());
        List<Preset> presets = snapshot.presets().stream().map(preset -> toPreset(userId, preset)).toList();

        eventRepository.deleteAllByUserId(userId);
        presetRepository.deleteAllByUserId(userId);
        eventRepository.saveAll(events);
        presetRepository.saveAll(presets);

        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        snapshotBodyRepository.upsert(userId, snapshot.version(), jsonMapper.writeValueAsString(body), now);
        user.setLastSnapshotAt(now);

        return new SnapshotInfoDto(user.getLastSnapshotAt(), events.size(), presets.size());
    }

    /** Same checks and messages as @Valid gave, plus the v2 list shapes, from v3 the pain list and from v4 the goals list and from v5 the guardrail actions list and from v6 the body logs list. */
    private SnapshotDto validate(JsonNode body) {
        if (body == null || !body.isObject()) {
            throw new SnapshotValidationException("Malformed request body");
        }
        SnapshotDto snapshot;
        try {
            // The auto-configured mapper ignores unknown fields (v2 lists, archived, presetId)
            snapshot = jsonMapper.treeToValue(body, SnapshotDto.class);
        } catch (RuntimeException e) {
            throw new SnapshotValidationException("Malformed request body");
        }

        validator.validate(snapshot).stream()
                .min(Comparator.comparing(v -> v.getPropertyPath().toString()))
                .ifPresent(v -> {
                    throw new SnapshotValidationException(v.getPropertyPath() + " " + v.getMessage());
                });

        if (snapshot.version() >= 2) {
            for (String list : V2_LISTS) {
                if (!body.path(list).isArray()) {
                    throw new SnapshotValidationException(list + " must be an array");
                }
            }
        }
        if (snapshot.version() >= 3 && !body.path("pain").isArray()) {
            throw new SnapshotValidationException("pain must be an array");
        }
        if (snapshot.version() >= 4 && !body.path("goals").isArray()) {
            throw new SnapshotValidationException("goals must be an array");
        }
        if (snapshot.version() >= 5 && !body.path("guardrailActions").isArray()) {
            throw new SnapshotValidationException("guardrailActions must be an array");
        }
        if (snapshot.version() >= 6 && !body.path("bodyLogs").isArray()) {
            throw new SnapshotValidationException("bodyLogs must be an array");
        }
        if (snapshot.version() >= 9) {
            for (String list : List.of("weighIns", "measurementSessions", "measurements")) {
                if (!body.path(list).isArray()) {
                    throw new SnapshotValidationException(list + " must be an array");
                }
            }
        }
        if (snapshot.version() >= 12) {
            for (String list : List.of("loadPlans", "loadPlanEvents")) {
                if (!body.path(list).isArray()) {
                    throw new SnapshotValidationException(list + " must be an array");
                }
            }
        }
        if (snapshot.version() >= 13 && !body.path("foodLogs").isArray()) {
            throw new SnapshotValidationException("foodLogs must be an array");
        }
        if (snapshot.version() >= 14 && !body.path("waterLogs").isArray()) {
            throw new SnapshotValidationException("waterLogs must be an array");
        }
        return snapshot;
    }

    @Transactional(readOnly = true)
    public JsonNode get(Long userId) {
        getUser(userId);

        Optional<String> stored = snapshotBodyRepository.findBody(userId);
        if (stored.isPresent()) {
            return jsonMapper.readTree(stored.get());
        }
        return jsonMapper.valueToTree(getFromTables(userId));
    }

    /** Accounts that last uploaded before V2 have no stored body: rebuild v1 from the tables. */
    private SnapshotDto getFromTables(Long userId) {
        List<SnapshotEventDto> events = eventRepository.findByUserIdOrderByLocalId(userId).stream()
                .map(event -> new SnapshotEventDto(event.getLocalId(), event.getTitle(), event.getColor(),
                        JS_ISO.format(event.getStartAt()), JS_ISO.format(event.getEndAt()), event.isLocked(),
                        event.isTrip(), event.isBusy()))
                .toList();
        List<SnapshotPresetDto> presets = presetRepository.findByUserIdOrderByLocalId(userId).stream()
                .map(preset -> new SnapshotPresetDto(preset.getLocalId(), preset.getTitle(), preset.getColor(),
                        preset.isLocked(), preset.isPinned(), preset.getPosition(), preset.getEmoji()))
                .toList();

        return new SnapshotDto(APP, 1, JS_ISO.format(Instant.now()), events, presets);
    }

    /** Null until the account has uploaded once. */
    public SnapshotInfoDto getInfo(AppUser user) {
        if (user.getLastSnapshotAt() == null) {
            return null;
        }
        return new SnapshotInfoDto(
                user.getLastSnapshotAt(),
                eventRepository.countByUserId(user.getId()),
                presetRepository.countByUserId(user.getId())
        );
    }

    private AppUser getUser(Long userId) {
        // The token outlived its account, so the phone should sign in again
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    private List<Event> toEvents(Long userId, List<SnapshotEventDto> events) {
        List<Event> result = new ArrayList<>(events.size());
        IntStream.range(0, events.size()).forEach(index -> {
            SnapshotEventDto event = events.get(index);
            result.add(Event.builder()
                    .userId(userId)
                    .localId(event.id())
                    .title(event.title())
                    .color(event.color())
                    .startAt(parseInstant(event.start(), "events[" + index + "].start"))
                    .endAt(parseInstant(event.end(), "events[" + index + "].end"))
                    .locked(Boolean.TRUE.equals(event.locked()))
                    .trip(Boolean.TRUE.equals(event.trip()))
                    .busy(Boolean.TRUE.equals(event.busy()))
                    .build());
        });
        return result;
    }

    private Preset toPreset(Long userId, SnapshotPresetDto preset) {
        return Preset.builder()
                .userId(userId)
                .localId(preset.id())
                .title(preset.title())
                .color(preset.color())
                .locked(Boolean.TRUE.equals(preset.locked()))
                .pinned(Boolean.TRUE.equals(preset.pinned()))
                .position(preset.position() != null ? preset.position() : 0)
                .emoji(preset.emoji())
                .build();
    }

    private Instant parseInstant(String value, String field) {
        try {
            return Instant.parse(value);
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is not a valid date");
        }
    }
}
