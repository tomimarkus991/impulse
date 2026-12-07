-- Notion sets where the log's weight was read as added kg (scripts/bodyweight-fix). Each row
-- changes only while it still has the imported value.
UPDATE `workout` SET `bodyweightKg` = 79 WHERE `id` = '33256268-baca-587f-9ac2-cadc9bc9029b' AND `bodyweightKg` IS 79.7;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 73 WHERE `id` = '4ee91458-8b7f-52f4-af4e-371ab4db86c4' AND `bodyweightKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 79 WHERE `id` = '58e2594a-6134-5f18-88fe-b977afd50da5' AND `bodyweightKg` IS 79.1;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 79 WHERE `id` = '7b7a9c90-698e-50af-9cd2-9ddf583ac818' AND `bodyweightKg` IS 79.3;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 80 WHERE `id` = '81aaadf5-3799-561e-94ad-035f21af0bfa' AND `bodyweightKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 80 WHERE `id` = '834d0171-3dd0-5242-8398-8341f4235223' AND `bodyweightKg` IS 79.9;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 81 WHERE `id` = '98f64440-20b2-5d5e-93e9-cdad91347a66' AND `bodyweightKg` IS 80;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 81 WHERE `id` = 'a107521b-ff4c-505a-a2cb-aae0d40bca78' AND `bodyweightKg` IS 80;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 79 WHERE `id` = 'ae03f85c-77d3-5916-be99-a41328c93bba' AND `bodyweightKg` IS 79.5;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 78 WHERE `id` = 'bf3adb05-a10e-5ed0-8ee8-ed9bdbeb4ba5' AND `bodyweightKg` IS 78.2;
--> statement-breakpoint
UPDATE `workout` SET `bodyweightKg` = 79 WHERE `id` = 'f8356d29-6343-59f3-bf81-ac91394a6a11' AND `bodyweightKg` IS 79.8;
--> statement-breakpoint
UPDATE `exercise` SET `loadStyle` = 'bodyweight' WHERE `id` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' AND `loadStyle` = 'external';
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '014fe0ca-a5cb-549a-83c1-3098c24e931a' AND `loadKg` IS NULL AND `totalKg` IS 79.7;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '031da693-5373-5304-a37b-16e535049f8b' AND `loadKg` IS -0.3 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '06033ce7-7841-5d30-8128-e0cadc0ba721' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '078ed40a-06a2-5b14-9f36-e382d5b56889' AND `loadKg` IS NULL AND `totalKg` IS 79.7;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '0937a0f3-a763-54e1-9936-57c687f6a11e' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '097fd998-9527-56ad-ac44-a09e5f43b82a' AND `loadKg` IS 1 AND `totalKg` IS 76;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '0bd67a15-0ee4-5bf7-a133-edf353fccf0e' AND `loadKg` IS -0.7 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 90 WHERE `id` = '0c533f33-55aa-5860-bdaa-082ef3596d18' AND `loadKg` IS 11.8 AND `totalKg` IS 90;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '0c67913e-bd16-5a8b-be1e-a44e63fe7c89' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '0c879045-3f80-5545-9763-3eb72aa6f4ec' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '0cee7f9a-59b3-5764-bd35-b9a31cc4c5c0' AND `loadKg` IS NULL AND `totalKg` IS 79.9;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = '0cef83f7-c91c-560a-ad3a-8ca21b6c819c' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '0ebbfd25-57b0-5815-86e3-9b238963885e' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 19, `totalKg` = 94 WHERE `id` = '132ea289-4b7a-5049-8aff-be9461b373b2' AND `loadKg` IS 94 AND `totalKg` IS 94;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '146543fb-b80b-5072-ba91-1ae253c1ff72' AND `loadKg` IS -0.2 AND `totalKg` IS 78;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 7, `totalKg` = 80 WHERE `id` = '148ee850-fd5f-5760-8453-e1602455bf7b' AND `loadKg` IS 80 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '16f5bd6c-fe70-5d10-951b-06a21829897a' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '17ea7bca-39c4-518e-85f2-1f68192f5226' AND `loadKg` IS -0.3 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 10, `totalKg` = 91 WHERE `id` = '2099a942-f320-533f-ab3c-8d4f37101182' AND `loadKg` IS 11 AND `totalKg` IS 91;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = '22190a56-5d88-5e3f-854c-ccc18a602130' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 7, `totalKg` = 80 WHERE `id` = '23e5fff6-3d51-580b-9608-1874a5ea7be2' AND `loadKg` IS 80 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '24453683-876c-5edb-9a45-a0999df3ebdf' AND `loadKg` IS 1 AND `totalKg` IS 76;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '25f9144d-d346-5437-a569-fc10eaf65f9e' AND `loadKg` IS -0.3 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '25ffe3d0-43c9-5d21-b493-e07d8d0b20ee' AND `loadKg` IS NULL AND `totalKg` IS 79.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = '26adb9ea-71f5-56bd-8ccc-cccfc3058189' AND `loadKg` IS -0.1 AND `totalKg` IS 73;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '28c22546-415f-5638-9e58-bc4cd218c5d4' AND `loadKg` IS -0.3 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '2b1325de-0e5d-51c4-925e-6bc8b20b78f3' AND `loadKg` IS -0.3 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '2bdbcc5e-0908-5d75-87f6-2a5fc88c5cf7' AND `loadKg` IS -0.2 AND `totalKg` IS 78;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 91 WHERE `id` = '2d9ebb49-7e05-5dbe-b49b-74df2bd2b4fd' AND `loadKg` IS 11.2 AND `totalKg` IS 91;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '2dd76166-607b-54d3-bb21-4c82200f653e' AND `loadKg` IS -0.2 AND `totalKg` IS 78;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 7, `totalKg` = 80 WHERE `id` = '341e1133-bfd8-586c-839a-6683f4366dd2' AND `loadKg` IS 80 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = '364b7425-8812-55e3-a6e7-281e6180d165' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '376c87f1-98cc-5be4-91d7-778dc4bd33fc' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '37b5d5a6-cea2-53af-a225-53ff46682777' AND `loadKg` IS -0.5 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '3803feae-e106-5adc-9a52-5891cb958130' AND `loadKg` IS -0.2 AND `totalKg` IS 78;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '3ee6adb1-7059-5143-9aa4-02bac3d264cb' AND `loadKg` IS -0.8 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '40554c32-da7d-5d66-b99d-82400f5ba51d' AND `loadKg` IS NULL AND `totalKg` IS 79.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '4349dc3a-c296-51a6-b3df-cf36afe27e6d' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '43775f15-716e-53ca-8310-e921bb742d29' AND `loadKg` IS -0.7 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '44cccf54-864a-5044-80b1-32d8634401b9' AND `loadKg` IS NULL AND `totalKg` IS 78.2;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '456a2dd7-c8db-5bcc-91f7-54e8e8ad3c56' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 90 WHERE `id` = '45e3de71-b46a-545f-a4fb-a7348ea4f6b0' AND `loadKg` IS 11.8 AND `totalKg` IS 90;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '481e00ec-2702-5152-8a6d-1b378e4c608f' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '48b3918a-330c-5d83-9cce-aa2f37d96aff' AND `loadKg` IS NULL AND `totalKg` IS 79.3;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '49415388-151c-5a48-8b96-d6c416a51999' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '4d036b70-0520-5323-9cd6-2fb72c5ad750' AND `loadKg` IS -0.5 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '4d4c9b5c-14f7-511e-a9d7-d328e5ba5942' AND `loadKg` IS NULL AND `totalKg` IS 79.3;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '4f5cb652-a28e-5db1-86fa-428432119feb' AND `loadKg` IS 1 AND `totalKg` IS 76;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '51c95956-47c1-5159-84e3-309018613034' AND `loadKg` IS NULL AND `totalKg` IS 79.5;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '51ef067b-b893-52a3-91fd-e9abf1ad48ae' AND `loadKg` IS 0.1 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '52602061-e564-5c1a-8e4d-dbd3574af903' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '5309caa8-5c1e-5444-9ecc-737c88a4a1fd' AND `loadKg` IS NULL AND `totalKg` IS 79.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '54196221-b269-5152-87a0-42526531d5f2' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '55ad0949-4b1e-5277-80ed-0160d0ae2fb2' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '55d1d3aa-fdc8-5117-8774-c8ee3fc1d124' AND `loadKg` IS NULL AND `totalKg` IS 79.7;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = '574517b3-19c1-50d1-8a78-55564f7e6775' AND `loadKg` IS -0.1 AND `totalKg` IS 73;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '58ce7d0c-8f10-587d-a873-da06166ab7b0' AND `loadKg` IS NULL AND `totalKg` IS 78.2;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '593ec375-94f0-5b06-b12f-c72b03bd77ea' AND `loadKg` IS NULL AND `totalKg` IS 79.3;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 91 WHERE `id` = '59419bbf-473b-5420-a1d7-d140838e2756' AND `loadKg` IS 11.5 AND `totalKg` IS 91;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '5afcc5b9-4905-551d-a15f-aa1b522815b6' AND `loadKg` IS NULL AND `totalKg` IS 79.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '5b8b7f35-298e-5ccd-abd4-716473d368fd' AND `loadKg` IS -0.8 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = '5b959523-28e6-5dad-8ea1-8784ec60e442' AND `loadKg` IS -0.1 AND `totalKg` IS 73;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '5cb256b2-bd75-595a-bf26-579591e37649' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '5d8764f2-3791-5d3f-bc51-4665977d2dcc' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '5f935f52-9fe6-57d0-b1de-2644fd933754' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '6198bcdd-6f4b-5c60-8859-eeb4ae559527' AND `loadKg` IS NULL AND `totalKg` IS 79.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '64b22c70-99ca-57c9-b13a-0c3d00f2db58' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '65c88906-ccda-54cc-8a5b-42e5b8ae8463' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '66034b9b-aa46-533d-a0be-83507b2bc06c' AND `loadKg` IS NULL AND `totalKg` IS 78.2;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 90 WHERE `id` = '66178f47-424c-5ed3-856d-e0729418e129' AND `loadKg` IS 11.8 AND `totalKg` IS 90;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '666f088c-1f81-5134-92d6-51114e9d354e' AND `loadKg` IS NULL AND `totalKg` IS 79.5;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '68ae3bd4-ba66-56e1-a258-5829a77306af' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '6bc93ed3-9dd9-58b0-adef-fc878094739a' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '6be34541-475f-53af-8ba9-e9fe5ad99c0a' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '6cd967eb-c16b-514a-801a-e611d34c3f5b' AND `loadKg` IS NULL AND `totalKg` IS 79.9;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '6d977365-098b-5b8d-b799-425e0d286144' AND `loadKg` IS NULL AND `totalKg` IS 78.2;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = '6e17b6c4-90c7-527d-a496-746dc5395c9e' AND `loadKg` IS NULL AND `totalKg` IS 78.2;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '6f8adb98-38bb-5daa-8b89-46845d29c0ad' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 10, `totalKg` = 89 WHERE `id` = '70aca2af-aed0-5b71-ac12-9b3805062448' AND `loadKg` IS 89 AND `totalKg` IS 168;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '70f32569-abde-58ab-be39-2fce221dd245' AND `loadKg` IS -0.8 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '72526a38-3ae8-54d5-b1bf-985a542d80d7' AND `loadKg` IS 1 AND `totalKg` IS 76;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '72d78634-d03c-5142-aa92-09bfa49e4764' AND `loadKg` IS 1 AND `totalKg` IS 76;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '73cd76bc-f2e7-56f5-a2d4-ee372de51306' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 10, `totalKg` = 89 WHERE `id` = '767a18cb-3fba-58c2-b352-47e743670895' AND `loadKg` IS 89 AND `totalKg` IS 168;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 25, `totalKg` = 98 WHERE `id` = '78ecb1ed-606c-5f18-a074-29ed3796d936' AND `loadKg` IS 25 AND `totalKg` IS 98.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '7b5f71c2-a56e-5926-869a-f29c40404524' AND `loadKg` IS NULL AND `totalKg` IS 79.7;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '7c5240bb-a2ac-5aab-b331-52d28bb12d86' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '7c69314a-8c7b-5203-aa4c-762caab9a4df' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '7cb7c327-aa30-5494-b659-4a0b4088b6b8' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '80de69f6-1c11-51bc-8e3c-36559daa8429' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '8213f55d-9b93-5853-a7c0-9f4640746ab3' AND `loadKg` IS NULL AND `totalKg` IS 79.5;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '82fdfddf-f43a-56c6-b349-446c1c78c30c' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '88204aa0-4941-5957-aa08-f4b6be350e80' AND `loadKg` IS -0.7 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '88cc0984-5ea6-59f4-ac04-9c1ca092062c' AND `loadKg` IS 0.1 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '896cb836-04a9-5621-bd8f-34476903da99' AND `loadKg` IS NULL AND `totalKg` IS 79.3;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '898600f2-4ed8-5bd5-aed9-9a3eb8d3a5f3' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '8ab45862-e198-53f4-9c1d-0b1f0856a049' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '8b567806-ba97-5fd4-a0a6-55a7d81e8a1b' AND `loadKg` IS -0.5 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '8c1a131b-53bd-56e3-af8e-f65770b22b12' AND `loadKg` IS NULL AND `totalKg` IS 79.9;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '8ffa33b2-93af-53b8-b788-97c9e459c384' AND `loadKg` IS NULL AND `totalKg` IS 79.5;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '91990988-5119-502a-8ec8-31622a9d339f' AND `loadKg` IS -0.1 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = '925396c0-5acb-5fed-88cd-73a9114b730f' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '935c92cf-4692-50cf-b573-050a96054467' AND `loadKg` IS NULL AND `totalKg` IS 79.3;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = '9471b82c-28a2-5b4f-836f-adb72b6b3888' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '94cdf1cf-d59b-54fe-b6a7-ee368f345147' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 25, `totalKg` = 98 WHERE `id` = '96af5a85-c70c-5287-900e-d37d53ff89bc' AND `loadKg` IS 25 AND `totalKg` IS 98.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = '98727afc-9382-54c9-bcf0-5d8b05d812b7' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = '9b984a92-df99-5fec-851d-65f555e2d927' AND `loadKg` IS NULL AND `totalKg` IS NULL;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '9beadccf-3b0d-5dee-8be6-4fa95082d619' AND `loadKg` IS NULL AND `totalKg` IS 79.9;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = '9d40f115-87cf-5771-8439-951dcc3cf8b5' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'a1702020-eedd-51a1-ba8a-14a9341d7ab0' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = 'a1b9bb13-bf7e-5f2e-bec8-6264a2861143' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'a255e5ec-8c58-5f54-b3dd-c78bcdbd6a80' AND `loadKg` IS NULL AND `totalKg` IS 79.9;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'a29a8622-0e0c-5742-9c5a-0b55285a5364' AND `loadKg` IS -0.1 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 13, `totalKg` = 88 WHERE `id` = 'a381c9e8-bd8a-5837-8ca9-a12e271baf53' AND `loadKg` IS 88 AND `totalKg` IS 88;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'a3f9361e-d9a7-575e-982b-c023cb5b10c5' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'a420ed43-7c8b-57ea-abec-e599b319c280' AND `loadKg` IS NULL AND `totalKg` IS 79.7;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = 'a422a881-9e61-5a0e-a799-0083ff759d19' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = 'a46a9e33-26b0-5cf3-bdb3-02518116bd49' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'a4b30e78-5558-553c-8a6f-77ff4a3a3ed8' AND `loadKg` IS 0.1 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'a58edf46-a66f-5d4a-9320-acc24170f849' AND `loadKg` IS NULL AND `totalKg` IS 79.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'a67bcad2-a2b9-5f53-bcd3-d50865786f24' AND `loadKg` IS -0.7 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'a83f1b52-6282-5a86-a7aa-0077452708bb' AND `loadKg` IS NULL AND `totalKg` IS 79.9;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'a9d8dabc-aa3d-59ca-b723-5889cc824c16' AND `loadKg` IS -0.7 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'aa42df39-e2d3-5260-861e-7f9f62842bf4' AND `loadKg` IS -0.7 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'aa7359af-5b74-5571-9410-f084d06a0c60' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 91 WHERE `id` = 'ab57bf6e-b4bc-5c89-9f7d-f4cc79961633' AND `loadKg` IS 11.5 AND `totalKg` IS 91;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'affe66a1-9c5e-5d8c-b481-46deb5664ed4' AND `loadKg` IS 0.1 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 9, `totalKg` = 84 WHERE `id` = 'b012370a-0c82-5e1d-b916-dee4dafde30b' AND `loadKg` IS 84 AND `totalKg` IS 84;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = 'b2ee70cf-aeab-5d36-aed4-4e89f6021cb7' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = 'b684f5df-03fd-5849-9711-5246224c1b77' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 91 WHERE `id` = 'b6e743ff-7c3f-5b71-bcbd-05268c5c14be' AND `loadKg` IS 11.2 AND `totalKg` IS 91;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = 'bb28646d-54bd-558f-9218-bf78c277b545' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'bc7a6ead-e4f7-5408-862b-36c4637d8914' AND `loadKg` IS NULL AND `totalKg` IS 79.7;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'bfaa93ba-aa80-5d96-8134-a0d5a5207c69' AND `loadKg` IS 0.1 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'c0b20480-a472-56f8-b17f-8376dc8e124e' AND `loadKg` IS -0.1 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 91 WHERE `id` = 'c284c63b-9968-59a3-87c4-af82bdb92efe' AND `loadKg` IS 11.2 AND `totalKg` IS 91;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = 'c3246c61-6320-5c86-b408-23c87adf12ce' AND `loadKg` IS -0.1 AND `totalKg` IS 73;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'c36d60cd-cabd-5fc7-9482-1c1fbe902220' AND `loadKg` IS NULL AND `totalKg` IS 79.5;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'c6f90b01-f3a3-584a-9d30-a1bbf19a0dac' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = 'c73a3aca-a22d-5ed9-9026-e17924c45fec' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'c74f55d7-5031-5227-889b-d870ba9d8071' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'c7ca6e0c-1ef3-52d6-9340-bbf08d7b875d' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'ca385ee9-3816-5763-a771-be02880c8af6' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'cb3120ac-543b-508e-a4ff-de5ee16e850e' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'ce8b75c9-2573-5b9c-9719-a84e2b35b71a' AND `loadKg` IS -0.1 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'cf3d08be-19bb-579f-a4cb-fd4178b413f8' AND `loadKg` IS 0.1 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'cf4800e6-7d2e-5420-bba4-c46a80b51cc6' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'd03fa22c-8a50-588a-adbc-2d060067a91b' AND `loadKg` IS 1 AND `totalKg` IS 81;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 9, `totalKg` = 84 WHERE `id` = 'd06bd0b5-0c76-5828-bd12-576557008a1e' AND `loadKg` IS 84 AND `totalKg` IS 84;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'd491f5c9-5a58-57a3-9b29-b291e6c5e9f5' AND `loadKg` IS -0.3 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = 'd9820318-ac6a-5798-b6f9-45840c7e8272' AND `loadKg` IS 1 AND `totalKg` IS 76;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 9, `totalKg` = 84 WHERE `id` = 'daeec9bb-7b95-566a-8837-6386297153aa' AND `loadKg` IS 84 AND `totalKg` IS 84;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'dd8b1584-ab63-57cd-9691-619eb92af406' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 75 WHERE `id` = 'dec44648-c966-54ec-b5e7-8d73716280ba' AND `loadKg` IS 2 AND `totalKg` IS 77;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'e1f8c3fb-e7ca-5bb4-8155-28a9ca47090e' AND `loadKg` IS NULL AND `totalKg` IS 79.3;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'e25cbf92-9c93-5c85-8ff4-6641ee5c0bfc' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'e514bdff-c05f-50cb-8ea7-3c5dcf2e973d' AND `loadKg` IS -0.1 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'e54b0ed2-ede8-58bb-a097-d6871993cbcd' AND `loadKg` IS -0.7 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'e73d21ae-da59-52e1-821b-3cf07d65179c' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'ec961aeb-c260-5d52-b698-410aee05fc5d' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'ee1d81ec-726b-56ca-856b-1c6ae30d57a5' AND `loadKg` IS 0.1 AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'ef7ee33a-aaa3-5023-8f30-3ac5eef69e9a' AND `loadKg` IS -0.8 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 12, `totalKg` = 91 WHERE `id` = 'f19af0ff-16fb-5bb1-9021-616978922182' AND `loadKg` IS 11.5 AND `totalKg` IS 91;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = 25, `totalKg` = 98 WHERE `id` = 'f4fc9de1-39a0-5333-99d3-1f941db0f8e6' AND `loadKg` IS 25 AND `totalKg` IS 98.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'f57e9f10-d099-5778-b5d9-97513566252b' AND `loadKg` IS NULL AND `totalKg` IS 79.5;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 81 WHERE `id` = 'f7b1de19-63de-5b99-9d1b-375b008b56f8' AND `loadKg` IS NULL AND `totalKg` IS 80;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'f94b295c-59d6-57de-ac0a-6e50192a110e' AND `loadKg` IS NULL AND `totalKg` IS 79.8;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'f9c7414b-5d8d-59fe-9819-749d47ccbb25' AND `loadKg` IS -0.5 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 78 WHERE `id` = 'fa35b883-17b9-5c4a-878b-1b26cd90224d' AND `loadKg` IS NULL AND `totalKg` IS 78.2;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 73 WHERE `id` = 'fa4f1cf5-7302-5b74-a559-f47452e192cb' AND `loadKg` IS NULL AND `totalKg` IS 73.1;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 79 WHERE `id` = 'fe3d766b-8460-5a8c-8580-bdc257f180cd' AND `loadKg` IS -0.3 AND `totalKg` IS 79;
--> statement-breakpoint
UPDATE `workout_set_segment` SET `loadKg` = NULL, `totalKg` = 80 WHERE `id` = 'ffcfbd96-970c-5df0-bed5-6fcec7e3615d' AND `loadKg` IS 0.2 AND `totalKg` IS 80;
