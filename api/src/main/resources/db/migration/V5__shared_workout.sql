-- Send workouts: a frozen copy of one preset, read by anyone with its code. Kept apart from the
-- snapshot tables so sharing never touches anyone's backup.
create table shared_workout (
    code       varchar(16) primary key,
    sender_id  bigint      not null references app_user on delete cascade,
    version    int         not null,
    package    jsonb       not null,
    created_at timestamptz not null
);
