# Send workouts (roadmap 11)

**Status:** Specced, ready to build. Moved here from GitHub issue #4 on 2026-12-22.

## Problem Statement

I train other people, for example my nephew, and I want them to do workouts I planned. Today a preset (a workout template with its exercises, sets, targets, rest, loads and bands) lives only on my phone. The only way to hand it over is to describe it by hand or send a full backup file, which would replace the other person's data. Personal trainers have the same problem with their clients.

## Solution

From a preset, I tap **Send** and get a link I can share in any messenger. The other person opens the link on a phone with Impulse installed. The app shows a preview of the workout (title, sender's name, exercises with sets, targets and rest) and a button to add it to their presets. After that it behaves like any preset they made themselves: they can pin it, start it and edit it, and their workouts are logged on their own phone.

The sender needs to be signed in, because the API stores the shared workout. The person receiving it does not need an account.

Letting a trainer see their clients' logged workouts is a separate, later spec (see Further Notes).

## User Stories

1. As a trainer, I want a Send action on a preset, so that I can give a planned workout to someone else.
2. As a trainer, I want sending to produce a link, so that I can paste it into whatever messenger my client uses.
3. As a trainer, I want to use the phone's share sheet straight from Send, so that I don't have to copy and paste the link.
4. As a trainer, I want the sent workout to include every template item (section, superset group, sets, target range, rest, note, planned load, per-set loads and planned bands), so that the client gets exactly what I planned.
5. As a trainer, I want the sent workout to keep the preset's title and colour, so that it looks the same on my client's phone.
6. As a trainer, I want my own custom exercises to go along with the workout, so that the client can do exercises that aren't in the library.
7. As a trainer, I want my exercise edits (muscles, level, step sizes, per side, kind, load style) to go along with custom exercises, so that the client logs them the same way I would.
8. As a trainer, I want the link to show my name, so that the client knows who the workout is from.
9. As a trainer, I want Send to tell me clearly when I need to sign in first, so that I understand why it doesn't work signed out.
10. As a trainer, I want Send to tell me when I'm offline or the server fails, so that I can try again later.
11. As a trainer, I want the link to be a snapshot of the preset as it was when I sent it, so that later edits on my phone don't silently change what my client got.
12. As a trainer, I want to send the same preset again after editing it, so that I can give my client an updated version.
13. As a trainer, I want to send a preset to many people with the same link, so that I can train a group.
14. As a client, I want to open the link and land in Impulse, so that adding the workout takes one tap.
15. As a client, I want to see a preview before adding, so that I know what I'm accepting.
16. As a client, I want the preview to list exercises in order, grouped by warmup, main and accessory, with supersets marked, so that it reads like the preset screen.
17. As a client, I want to add the workout without signing in, so that I don't need an account to train with someone.
18. As a client, I want the added workout to appear in my presets list, so that I can start it like any other.
19. As a client, I want to edit the added preset freely, so that I can adjust it to myself without affecting the sender.
20. As a client, I want library exercises in the workout to map to my own library exercises, so that my history and last-time values for those exercises carry over.
21. As a client, I want custom exercises I don't have yet to be added to my library, so that the workout is complete.
22. As a client, I want a custom exercise I already received earlier not to be duplicated, so that my library stays clean and my history stays on one exercise.
23. As a client, I want planned bands to map to my own bands of the same strength, so that the plan makes sense with my equipment.
24. As a client, I want a planned band I have no match for to be left empty, so that the app falls back to last time's bands instead of pointing at equipment I don't own.
25. As a client, I want to be told which bands couldn't be matched, so that I know to pick them myself.
26. As a client, I want to add the same link twice without getting an error, so that a double tap doesn't break anything; it simply adds a second copy I can delete.
27. As a client, I want an imported preset with the same title as one of mine to still be added, so that nothing of mine is overwritten.
28. As a client, I want a clear message when a link is invalid or the workout no longer exists, so that I can ask the sender for a new one.
29. As a client, I want a clear message when I'm offline, so that I know to retry.
30. As a client, I want to enter a share code by hand if tapping the link didn't open the app, so that I can still add the workout.
31. As a client, I want the added preset to reach my server backup like any other change, so that it isn't lost if I'm signed in.
32. As a client on an older app version, I want an "update the app" message for a share format I can't read, so that I don't get a broken preset.
33. As someone without Impulse who opens the link in a browser, I want to see what the link is and where to get the app, so that the link isn't a dead end.
34. As the app owner, I want shared workouts stored apart from users' snapshots, so that sharing never touches anyone's backup data.
35. As the app owner, I want share codes to be hard to guess, so that people can't browse other people's workouts.
36. As the app owner, I want a size limit on shared workouts, so that the endpoint can't be used to store large blobs.

## Implementation Decisions

**Vocabulary.** A *shared workout* is a frozen copy of one preset plus what it needs to stand alone. It is identified by a *share code*. Sending creates a shared workout; *adding* it creates a new local preset on the receiving phone.

**Share package format (versioned, `version: 1`).** One JSON document:
- `preset`: title and colour (no id, pinned, position, locked or archived; the receiver decides those).
- `items`: the preset's template items in order, with section, superset group, sets, target min/max, rest, note, planned load, per-set loads, and planned bands written as band references instead of the sender's equipment ids.
- `exercises`: every exercise the items reference, as the sender's full exercise row minus the local photo and video (both are phone-only files). Library exercises are included too, so the receiver can show names even before mapping.
- `bands`: one descriptor per band referenced (strength, assist kg range, colour, name, brand), keyed by a reference used in the items.
- `sender`: display name.

**Pure share module (mobile), the single seam.**
- `buildShareSnapshot(preset, items, exercises, equipment) → SharePackage`: turns local rows into the package, replaces band ids with band references, and drops anything phone-only.
- `parseSharePackage(json) → SharePackage | error`: validates the format and version, like the backup parser does for backup files.
- `planShareImport(package, receiver: { exercises, equipment, presetIds }) → { preset, templateItems, newExercises, unmatchedBands }`: decides everything the receiver's database needs. It does not write.
  - Exercise mapping: an exercise whose id exists on the receiver (seeded library ids are stable across installs, and a custom exercise received earlier keeps its id) maps to that exercise. The receiver's own edits to it are kept. Otherwise it becomes a new custom exercise with the sender's id and fields.
  - Band mapping: each band reference maps to the receiver's first non-archived band with the same strength (lowest position wins). With no match, that set's band is left empty, the template item falls back to last time's bands, and the band is listed in `unmatchedBands`.
  - The new preset gets the next free preset id, is not pinned, not locked and not archived; template items get fresh ids.
- A thin data-layer function writes the plan in one transaction and then reports the data change so the snapshot upload picks it up.

**API.**
- New table for shared workouts: share code (random, URL-safe, at least 10 characters), sender user id, package as jsonb, package version, created time. It is separate from the snapshot tables.
- `POST /shares` (authenticated): body is the share package. Validates `version` and required fields and caps size (a small limit, well below the 5 MB snapshot limit), using the same size filter approach. Returns `{ code, url }`.
- `GET /shares/{code}` (public): returns the package with the sender's display name filled in from the account, not trusted from the body. Unknown code → `404 { error }`.
- `GET /s/{code}` (public, HTML): a tiny page that tries to open the app through the app's URL scheme with the code, and otherwise explains what Impulse is. Universal or app links are a later improvement.
- Errors use the existing `{ "error": string }` shape and the global exception handler.

**Mobile UI.**
- Preset screen: a **Send** action. Signed out → explain that sending needs sign-in and point to the Account section. Signed in → build the package, `POST /shares`, open the share sheet with the link. Show a toast on failure.
- Deep link route for the share code (per variant scheme) opens an **Add shared workout** screen: fetch, parse, show the preview (sender, title, colour, items grouped by section with superset markers, set and target text from the existing target formatter), list unmatched bands, and an **Add to my presets** button. After adding, go to the new preset.
- Presets tab: an "Add from code" entry for typing in a code by hand.

**No change to the backup or snapshot format.** An added preset is an ordinary preset with ordinary template items and exercises.

## Testing Decisions

- Good tests check behaviour you can see from outside: package in → planned rows out, HTTP request in → status and body out. They don't check internal helpers or SQL.
- **Main seam: the pure share module**, unit tested with Jest the same way as the backup parse and upgrade tests and the workout planning tests:
  - build then plan round-trips a preset's template items field for field (except ids and band ids);
  - library exercise ids map to the receiver's existing exercises, and the receiver's edits are kept;
  - an unknown custom exercise is planned as new; one the receiver already has is not duplicated;
  - bands map by strength, the lowest position wins, archived bands are ignored, and unmatched bands become empty and are reported;
  - per-set band lists keep their per-set shape after mapping;
  - phone-only fields (photo, video) never appear in the package;
  - parsing rejects a wrong app, an unknown version and missing required fields.
- **API:** `@SpringBootTest` with Testcontainers Postgres, following the existing snapshot controller tests:
  - POST then GET round-trips the package and fills in the sender name from the account;
  - POST without a token → 401; an oversized body → 413; an invalid package → 400;
  - unknown code → 404; GET works without a token;
  - creating a share leaves the sender's snapshot untouched.
- The send and add screens are checked by hand on a device: send from one account, open the link on a second install (signed out), add, start the workout.

## Out of Scope

- Trainers seeing their clients' logged workouts (follow-up spec, see Further Notes).
- Sending whole programmes (several presets or a schedule of calendar events) in one link.
- Updating an already-added preset when the sender edits theirs (each send is a new snapshot; the receiver adds it again).
- Revoking or expiring links, and a "sent by me" list.
- Sending to a specific account, in-app inboxes and push notifications.
- Exercise photos and videos (where they live was GitHub issue #3, now closed).
- Universal links / Android App Links on a real domain.
- Receivers without the app installed (beyond the explanatory web page).

## Further Notes

**How hard is "trainers see their clients' workouts"?** Medium. Most of the data plumbing exists: every signed-in user already uploads their full snapshot (workouts, exercises, sets) to the API. What's missing:
1. A trainer–client relationship: the client invites or accepts a trainer, can see who has access, and can revoke it. This is the consent part and it matters most.
2. An authenticated endpoint that returns a client's workouts from their stored snapshot, only for an accepted relationship.
3. A read-only client view in the app (client list → workout history and progress), reusing the workout and progress screens.
Limits to accept: the client must be signed in, and the trainer only sees what the client's phone has uploaded so far (one-way sync, phone is the source of truth). Sending (this spec) is independent and comes first; the follow-up can later add "send to my client" on top of the relationship.

Roadmap rows: 11 (Send workouts, this spec) and 12 (Trainer view of client workouts) in `ROADMAP.md`.

