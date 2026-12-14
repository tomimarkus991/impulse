package com.impulse.api.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "event")
@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "event_seq")
    @SequenceGenerator(name = "event_seq", sequenceName = "event_seq", allocationSize = 50)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    // The phone's id, so a snapshot round-trips exactly
    @Column(name = "local_id", nullable = false)
    private Integer localId;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String color;

    @Column(name = "start_at", nullable = false)
    private Instant startAt;

    @Column(name = "end_at", nullable = false)
    private Instant endAt;

    @Column(nullable = false)
    private boolean locked;

    // A trip: the phone doesn't count its days as missed
    @Column(nullable = false)
    private boolean trip;

    // Busy, no training (a move): the phone doesn't count its days as missed or nudge on them
    @Column(nullable = false)
    private boolean busy;
}
