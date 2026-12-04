ALTER TABLE `template_item` ADD `loadKg` real;--> statement-breakpoint
ALTER TABLE `workout_exercise` ADD `targetLoadKg` real;--> statement-breakpoint

-- Banded duplicates merge into the plain exercise: bands are a load on any exercise now, so
-- one exercise keeps its whole history. Their sessions and template items move over, and the
-- duplicate is archived (out of the picker; old data still finds it).
-- Band Assisted Pull-Up → Pull-up
UPDATE `workout_exercise` SET `exerciseId` = '9b41d6e8-b97a-4ce0-8553-d35f21b20e7e' WHERE `exerciseId` = '97457d8c-cca4-5d6d-b836-10e1dc06c2f1';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '9b41d6e8-b97a-4ce0-8553-d35f21b20e7e' WHERE `exerciseId` = '97457d8c-cca4-5d6d-b836-10e1dc06c2f1';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '97457d8c-cca4-5d6d-b836-10e1dc06c2f1';--> statement-breakpoint
-- Band assisted front lever → Front lever
UPDATE `workout_exercise` SET `exerciseId` = 'e954e80d-690f-4866-9f50-6754aed8f371' WHERE `exerciseId` = 'e228dc14-4932-4934-862e-c965d40fcc9d';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'e954e80d-690f-4866-9f50-6754aed8f371' WHERE `exerciseId` = 'e228dc14-4932-4934-862e-c965d40fcc9d';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'e228dc14-4932-4934-862e-c965d40fcc9d';--> statement-breakpoint
-- Band assisted front lever pull-up → Front lever pull-up
UPDATE `workout_exercise` SET `exerciseId` = '7de5801e-1177-4c7e-bdf2-ffb793686c59' WHERE `exerciseId` = '954f17e9-6225-48fd-924c-9bcc8ebb505f';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '7de5801e-1177-4c7e-bdf2-ffb793686c59' WHERE `exerciseId` = '954f17e9-6225-48fd-924c-9bcc8ebb505f';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '954f17e9-6225-48fd-924c-9bcc8ebb505f';--> statement-breakpoint
-- Banded HSPU → Freestanding HSPU
UPDATE `workout_exercise` SET `exerciseId` = '3fc68072-c2bc-4c5c-9e94-df459df9ea79' WHERE `exerciseId` = 'f505f946-e562-4e31-8b4e-fb7d0cd163dc';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '3fc68072-c2bc-4c5c-9e94-df459df9ea79' WHERE `exerciseId` = 'f505f946-e562-4e31-8b4e-fb7d0cd163dc';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'f505f946-e562-4e31-8b4e-fb7d0cd163dc';--> statement-breakpoint
-- Squats - With Bands → Squat
UPDATE `workout_exercise` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = 'd76a9f0d-63a5-5156-a20c-2300525cf962';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '3bfe5efd-84f9-48f9-92b4-b3b72a442804' WHERE `exerciseId` = 'd76a9f0d-63a5-5156-a20c-2300525cf962';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'd76a9f0d-63a5-5156-a20c-2300525cf962';--> statement-breakpoint
-- Calf Raises - With Bands → Calf raise
UPDATE `workout_exercise` SET `exerciseId` = '769ae86f-5064-4452-8863-a2f9f01e12c8' WHERE `exerciseId` = '69cfe30c-9ff4-5023-a76e-a2fd4e5815ce';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '769ae86f-5064-4452-8863-a2f9f01e12c8' WHERE `exerciseId` = '69cfe30c-9ff4-5023-a76e-a2fd4e5815ce';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '69cfe30c-9ff4-5023-a76e-a2fd4e5815ce';--> statement-breakpoint
-- Band Skull Crusher → Skull crusher
UPDATE `workout_exercise` SET `exerciseId` = '8b2c5b74-843c-46a1-859b-5f17113f20e1' WHERE `exerciseId` = 'b11f9a2c-5ee1-59fe-ba6f-4da1279ba4f3';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '8b2c5b74-843c-46a1-859b-5f17113f20e1' WHERE `exerciseId` = 'b11f9a2c-5ee1-59fe-ba6f-4da1279ba4f3';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'b11f9a2c-5ee1-59fe-ba6f-4da1279ba4f3';--> statement-breakpoint
-- Shoulder Press - With Bands → Shoulder press
UPDATE `workout_exercise` SET `exerciseId` = '4afb475b-ac3a-4518-89ec-4093ae953fc6' WHERE `exerciseId` = '7d87b579-cc82-59fe-9d2a-7ce233bea9c6';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '4afb475b-ac3a-4518-89ec-4093ae953fc6' WHERE `exerciseId` = '7d87b579-cc82-59fe-9d2a-7ce233bea9c6';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '7d87b579-cc82-59fe-9d2a-7ce233bea9c6';--> statement-breakpoint
-- Band Good Morning → Good Morning
UPDATE `workout_exercise` SET `exerciseId` = 'abf5ba18-0248-50a6-b13d-4e23ff281d2d' WHERE `exerciseId` = '33db64f1-337a-5e96-934c-900ddb7c9bdd';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'abf5ba18-0248-50a6-b13d-4e23ff281d2d' WHERE `exerciseId` = '33db64f1-337a-5e96-934c-900ddb7c9bdd';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '33db64f1-337a-5e96-934c-900ddb7c9bdd';--> statement-breakpoint
-- Box Squat with Bands → Box Squat
UPDATE `workout_exercise` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = 'fc1c6b84-b5b2-52aa-b822-6bf37429db18';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = 'fc1c6b84-b5b2-52aa-b822-6bf37429db18';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'fc1c6b84-b5b2-52aa-b822-6bf37429db18';--> statement-breakpoint
-- Reverse Band Box Squat → Box Squat
UPDATE `workout_exercise` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = 'cf6bfeeb-6a68-5402-93ed-530f80e2e8b7';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'eca64190-219e-5590-ae42-2a4477551dec' WHERE `exerciseId` = 'cf6bfeeb-6a68-5402-93ed-530f80e2e8b7';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'cf6bfeeb-6a68-5402-93ed-530f80e2e8b7';--> statement-breakpoint
-- Squat with Bands → Barbell Squat
UPDATE `workout_exercise` SET `exerciseId` = '2489433b-ebd4-529d-8ffd-e7bba5c91f31' WHERE `exerciseId` = '8cfa0867-7ea3-599c-b7c1-d50418915ff3';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '2489433b-ebd4-529d-8ffd-e7bba5c91f31' WHERE `exerciseId` = '8cfa0867-7ea3-599c-b7c1-d50418915ff3';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '8cfa0867-7ea3-599c-b7c1-d50418915ff3';--> statement-breakpoint
-- Reverse Band Power Squat → Barbell Squat
UPDATE `workout_exercise` SET `exerciseId` = '2489433b-ebd4-529d-8ffd-e7bba5c91f31' WHERE `exerciseId` = '18083c31-b444-5491-aec7-d2166ece30c1';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '2489433b-ebd4-529d-8ffd-e7bba5c91f31' WHERE `exerciseId` = '18083c31-b444-5491-aec7-d2166ece30c1';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '18083c31-b444-5491-aec7-d2166ece30c1';--> statement-breakpoint
-- Deadlift with Bands → Barbell Deadlift
UPDATE `workout_exercise` SET `exerciseId` = 'e98891fd-5ad8-5e82-88de-9bdae3101c11' WHERE `exerciseId` = '52df64ca-c548-536b-b505-86677341613b';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'e98891fd-5ad8-5e82-88de-9bdae3101c11' WHERE `exerciseId` = '52df64ca-c548-536b-b505-86677341613b';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '52df64ca-c548-536b-b505-86677341613b';--> statement-breakpoint
-- Reverse Band Deadlift → Barbell Deadlift
UPDATE `workout_exercise` SET `exerciseId` = 'e98891fd-5ad8-5e82-88de-9bdae3101c11' WHERE `exerciseId` = '8daa9705-b3fa-584a-8e58-beb34dadf069';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'e98891fd-5ad8-5e82-88de-9bdae3101c11' WHERE `exerciseId` = '8daa9705-b3fa-584a-8e58-beb34dadf069';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '8daa9705-b3fa-584a-8e58-beb34dadf069';--> statement-breakpoint
-- Sumo Deadlift with Bands → Sumo Deadlift
UPDATE `workout_exercise` SET `exerciseId` = '01614b12-ecf2-52cb-b6c8-bdb632e3b264' WHERE `exerciseId` = '2580c9c9-1af9-56da-8a5e-bb4ab1dd09a0';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '01614b12-ecf2-52cb-b6c8-bdb632e3b264' WHERE `exerciseId` = '2580c9c9-1af9-56da-8a5e-bb4ab1dd09a0';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '2580c9c9-1af9-56da-8a5e-bb4ab1dd09a0';--> statement-breakpoint
-- Reverse Band Sumo Deadlift → Sumo Deadlift
UPDATE `workout_exercise` SET `exerciseId` = '01614b12-ecf2-52cb-b6c8-bdb632e3b264' WHERE `exerciseId` = '96654db7-65b8-540d-ab91-c2571ccda586';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '01614b12-ecf2-52cb-b6c8-bdb632e3b264' WHERE `exerciseId` = '96654db7-65b8-540d-ab91-c2571ccda586';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '96654db7-65b8-540d-ab91-c2571ccda586';--> statement-breakpoint
-- Rack Pull with Bands → Rack Pulls
UPDATE `workout_exercise` SET `exerciseId` = 'fe4cb9fb-5220-5d26-b4e5-c8caee182493' WHERE `exerciseId` = '4361433d-246e-547d-b2d9-dd840eaef69f';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = 'fe4cb9fb-5220-5d26-b4e5-c8caee182493' WHERE `exerciseId` = '4361433d-246e-547d-b2d9-dd840eaef69f';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = '4361433d-246e-547d-b2d9-dd840eaef69f';--> statement-breakpoint
-- Bench Press - With Bands → Barbell Bench Press - Medium Grip
UPDATE `workout_exercise` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = 'b354e5bd-1f82-5fb5-93c9-e6b615999844';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = 'b354e5bd-1f82-5fb5-93c9-e6b615999844';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'b354e5bd-1f82-5fb5-93c9-e6b615999844';--> statement-breakpoint
-- Reverse Band Bench Press → Barbell Bench Press - Medium Grip
UPDATE `workout_exercise` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = 'b3b46f57-bf52-56ed-89c1-1937c97407f4';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '22929fcc-1972-5dfd-a832-00ca8f49f104' WHERE `exerciseId` = 'b3b46f57-bf52-56ed-89c1-1937c97407f4';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'b3b46f57-bf52-56ed-89c1-1937c97407f4';--> statement-breakpoint
-- Close-Grip EZ-Bar Curl with Band → EZ-Bar Curl
UPDATE `workout_exercise` SET `exerciseId` = '28714f59-f0e6-5b25-b64b-3cd197ec16d7' WHERE `exerciseId` = 'e4e428f4-d180-5684-b92f-3bbc16c05802';--> statement-breakpoint
UPDATE `template_item` SET `exerciseId` = '28714f59-f0e6-5b25-b64b-3cd197ec16d7' WHERE `exerciseId` = 'e4e428f4-d180-5684-b92f-3bbc16c05802';--> statement-breakpoint
UPDATE `exercise` SET `archived` = 1 WHERE `id` = 'e4e428f4-d180-5684-b92f-3bbc16c05802';--> statement-breakpoint
-- The log import's "Banded Side delt fly" is just Side delt fly; only when the user hasn't renamed it
UPDATE `exercise` SET `name` = 'Side delt fly' WHERE `id` = 'f8cfbdb9-8ef3-5938-9bb4-32de97ab3d11' AND `name` = 'Banded Side delt fly';
