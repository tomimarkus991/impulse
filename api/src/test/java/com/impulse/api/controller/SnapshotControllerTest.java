package com.impulse.api.controller;

import com.impulse.api.IntegrationTest;
import com.impulse.api.model.AppUser;
import com.impulse.api.model.Event;
import com.impulse.api.model.Preset;
import com.impulse.api.repository.AppUserRepository;
import com.impulse.api.repository.EventRepository;
import com.impulse.api.repository.PresetRepository;
import com.impulse.api.service.TokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SnapshotControllerTest extends IntegrationTest {

    private static final String PATH = "/me/snapshot";

    // locked null, position missing: both normalise to defaults
    private static final String SNAPSHOT = """
            {
              "app": "impulse",
              "version": 1,
              "exportedAt": "2026-10-10T09:00:00.000Z",
              "events": [
                { "id": 7, "title": "Push", "color": "#312e81", "start": "2026-10-09T08:00:00.000Z", "end": "2026-10-09T10:00:00.000Z", "locked": null },
                { "id": 3, "title": "", "color": "#14532d", "start": "2026-10-08T21:00:00.000Z", "end": "2026-10-08T23:00:00.000Z", "locked": true }
              ],
              "presets": [
                { "id": 1, "title": "Push", "color": "#312e81", "locked": false, "pinned": true }
              ]
            }
            """;

    private static final String SNAPSHOT_V2 = """
            {
              "app": "impulse",
              "version": 2,
              "exportedAt": "2026-12-02T09:00:00.000Z",
              "events": [
                { "id": 7, "title": "Push", "color": "#312e81", "start": "2026-10-09T08:00:00.000Z", "end": "2026-10-09T10:00:00.000Z", "locked": false, "presetId": 1 }
              ],
              "presets": [
                { "id": 1, "title": "Push", "color": "#312e81", "locked": false, "pinned": true, "position": 1, "archived": false }
              ],
              "equipment": [],
              "exercises": [ { "id": "ex1", "name": "Pull-up", "kind": "reps", "pattern": "vertical_pull" } ],
              "templateItems": [],
              "workouts": [ { "id": "w1", "eventId": 7, "status": "finished", "startedAt": "2026-10-09T08:00:00.000Z" } ],
              "workoutExercises": [],
              "workoutSets": [],
              "workoutSetSegments": []
            }
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private PresetRepository presetRepository;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private JwtEncoder jwtEncoder;

    private String token;

    @BeforeEach
    void createUser() {
        token = tokenFor(newUser());
    }

    @Test
    void putThenGet_roundTripsTheSnapshot() throws Exception {
        putSnapshot(token, SNAPSHOT)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events").value(2))
                .andExpect(jsonPath("$.presets").value(1))
                .andExpect(jsonPath("$.receivedAt").isNotEmpty());

        // GET returns the uploaded body as-is, in the phone's order
        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events[0].id").value(7))
                .andExpect(jsonPath("$.events[0].locked").isEmpty())
                .andExpect(jsonPath("$.events[1].id").value(3))
                .andExpect(jsonPath("$.presets[0].pinned").value(true));
    }

    @Test
    void put_storesTheTripFlag_falseWhenAnOlderPhoneLeavesItOut() throws Exception {
        AppUser user = newUser();
        String trip = SNAPSHOT.replace("\"locked\": true }", "\"locked\": true, \"trip\": true }");
        putSnapshot(tokenFor(user), trip).andExpect(status().isOk());

        var events = eventRepository.findByUserIdOrderByLocalId(user.getId());
        assertThat(events)
                .extracting(Event::getLocalId, Event::isTrip)
                .containsExactly(
                        tuple(3, true),
                        tuple(7, false));
    }

    @Test
    void put_storesTheBusyFlag_falseWhenAnOlderPhoneLeavesItOut() throws Exception {
        AppUser user = newUser();
        String busy = SNAPSHOT.replace("\"locked\": true }", "\"locked\": true, \"busy\": true }");
        putSnapshot(tokenFor(user), busy).andExpect(status().isOk());

        var events = eventRepository.findByUserIdOrderByLocalId(user.getId());
        assertThat(events)
                .extracting(Event::getLocalId, Event::isBusy)
                .containsExactly(
                        tuple(3, true),
                        tuple(7, false));
    }

    @Test
    void put_storesThePresetEmoji_nullWhenAnOlderPhoneLeavesItOut() throws Exception {
        AppUser user = newUser();
        putSnapshot(tokenFor(user), SNAPSHOT).andExpect(status().isOk());
        assertThat(presetRepository.findByUserIdOrderByLocalId(user.getId()))
                .extracting(Preset::getEmoji)
                .containsExactly((String) null);

        String emoji = SNAPSHOT.replace("\"pinned\": true }", "\"pinned\": true, \"emoji\": \"🦵\" }");
        putSnapshot(tokenFor(user), emoji).andExpect(status().isOk());
        assertThat(presetRepository.findByUserIdOrderByLocalId(user.getId()))
                .extracting(Preset::getTitle, Preset::getEmoji)
                .containsExactly(tuple("Push", "🦵"));
    }

    @Test
    void get_returnsEmptyArraysForANewAccount() throws Exception {
        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.events").isEmpty())
                .andExpect(jsonPath("$.presets").isEmpty());
    }

    @Test
    void get_rebuildsV1FromTheTablesWhenNoBodyIsStored() throws Exception {
        AppUser user = newUser();
        eventRepository.save(Event.builder()
                .userId(user.getId())
                .localId(5)
                .title("Legs")
                .color("#4c1d95")
                .startAt(Instant.parse("2026-10-01T08:00:00Z"))
                .endAt(Instant.parse("2026-10-01T10:00:00Z"))
                .locked(false)
                .build());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + tokenFor(user)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.events[0].id").value(5));
    }

    @Test
    void putV2ThenGet_returnsTheSameBody() throws Exception {
        putSnapshot(token, SNAPSHOT_V2)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events").value(1))
                .andExpect(jsonPath("$.presets").value(1));

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(2))
                .andExpect(jsonPath("$.exercises[0].name").value("Pull-up"))
                .andExpect(jsonPath("$.workouts[0].id").value("w1"))
                .andExpect(jsonPath("$.events[0].presetId").value(1))
                .andExpect(jsonPath("$.presets[0].archived").value(false));
    }

    @Test
    void putV3_isAcceptedWithPain() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 3, \"pain\": []"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(3))
                .andExpect(jsonPath("$.pain").isEmpty());
    }

    @Test
    void putV4_isAcceptedWithGoals() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 4, \"pain\": [], \"goals\": []"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(4))
                .andExpect(jsonPath("$.goals").isEmpty());
    }

    @Test
    void putV5_isAcceptedWithGuardrailActions() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 5, \"pain\": [], \"goals\": [], \"guardrailActions\": []"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(5))
                .andExpect(jsonPath("$.guardrailActions").isEmpty());
    }

    @Test
    void put_rejectsAV5BodyWithoutGuardrailActions() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 5, \"pain\": [], \"goals\": []"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("guardrailActions must be an array"));
    }

    @Test
    void putV6_isAcceptedWithBodyLogs() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 6, \"pain\": [], \"goals\": [], \"guardrailActions\": [], \"bodyLogs\": []"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(6))
                .andExpect(jsonPath("$.bodyLogs").isEmpty());
    }

    @Test
    void putV7_isAcceptedWithAMassageLog() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 7, \"pain\": [], \"goals\": [], \"guardrailActions\": [], \"bodyLogs\": [{\"id\": \"bl1\", \"date\": \"2026-12-10\", \"kind\": \"massage\", \"status\": \"gone\", \"massageType\": \"deep_tissue\", \"intensity\": 4}]"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(7))
                .andExpect(jsonPath("$.bodyLogs[0].massageType").value("deep_tissue"))
                .andExpect(jsonPath("$.bodyLogs[0].intensity").value(4));
    }

    @Test
    void putV8_isAcceptedWithAnUnwellLog() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 8, \"pain\": [], \"goals\": [], \"guardrailActions\": [], \"bodyLogs\": [{\"id\": \"bl1\", \"date\": \"2026-12-11\", \"kind\": \"unwell\", \"status\": \"ongoing\", \"severity\": \"coming_down\"}]"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(8))
                .andExpect(jsonPath("$.bodyLogs[0].kind").value("unwell"))
                .andExpect(jsonPath("$.bodyLogs[0].severity").value("coming_down"));
    }

    private static final String V8_LISTS = "\"pain\": [], \"goals\": [], \"guardrailActions\": [], \"bodyLogs\": []";

    @Test
    void putV9_isAcceptedWithMeasurements() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 9, " + V8_LISTS
                + ", \"weighIns\": [{\"id\": \"w1\", \"at\": \"2026-12-14T07:12:00.000Z\", \"kg\": 78.2, \"source\": \"quick\"}]"
                + ", \"measurementSessions\": [], \"measurements\": []"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.version").value(9))
                .andExpect(jsonPath("$.weighIns[0].kg").value(78.2));
    }

    @Test
    void put_rejectsAV9BodyWithoutMeasurements() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 9, " + V8_LISTS
                + ", \"weighIns\": [], \"measurementSessions\": []"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("measurements must be an array"));
    }

    private static final String V9_LISTS = V8_LISTS + ", \"weighIns\": [], \"measurementSessions\": [], \"measurements\": []";
    private static final String V11_LISTS = V9_LISTS + ", \"exerciseGroups\": [], \"exerciseGroupItems\": []";

    @ParameterizedTest
    @ValueSource(ints = {10, 11})
    void putV10AndV11_areAccepted(int version) throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": " + version + ", " + V11_LISTS))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.version").value(version));
    }

    @Test
    void putV12_isAcceptedWithLoadPlans() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 12, " + V11_LISTS
                + ", \"loadPlans\": [{\"id\": \"lp1\", \"exerciseId\": \"ex1\", \"loadKg\": 20, \"targetKg\": 32, \"stepKg\": 2, \"weeksPerStep\": 2, \"loadSince\": \"2026-12-22\", \"createdAt\": \"2026-12-22T09:00:00.000Z\", \"archivedAt\": null}]"
                + ", \"loadPlanEvents\": []"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.version").value(12))
                .andExpect(jsonPath("$.loadPlans[0].targetKg").value(32))
                .andExpect(jsonPath("$.loadPlanEvents").isEmpty());
    }

    @Test
    void put_rejectsAV12BodyWithoutLoadPlans() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 12, " + V11_LISTS
                + ", \"loadPlanEvents\": []"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("loadPlans must be an array"));
    }

    @Test
    void put_rejectsAV12BodyWithoutLoadPlanEvents() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 12, " + V11_LISTS
                + ", \"loadPlans\": []"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("loadPlanEvents must be an array"));
    }

    private static final String V12_LISTS = V11_LISTS + ", \"loadPlans\": [], \"loadPlanEvents\": []";

    @Test
    void putV13_isAcceptedWithFoodLogs() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 13, " + V12_LISTS
                + ", \"foodLogs\": [{\"id\": \"f1\", \"at\": \"2027-01-02T12:30:00.000Z\", \"meal\": \"lunch\", \"description\": \"Chicken and rice\", \"kcal\": 640, \"protein\": 45, \"carbs\": 70, \"fat\": 18, \"source\": \"chatgpt\"}]"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.version").value(13))
                .andExpect(jsonPath("$.foodLogs[0].kcal").value(640));
    }

    @Test
    void put_rejectsAV13BodyWithoutFoodLogs() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 13, " + V12_LISTS))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("foodLogs must be an array"));
    }

    private static final String V13_LISTS = V12_LISTS + ", \"foodLogs\": []";

    @Test
    void putV14_isAcceptedWithWaterLogs() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 14, " + V13_LISTS
                + ", \"waterLogs\": [{\"id\": \"w1\", \"at\": \"2027-01-02T09:15:00.000Z\", \"ml\": 250, \"source\": \"app\"}]"))
                .andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.version").value(14))
                .andExpect(jsonPath("$.waterLogs[0].ml").value(250));
    }

    @Test
    void put_rejectsAV14BodyWithoutWaterLogs() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 14, " + V13_LISTS))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("waterLogs must be an array"));
    }

    @Test
    void put_rejectsAV6BodyWithoutBodyLogs() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 6, \"pain\": [], \"goals\": [], \"guardrailActions\": []"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("bodyLogs must be an array"));
    }

    @Test
    void put_rejectsAV4BodyWithoutGoals() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 4, \"pain\": []"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("goals must be an array"));
    }

    @Test
    void put_rejectsAV3BodyWithoutPain() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 3"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("pain must be an array"));
    }

    @Test
    void putV1_isStillAcceptedAndReturnedAsUploaded() throws Exception {
        putSnapshot(token, SNAPSHOT).andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.events.length()").value(2));
    }

    @Test
    void put_rejectsAV2BodyWithoutWorkoutLists() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"workoutSets\": [],", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("workoutSets must be an array"));
    }

    @Test
    void put_replacesOnlyTheCallersRows() throws Exception {
        String otherToken = tokenFor(newUser());
        putSnapshot(otherToken, SNAPSHOT).andExpect(status().isOk());

        putSnapshot(token, SNAPSHOT).andExpect(status().isOk());
        putSnapshot(token, """
                { "app": "impulse", "version": 1, "events": [], "presets": [] }
                """).andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.events").isEmpty());
        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + otherToken))
                .andExpect(jsonPath("$.events.length()").value(2))
                .andExpect(jsonPath("$.presets.length()").value(1));
    }

    @Test
    void put_rejectsAWrongVersion() throws Exception {
        putSnapshot(token, SNAPSHOT.replace("\"version\": 1", "\"version\": 15"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("version must be between 1 and 14"));
    }

    @Test
    void put_rejectsABlankPresetTitle() throws Exception {
        putSnapshot(token, SNAPSHOT.replace("\"title\": \"Push\", \"color\": \"#312e81\", \"locked\": false", "\"title\": \" \", \"color\": \"#312e81\", \"locked\": false"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("presets[0].title must not be blank"));
    }

    @Test
    void put_rejectsAnInvalidDateAndKeepsTheOldRows() throws Exception {
        putSnapshot(token, SNAPSHOT).andExpect(status().isOk());

        putSnapshot(token, SNAPSHOT.replace("2026-10-09T08:00:00.000Z", "yesterday"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("events[0].start is not a valid date"));

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.events.length()").value(2));
    }

    @Test
    void put_rejectsMalformedJson() throws Exception {
        putSnapshot(token, "{ not json")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Malformed request body"));
    }

    @Test
    void put_rejectsSnapshotsOver20Mb() throws Exception {
        String huge = SNAPSHOT.replace("\"exportedAt\": \"", "\"exportedAt\": \"" + "x".repeat(20 * 1024 * 1024));

        putSnapshot(token, huge)
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.error").value("Snapshot is larger than 20 MB"));
    }

    @Test
    void returns401_whenNoAuthorizationHeader() throws Exception {
        mockMvc.perform(get(PATH))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Unauthorized"));
    }

    @Test
    void returns401_whenBearerTokenIsInvalid() throws Exception {
        mockMvc.perform(get(PATH).header("Authorization", "Bearer not-a-real-jwt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returns401_whenTokenHasExpired() throws Exception {
        AppUser user = newUser();
        Instant issuedAt = Instant.now().minus(Duration.ofDays(31));
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(String.valueOf(user.getId()))
                .issuedAt(issuedAt)
                .expiresAt(issuedAt.plus(Duration.ofDays(30)))
                .build();
        String expired = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returns401_whenTheAccountNoLongerExists() throws Exception {
        AppUser user = newUser();
        String orphaned = tokenFor(user);
        userRepository.delete(user);

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + orphaned))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("User not found"));
    }

    private ResultActions putSnapshot(String bearer, String body) throws Exception {
        return mockMvc.perform(put(PATH)
                .header("Authorization", "Bearer " + bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private AppUser newUser() {
        String sub = UUID.randomUUID().toString();
        return userRepository.save(AppUser.builder().googleSub(sub).email(sub + "@example.com").build());
    }

    private String tokenFor(AppUser user) {
        return tokenService.generateToken(user.getId(), user.getEmail());
    }
}
