package com.impulse.api.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

/** Raw snapshot bodies. Plain JDBC: the body is opaque jsonb, no entity mapping needed. */
@Repository
@RequiredArgsConstructor
public class SnapshotBodyRepository {
    private final JdbcTemplate jdbc;

    public void upsert(Long userId, int version, String body, Instant receivedAt) {
        jdbc.update("""
                insert into snapshot (user_id, version, body, received_at)
                values (?, ?, cast(? as jsonb), ?)
                on conflict (user_id) do update
                set version = excluded.version, body = excluded.body, received_at = excluded.received_at
                """, userId, version, body, Timestamp.from(receivedAt));
    }

    public Optional<String> findBody(Long userId) {
        return jdbc.query("select body::text from snapshot where user_id = ?",
                (rs, i) -> rs.getString(1), userId).stream().findFirst();
    }
}
