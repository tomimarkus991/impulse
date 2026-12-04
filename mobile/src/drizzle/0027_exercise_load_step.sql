-- How much − / + change the kg on an exercise, picked under the weight in the set editor.
-- Null uses the library's (0.5 kg for small weights like wrist curls and lateral raises), else 1 kg.
ALTER TABLE `exercise` ADD `loadStepKg` real;
