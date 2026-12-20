-- Left and right side check, second pass: library text written after 0066 corrected sixteen more
-- exercises. As in 0066, only a row still at the old library value changes, so a value the user
-- set themselves stays.
UPDATE `exercise` SET `perSide` = 1 WHERE `perSide` = 0 AND `id` IN (
  '4ab31639-1bc7-41c4-90f3-b3242c43f1d1',
  '9949a80a-1409-4b7a-a85c-0bad89125ce0',
  '09f793cd-1806-4406-9e30-f81cff4f8bde',
  '9c244dda-f93c-47a9-8a6a-24fa6d4e2003',
  '2b544ef5-d51a-5a2a-a0d7-ec4019bf312e',
  'a3931796-ecdb-5e3d-93df-1bc67be28ef0',
  'e8264f53-ba8f-5208-b426-1f30409931aa',
  '451c48e5-a586-5b01-a3ae-f23d78438fa0',
  '4d4a97ca-6436-55b8-8f8d-22bc96d09b3a',
  '580074c9-143d-5d7e-9ed2-3868edf5b02c',
  '5b30e443-8bfb-56b0-80d4-f5b6ce7f3551',
  '8b8df2a3-e7ec-5ddc-9582-0b6d778d2b4a',
  '8c85976d-65e5-5731-9900-263b925efbb8',
  'fca302cf-1ffe-5b0f-befa-cf74c1eafd1c'
);
--> statement-breakpoint
UPDATE `exercise` SET `perSide` = 0 WHERE `perSide` = 1 AND `id` IN (
  '4afb475b-ac3a-4518-89ec-4093ae953fc6',
  '379f1246-850f-57a8-8618-4c6e6913f72e'
);
