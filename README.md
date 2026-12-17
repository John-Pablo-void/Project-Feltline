# Project Feltline

**[Download FELTLINE 1.8.3 for Android (APK, 44 MiB)](https://github.com/John-Pablo-void/Project-Feltline/raw/refs/heads/android-apk/FELTLINE-1.8.3-arm64.apk)** · [Release notes and checksum](https://github.com/John-Pablo-void/Project-Feltline/releases/tag/v1.8.3-preview)

This preview requires Android 7.0 or later on a 64-bit ARM phone. If the download does not start, [open the APK file page](https://github.com/John-Pablo-void/Project-Feltline/blob/android-apk/FELTLINE-1.8.3-arm64.apk) and select **Download raw file**.

**Install over FELTLINE Preview 1.8.0, 1.8.1 or 1.8.2** to keep your games and settings. If you have 1.7.0 or earlier, keep that app installed. Android stores its data separately from Preview. To copy an individual game, open **History → Backup** in the old app and save the JSON file. In Preview use **Saved Games → Import game**. Personal profiles and settings stay in the original app.

FELTLINE manages physical poker games with fictional chips, offline in landscape. The room protocol and save format are unchanged. Give every player the latest preview for private entry during play. See the [roadmap](ROADMAP.md) and [verification log](DEVELOPMENT.md).

## New in 1.8.3

- From the main menu open **Settings → Data** and choose **Test card scanner** under **Diagnostics**. Try a corner, whole card, pair or board without starting a game.
- In **New Game → Players**, tap **Profile** beside a name to select or create a player. You can also tap a guest’s seat during one-phone play to link their results.
- With one player left, **Finish game** opens the champion screen. Review the standings, share results or replay the last hand. Choose **Main menu** when you are ready to leave. **Rematch** on one phone opens a fresh setup using the original lineup and rules, with the old game still saved.

![Light scanner test, Dark player setup, Casino final standings and Mirage awards](docs/finish-1.8.3.png)

## Explore the menus

[Download the four-theme screenshot gallery](https://github.com/John-Pablo-void/Project-Feltline/raw/refs/heads/android-apk/FELTLINE-1.6-screens.zip). Extract the archive and open `FELTLINE/index.html` to compare 14 screens in all four themes.

- Choose **Casino**, **Dark**, **Light** or **Mirage** directly in **Settings**. The sample table shows your current felt, card backs and chips. Open **Appearance** for more options.
- Open the illustrated cover in **Rulebook** to see all ten hand categories with example cards. Search on the contents page to look through all chapters, or open a chapter to narrow the search.
- Choose **Host room**, **Join room** or **Watch** under **Multi-phone**. Spectators use a separate display code.
- **Profiles** shows the selected player’s chip, lifetime results, net chip chart and recent games. Tap the player names to switch profiles.
- **Saved Games** includes a miniature table with each player’s colour in seat order. The pencil renames a table. The bin opens a deletion confirmation.

![Casino Settings, Light Rulebook, Mirage room choices and a Dark player profile in the browser preview](docs/menus-1.6.png)

## Find a table or hand

- After you play or host a game, the home screen shows **Continue** or **Reopen last room** with the table name and hand. A reopened room issues a fresh code. A deleted, finished or transferred game has no shortcut.
- With two or more saves, tap the search icon in **Saved Games** to find a table, player or variant. You can type `holdem` for Hold’em, `five card` for Five-Card Draw or `tournament` for timed games.
- **History** lists the newest hand first. Search for a hand number such as `#12`, enter a winner’s name or filter for **Showdowns** and **Splits**. Select a hand for the action on each street. **Pot & stack breakdown** shows the payouts, returns and stacks at settlement, before later entries or chip purchases. Recorded winning cards appear here too.

## Choose a game

In **New Game → Blinds** or **Host room**, choose a variant. **Presets** saves the rules for reuse without storing the roster. All tables start with equal stacks.

| Game | Rules at this table |
| --- | --- |
| Hold’em | 2–10 seats, no limit, two hole cards, best five of seven |
| Omaha | 2–10 seats, pot limit, exactly two of four hole cards and three board cards |
| Short Deck | 2–10 seats, no limit, 6 through ace, A–6–7–8–9 low, flush beats full house, straight beats trips, regular blinds |
| Five-Card Draw | 2–5 seats, no limit, regular blinds, bet, exchange zero to five cards once starting left of the button, bet again, show five. No board |

## Play on several phones

Install the same app version on every phone. Join the same trusted Wi-Fi network or hotspot. The room runs on the host’s phone. No internet connection or account is required. Keep the host app in the foreground.

1. Choose **Multi-phone → Host room**. Enter your own name and colour, name the table, and set the starting chips, blinds, minimum bet, rotation and level schedule. Tap **Open room** to get a new 12-character code.
2. On each other phone choose **Multi-phone → Join room**. Enter a unique name, pick a colour and type the code or scan the player QR from **Invite**. Spaces and letter case are optional. Share the code only with people at the table.
3. The host can drag players to set clockwise order, including their own seat. Tap a seat to choose the dealer or remove a guest. Everyone sees the layout. Start with at least two players. New seats during play require late registration. Later seat swaps by the host only change display positions.
4. Only the player whose turn it is gets betting controls. Each phone stays upright and signals its own turns if **Settings → Interface → Haptic feedback** is on. The host also plays, handles board reveals and showdown, and controls undo, redo and the next deal.
5. The host automatically saves every accepted action. Guests who selected a profile keep personal results on their own phone. After a dropped connection, **Try same code** can reclaim a seat using a temporary device ticket. Otherwise rejoin with the same name and ask the host to confirm you in person.
6. To pause, the host selects **Menu → Pause & save**. Choose **Saved Games → Reopen room** to get a fresh code. Returning players use their original names. Approve them, then tap **Resume table**. Eliminated players can rejoin but are optional.
7. For a single shared device choose **Saved Games → One phone** or **Menu → One phone** while hosting. The same save continues from the exact turn. You can reopen it as a room again later.

If a room is unreachable, allow local network access and check that all phones are on the same private IPv4 network. Avoid guest Wi-Fi with client isolation. Some hotspots prevent devices from reaching each other. After a network change, reopen the saved room on the host and share the new code.

### Your cards in a multi-phone room

While another player acts, tap **Add my cards** beside their name in the bottom row. If you saved only part of your hand, tap **Finish adding cards** to continue. The hint disappears once the hand is filled in. Your betting controls take that space when your turn starts.

[See the waiting row in Casino and Light](docs/waiting-1.8.1.png)

You can also tap **My cards** in the top bar as soon as the first hand starts. The host and each active player get this button, even while someone else is betting. Choose the suit and rank, or tap **Scan**. Use **Save my cards** to keep a private draft on this phone. A check mark appears beside the button. You can reopen it to edit or use **Clear → Forget my cards**.

A draft lives in memory for the current hand. It disappears when you fold, leave the table or finish the hand. It stays off the network and out of backups. You can wait until showdown to enter your hand instead.

![My cards in Casino, entering a hand in Dark, taking a photo in Light and checking the flop in Mirage](docs/my-cards-1.8.0.png)

### Take a photo or pick cards by hand

Select **Scan → Use camera → Take photo** or **Scan → Choose photo** for a JPEG or PNG of up to 16 MB. Photos are processed locally. You can turn the phone either way. Move closer if the print is tiny and avoid glare.

**Two hole cards** can overlap. Fan them out so you can see a complete rank and suit together on each card. Hold the eye to check the suggestion. Release to hide it. If a corner is covered, move the front card a little or enter the pair by hand. For three or more cards, leave a small gap and keep all edges visible on a contrasting surface.

| Cards | How to enter them |
| --- | --- |
| Your hand | Open **My cards → Scan**. Hold’em starts with **2 cards**. Check the suggested pair and choose **Add 2 cards → Save my cards**. |
| Flop | As host, tap **Board → Scan**. Check the three cards, tap **Add 3 cards**, then **Save flop**. |
| Turn | Tap **Board**. Pick a fourth card manually or scan all four. Tap **Save turn**. |
| River | Pick the last card or scan all five. Tap **Save river**. |
| Single card | Choose **Whole card** or **Corner**. For a close-up show just one complete rank and its suit. |

Always check suggestions. A warning identifies cards read from a single corner. A question mark means the card is unreadable. You can add the recognised cards and fill gaps manually. Tap any selected card to remove it. Choose **Scan again** for a fresh photo.

A later full-board photo must contain the previously selected cards, even when taken from the opposite side. The earlier order is preserved and only new cards are added. Check their order if adding several at once. Saving a street shares it with the room and stores it on the host. **Back to table** discards unfinished edits. Undoing a street removes later cards and finishing the hand clears the live board.

### Automatic showdown in rooms

1. The host taps **Enter cards**, completes or checks the community cards and taps **Confirm board**. Draw uses **Request hands** instead.
2. Each remaining player, including the host, can use a saved hand or enter their cards now. On **Confirm your cards**, hold the eye to peek and release to hide. Choose **Edit cards** to finish or replace a card. Tap **Confirm cards** to send the hand to the host. You can still use **Correct cards** before the host pays out.
3. The host checks the winning five and the allocation for each pot. Kickers decide close hands. Only exact ties split, with odd chips awarded clockwise after the dealer. Confirm **Review awards → Distribute**.
4. To clear entries, use **Reset board and hands**. For a disconnected player or disputed hand select **Manual showdown**. One-phone play keeps manual showdown.

![Cards hidden in Dark and revealed while holding the eye in Mirage](docs/confirm-1.8.2.png)

The host needs the confirmed hands in memory to compare them. Use a host you trust. Spectators receive public board cards. The host saves the final board and winning combinations with an evaluated award. Losing private cards and photos stay out of the game history.

### Test the scanner on your phone

Open **Settings → Data → Test card scanner** outside a game. Select the number of cards, then **Use camera** or **Choose photo**. For a turn or river test, include the whole board. Review the ranks and suits, then tap **Correct** or **Incorrect**. Changing your grade updates the count for the same scan. Recognition errors and partial reads count as misses. A complete reading only counts once you grade it.

Tap **Scan again** for another attempt. The test shows your cards openly. **Reset** clears the results, and leaving the screen ends the test. The app does not add the photos, grades or card values to your game history, profiles or backups.

### Check photos from your deck

[Download the offline card checker](https://github.com/John-Pablo-void/Project-Feltline/raw/refs/heads/android-apk/FELTLINE-1.8.0-card-check.zip). Extract **FELTLINE-card-check.html** and open it in a current desktop browser. Pick **Whole cards** or **Single corners** and select a ZIP or individual JPEGs and PNGs. Use one framing style per batch. The checker tests individual cards and corners. Use the app to scan a row. Resizing, camera framing and compression can differ on a phone.

- Standard unencrypted ZIPs up to 1 GiB are supported. Each run checks up to 2,000 photos of up to 16 MB each. The first 200 have previews.
- File names or parent folders such as `As.jpg`, `10H.png` and `Queen of Clubs/001.jpg` supply optional labels. Check inferred labels. An unlabelled read needs visual review. Unreadable images count as rescans.
- **Save report** exports a JSON file with counts and expected and suggested card values, excluding filenames and images. No upload is required. The report can still reveal cards, so keep it private during play.

### Spectators and computers

Use **Invite → Display code** for spectators. Keep the player invite private. Up to eight viewers can choose **Multi-phone → Watch** and scan or enter the display code. Viewers occupy no seats and have no access to submitted cards, winning cards, player reports or game controls.

For a computer, download the **[desktop display ZIP](https://github.com/John-Pablo-void/Project-Feltline/raw/refs/heads/android-apk/FELTLINE-1.6-display.zip)**. Extract it and run `node feltline-display.cjs` in that folder with Node.js 22 or 24. From a source checkout after `npm ci`, use `npm run display`. Enter the display code at the prompt and open the printed address on that computer. The helper connects to the phone over the encrypted LAN protocol. Only a read-only page is served on the computer’s loopback interface. Press Ctrl+C to stop.

### Move a room to another phone

After a hand, the host opens **Seats → Make host** beside a connected player. Compare the eight characters shown on both phones in person. The recipient accepts and the current host confirms **Codes match · Send**. Keep both phones open until completion. The new host chooses **Saved Games → Reopen room** and shares a fresh code. The old copy becomes read-only. Only the active history moves. Local profiles, private drafts and undone moves stay out of the transfer.

If a transfer was interrupted, first check Saved Games on the recipient. Use **Recover interrupted transfer** on the old phone only if the recipient has no copy. Two active games cannot merge. If the host disappears during normal play, use the last autosave on that phone or import a backup and issue a new invite. There is no automatic election. Other players hold only the current public game state and their personal data.

## Tournaments, timers and seats

- Open **Tournament → Enable timed levels**. Set up to 24 levels, each with blinds, minutes, an optional ante and an optional break before the next level. Tap the clock to see the full schedule, upcoming blinds, antes and registration cutoff. Finish a hand at its original stakes. During a scheduled break, the deal button shows the remaining time and becomes available when the break ends. Final blinds stay in effect. Use **Pause & save** to stop the host clock between sessions.
- Set rebuy chips for eliminated players, a one-time add-on amount per live seat and the last level for late entry. Zero disables each option. Between hands the host uses **Seats** to buy chips, register someone, sit players out or bring them back. A new room player joins by the registered name. Sitting out skips dealing and forced posts. Two active stacks are required to deal. **Return players** or **Check offline seats** opens the seat list when the next hand is blocked.
- **Turn timer** sets a per-turn countdown and a bank in seconds for each player. Extra elapsed time consumes the bank. Time expiry is advisory so the app never folds a physical hand on its own. Undoing a bet does not rewind the clock.
- **Settings → Gameplay → Quick bets** selects up to four shortcuts. A percentage uses the pot after calling. A BB shortcut sets the total wager. Use **Min** to fill the minimum legal bet or raise. When the pot limit prevents an all-in, use **Max** to fill the largest legal raise. Check the total, then tap **Confirm**.

## Choose sides on small tables

With **two or three players**, each person can sit at the top, right, bottom or left. In **New Game → Seats**, drag a player to a dashed target or tap the player and choose a side. For a face-to-face game, put one player at **Top** and the other at **Bottom**. Choosing an occupied position swaps the players.

Seat numbers set the clockwise order at setup. During a hand, drag a marker or tap a player and select a side in the details panel. The display moves immediately and the betting order stays the same. In rooms only the host can arrange seats. The game remembers the positions across hands, saves and reconnections.

![Choosing a side, arranging seats and playing two- and three-player tables in the four themes](docs/seating-1.6.png)

## Table display

In one-phone mode, **Settings → Interface → Face the active player** turns table labels, betting buttons’ text and icons, and the amount to call toward the active seat. This is off by default. Larger tables use diagonal angles for off-centre seats. The action buttons stay in place so their touch targets remain predictable. The keypad and confirmation dialog face the nearest table edge to keep the number grid easy to tap. Dragging a seat during play changes the reading direction while preserving betting order. When nobody has a turn, the text returns to its normal orientation. Reduced motion changes the direction instantly.

The pile of chips in the middle grows as the pot increases relative to the big blind. Stack sizes are illustrative. Read the number beside the pile for the exact amount, or tap the centre to see contributions, side pots and unmatched bets.

## Player statistics

Open **Table menu → Statistics** to see players in order of net chips. Tap a name for details or open **Statistics** directly from a seat. For past games, choose **Saved Games → History & summaries → Statistics**. The text export includes these totals.

- Each table has its own statistics. They reflect completed hands up to the current undo position. Undo, redo and reopening a saved game all use the same history.
- A player who receives a share of any pot wins that hand once, even if they collect multiple pots. **Shared wins** counts hands where the player split at least one pot. Win rate uses only hands dealt to that player.
- **Total bet** includes blinds and excludes unmatched chips returned to the player. **Net** equals chips received minus total bet. **Best gain** is the largest positive net gain in one hand.
- The chart shows the player's stack over their last 20 completed hands. Totals cover all their completed hands at this table.
- VPIP counts hands with a voluntary investment before the flop. PFR counts hands raised before the flop. Aggression factor divides bets and raises by calls. Showdown rate here means the fraction won among showdowns reached. A share of a pot counts as a win.
- All-in outcomes, streaks, largest losses, results by position, BB per 100 hands and a running BB chart use the big blind at each deal. Rebuys and add-ons change stack size separately from net winnings.

## Profiles, awards, replay and backups

- To choose a different player during one-phone setup, tap **Change profile**. Choose **Play as guest** to keep an editable name without tracking results. Each profile can be used once per table. Reordering the lineup moves the profile with its player.
- For an unlinked player on a running or resumed one-phone table, tap the seat and **Link profile**. Select or create a profile, then confirm **Link results**. This links the entire game, including completed hands, while keeping the original table name for that player. The link stays in place for this game.
- At a completed multiplayer table, **View results** shows guests their own record and final stacks. The host can share the full standings. Selecting **Main menu** on the host closes the room. When the closure reaches guests, their results stay open. Other disconnections still offer the usual recovery flow.

- Create a **Profile** from the home screen and choose it when taking a seat. The local ID links the avatar, name and preferred colour to a personal record. **Profiles** shows lifetime results, game-by-game performance, tournament placements and achievements. Rejoining a table updates that result. A guest needs to connect to receive new results. Deleting a table leaves personal results intact.
- Tap **Awards** on the results table or in History to review standings and **Share results** as text. Tied leaders share the top spot. Live wagers count toward stacks until the hand ends. Net chips exclude rebuys and add-ons. A rebuy removes the previous elimination, and late entrants count toward final placings. **Settings → Players → Achievements and awards** controls optional honours.
- In **History**, choose **Replay hand**. Play, pause, tap the timeline, step through individual actions or change speed from 0.5× to 4×. Recorded board cards appear as streets advance. **Cards** at settlement opens the recorded winning hands. Manual hands use the available action history.
- **History → Backup** exports an unencrypted game JSON file, including the undo history. Keep it private. **Saved Games → Import game** checks the record and creates an independent copy. Use trusted files up to 8 MB. Personal profiles, presets and settings are local to the device. Text summaries cannot restore a game.

## Use at the table

1. Choose **New Game**. **Players** starts with two seats. Use **Add player** for up to ten. Name the table and players, then tap a numbered circle to choose a colour. Names must be unique.
2. In **Seats**, drag players into clockwise play order. At a small table, tap a player to [choose a side](#choose-sides-on-small-tables). The dealer and first player are shown on the table. You can also use the arrow controls in **Players**.
3. In **Blinds**, enter starting chips. The app fills the big blind at about 1% of the starting stack, rounded to the nearest whole chip with a minimum of 2. The small blind is half the big blind rounded down. The minimum opening bet equals the big blind. Edit any of the three or tap **Use suggested** to restore them. Choose rotation, progression and the dealer or first pre-flop player. Changing one position updates the other.
4. Choose **Start game**. Post the displayed blinds physically. Tap a player to check their ledger and tap the pot for contributions and entitlements. Once the hand starts, dragging seats only changes the display. The hand title opens the vertical table menu even when the menu icon is hidden.
5. Only available moves appear. **Raise to** enters the complete street wager. **Raise by** enters the increment over the current price. The keypad shows the total and remaining balance. Use **All-in** for a short stack. Play advances immediately after an accepted action. To review a move before committing it, turn on **Settings → Players → Confirm betting actions**. Reveal real cards as the stage changes. When further betting is impossible, use the reveal buttons to run out the board.
6. At manual showdown, select contenders separately for each pot. Choose the **Rank** button for each selected player and enter their hand category. Only the strongest category in that pot wins. For equal categories, compare the cards and kickers yourself and deselect weaker hands. Leave multiple winners selected only for an exact tie. **Hand guide** opens the rankings in the rulebook.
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

The generated android/ and ios/ projects are ignored. Expo regenerates them from app.json, app.config.js and config plugins. The shared stack requests landscape and hides system bars. Safe area insets still apply. Use macOS with Xcode and CocoaPods for local iOS builds.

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

Run `npm run card-check` to build the standalone checker at `dist/card-check.html`. The card-reader regression tests render synthetic JPEGs with DejaVu Sans, DejaVu Serif, Liberation Sans and Liberation Serif. Additional condensed rank masks and deck tests use [Letele Motebang’s CC0 playing cards](https://github.com/letele/playing-cards) as a development dependency. Install these fonts to reproduce the Linux font coverage. On a modified reader, run `npm run ui -- tests/recognition.spec.ts tests/photo.spec.ts tests/overlap.spec.ts tests/rows.spec.ts tests/card-check.spec.ts`. After changing the built-in reference shapes, use `CHROMIUM=/usr/bin/chromium node scripts/card-templates.cjs` to regenerate the occupancy masks and rerun the tests.

Run `npm run train:overlap` to fit the two-card classifier on 416 synthetic JPEGs. This rewrites `src/engine/overlap-model.json`. Run `npm run check:overlap` for a separate sweep of 208 rotated pair photos. Both commands use Playwright Chromium and accept the same `CHROMIUM` override as the browser tests. The training scripts use generated graphics and the CC0 deck. The app runs offline using the saved coefficients.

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

The supplied **FELTLINE-1.8.3-arm64.apk** uses Android package `com.johnpablovoid.feltline.preview`, version code 14 and the same preview certificate as 1.8.0 through 1.8.2. See DEVELOPMENT.md for the file and certificate digests.

1. Use the download link above on your phone, or copy the APK to Downloads. Verify that you trust its source and signature.
2. Open it from Files. If Android asks, grant that particular app permission to install unknown apps. Tap **Install**, then revoke the temporary permission.
3. Open FELTLINE Preview in landscape. Try a two-player hand, close the app, and resume under Saved Games with airplane mode enabled.
4. To update in place you need the same package and signing key. Back up games before uninstalling or clearing storage. Both actions can permanently erase games. A locally signed preview and EAS build may use different keys.

### Local Android alternative

Use Android Studio or the command-line SDK with JDK 21 (full compiler), JDK 17 for Gradle toolchains, Android platform 37, build tools 37.0.0 and 36.0.0, NDK 27.1.12297006 and CMake. Set ANDROID_HOME and JAVA_HOME and review SDK licences. The default generated Gradle project uses a debug key for local releases. A clean prebuild uses the original application ID by default. Export `FELTLINE_SIDE_BY_SIDE=1` before prebuilding and building to select the separate preview ID. A compatible update also needs its signing key. Use EAS with your own credentials to distribute updates.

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

- **src/engine/model.ts** defines typed actions, validation, blind levels and the seating permutation. An optional list of sides assigns each occupied slot to an edge on small tables. Setup stores the roster in the chosen clockwise order. Player indices remain stable through live display swaps and elimination. Turns and payouts use these indices.
- **src/engine/game.ts** starts hands and applies deterministic transitions. It copies mutable state before changing it. The moving button skips eliminated seats. On entry into heads-up the next live player after the prior BB takes the BB. In heads-up the dealer posts SB and acts first pre-flop. With rotation off, the button stays unless its holder goes out.
- **src/engine/betting.ts** owns move legality, raise quotes, posting and reopening. The pre-flop bring-in is the BB even if the BB is short, except when only one stack can respond. The post-flop opening minimum is the larger of the configured opening and current BB. Short raises preserve the last full increment. An already acting player, including a checker, must face at least that much cumulative increase to raise again. When every opponent is all-in, the last live stack may match or fold if chips are owed. No further raises are possible.
- **src/engine/pots.ts** slices contributions at distinct levels. Folded chips stay, adjacent slices with the same eligible players merge, and a single contributor's unmatched amount is returned when betting closes. The preview and final award share one category comparison per pot. Odd chips go to tied winners in logical order beginning immediately after the button, independently per pot. Every transition checks the sum of stacks plus outstanding chips. After distribution, contributions are retained for reporting only.
- **src/storage/** persists the initial setup, event array, undo cursor and metadata in one versioned SQLite key per game. Web QA uses localStorage. The cursor moves by replay, including across hand boundaries. A new move after undo asks before replacing the redo branch. The current view updates only after storage succeeds. Configuration uses its own key. Rank-aware award events are marked when saved. Older distributions replay with 1.0 rules, including in history exports. Unknown game versions fail closed. The statistics screen and text export derive their totals from the same replay function, without changing the saved format.
- **src/room/** verifies seat ownership and turn revisions on the host. A room save adds an optional host player index. Each guest receives a filtered snapshot and their own statistics. A separate display code gives access to a public projection. Codes encode a private network address and a random 35-bit secret. Each connection uses ephemeral X25519 keys, HKDF-SHA256 with the invite and transcript, and ordered XChaCha20-Poly1305 authenticated messages. Use a trusted network and verify returning players in person. There is no public relay or identity service.
- **modules/feltline-lan/** contains the Android and iOS TCP transports for the Expo build. The host listens on port 42839 on a local interface. Sessions close when leaving a room. Codes and sockets are temporary.
- **src/app/** contains Expo Router screens. **src/screens/** separates table presentation, keypad and showdown. **src/components/** and **src/theme.ts** supply layout, motion, gesture and appearance primitives. Reanimated and Gesture Handler handle motion independently of the ledger. Expo UI supplies switches. Assets are original illustrations, textures and sound. Font and icon licence notices are in About and src/licenses.json.

All tables start with equal stacks of up to 1,000,000 whole chips per player. Fixed increases add the specified step to SB and twice that to BB. Multipliers are whole percentages of the previous level, rounded up independently. The final level repeats when BB reaches the total table supply. The blind schedule advances on starting the next hand after the selected interval.

## Troubleshooting and limits

- If Expo cannot reach its compatibility API, check your proxy first. Use `EXPO_OFFLINE=1 npx expo install --check` for the local SDK map. This cannot verify online metadata.
- If Gradle reports an unavailable compiler, check `javac -version` and `./gradlew -q javaToolchains`. A 403 after a Maven redirect requires access to the destination on the build host. Keep TLS and checksum verification enabled.
- For a stale Metro cache, use `npx expo start --clear`. For an unexpected turn, compare the logical order with the physical seat in player details. Undo accidental blind changes by undoing the next deal.
- Game saves stay on the host. Connected players see table data including names, colours, moves and chip totals. Android automatic backup is disabled. Export before replacing devices. Profiles are device-local. The game uses physical cards and fictional chips. There are no accounts, cloud sync, straddles or monetary features.
- The interface is English. Very long names and large type may truncate in compact controls. Tap the seat for full details. Replaying a very long history and rewriting a single game document per action can take longer on older devices. Avoid simultaneous editing from multiple web tabs.
