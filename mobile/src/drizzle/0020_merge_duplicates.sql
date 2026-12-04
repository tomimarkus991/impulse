-- Near-duplicate exercises merge into one, so progress lives in one place: added-load, banded,
-- alternating-arm and renamed copies of the same movement. Workouts and routine items move to the
-- keeper; the duplicate is archived (out of the picker; old data still finds it).
-- Weighted Pull Ups → Pull-up
UPDATE `workout_exercise` SET `exerciseId` = '9b41d6e8-b97a-4ce0-8553-d35f21b20e7e' WHERE `exerciseId` = '2aa012a2-61a2-514b-9054-d6fb531f29ee';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '9b41d6e8-b97a-4ce0-8553-d35f21b20e7e' WHERE `exerciseId` = '2aa012a2-61a2-514b-9054-d6fb531f29ee';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '2aa012a2-61a2-514b-9054-d6fb531f29ee';--> statement-breakpoint
-- Scapula pull-up → Scapular depression
UPDATE `workout_exercise` SET `exerciseId` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e' WHERE `exerciseId` = 'c4afcd04-fdd6-4811-89fa-c32c1437e9f3';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '6fca74c1-8b60-4e7f-81c0-4fc52ba8b47e' WHERE `exerciseId` = 'c4afcd04-fdd6-4811-89fa-c32c1437e9f3';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'c4afcd04-fdd6-4811-89fa-c32c1437e9f3';--> statement-breakpoint
-- V-Bar Pullup → Neutral grip pull-up
UPDATE `workout_exercise` SET `exerciseId` = '4344ee88-0dd3-45de-8efc-ec33df540968' WHERE `exerciseId` = '38abafee-40c9-5dde-a91b-3d260947c17f';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4344ee88-0dd3-45de-8efc-ec33df540968' WHERE `exerciseId` = '38abafee-40c9-5dde-a91b-3d260947c17f';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '38abafee-40c9-5dde-a91b-3d260947c17f';--> statement-breakpoint
-- Inverted Row → Australian pull-up
UPDATE `workout_exercise` SET `exerciseId` = '28ca69fd-5561-4148-be5a-139a14835567' WHERE `exerciseId` = '58e0bc3d-c543-5a67-bf93-11975074c013';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '28ca69fd-5561-4148-be5a-139a14835567' WHERE `exerciseId` = '58e0bc3d-c543-5a67-bf93-11975074c013';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '58e0bc3d-c543-5a67-bf93-11975074c013';--> statement-breakpoint
-- Inverted Row with Straps → Ring Australian pull-up
UPDATE `workout_exercise` SET `exerciseId` = '04639679-eeb0-437c-8733-3eaef27f2321' WHERE `exerciseId` = '8d96a303-ffcb-54ff-ac28-65eb22cd1b1b';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '04639679-eeb0-437c-8733-3eaef27f2321' WHERE `exerciseId` = '8d96a303-ffcb-54ff-ac28-65eb22cd1b1b';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '8d96a303-ffcb-54ff-ac28-65eb22cd1b1b';--> statement-breakpoint
-- Suspended Row → Ring Australian pull-up
UPDATE `workout_exercise` SET `exerciseId` = '04639679-eeb0-437c-8733-3eaef27f2321' WHERE `exerciseId` = '6814108c-1f84-5d81-ad7f-bcdacd9c3b35';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '04639679-eeb0-437c-8733-3eaef27f2321' WHERE `exerciseId` = '6814108c-1f84-5d81-ad7f-bcdacd9c3b35';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '6814108c-1f84-5d81-ad7f-bcdacd9c3b35';--> statement-breakpoint
-- One-Arm Dumbbell Row → Dumbbell row
UPDATE `workout_exercise` SET `exerciseId` = '4ab31639-1bc7-41c4-90f3-b3242c43f1d1' WHERE `exerciseId` = '3eeb3b32-d682-50a7-a363-507f4b182a9a';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4ab31639-1bc7-41c4-90f3-b3242c43f1d1' WHERE `exerciseId` = '3eeb3b32-d682-50a7-a363-507f4b182a9a';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '3eeb3b32-d682-50a7-a363-507f4b182a9a';--> statement-breakpoint
-- Bent Over One-Arm Long Bar Row → One-Arm Long Bar Row
UPDATE `workout_exercise` SET `exerciseId` = 'f83acc3d-1950-5107-989c-0f69adf46075' WHERE `exerciseId` = '0910631f-258a-5b0d-bcff-e9685cfc54e9';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'f83acc3d-1950-5107-989c-0f69adf46075' WHERE `exerciseId` = '0910631f-258a-5b0d-bcff-e9685cfc54e9';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '0910631f-258a-5b0d-bcff-e9685cfc54e9';--> statement-breakpoint
-- Bent Over Two-Arm Long Bar Row → T-Bar Row with Handle
UPDATE `workout_exercise` SET `exerciseId` = 'c57361c2-dfd1-5a89-88bb-70d5ba01c697' WHERE `exerciseId` = '2f07d5e0-4b71-5588-8176-0e26c4a91e25';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'c57361c2-dfd1-5a89-88bb-70d5ba01c697' WHERE `exerciseId` = '2f07d5e0-4b71-5588-8176-0e26c4a91e25';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '2f07d5e0-4b71-5588-8176-0e26c4a91e25';--> statement-breakpoint
-- Lying Rear Delt Raise → Reverse Flyes
UPDATE `workout_exercise` SET `exerciseId` = '8a93b81d-c9c9-562c-ad98-88073f5fc02e' WHERE `exerciseId` = '0d891e23-4087-5906-ad2c-720e4de6a497';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '8a93b81d-c9c9-562c-ad98-88073f5fc02e' WHERE `exerciseId` = '0d891e23-4087-5906-ad2c-720e4de6a497';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '0d891e23-4087-5906-ad2c-720e4de6a497';--> statement-breakpoint
-- Dumbbell Lying Rear Lateral Raise → Reverse Flyes
UPDATE `workout_exercise` SET `exerciseId` = '8a93b81d-c9c9-562c-ad98-88073f5fc02e' WHERE `exerciseId` = '397976a4-2dc0-5c4e-ad56-5c331e499968';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '8a93b81d-c9c9-562c-ad98-88073f5fc02e' WHERE `exerciseId` = '397976a4-2dc0-5c4e-ad56-5c331e499968';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '397976a4-2dc0-5c4e-ad56-5c331e499968';--> statement-breakpoint
-- Body Tricep Press → Bar triceps extension
UPDATE `workout_exercise` SET `exerciseId` = 'b717ea02-5d80-4551-965f-0b12b950ca41' WHERE `exerciseId` = '6251f076-6596-5d07-8d2b-417fd061bbc4';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'b717ea02-5d80-4551-965f-0b12b950ca41' WHERE `exerciseId` = '6251f076-6596-5d07-8d2b-417fd061bbc4';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '6251f076-6596-5d07-8d2b-417fd061bbc4';--> statement-breakpoint
-- Lying Triceps Press → EZ-Bar Skullcrusher
UPDATE `workout_exercise` SET `exerciseId` = 'b3b9d01d-9844-5e6c-9971-5cfae5679ec7' WHERE `exerciseId` = 'c9dd62f6-1da6-5680-8bce-6de48aadaa6a';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'b3b9d01d-9844-5e6c-9971-5cfae5679ec7' WHERE `exerciseId` = 'c9dd62f6-1da6-5680-8bce-6de48aadaa6a';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'c9dd62f6-1da6-5680-8bce-6de48aadaa6a';--> statement-breakpoint
-- Triceps Overhead Extension with Rope → Cable Rope Overhead Triceps Extension
UPDATE `workout_exercise` SET `exerciseId` = '92b7f1ea-643a-5b4b-9693-cf576c38150c' WHERE `exerciseId` = 'c1aaf4ec-8c66-54eb-a26a-fbafdc3cf91c';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '92b7f1ea-643a-5b4b-9693-cf576c38150c' WHERE `exerciseId` = 'c1aaf4ec-8c66-54eb-a26a-fbafdc3cf91c';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'c1aaf4ec-8c66-54eb-a26a-fbafdc3cf91c';--> statement-breakpoint
-- Standing One-Arm Dumbbell Triceps Extension → Tricep extension
UPDATE `workout_exercise` SET `exerciseId` = '0e414929-f410-4f7a-9023-512d608837bd' WHERE `exerciseId` = '6be5bf7c-220b-5503-9214-18d996021943';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '0e414929-f410-4f7a-9023-512d608837bd' WHERE `exerciseId` = '6be5bf7c-220b-5503-9214-18d996021943';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '6be5bf7c-220b-5503-9214-18d996021943';--> statement-breakpoint
-- Dumbbell One-Arm Triceps Extension → Tricep extension
UPDATE `workout_exercise` SET `exerciseId` = '0e414929-f410-4f7a-9023-512d608837bd' WHERE `exerciseId` = '1150a39f-16d1-54e6-979e-5c9eda184864';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '0e414929-f410-4f7a-9023-512d608837bd' WHERE `exerciseId` = '1150a39f-16d1-54e6-979e-5c9eda184864';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '1150a39f-16d1-54e6-979e-5c9eda184864';--> statement-breakpoint
-- Standing Bent-Over One-Arm Dumbbell Triceps Extension → Tricep Dumbbell Kickback
UPDATE `workout_exercise` SET `exerciseId` = '7385923c-1033-5cfa-b1f1-c9be3963e6a0' WHERE `exerciseId` = 'a5947f3c-c6cf-5b36-875a-44d282295d12';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '7385923c-1033-5cfa-b1f1-c9be3963e6a0' WHERE `exerciseId` = 'a5947f3c-c6cf-5b36-875a-44d282295d12';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'a5947f3c-c6cf-5b36-875a-44d282295d12';--> statement-breakpoint
-- Standing Bent-Over Two-Arm Dumbbell Triceps Extension → Tricep Dumbbell Kickback
UPDATE `workout_exercise` SET `exerciseId` = '7385923c-1033-5cfa-b1f1-c9be3963e6a0' WHERE `exerciseId` = 'b10f13f3-285c-5c9b-a1e4-bd78b8996db8';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '7385923c-1033-5cfa-b1f1-c9be3963e6a0' WHERE `exerciseId` = 'b10f13f3-285c-5c9b-a1e4-bd78b8996db8';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'b10f13f3-285c-5c9b-a1e4-bd78b8996db8';--> statement-breakpoint
-- Dumbbell Bicep Curl → Bicep curl
UPDATE `workout_exercise` SET `exerciseId` = '53d50e94-f2e1-4103-8a28-a242ec350274' WHERE `exerciseId` = '39974841-b1c8-5ccb-ae45-47feaae21b8d';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '53d50e94-f2e1-4103-8a28-a242ec350274' WHERE `exerciseId` = '39974841-b1c8-5ccb-ae45-47feaae21b8d';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '39974841-b1c8-5ccb-ae45-47feaae21b8d';--> statement-breakpoint
-- Dumbbell Alternate Bicep Curl → Bicep curl
UPDATE `workout_exercise` SET `exerciseId` = '53d50e94-f2e1-4103-8a28-a242ec350274' WHERE `exerciseId` = 'b4582ae9-559b-5354-ac81-8af9ac0c8f44';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '53d50e94-f2e1-4103-8a28-a242ec350274' WHERE `exerciseId` = 'b4582ae9-559b-5354-ac81-8af9ac0c8f44';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'b4582ae9-559b-5354-ac81-8af9ac0c8f44';--> statement-breakpoint
-- Alternate Hammer Curl → Hammer Curls
UPDATE `workout_exercise` SET `exerciseId` = '901f0486-3ad4-5217-b97c-eb528002c368' WHERE `exerciseId` = '8b118581-5ad2-5494-9b03-acf0716f18c9';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '901f0486-3ad4-5217-b97c-eb528002c368' WHERE `exerciseId` = '8b118581-5ad2-5494-9b03-acf0716f18c9';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '8b118581-5ad2-5494-9b03-acf0716f18c9';--> statement-breakpoint
-- Alternate Incline Dumbbell Curl → Incline Dumbbell Curl
UPDATE `workout_exercise` SET `exerciseId` = '6b9041fb-56f8-5d1a-8f8d-22692bb22ebd' WHERE `exerciseId` = '03f077a9-75d9-525e-9d63-6dda31ffd485';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '6b9041fb-56f8-5d1a-8f8d-22692bb22ebd' WHERE `exerciseId` = '03f077a9-75d9-525e-9d63-6dda31ffd485';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '03f077a9-75d9-525e-9d63-6dda31ffd485';--> statement-breakpoint
-- One Arm Dumbbell Preacher Curl → Two-Arm Dumbbell Preacher Curl
UPDATE `workout_exercise` SET `exerciseId` = 'b4db36b3-af0a-52d8-b17b-3173c9a9cf15' WHERE `exerciseId` = '53e4c3b3-ea78-5007-bedf-35d47f24c790';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'b4db36b3-af0a-52d8-b17b-3173c9a9cf15' WHERE `exerciseId` = '53e4c3b3-ea78-5007-bedf-35d47f24c790';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '53e4c3b3-ea78-5007-bedf-35d47f24c790';--> statement-breakpoint
-- Standing Dumbbell Reverse Curl → Reverse grip curl
UPDATE `workout_exercise` SET `exerciseId` = '3ad14afc-a222-45e2-b4df-d19525f3c630' WHERE `exerciseId` = '5074aca4-ce0a-5b88-9d53-279bd56b0e28';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '3ad14afc-a222-45e2-b4df-d19525f3c630' WHERE `exerciseId` = '5074aca4-ce0a-5b88-9d53-279bd56b0e28';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '5074aca4-ce0a-5b88-9d53-279bd56b0e28';--> statement-breakpoint
-- Bench Press - Powerlifting → Barbell Bench Press - Medium Grip
UPDATE `workout_exercise` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = 'ab003ba4-8f22-5e88-91e6-f80606a3d154';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = 'ab003ba4-8f22-5e88-91e6-f80606a3d154';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'ab003ba4-8f22-5e88-91e6-f80606a3d154';--> statement-breakpoint
-- Bench Press with Chains → Barbell Bench Press - Medium Grip
UPDATE `workout_exercise` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = '108cbb96-28e4-5528-85b0-290aee64fde8';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = '108cbb96-28e4-5528-85b0-290aee64fde8';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '108cbb96-28e4-5528-85b0-290aee64fde8';--> statement-breakpoint
-- Floor Press with Chains → Floor Press
UPDATE `workout_exercise` SET `exerciseId` = '1f0b2748-4954-51e1-8bd7-06d1f18323f2' WHERE `exerciseId` = '188c19a0-c6a6-5b9e-98a4-f1de8011d4b6';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '1f0b2748-4954-51e1-8bd7-06d1f18323f2' WHERE `exerciseId` = '188c19a0-c6a6-5b9e-98a4-f1de8011d4b6';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '188c19a0-c6a6-5b9e-98a4-f1de8011d4b6';--> statement-breakpoint
-- Hammer Grip Incline DB Bench Press → Incline Dumbbell Bench With Palms Facing In
UPDATE `workout_exercise` SET `exerciseId` = 'c4b12ef0-29ff-55a3-9e3a-9e45cb29b6eb' WHERE `exerciseId` = '593fc33e-18a8-5058-bc9c-ee8104aaa15a';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'c4b12ef0-29ff-55a3-9e3a-9e45cb29b6eb' WHERE `exerciseId` = '593fc33e-18a8-5058-bc9c-ee8104aaa15a';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '593fc33e-18a8-5058-bc9c-ee8104aaa15a';--> statement-breakpoint
-- Decline Smith Press → Smith Machine Decline Press
UPDATE `workout_exercise` SET `exerciseId` = '866df448-6878-5b77-9669-8ebe4daeb77b' WHERE `exerciseId` = '93a6c90d-6db7-590d-b8d7-952b5609510a';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '866df448-6878-5b77-9669-8ebe4daeb77b' WHERE `exerciseId` = '93a6c90d-6db7-590d-b8d7-952b5609510a';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '93a6c90d-6db7-590d-b8d7-952b5609510a';--> statement-breakpoint
-- Leverage Chest Press → Machine Bench Press
UPDATE `workout_exercise` SET `exerciseId` = '44b97525-82cb-5129-9149-9d0c7f5490f1' WHERE `exerciseId` = '314200e6-86c6-5484-9334-a8bcddc6e2f6';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '44b97525-82cb-5129-9149-9d0c7f5490f1' WHERE `exerciseId` = '314200e6-86c6-5484-9334-a8bcddc6e2f6';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '314200e6-86c6-5484-9334-a8bcddc6e2f6';--> statement-breakpoint
-- Push-Ups With Feet Elevated → Decline Push-Up
UPDATE `workout_exercise` SET `exerciseId` = 'af0e2fc8-1429-561c-9983-7fddbecfde19' WHERE `exerciseId` = '20017d3d-0da8-58a9-a87a-8b7403c885ad';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'af0e2fc8-1429-561c-9983-7fddbecfde19' WHERE `exerciseId` = '20017d3d-0da8-58a9-a87a-8b7403c885ad';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '20017d3d-0da8-58a9-a87a-8b7403c885ad';--> statement-breakpoint
-- Incline Push-Up Medium → Incline Push-Up
UPDATE `workout_exercise` SET `exerciseId` = 'e7ef4f22-4487-5533-a639-2bc300e2f000' WHERE `exerciseId` = 'e40bb7cb-dd3d-541f-88bb-8afa526ac5b8';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'e7ef4f22-4487-5533-a639-2bc300e2f000' WHERE `exerciseId` = 'e40bb7cb-dd3d-541f-88bb-8afa526ac5b8';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'e40bb7cb-dd3d-541f-88bb-8afa526ac5b8';--> statement-breakpoint
-- Barbell Squat → Squat
UPDATE `workout_exercise` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = '2489433b-ebd4-529d-8ffd-e7bba5c91f31';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = '2489433b-ebd4-529d-8ffd-e7bba5c91f31';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '2489433b-ebd4-529d-8ffd-e7bba5c91f31';--> statement-breakpoint
-- Barbell Full Squat → Squat
UPDATE `workout_exercise` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = '2b75d635-2405-54af-8c57-c17dd1bd2761';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = '2b75d635-2405-54af-8c57-c17dd1bd2761';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '2b75d635-2405-54af-8c57-c17dd1bd2761';--> statement-breakpoint
-- Squat with Chains → Squat
UPDATE `workout_exercise` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = '72c16ae3-8db7-540d-afdc-da1513a816f7';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = '72c16ae3-8db7-540d-afdc-da1513a816f7';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '72c16ae3-8db7-540d-afdc-da1513a816f7';--> statement-breakpoint
-- Front Squat (Clean Grip) → Front Barbell Squat
UPDATE `workout_exercise` SET `exerciseId` = '18e067db-f6b1-5434-88af-cf99affad97d' WHERE `exerciseId` = '923dceaa-0e46-5c58-9356-0f6f37b10eab';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '18e067db-f6b1-5434-88af-cf99affad97d' WHERE `exerciseId` = '923dceaa-0e46-5c58-9356-0f6f37b10eab';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '923dceaa-0e46-5c58-9356-0f6f37b10eab';--> statement-breakpoint
-- Barbell Squat To A Bench → Box Squat
UPDATE `workout_exercise` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = '3433e67d-0bf5-5c9f-ba91-1ac5661da5e9';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = '3433e67d-0bf5-5c9f-ba91-1ac5661da5e9';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '3433e67d-0bf5-5c9f-ba91-1ac5661da5e9';--> statement-breakpoint
-- Box Squat with Chains → Box Squat
UPDATE `workout_exercise` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = '0ec9499e-6921-5bda-9e87-ad761b1b268c';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = '0ec9499e-6921-5bda-9e87-ad761b1b268c';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '0ec9499e-6921-5bda-9e87-ad761b1b268c';--> statement-breakpoint
-- Weighted Jump Squat → Freehand Jump Squat
UPDATE `workout_exercise` SET `exerciseId` = '655df3bf-2e5f-51a1-9fec-5507eda53a4d' WHERE `exerciseId` = 'bab008de-d307-5de0-b5cf-2315e2b58936';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '655df3bf-2e5f-51a1-9fec-5507eda53a4d' WHERE `exerciseId` = 'bab008de-d307-5de0-b5cf-2315e2b58936';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'bab008de-d307-5de0-b5cf-2315e2b58936';--> statement-breakpoint
-- Kettlebell Pistol Squat → Pistol squat
UPDATE `workout_exercise` SET `exerciseId` = 'd6d4e589-9336-41b7-824f-019bc6b389e3' WHERE `exerciseId` = '83ce7250-5e37-545d-b724-04f457e04d06';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'd6d4e589-9336-41b7-824f-019bc6b389e3' WHERE `exerciseId` = '83ce7250-5e37-545d-b724-04f457e04d06';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '83ce7250-5e37-545d-b724-04f457e04d06';--> statement-breakpoint
-- Split Squat with Dumbbells → Bulgarian split squat
UPDATE `workout_exercise` SET `exerciseId` = '57815316-22f0-435a-956c-c061b1a160e1' WHERE `exerciseId` = 'd0b4c775-f846-5720-b317-64097af7cb46';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '57815316-22f0-435a-956c-c061b1a160e1' WHERE `exerciseId` = 'd0b4c775-f846-5720-b317-64097af7cb46';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'd0b4c775-f846-5720-b317-64097af7cb46';--> statement-breakpoint
-- One Leg Barbell Squat → Bulgarian split squat
UPDATE `workout_exercise` SET `exerciseId` = '57815316-22f0-435a-956c-c061b1a160e1' WHERE `exerciseId` = '278459f8-6e17-5b73-81d8-798d5b406c60';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '57815316-22f0-435a-956c-c061b1a160e1' WHERE `exerciseId` = '278459f8-6e17-5b73-81d8-798d5b406c60';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '278459f8-6e17-5b73-81d8-798d5b406c60';--> statement-breakpoint
-- Weighted lunge → Bulgarian split squat
UPDATE `workout_exercise` SET `exerciseId` = '57815316-22f0-435a-956c-c061b1a160e1' WHERE `exerciseId` = '4581df98-66aa-45e7-9356-93b526cb3fc2';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '57815316-22f0-435a-956c-c061b1a160e1' WHERE `exerciseId` = '4581df98-66aa-45e7-9356-93b526cb3fc2';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '4581df98-66aa-45e7-9356-93b526cb3fc2';--> statement-breakpoint
-- Weighted step-up → Step-up
UPDATE `workout_exercise` SET `exerciseId` = '6a9d93ac-d78a-48d1-ad0b-5cba3307e3ef' WHERE `exerciseId` = 'cefb1233-f6b7-43e0-a066-6c6a33be36a7';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '6a9d93ac-d78a-48d1-ad0b-5cba3307e3ef' WHERE `exerciseId` = 'cefb1233-f6b7-43e0-a066-6c6a33be36a7';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'cefb1233-f6b7-43e0-a066-6c6a33be36a7';--> statement-breakpoint
-- Dumbbell Step Ups → Step-up
UPDATE `workout_exercise` SET `exerciseId` = '6a9d93ac-d78a-48d1-ad0b-5cba3307e3ef' WHERE `exerciseId` = '9e2ac6e6-c566-5cf5-b8cf-67d39f606212';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '6a9d93ac-d78a-48d1-ad0b-5cba3307e3ef' WHERE `exerciseId` = '9e2ac6e6-c566-5cf5-b8cf-67d39f606212';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '9e2ac6e6-c566-5cf5-b8cf-67d39f606212';--> statement-breakpoint
-- Barbell Step Ups → Step-up
UPDATE `workout_exercise` SET `exerciseId` = '6a9d93ac-d78a-48d1-ad0b-5cba3307e3ef' WHERE `exerciseId` = '47b8f554-cd60-5337-8915-75eb49ac7b80';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '6a9d93ac-d78a-48d1-ad0b-5cba3307e3ef' WHERE `exerciseId` = '47b8f554-cd60-5337-8915-75eb49ac7b80';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '47b8f554-cd60-5337-8915-75eb49ac7b80';--> statement-breakpoint
-- Front Box Jump → Weighted box jump
UPDATE `workout_exercise` SET `exerciseId` = '9299bd0d-ef10-44b8-bdfe-d35599458b49' WHERE `exerciseId` = '9c5da5c8-ec92-5974-812d-864081264bd2';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '9299bd0d-ef10-44b8-bdfe-d35599458b49' WHERE `exerciseId` = '9c5da5c8-ec92-5974-812d-864081264bd2';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '9c5da5c8-ec92-5974-812d-864081264bd2';--> statement-breakpoint
-- Box Jump (Multiple Response) → Weighted box jump
UPDATE `workout_exercise` SET `exerciseId` = '9299bd0d-ef10-44b8-bdfe-d35599458b49' WHERE `exerciseId` = 'a0fdab5a-4cfc-5675-b101-513de5c1bb48';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '9299bd0d-ef10-44b8-bdfe-d35599458b49' WHERE `exerciseId` = 'a0fdab5a-4cfc-5675-b101-513de5c1bb48';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'a0fdab5a-4cfc-5675-b101-513de5c1bb48';--> statement-breakpoint
-- Barbell Hip Thrust → Hip thrust
UPDATE `workout_exercise` SET `exerciseId` = 'cf17f057-501c-4c84-bd7c-9659ba9c413e' WHERE `exerciseId` = '52adab68-3b11-5ac3-a48f-9a63127045e2';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'cf17f057-501c-4c84-bd7c-9659ba9c413e' WHERE `exerciseId` = '52adab68-3b11-5ac3-a48f-9a63127045e2';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '52adab68-3b11-5ac3-a48f-9a63127045e2';--> statement-breakpoint
-- Butt Lift (Bridge) → Barbell Glute Bridge
UPDATE `workout_exercise` SET `exerciseId` = '8597d6ea-aee0-56f9-b4b8-e4d2c4f4a630' WHERE `exerciseId` = 'b311b5c7-d683-55df-aae7-b0054077590c';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '8597d6ea-aee0-56f9-b4b8-e4d2c4f4a630' WHERE `exerciseId` = 'b311b5c7-d683-55df-aae7-b0054077590c';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'b311b5c7-d683-55df-aae7-b0054077590c';--> statement-breakpoint
-- Hip Lift with Band → Barbell Glute Bridge
UPDATE `workout_exercise` SET `exerciseId` = '8597d6ea-aee0-56f9-b4b8-e4d2c4f4a630' WHERE `exerciseId` = '5cde1f70-fc6f-595e-834f-3b707a9cac56';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '8597d6ea-aee0-56f9-b4b8-e4d2c4f4a630' WHERE `exerciseId` = '5cde1f70-fc6f-595e-834f-3b707a9cac56';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '5cde1f70-fc6f-595e-834f-3b707a9cac56';--> statement-breakpoint
-- Deadlift with Chains → Barbell Deadlift
UPDATE `workout_exercise` SET `exerciseId` = 'e98891fd-5ad8-5e82-88de-9bdae3101c11' WHERE `exerciseId` = '0758b2b7-18f2-5b62-bf4b-2ff30a26e7c3';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'e98891fd-5ad8-5e82-88de-9bdae3101c11' WHERE `exerciseId` = '0758b2b7-18f2-5b62-bf4b-2ff30a26e7c3';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '0758b2b7-18f2-5b62-bf4b-2ff30a26e7c3';--> statement-breakpoint
-- Sumo Deadlift with Chains → Sumo Deadlift
UPDATE `workout_exercise` SET `exerciseId` = '01614b12-ecf2-52cb-b6c8-bdb632e3b264' WHERE `exerciseId` = '659afe81-357b-5513-8f71-dd1f3d76a7d6';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '01614b12-ecf2-52cb-b6c8-bdb632e3b264' WHERE `exerciseId` = '659afe81-357b-5513-8f71-dd1f3d76a7d6';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '659afe81-357b-5513-8f71-dd1f3d76a7d6';--> statement-breakpoint
-- Floor Glute-Ham Raise → Natural Glute Ham Raise
UPDATE `workout_exercise` SET `exerciseId` = 'd9e35a31-3938-55a4-a85c-cfc6c7ef139a' WHERE `exerciseId` = '2c65c031-b4ee-5939-b3a1-34e507ec2392';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'd9e35a31-3938-55a4-a85c-cfc6c7ef139a' WHERE `exerciseId` = '2c65c031-b4ee-5939-b3a1-34e507ec2392';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '2c65c031-b4ee-5939-b3a1-34e507ec2392';--> statement-breakpoint
-- Standing Dumbbell Calf Raise → Calf raise
UPDATE `workout_exercise` SET `exerciseId` = '769ae86f-5064-4452-8863-a2f9f01e12c8' WHERE `exerciseId` = '9d8a0758-5ddc-5efb-afd1-919a94ab0a60';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '769ae86f-5064-4452-8863-a2f9f01e12c8' WHERE `exerciseId` = '9d8a0758-5ddc-5efb-afd1-919a94ab0a60';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '9d8a0758-5ddc-5efb-afd1-919a94ab0a60';--> statement-breakpoint
-- Hyperextensions (Back Extensions) → Hyperextension
UPDATE `workout_exercise` SET `exerciseId` = '41eff370-23c7-45c5-a9e6-402f2cf8e7f1' WHERE `exerciseId` = 'b7039bae-0681-5b38-8f91-16b6bb798040';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '41eff370-23c7-45c5-a9e6-402f2cf8e7f1' WHERE `exerciseId` = 'b7039bae-0681-5b38-8f91-16b6bb798040';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'b7039bae-0681-5b38-8f91-16b6bb798040';--> statement-breakpoint
-- Side Bridge → Side plank
UPDATE `workout_exercise` SET `exerciseId` = '93f42706-e519-469f-9986-8f7796352afb' WHERE `exerciseId` = '68e448fb-9cf6-515c-ab8d-93b92d45465e';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '93f42706-e519-469f-9986-8f7796352afb' WHERE `exerciseId` = '68e448fb-9cf6-515c-ab8d-93b92d45465e';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '68e448fb-9cf6-515c-ab8d-93b92d45465e';--> statement-breakpoint
-- Weighted Crunches → Crunches
UPDATE `workout_exercise` SET `exerciseId` = '4ec17791-d10a-5175-bc09-0623738f246a' WHERE `exerciseId` = '91c252ec-150e-563d-a2be-a21c9442a114';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4ec17791-d10a-5175-bc09-0623738f246a' WHERE `exerciseId` = '91c252ec-150e-563d-a2be-a21c9442a114';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '91c252ec-150e-563d-a2be-a21c9442a114';--> statement-breakpoint
-- Weighted Sit-Ups - With Bands → Sit-Up
UPDATE `workout_exercise` SET `exerciseId` = '035f687a-8ed8-5afc-ae34-7f80a96bc842' WHERE `exerciseId` = '8434ff6f-7765-5b5b-813e-0257eb6a5c45';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '035f687a-8ed8-5afc-ae34-7f80a96bc842' WHERE `exerciseId` = '8434ff6f-7765-5b5b-813e-0257eb6a5c45';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '8434ff6f-7765-5b5b-813e-0257eb6a5c45';--> statement-breakpoint
-- Plate Twist → Russian Twist
UPDATE `workout_exercise` SET `exerciseId` = 'aeca9d5e-d273-5c5c-a291-c300c787cf99' WHERE `exerciseId` = '449a8f15-6f1b-5ea6-a441-51aff23ccbe8';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'aeca9d5e-d273-5c5c-a291-c300c787cf99' WHERE `exerciseId` = '449a8f15-6f1b-5ea6-a441-51aff23ccbe8';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '449a8f15-6f1b-5ea6-a441-51aff23ccbe8';--> statement-breakpoint
-- Knee/Hip Raise On Parallel Bars → Dip bar knee raise
UPDATE `workout_exercise` SET `exerciseId` = '2a6ea4b7-05c8-47b8-b55d-99f463f0b5a4' WHERE `exerciseId` = '165446a3-5609-5ec4-987d-d0864f8ed0a9';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '2a6ea4b7-05c8-47b8-b55d-99f463f0b5a4' WHERE `exerciseId` = '165446a3-5609-5ec4-987d-d0864f8ed0a9';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '165446a3-5609-5ec4-987d-d0864f8ed0a9';--> statement-breakpoint
-- Barbell Ab Rollout - On Knees → Ab Roller
UPDATE `workout_exercise` SET `exerciseId` = '1dc0a6ed-4b55-567f-95bc-e23c3012049a' WHERE `exerciseId` = '0d59c30f-4f38-5f56-a6cc-a24f18fe7063';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '1dc0a6ed-4b55-567f-95bc-e23c3012049a' WHERE `exerciseId` = '0d59c30f-4f38-5f56-a6cc-a24f18fe7063';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '0d59c30f-4f38-5f56-a6cc-a24f18fe7063';--> statement-breakpoint
-- Weighted Bench Dip → Bench dip
UPDATE `workout_exercise` SET `exerciseId` = 'b364f20d-4d67-4e87-82f0-6bf9561ef65a' WHERE `exerciseId` = '821fcd37-0b98-5750-a0b4-71e7f7cd758f';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'b364f20d-4d67-4e87-82f0-6bf9561ef65a' WHERE `exerciseId` = '821fcd37-0b98-5750-a0b4-71e7f7cd758f';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '821fcd37-0b98-5750-a0b4-71e7f7cd758f';--> statement-breakpoint
-- Dumbbell Shoulder Press → Shoulder press
UPDATE `workout_exercise` SET `exerciseId` = '4afb475b-ac3a-4518-89ec-4093ae953fc6' WHERE `exerciseId` = '1ed0f4b5-5f4c-5b19-9482-bd75550e789a';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4afb475b-ac3a-4518-89ec-4093ae953fc6' WHERE `exerciseId` = '1ed0f4b5-5f4c-5b19-9482-bd75550e789a';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '1ed0f4b5-5f4c-5b19-9482-bd75550e789a';--> statement-breakpoint
-- Seated Dumbbell Press → Shoulder press
UPDATE `workout_exercise` SET `exerciseId` = '4afb475b-ac3a-4518-89ec-4093ae953fc6' WHERE `exerciseId` = '03597753-f5b9-597d-9e21-d6fd77b1aae7';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4afb475b-ac3a-4518-89ec-4093ae953fc6' WHERE `exerciseId` = '03597753-f5b9-597d-9e21-d6fd77b1aae7';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '03597753-f5b9-597d-9e21-d6fd77b1aae7';--> statement-breakpoint
-- Seated Barbell Military Press → Barbell Shoulder Press
UPDATE `workout_exercise` SET `exerciseId` = 'b02339a4-5596-5c16-9355-d4706bd9c101' WHERE `exerciseId` = '55ee6f85-376d-5de7-a66f-4e1d7342f897';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'b02339a4-5596-5c16-9355-d4706bd9c101' WHERE `exerciseId` = '55ee6f85-376d-5de7-a66f-4e1d7342f897';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '55ee6f85-376d-5de7-a66f-4e1d7342f897';--> statement-breakpoint
-- Leverage Shoulder Press → Machine Shoulder (Military) Press
UPDATE `workout_exercise` SET `exerciseId` = '061d95f8-5f60-50cf-adc0-bd0f396bc17d' WHERE `exerciseId` = '9847ad33-a758-5b3f-9f93-7640930d3b72';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '061d95f8-5f60-50cf-adc0-bd0f396bc17d' WHERE `exerciseId` = '9847ad33-a758-5b3f-9f93-7640930d3b72';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '9847ad33-a758-5b3f-9f93-7640930d3b72';--> statement-breakpoint
-- Double Kettlebell Jerk → Two-Arm Kettlebell Jerk
UPDATE `workout_exercise` SET `exerciseId` = '23554f8f-75cf-5bbe-abe1-259c61802365' WHERE `exerciseId` = '07071ee2-0f69-5fb8-a667-f9a76b8b1bbb';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '23554f8f-75cf-5bbe-abe1-259c61802365' WHERE `exerciseId` = '07071ee2-0f69-5fb8-a667-f9a76b8b1bbb';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '07071ee2-0f69-5fb8-a667-f9a76b8b1bbb';--> statement-breakpoint
-- Front Two-Dumbbell Raise → Front Dumbbell Raise
UPDATE `workout_exercise` SET `exerciseId` = 'adf87cb0-2757-599e-9cbf-d117ceef158b' WHERE `exerciseId` = '11e83522-f773-5798-af42-35e80f45ecce';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'adf87cb0-2757-599e-9cbf-d117ceef158b' WHERE `exerciseId` = '11e83522-f773-5798-af42-35e80f45ecce';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '11e83522-f773-5798-af42-35e80f45ecce';--> statement-breakpoint
-- Rope Straight-Arm Pulldown → Straight-Arm Pulldown
UPDATE `workout_exercise` SET `exerciseId` = 'caf42e98-ddf8-506d-8619-88b09008c93d' WHERE `exerciseId` = '3dff5f16-e6bb-5ada-bf88-ddad6b0d98d8';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'caf42e98-ddf8-506d-8619-88b09008c93d' WHERE `exerciseId` = '3dff5f16-e6bb-5ada-bf88-ddad6b0d98d8';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '3dff5f16-e6bb-5ada-bf88-ddad6b0d98d8';--> statement-breakpoint
-- Elliptical Trainer → Elliptical
UPDATE `workout_exercise` SET `exerciseId` = '6c94b2d5-8176-42e4-bdbe-7be8a1ac14eb' WHERE `exerciseId` = 'c0b55c45-cab6-58ed-9865-5bd48f0012c3';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '6c94b2d5-8176-42e4-bdbe-7be8a1ac14eb' WHERE `exerciseId` = 'c0b55c45-cab6-58ed-9865-5bd48f0012c3';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'c0b55c45-cab6-58ed-9865-5bd48f0012c3';--> statement-breakpoint
-- Running, Treadmill → Running
UPDATE `workout_exercise` SET `exerciseId` = '91205755-c5c2-43a9-ba70-1cdad4168037' WHERE `exerciseId` = '55f5ad23-72c7-54f4-91a3-5721bdeed091';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '91205755-c5c2-43a9-ba70-1cdad4168037' WHERE `exerciseId` = '55f5ad23-72c7-54f4-91a3-5721bdeed091';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '55f5ad23-72c7-54f4-91a3-5721bdeed091';--> statement-breakpoint
-- Palms-Up Dumbbell Wrist Curl Over A Bench → Wrist curl
UPDATE `workout_exercise` SET `exerciseId` = '63a935a3-7b54-430b-90e1-ba6b3f61b16f' WHERE `exerciseId` = '9babdcb0-b864-5b55-99a2-2551c6050f24';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '63a935a3-7b54-430b-90e1-ba6b3f61b16f' WHERE `exerciseId` = '9babdcb0-b864-5b55-99a2-2551c6050f24';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '9babdcb0-b864-5b55-99a2-2551c6050f24';--> statement-breakpoint
-- Seated Dumbbell Palms-Up Wrist Curl → Wrist curl
UPDATE `workout_exercise` SET `exerciseId` = '63a935a3-7b54-430b-90e1-ba6b3f61b16f' WHERE `exerciseId` = '427cacff-4dc9-585d-9e85-946e3bfb3b08';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '63a935a3-7b54-430b-90e1-ba6b3f61b16f' WHERE `exerciseId` = '427cacff-4dc9-585d-9e85-946e3bfb3b08';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '427cacff-4dc9-585d-9e85-946e3bfb3b08';--> statement-breakpoint
-- Seated One-Arm Dumbbell Palms-Up Wrist Curl → Wrist curl
UPDATE `workout_exercise` SET `exerciseId` = '63a935a3-7b54-430b-90e1-ba6b3f61b16f' WHERE `exerciseId` = 'ab0b9d8b-95ed-5969-a4d0-e64cdf2349fe';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '63a935a3-7b54-430b-90e1-ba6b3f61b16f' WHERE `exerciseId` = 'ab0b9d8b-95ed-5969-a4d0-e64cdf2349fe';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'ab0b9d8b-95ed-5969-a4d0-e64cdf2349fe';--> statement-breakpoint
-- Palms-Down Dumbbell Wrist Curl Over A Bench → Wrist extension
UPDATE `workout_exercise` SET `exerciseId` = '95c9c0bd-bbba-4d87-b679-9a4361bf9145' WHERE `exerciseId` = '27761b40-1550-5034-b9b0-8f7e5ed4bd87';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '95c9c0bd-bbba-4d87-b679-9a4361bf9145' WHERE `exerciseId` = '27761b40-1550-5034-b9b0-8f7e5ed4bd87';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '27761b40-1550-5034-b9b0-8f7e5ed4bd87';--> statement-breakpoint
-- Seated Dumbbell Palms-Down Wrist Curl → Wrist extension
UPDATE `workout_exercise` SET `exerciseId` = '95c9c0bd-bbba-4d87-b679-9a4361bf9145' WHERE `exerciseId` = 'bd68e40b-264c-5f62-9a55-88482d32ae34';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '95c9c0bd-bbba-4d87-b679-9a4361bf9145' WHERE `exerciseId` = 'bd68e40b-264c-5f62-9a55-88482d32ae34';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'bd68e40b-264c-5f62-9a55-88482d32ae34';--> statement-breakpoint
-- Seated One-Arm Dumbbell Palms-Down Wrist Curl → Wrist extension
UPDATE `workout_exercise` SET `exerciseId` = '95c9c0bd-bbba-4d87-b679-9a4361bf9145' WHERE `exerciseId` = '5571524f-09d1-56f0-b491-36cd9b290eba';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '95c9c0bd-bbba-4d87-b679-9a4361bf9145' WHERE `exerciseId` = '5571524f-09d1-56f0-b491-36cd9b290eba';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '5571524f-09d1-56f0-b491-36cd9b290eba';--> statement-breakpoint
-- Dumbbell Lying Pronation → Wrist pronation/supination
UPDATE `workout_exercise` SET `exerciseId` = '49cf488e-2e55-40a8-aa32-a69035b0cb95' WHERE `exerciseId` = 'eec19a09-dd43-53c9-8d3e-f20a744b213c';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '49cf488e-2e55-40a8-aa32-a69035b0cb95' WHERE `exerciseId` = 'eec19a09-dd43-53c9-8d3e-f20a744b213c';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'eec19a09-dd43-53c9-8d3e-f20a744b213c';--> statement-breakpoint
-- Dumbbell Lying Supination → Wrist pronation/supination
UPDATE `workout_exercise` SET `exerciseId` = '49cf488e-2e55-40a8-aa32-a69035b0cb95' WHERE `exerciseId` = 'cb19b310-ffd3-5fec-b8f3-b9872854a34f';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '49cf488e-2e55-40a8-aa32-a69035b0cb95' WHERE `exerciseId` = 'cb19b310-ffd3-5fec-b8f3-b9872854a34f';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'cb19b310-ffd3-5fec-b8f3-b9872854a34f';--> statement-breakpoint
-- Lateral Raise - With Bands → Side Lateral Raise
UPDATE `workout_exercise` SET `exerciseId` = 'd427baba-e6e6-5920-9dce-47a3ffbcc6a4' WHERE `exerciseId` = 'aa36568c-3d10-58e2-8c69-67a89c6d0d5d';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'd427baba-e6e6-5920-9dce-47a3ffbcc6a4' WHERE `exerciseId` = 'aa36568c-3d10-58e2-8c69-67a89c6d0d5d';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'aa36568c-3d10-58e2-8c69-67a89c6d0d5d';--> statement-breakpoint
-- Cross Over - With Bands → Cable Crossover
UPDATE `workout_exercise` SET `exerciseId` = '1a92fbb0-a62d-5d33-9932-de05cb4547b4' WHERE `exerciseId` = '29130065-8b74-5e81-a1ab-54f8a3718d8d';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '1a92fbb0-a62d-5d33-9932-de05cb4547b4' WHERE `exerciseId` = '29130065-8b74-5e81-a1ab-54f8a3718d8d';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '29130065-8b74-5e81-a1ab-54f8a3718d8d';--> statement-breakpoint
-- Back Flyes - With Bands → Reverse Flyes
UPDATE `workout_exercise` SET `exerciseId` = '8a93b81d-c9c9-562c-ad98-88073f5fc02e' WHERE `exerciseId` = '8f1623f5-ce29-56ec-88f8-b67c79bf2ff9';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '8a93b81d-c9c9-562c-ad98-88073f5fc02e' WHERE `exerciseId` = '8f1623f5-ce29-56ec-88f8-b67c79bf2ff9';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '8f1623f5-ce29-56ec-88f8-b67c79bf2ff9';--> statement-breakpoint
-- External Rotation with Band → External Rotation
UPDATE `workout_exercise` SET `exerciseId` = '9d741bd5-34aa-5b7d-a7cb-2aff1c7cdf92' WHERE `exerciseId` = 'd828f18e-2f5d-5373-beb6-8139a3b7a568';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '9d741bd5-34aa-5b7d-a7cb-2aff1c7cdf92' WHERE `exerciseId` = 'd828f18e-2f5d-5373-beb6-8139a3b7a568';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'd828f18e-2f5d-5373-beb6-8139a3b7a568';--> statement-breakpoint
-- Internal Rotation with Band → Cable Internal Rotation
UPDATE `workout_exercise` SET `exerciseId` = 'bb44242c-1f61-5bc9-8999-1606acd6252b' WHERE `exerciseId` = 'c1062c88-d049-5e2d-8bf0-36dc794197ae';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'bb44242c-1f61-5bc9-8999-1606acd6252b' WHERE `exerciseId` = 'c1062c88-d049-5e2d-8bf0-36dc794197ae';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'c1062c88-d049-5e2d-8bf0-36dc794197ae';--> statement-breakpoint
-- Straight-arm band lat pulldown → Straight-Arm Pulldown
UPDATE `workout_exercise` SET `exerciseId` = 'caf42e98-ddf8-506d-8619-88b09008c93d' WHERE `exerciseId` = '5fe2c3db-d0c5-42a6-a278-bf34df8900a4';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'caf42e98-ddf8-506d-8619-88b09008c93d' WHERE `exerciseId` = '5fe2c3db-d0c5-42a6-a278-bf34df8900a4';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '5fe2c3db-d0c5-42a6-a278-bf34df8900a4';--> statement-breakpoint
-- The bodyweight versions merged in, so the names drop the load
UPDATE `exercise` SET `name` = 'Box jump' WHERE `id` = '9299bd0d-ef10-44b8-bdfe-d35599458b49' AND `name` = 'Weighted box jump';--> statement-breakpoint
UPDATE `exercise` SET `name` = 'Glute bridge' WHERE `id` = '8597d6ea-aee0-56f9-b4b8-e4d2c4f4a630' AND `name` = 'Barbell Glute Bridge';
