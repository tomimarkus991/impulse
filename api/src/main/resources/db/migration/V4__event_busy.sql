-- An event marked "Busy, no training" on the phone: its days don't count as missed.
alter table event add column busy boolean not null default false;
