package com.impulse.api.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

/** Shared workouts. Plain JDBC like snapshot bodies: the package is opaque jsonb. */
@Repository
@RequiredArgsConstructor
public class SharedWorkoutRepository {
    private final JdbcTemplate jdbc;

    public record Stored(String packageJson, String senderName) {}

    /** False when the code is taken. */
    public boolean insert(String code, Long senderId, int version, String packageJson, Instant createdAt) {
        return jdbc.update("""
                insert into shared_workout (code, sender_id, version, package, created_at)
                values (?, ?, ?, cast(? as jsonb), ?)
                on conflict (code) do nothing
                """, code, senderId, version, packageJson, Timestamp.from(createdAt)) == 1;
    }

    public Optional<Stored> find(String code) {
        return jdbc.query("""
                select s.package::text, u.name
                from shared_workout s join app_user u on u.id = s.sender_id
                where s.code = ?
                """, (rs, i) -> new Stored(rs.getString(1), rs.getString(2)), code).stream().findFirst();
    }
}
