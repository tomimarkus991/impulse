package com.impulse.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.util.List;

/** The mobile app's backup format (v1 to v12). Only the fields stored in tables are mapped; the rest stays in the raw body. */
public record SnapshotDto(
        @NotNull @Pattern(regexp = "impulse", message = "must be \"impulse\"") String app,
        @NotNull @Min(value = 1, message = "must be between 1 and 12") @Max(value = 12, message = "must be between 1 and 12") Integer version,
        String exportedAt,
        @NotNull List<@Valid @NotNull SnapshotEventDto> events,
        @NotNull List<@Valid @NotNull SnapshotPresetDto> presets
) {}
