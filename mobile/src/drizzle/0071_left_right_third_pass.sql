-- Left and right side check, third pass: nine exercises done one side at a time that the earlier
-- passes missed, and nine warm-up and mobility drills that now go one side, then the other (like
-- Knee Hugs in 0070). As in 0066, only a row still at the old library value changes, so a value
-- the user set themselves stays.
UPDATE `exercise` SET `perSide` = 1 WHERE `perSide` = 0 AND `id` IN (
  'ed597b22-7421-537d-bba9-fe0fd13fba97',
  '7ee530a1-e78c-5e29-a1d0-6156d5bf0d75',
  '77f75902-fd45-5f2d-9f57-40c251c99dd3',
  'e7506372-48e4-5d1f-a055-2b5312eba5eb',
  '92524740-a178-5453-9018-6348fd7dac37',
  '72fe6542-9297-5c27-a89e-aee5f2a72d9b',
  'af1a95d1-6f89-5513-9a6c-7a10f3ef4f8c',
  '45f2b687-6d31-5293-bdf1-0868b6c2de98',
  '021ef311-94d0-515e-a910-d37762fded6f',
  'a9d76104-3368-449b-8709-d55b10230b2c',
  '8610b35c-dcc9-4112-9db1-6d254111822d',
  'd89cd1ac-6b10-4d58-a5df-cfbc0f359024',
  'c766fdd5-6df6-481f-82d8-7ddbaf2ec870',
  'cb2d4814-ddf0-4195-bca1-ca2ce3254f60',
  '9dc123bc-1a1a-4b5a-9a50-55e47b8ec1bd',
  '4e1c91f2-4180-481c-8778-4870256796fe',
  '98dfdc30-a863-5021-b721-fb67291888df',
  '0264e79a-5757-462d-a702-29da68d8d26c'
);
