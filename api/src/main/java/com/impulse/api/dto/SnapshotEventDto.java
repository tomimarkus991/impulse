package com.impulse.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * {@code title} may be empty on the phone. {@code start}/{@code end} are ISO-8601 instants; a
 * multi-day event ends on its last day. {@code trip} is null from phones older than trips, and
 * {@code busy} from phones older than busy events.
 */
public record SnapshotEventDto(
        @NotNull Integer id,
        @NotNull String title,
        @NotBlank String color,
        @NotBlank String start,
        @NotBlank String end,
        Boolean locked,
        Boolean trip,
        Boolean busy
) {}
