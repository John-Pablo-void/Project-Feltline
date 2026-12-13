# Project Feltline

**[Download FELTLINE 1.4 for Android (APK, 37 MiB)](https://github.com/John-Pablo-void/Project-Feltline/raw/refs/heads/android-apk/FELTLINE-1.4-arm64.apk)** · [Release notes and checksum](https://github.com/John-Pablo-void/Project-Feltline/releases/tag/v1.4.0-preview)

Sign in to GitHub with access to this private repository. This preview requires Android 7.0 or later on a 64-bit ARM phone. If the download does not start, [open the APK file page](https://github.com/John-Pablo-void/Project-Feltline/blob/android-apk/FELTLINE-1.4-arm64.apk) and select **Download raw file**.

**FELTLINE · Texas Hold’em Table Manager** is a landscape, offline scorekeeper for a physical game with 2–10 players. Deal your own cards. The app keeps track of action, fictional chips and the board count. It compares the hand categories you enter. Players check their physical cards for kickers and ties. Chips have no cash value.

## Play on several phones

Install the same app version on every phone. Join the same trusted Wi-Fi network or hotspot. The room runs on the host’s phone. No internet connection or account is required. Keep the host app in the foreground.

1. Choose **Multi-phone → Host room**. Enter your own name and colour, name the table, and set the starting chips, blinds, minimum bet, rotation and level schedule. Tap **Open room** to get a new 12-character code.
2. On each other phone choose **Multi-phone → Join room**. Enter a unique name, pick a colour and type the code. Spaces and letter case are optional. Share the code only with people at the table.
3. The host can drag players to set clockwise order, including their own seat. Tap a seat to choose the dealer or remove a guest. Everyone sees the layout. Start with 2–10 players. The first deal locks the roster. Later seat swaps by the host only change display positions.
4. Only the player whose turn it is gets betting controls. Each phone stays upright and signals its own turns if **Settings → Interface → Haptic feedback** is on. The host also plays, handles board reveals and showdown, and controls undo, redo and the next deal.
5. The host automatically saves every accepted action. Only that phone has the game history. If a guest disconnects, try the same code and name. The host confirms the returning player before their original colour, seat and chips are restored.
6. To pause, the host selects **Menu → Pause & save**. Choose **Saved Games → Reopen room** to get a fresh code. Returning players use their original names. Approve them, then tap **Resume table**. Eliminated players can rejoin but are optional.
7. For a single shared device choose **Saved Games → One phone** or **Menu → One phone** while hosting. The same save continues from the exact turn. You can reopen it as a room again later.

If a room is unreachable, allow local network access and check that all phones are on the same private IPv4 network. Avoid guest Wi-Fi with client isolation. Some hotspots prevent devices from reaching each other. After a network change, reopen the saved room on the host and share the new code.

## Table display

In one-phone mode, **Settings → Interface → Face the active player** turns table labels, betting buttons’ text and icons, and the amount to call toward the active seat. This is off by default. Larger tables use diagonal angles for off-centre seats. The action buttons stay in place so their touch targets remain predictable. The keypad and confirmation dialog face the nearest table edge to keep the number grid easy to tap. Dragging a seat during play changes the reading direction while preserving betting order. When nobody has a turn, the text returns to its normal orientation. Reduced motion changes the direction instantly.

The pile of chips in the middle grows as the pot increases relative to the big blind. Stack sizes are illustrative. Read the number beside the pile for the exact amount, or tap the centre to see contributions, side pots and unmatched bets.

## Player statistics

Open **Table menu → Statistics** to see players in order of net chips. Tap a name for details or open **Statistics** directly from a seat. For past games, choose **Saved Games → History & summaries → Statistics**. The text export includes these totals.

- Each table has its own statistics. They reflect completed hands up to the current undo position. Undo, redo and reopening a saved game all use the same history.
- A player who receives a share of any pot wins that hand once, even if they collect multiple pots. **Shared wins** counts hands where the player split at least one pot. Win rate uses only hands dealt to that player.
- **Total bet** includes blinds and excludes unmatched chips returned to the player. **Net** equals chips received minus total bet. **Best gain** is the largest positive net gain in one hand.
- The chart shows the player's stack over their last 20 completed hands. Totals cover all their completed hands at this table.

## Use at the table

1. Choose **New Game**. **Players** starts with two seats. Use **Add player** for up to ten. Name the table and players, then tap a numbered circle to choose a colour. Names must be unique.
2. In **Seats**, drag one player onto another to set clockwise play order. The dealer and first player are shown on the table. You can also use the arrow controls in **Players**.
3. In **Blinds**, enter starting chips. The app fills the big blind at about 1% of the starting stack, rounded to the nearest whole chip with a minimum of 2. The small blind is half the big blind rounded down. The minimum opening bet equals the big blind. Edit any of the three or tap **Use suggested** to restore them. Choose rotation, progression and the dealer or first pre-flop player. Changing one position updates the other.
4. Choose **Start game**. Post the displayed blinds physically. Tap a player to check their ledger and tap the pot for contributions and entitlements. Once the hand starts, dragging seats only changes the display. The hand title opens the vertical table menu even when the menu icon is hidden.
5. Only available moves appear. **Raise to** enters the complete street wager. **Raise by** enters the increment over the current price. The keypad shows the total and remaining balance. Use **All-in** for a short stack. Play advances immediately after an accepted action. To review a move before committing it, turn on **Settings → Players → Confirm betting actions**. Reveal real cards as the stage changes. When further betting is impossible, use the reveal buttons to run out the board.
6. At showdown, select contenders separately for each pot. Choose the **Rank** button for each selected player and enter their hand category. Only the strongest category in that pot wins. For equal categories, compare the cards and kickers yourself and deselect weaker hands. Leave multiple winners selected only for an exact tie. **Hand guide** opens the rankings in the rulebook.
7. For manual payouts, leave every selected player in a pot unranked and select only the winners. Tap a selected category again to clear it. A partly ranked pot blocks distribution. Check **Review awards** and confirm with **Distribute**. A win by fold pays automatically. The table stays on the winner until you tap **Next hand** or **Finish game**. The centre shows the total awarded. Each seat shows the net gain or loss beside its name and the updated stack below. Tap a seat for the full details. SB and BB markers are larger before the flop.
8. Each accepted change is saved immediately. Open **Saved Games** to resume, rename, delete, or inspect a table. **History → Export** shares a text report through the OS, or downloads it on web. Only the active branch is exported. An export is a report and cannot restore a save.
9. Settings include Casino, Dark, Light and Mirage, player palettes, table and card styles, audio and haptics, effects, accessibility and display preferences. Gameplay defaults only affect new games. **Apply defaults** saves edited blind values. Other switches save immediately. The rulebook and hand rankings are bundled with the app.

**Updating from 1.0** · Completed hands keep their original payouts so that saved stacks, undo and history stay consistent. If an incorrect split was the last action, tap **Undo**, check the categories, then **Review awards → Distribute**. Replacing an action after undo removes the redo branch, including any later hands.

## Development

Use Node 24 (including node:sqlite), npm 11 and Git. The toolchain was initially resolved with Expo SDK 58.1.3, React Native 0.88.2 and React 19.3.0. Use the included lockfile. Metro normally uses port 8081. Pick a free port, e.g. 8090, when that port is reserved by your environment.

```sh
npm ci
npm start -- --port 8090
npm run web -- --port 8090
```

These are alternative server commands. Build the native app to use Wi-Fi rooms. Expo Go does not include the local networking module. One-phone play needs no network. Standalone builds include the game, artwork, fonts, sound and rules. The web preview supports testing rooms between tabs of the same browser using BroadcastChannel. Phones use direct local TCP connections.

```sh
npx expo prebuild --no-install
npm run android
npm run ios
```

The generated android/ and ios/ projects are ignored. Expo regenerates them from app.json and config plugins. The shared stack requests landscape and hides system bars. Safe area insets still apply. Use macOS with Xcode and CocoaPods for local iOS builds.

### Checks

```sh
npm run typecheck
npm run lint
npm test
npm run test:lan
npx expo export --platform web
npx playwright install chromium
npm run ui
npx expo export --platform android --platform ios --output-dir dist-native
```

The LAN integration test needs a JDK with java and javac on PATH and TCP port 42839 free on loopback. It runs the Android Java socket implementation with the same TypeScript protocol as the app. The browser tests use Python 3 to serve dist/ on 127.0.0.1 port 4076. With Chromium already installed use `CHROMIUM=/usr/bin/chromium npm run ui` instead of downloading a browser. Regenerate dist/ after source changes. The UI tests cover drag and tap behaviour, keypad and confirmation orientation, action label rotation, player statistics, pot stacks, results, side pots, history, restart, preferences, archive operations and landscape viewports. Simulated edge padding exercises constrained layouts. It does not emulate OS insets or system gestures. Native bundle export checks Metro and Hermes compilation only. See [DEVELOPMENT.md](DEVELOPMENT.md) for the run log.

## Android APK using EAS

An Expo account and outbound access to Expo, npm, Google and Maven including repo.reactnative.dev are needed on the build service. Run these from the project root. On first setup, choose your own Expo project and let the CLI create a signing keystore, or provide the matching credentials for an existing installation. Keep your signing credentials backed up.

```sh
npm ci
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview --wait
```

Run init once to link the project. The preview profile explicitly requests an internal **APK**. The production Android profile creates a Play Store **AAB**. To find the latest completed build, run `npx eas-cli@latest build:list --platform android --status finished --limit 1`.

### Install on your phone

The supplied **FELTLINE-1.4-arm64.apk** is a locally built release preview for 64-bit ARM phones with Android 7.0 (API 24) or later. It uses the same package and preview signing certificate as 1.0, 1.1, 1.2 and 1.3, with Android version code 5. Install over your previous preview to keep local games. See DEVELOPMENT.md for the exact file and certificate digests. The signing key is separate from the source archive. A later EAS release with a different signature will require removing this preview first, which can erase game data. For long-running tables, use a build signed with a key that you control and can reuse.

1. Use the download link above on your phone, or copy the APK to Downloads. Verify that you trust its source and signature.
2. Open it from Files. If Android asks, grant that particular app permission to install unknown apps. Tap **Install**, then revoke the temporary permission.
3. Open FELTLINE in landscape. Try a two-player hand, close the app, and resume under Saved Games with airplane mode enabled.
4. To update in place you need the same package and signing key. Export your summaries before uninstalling or clearing storage. Both actions can permanently erase games. A locally signed preview and EAS build may use different keys.

### Local Android alternative

Use Android Studio or the command-line SDK with JDK 21 (full compiler), JDK 17 for Gradle toolchains, Android platform 37, build tools 37.0.0 and 36.0.0, NDK 27.1.12297006 and CMake. Set ANDROID_HOME and JAVA_HOME and review SDK licences. The default generated Gradle project uses a debug key for local releases. Use EAS with your own credentials to distribute updates.

```sh
npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
"$ANDROID_HOME/build-tools/37.0.0/apksigner" verify --verbose app/build/outputs/apk/release/app-release.apk
adb install -r app/build/outputs/apk/release/app-release.apk
```

This targets modern ARM64 Android phones. Omit the architecture flag for a multi-ABI build. The generated APK is at android/app/build/outputs/apk/release/app-release.apk. ADB requires a connected, authorised USB debugging device.

### Optional source build on restricted Maven networks

For this exact lockfile, when the ReactAndroid binary redirects to a blocked repo.reactnative.dev, use the included Gradle init script. It compiles the installed React Native 0.88.2 sources using the corresponding Hermes Maven artifact. The script runs only when explicitly passed via `-I`. Review the pinned Hermes and Boost versions before upgrading React Native. This route needs additional disk space, CMake 3.30.5 alongside 3.22.1, and access to Google Maven, Maven Central, the Gradle repositories and the other native dependencies.

Use an official Boost 1.83.0 release with the complete header tree. Verify the archive using the publisher's checksum and extract it under a directory of your choice. The example uses a folder named `deps` in your home directory containing `boost_1_83_0/boost/version.hpp`. If using a source release split into individual libraries, generate the merged headers first. Ensure the paths point to the headers rather than a compressed tarball. From the project root, after npm ci and Android SDK setup, run the following.

```sh
npx expo prebuild --platform android --no-install
export REACT_NATIVE_BOOST_PATH="$HOME/deps"
test -f "$REACT_NATIVE_BOOST_PATH/boost_1_83_0/boost/version.hpp"
export NODE_ENV=production EXPO_OFFLINE=1
cd android
./gradlew -I ../scripts/react-native-source.gradle --max-workers=3 \
  -Pkotlin.compiler.execution.strategy=in-process :app:assembleRelease \
  -PreactNativeArchitectures=arm64-v8a --no-daemon
```

The output path and verification commands are the same as for the local Android build. The first compilation can take tens of minutes. Reuse the Gradle cache for incremental builds. The signing key in a generated local project is meant for testing only.

## iOS using EAS

Link the Expo project as above and supply Apple Developer credentials for signing. Internal iOS distribution requires registered devices. The production command creates an archive for App Store distribution and does not submit it.

```sh
npx eas-cli@latest build --platform ios --profile production --wait
```

## Source map and rules

- **src/engine/model.ts** defines typed actions, validation, blind levels and the seating permutation. Setup stores the roster in the chosen clockwise order. Player indices remain stable through live display swaps and elimination. Turns and payouts use these indices.
- **src/engine/game.ts** starts hands and applies deterministic transitions. It copies mutable state before changing it. The moving button skips eliminated seats. On entry into heads-up the next live player after the prior BB takes the BB. In heads-up the dealer posts SB and acts first pre-flop. With rotation off, the button stays unless its holder goes out.
- **src/engine/betting.ts** owns move legality, raise quotes, posting and reopening. The pre-flop bring-in is the BB even if the BB is short, except when only one stack can respond. The post-flop opening minimum is the larger of the configured opening and current BB. Short raises preserve the last full increment. An already acting player, including a checker, must face at least that much cumulative increase to raise again. When every opponent is all-in, the last live stack may match or fold if chips are owed. No further raises are possible.
- **src/engine/pots.ts** slices contributions at distinct levels. Folded chips stay, adjacent slices with the same eligible players merge, and a single contributor's unmatched amount is returned when betting closes. The preview and final award share one category comparison per pot. Odd chips go to tied winners in logical order beginning immediately after the button, independently per pot. Every transition checks the sum of stacks plus outstanding chips. After distribution, contributions are retained for reporting only.
- **src/storage/** persists the initial setup, event array, undo cursor and metadata in one versioned SQLite key per game. Web QA uses localStorage. The cursor moves by replay, including across hand boundaries. A new move after undo asks before replacing the redo branch. The current view updates only after storage succeeds. Configuration uses its own key. Rank-aware award events are marked when saved. Older distributions replay with 1.0 rules, including in history exports. Unknown game versions fail closed. The statistics screen and text export derive their totals from the same replay function, without changing the saved format.
- **src/room/** verifies seat ownership and turn revisions on the host. A room save adds an optional host player index. Only the live snapshot and connection status go to guests. Codes encode a private network address and a random 35-bit secret. Each connection uses a separate random challenge and XChaCha20-Poly1305 authenticated messages. Use a trusted network and verify returning players in person. There is no public relay or identity service.
- **modules/feltline-lan/** contains the Android and iOS TCP transports for the Expo build. The host listens on port 42839 on a local interface. Sessions close when leaving a room. Codes and sockets are temporary.
- **src/app/** contains Expo Router screens. **src/screens/** separates table presentation, keypad and showdown. **src/components/** and **src/theme.ts** supply layout, motion, gesture and appearance primitives. Reanimated and Gesture Handler handle motion independently of the ledger. Expo UI supplies switches. Assets are original illustrations, textures and sound. Font and icon licence notices are in About and src/licenses.json.

All tables start with equal stacks of up to 1,000,000 whole chips per player. Fixed increases add the specified step to SB and twice that to BB. Multipliers are whole percentages of the previous level, rounded up independently. The final level repeats when BB reaches the total table supply. The blind schedule advances on starting the next hand after the selected interval.

## Troubleshooting and limits

- If Expo cannot reach its compatibility API, check your proxy first. Use `EXPO_OFFLINE=1 npx expo install --check` for the local SDK map. This cannot verify online metadata.
- If Gradle reports an unavailable compiler, check `javac -version` and `./gradlew -q javaToolchains`. A 403 after a Maven redirect requires access to the destination on the build host. Keep TLS and checksum verification enabled.
- For a stale Metro cache, use `npx expo start --clear`. For an unexpected turn, compare the logical order with the physical seat in player details. Undo accidental blind changes by undoing the next deal.
- Game saves stay on the host. Connected players see table data including names, colours, moves and chip totals. Android automatic backup is disabled. Export before replacing devices. The app provides no accounts, cloud sync, deck scanner, hand evaluator, rebuys, antes, straddles or monetary features.
- The interface is English. Very long names and large type may truncate in compact controls. Tap the seat for full details. Replaying a very long history and rewriting a single game document per action can take longer on older devices. Avoid simultaneous editing from multiple web tabs.
