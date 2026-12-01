-- The phone's whole uploaded snapshot, returned as-is by GET. Events and presets are still
-- written to their own tables too.
create table snapshot (
    user_id     bigint primary key references app_user on delete cascade,
    version     int         not null,
    body        jsonb       not null,
    received_at timestamptz not null
);
