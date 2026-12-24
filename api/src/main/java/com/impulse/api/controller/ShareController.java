package com.impulse.api.controller;

import com.impulse.api.dto.ShareCreatedDto;
import com.impulse.api.service.ShareService;
import com.impulse.api.util.JwtUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import tools.jackson.databind.JsonNode;

/** Send workouts: signed-in phones create shared workouts; anyone with the code reads one. */
@RestController
@RequestMapping("/shares")
@RequiredArgsConstructor
public class ShareController {
    private final ShareService shareService;

    @PostMapping
    public ResponseEntity<ShareCreatedDto> create(@AuthenticationPrincipal Jwt jwt, @RequestBody JsonNode body) {
        String code = shareService.create(JwtUtils.extractUserId(jwt), body);
        String url = ServletUriComponentsBuilder.fromCurrentContextPath().path("/s/{code}").buildAndExpand(code).toUriString();
        return ResponseEntity.status(HttpStatus.CREATED).body(new ShareCreatedDto(code, url));
    }

    @GetMapping("/{code}")
    public ResponseEntity<JsonNode> get(@PathVariable String code) {
        return shareService.find(code)
                .<ResponseEntity<JsonNode>>map(ResponseEntity::ok)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shared workout not found"));
    }
}
