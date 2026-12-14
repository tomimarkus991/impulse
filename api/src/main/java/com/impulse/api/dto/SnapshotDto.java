package com.impulse.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.util.List;

/** The mobile app's backup format (v1 to v9). Only the fields stored in tables are mapped; the rest stays in the raw body. */
public record SnapshotDto(
        @NotNull @Pattern(regexp = "impulse", message = "must be \"impulse\"") String app,
        @NotNull @Min(value = 1, message = "must be 1, 2, 3, 4, 5, 6, 7, 8 or 9") @Max(value = 9, message = "must be 1, 2, 3, 4, 5, 6, 7, 8 or 9") Integer version,
        String exportedAt,
        @NotNull List<@Valid @NotNull SnapshotEventDto> events,
        @NotNull List<@Valid @NotNull SnapshotPresetDto> presets
) {}
