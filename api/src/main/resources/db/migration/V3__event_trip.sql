-- An event marked "Away, training is different" on the phone: its days don't count as missed.
alter table event add column trip boolean not null default false;
