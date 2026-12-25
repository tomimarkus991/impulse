---
name: run-impulse
description: Launch Impulse locally (Spring API in Docker plus the Expo app on the Android emulator) and drive it with adb. Use when asked to run, start, screenshot or emulator-test the app, or to check a change end to end against the local API, from the repo or a worktree.
---

# Run Impulse on the emulator

Run every command from the checkout you are testing (the repo root or an `impulse-<name>` worktree); `ROOT` below is that root. Pick a project name `P` (the worktree's name, or `impulse`) so containers from parallel checkouts do not collide.

## 1. API

Local Java tops out at 21 and the API needs 25, so the API runs inside `eclipse-temurin:25-jdk`. Postgres comes from `api/compose.yaml` (host port 5433).

```bash
cd "$ROOT/api"
docker compose -p "$P" up -d
docker run -d --name "$P-api" -p 8080:8080 -v "$PWD":/app -w /app -v "$HOME/.m2":/root/.m2 \
  -e SPRING_PROFILES_ACTIVE=dev -e SPRING_DOCKER_COMPOSE_ENABLED=false \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://host.docker.internal:5433/impulse \
  -e SPRING_DATASOURCE_USERNAME=impulse -e SPRING_DATASOURCE_PASSWORD=secret \
  eclipse-temurin:25-jdk ./mvnw -q spring-boot:run
```

Done when `curl -s localhost:8080/api/v1/actuator/health` returns `UP` (first start takes about a minute). The `dev` profile seeds the user `dev@impulse.app`. Logs: `docker logs "$P-api"`.

API tests use the same image: `docker run --rm -v "$PWD":/app -w /app -v /var/run/docker.sock:/var/run/docker.sock -v "$HOME/.m2":/root/.m2 -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal eclipse-temurin:25-jdk ./mvnw -q test`.

## 2. Metro

Another checkout's Metro often holds 8081, so take a free port (8082 here) and run it in the background:

```bash
cd "$ROOT/mobile"
EXPO_PUBLIC_APP_VARIANT=development EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1 CI=1 \
  npx expo start --port 8082 --dev-client
```

## 3. Emulator

The dev build `com.tomimarkus991.impulse.dev` (scheme `project-impulse-dev`) is already installed on `emulator-5554`. adb lives in `~/Library/Android/sdk/platform-tools`. When `adb devices` lists more than the emulator (a phone plugged in by USB), every adb command needs `-s emulator-5554`. Restarting the adb server clears all `adb reverse` rules, so set them again.

The emulator reaches the Mac through `adb reverse`. `10.0.2.2` fails with ENETUNREACH, which is why the API URL above is `localhost`.

```bash
adb reverse tcp:8080 tcp:8080
adb reverse tcp:8082 tcp:8082
adb shell am start -a android.intent.action.VIEW \
  -d "project-impulse-dev://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8082" \
  com.tomimarkus991.impulse.dev
```

Done when a screenshot shows the Calendar tab.

## 4. Drive it

- Screenshot: `adb exec-out screencap -p > shot.png`, then read the image. The screen is 1080×2424.
- Tap: `adb shell input tap X Y`; type: `adb shell input text "..."`; back: `adb shell input keyevent KEYCODE_BACK`.
- Deep link to any route: `adb shell am start -a android.intent.action.VIEW -d "project-impulse-dev://<route>" com.tomimarkus991.impulse.dev`.
- Sign in: Settings → Account → "Continue as dev user". If the server already holds data for that user, the app asks which copy to keep; leave that choice unanswered unless the test is about sync.

Gotchas:

- Screenshot before every tap and read coordinates off the image. Taps sometimes land somewhere else (an open workout screen, a different row), so check the result after each one.
- The emulator holds the user's real test data, including workouts in progress. Leave those alone, and tell the user about anything the test adds.
- Offline test: `adb reverse --remove tcp:8080`, then `adb shell am force-stop com.tomimarkus991.impulse.dev` and relaunch (step 3). Without the restart the app keeps using its open connection and still reaches the API.
- Opening the same deep link twice reuses the screen without refetching, so use a fresh URL to force a load.

## 5. Clean up

Ask before stopping anything, then:

```bash
docker rm -f "$P-api"; (cd "$ROOT/api" && docker compose -p "$P" down)
adb reverse --remove-all
```

Stop the Metro task, and point the dev app back at the user's own Metro (the step 3 URL with their port, usually 8081).
