package com.impulse.api.controller;

import com.impulse.api.IntegrationTest;
import com.impulse.api.model.AppUser;
import com.impulse.api.repository.AppUserRepository;
import com.impulse.api.service.TokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ShareControllerTest extends IntegrationTest {

    // The sender field is the phone's guess; the server always fills in the account's name
    private static final String PACKAGE = """
            {
              "app": "impulse-share",
              "version": 1,
              "preset": { "title": "Upper A", "color": "#312e81" },
              "items": [
                { "exerciseId": "pushup", "section": "main", "supersetGroup": null, "sets": 3,
                  "targetMin": 8, "targetMax": 12, "restSec": 90, "note": null, "loadKg": null,
                  "setLoadsKg": null, "timed": false, "bands": [["b1"]] }
              ],
              "exercises": [ { "id": "pushup", "name": "Push-up", "kind": "reps", "pattern": "push" } ],
              "bands": [ { "ref": "b1", "strength": "medium", "name": "Red", "color": "#ff0000" } ],
              "sender": "Someone else"
            }
            """;

    private static final String SNAPSHOT = """
            {
              "app": "impulse",
              "version": 1,
              "exportedAt": "2026-10-10T09:00:00.000Z",
              "events": [],
              "presets": [ { "id": 1, "title": "Push", "color": "#312e81", "locked": false, "pinned": true } ]
            }
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private JsonMapper jsonMapper;

    private String token;

    @BeforeEach
    void createUser() {
        String sub = UUID.randomUUID().toString();
        AppUser user = userRepository.save(AppUser.builder()
                .googleSub(sub).email(sub + "@example.com").name("Tomi").build());
        token = tokenService.generateToken(user.getId(), user.getEmail());
    }

    @Test
    void postThenGet_roundTripsThePackage_withTheSendersNameFromTheAccount() throws Exception {
        String code = share(PACKAGE)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(matchesPattern("[a-z2-9]{12}")))
                .andExpect(jsonPath("$.url").value(containsString("/s/")))
                .andReturn().getResponse().getContentAsString()
                .transform(body -> jsonMapper.readTree(body).get("code").asString());

        String body = mockMvc.perform(get("/shares/" + code))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sender").value("Tomi"))
                .andReturn().getResponse().getContentAsString();

        JsonNode expected = jsonMapper.readTree(PACKAGE);
        ((tools.jackson.databind.node.ObjectNode) expected).put("sender", "Tomi");
        assertThat(jsonMapper.readTree(body)).isEqualTo(expected);
    }

    @Test
    void post_givesEachShareItsOwnCode() throws Exception {
        String first = share(PACKAGE).andReturn().getResponse().getContentAsString();
        String second = share(PACKAGE).andReturn().getResponse().getContentAsString();
        assertThat(jsonMapper.readTree(first).get("code")).isNotEqualTo(jsonMapper.readTree(second).get("code"));
    }

    @Test
    void get_readsTheCodeInAnyCase() throws Exception {
        String code = codeOf(share(PACKAGE));
        mockMvc.perform(get("/shares/" + code.toUpperCase())).andExpect(status().isOk());
    }

    @Test
    void post_requiresSignIn() throws Exception {
        mockMvc.perform(post("/shares").contentType(MediaType.APPLICATION_JSON).content(PACKAGE))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Unauthorized"));
    }

    @Test
    void post_rejectsOversizedPackages() throws Exception {
        String huge = PACKAGE.replace("\"note\": null", "\"note\": \"" + "x".repeat(300 * 1024) + "\"");
        share(huge)
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.error").value("Shared workout is larger than 256 KB"));
    }

    @Test
    void post_rejectsAnotherApp() throws Exception {
        share(PACKAGE.replace("\"impulse-share\"", "\"impulse\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("app must be impulse-share"));
    }

    @Test
    void post_rejectsAnUnknownVersion() throws Exception {
        share(PACKAGE.replace("\"version\": 1", "\"version\": 2"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("version must be 1"));
    }

    @Test
    void post_rejectsAPresetWithoutTitle() throws Exception {
        share(PACKAGE.replace("\"title\": \"Upper A\", ", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("preset.title must be a string"));
    }

    @Test
    void post_rejectsMissingLists() throws Exception {
        share(PACKAGE.replace("\"bands\": [ { \"ref\": \"b1\", \"strength\": \"medium\", \"name\": \"Red\", \"color\": \"#ff0000\" } ],", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("bands must be an array"));
    }

    @Test
    void post_rejectsAnItemWithoutSets() throws Exception {
        share(PACKAGE.replace("\"sets\": 3,", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("items[0].sets must be a number"));
    }

    @Test
    void post_rejectsMalformedJson() throws Exception {
        share("{ not json")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Malformed request body"));
    }

    @Test
    void get_unknownCode_is404() throws Exception {
        mockMvc.perform(get("/shares/zzzzzzzzzzzz"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Shared workout not found"));
    }

    @Test
    void post_leavesTheSendersSnapshotAlone() throws Exception {
        mockMvc.perform(put("/me/snapshot").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(SNAPSHOT))
                .andExpect(status().isOk());

        share(PACKAGE).andExpect(status().isCreated());

        String snapshot = mockMvc.perform(get("/me/snapshot").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getContentAsString();
        assertThat(jsonMapper.readTree(snapshot)).isEqualTo(jsonMapper.readTree(SNAPSHOT));
    }

    @Test
    void page_opensTheAppWithTheCode_withoutSignIn() throws Exception {
        String code = codeOf(share(PACKAGE));
        mockMvc.perform(get("/s/" + code))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_HTML))
                .andExpect(content().string(containsString("project-impulse://share/" + code)))
                .andExpect(content().string(containsString("Upper A")));
    }

    @Test
    void page_unknownCode_explainsTheLinkDoesNotWork() throws Exception {
        mockMvc.perform(get("/s/zzzzzzzzzzzz"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_HTML))
                .andExpect(content().string(not(containsString("project-impulse://"))));
    }

    @Test
    void page_escapesTheTitle() throws Exception {
        String code = codeOf(share(PACKAGE.replace("Upper A", "<script>alert(1)</script>")));
        mockMvc.perform(get("/s/" + code))
                .andExpect(content().string(not(containsString("<script>alert"))));
    }

    private String codeOf(ResultActions result) throws Exception {
        return jsonMapper.readTree(result.andReturn().getResponse().getContentAsString()).get("code").asString();
    }

    private ResultActions share(String body) throws Exception {
        return mockMvc.perform(post("/shares")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
