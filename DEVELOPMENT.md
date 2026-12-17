# Feltline development log

## 1.8.3 · Practice scans, one-phone profiles and final results

- Settings → Data opens a standalone scanner test. It uses the same camera, file picker, decoding limits and recognition modules as a game. Results are visible for review and kept only in the screen’s React state. The tally counts complete scans after grading. Partial and failed recognition count as misses. Permission failures and picker cancellations do not affect the score.
- One-phone setup always offers a profile picker. The picker shares the profile editor with the Profiles page, prevents duplicate assignments and allows switching back to guest entry. Players can also confirm a profile link from an unassigned seat after the deal. The saved in-game name guards new links against a different player taking the same seat index after undo. The profile association is local and stays out of exports and network messages.
- **Finish game** now opens a champion screen. The host can inspect results and go back to the table before leaving. A one-phone rematch copies the original roster and rules into setup. Starting it creates a separate record. Guests rely on their own report and public seat balances. A normal host close after the last elimination preserves the summary on connected devices. Unexpected disconnections keep the existing recovery path. Room and save formats are unchanged.
- See [four screenshots](docs/finish-1.8.3.png) of scanner diagnostics, player setup, standings and honours.

### Verification on 2026-12-17

- TypeScript, ESLint, 57 Node tests and the encrypted Android TCP integration test passed. Verified that a replacement registration cannot write into another player’s linked history. Checked layouts at 568 × 320 and 844 × 390 in Light, Dark, Casino and Mirage.
- The 54-test browser run passed. A follow-up run repeated two scanner flows and passed one additional diagnostics test using simulated live camera capture, a blank photo, an automatic miss and reset. Multiplayer checks covered both host and guest results. One-phone checks included creating and selecting profiles, preventing duplicate use, linking a seat and reopening, replaying the last hand and preserving the old game during a rematch.
- Exported web and iOS bundles. Android Gradle assembled the ARM64 release. Compared the bundle map with 74 source files and verified Hermes bytecode and all 1,282 non-signature entries, including 30 native libraries. The APK passed 16 KiB alignment, ZIP integrity and v2 and v3 signature checks. Version code 14 retains the Preview package and certificate. Installation over a populated Preview, native iOS and physical camera testing remain open.
- `FELTLINE-1.8.3-arm64.apk` is 46,372,546 bytes. SHA-256 is `62462d88f49b31c13199702a2b0831e64c0ab5a679618291c313a2e759ae6130`.

## 1.8.2 · Private confirmation and overlapping cards

- A saved hand opens face down at showdown. The picker switches to the same review when the last private card is added. Only **Confirm cards** sends the hand. **Edit cards** returns to the picker. Saved partial hands and board conflicts require correction. No room or save schema changes.
- The eye reveals private faces and their accessibility labels during a hold, including during scan review and after submission. Release, drag-off, cancellation, app background and loss of focus hide them. Manual editing intentionally displays the cards. [See the Dark and Mirage examples](docs/confirm-1.8.2.png).
- When outline and row recognition cannot complete a pair, the scanner looks for neighbouring rank and suit marks at independent rotations. It tries separate and joined digits, ranks candidates using a local logistic classifier and checks whether the indices could belong to separate cards. Two matching opposite corners count once. Single-corner suggestions carry a warning. A covered rank or suit may need a clearer picture or manual input.
- Training used 416 synthetic JPEG fans with rotated cards, variable overlap, changing size, backgrounds, compression and four render styles, including the CC0 deck. Labels came from the render geometry. The final training set contained 1,236 correct and 2,419 incorrect candidate matches. Only eight weights and an intercept ship in the app. No user photos were used for training.
- The separate 208-image regression sweep used new poses and pairings with the same four render styles. The reader returned both cards correctly on 204 and required another scan or manual completion on four illustrated cards. No incorrect suggestions appeared in this sweep. Synthetic results do not measure performance on physical decks. Check actual phone cameras, shiny finishes, very small indices and partial occlusion before relying on the reader.

### Verification on 2026-12-15

- TypeScript, ESLint, 57 Node tests, the encrypted Android TCP integration test and all 50 Playwright tests passed. Scenarios include photographing a fan in a multiplayer room, private scan review, board conflicts, partial hands, a third card, missing or duplicate cards and correcting a submitted hand. Additional 568 × 320 browser touch simulations verified release and cancellation in Casino and Light. Physical device tests are still open.
- Exported web and iOS bundles. Android Gradle assembled the ARM64 release. Verified all 71 app sources against the bundle map and matched the packaged Hermes bytecode and 1,282 non-signature entries to the build. Verified 16 KiB alignment, ZIP integrity and v2 and v3 signatures. Preview version code 13 retains the package and certificate from codes 11 and 12. Installing the upgrade on a phone remains untested.
- `FELTLINE-1.8.2-arm64.apk` is 46,352,066 bytes. SHA-256 is `415b1f7efae7a935e90ae818af135087b13a8652794ee2d40b752c8fcff2cf82`.

## 1.8.1 · Add cards while waiting

- Multiplayer players can open the private hand editor from the bottom row while another connected player acts. The shortcut changes from **Add my cards** to **Finish adding cards** for a partial hand and hides at the variant’s hole-card count. It uses the existing local draft and confirmation flow. Saves and room messages are unchanged.
- TypeScript, ESLint, 57 Node tests, the TCP integration test and 47 Playwright tests passed on 2026-12-15. The new two-phone test covers a guest at 568 × 320, a host, switching turns, reopening a partial hand, privacy and completed hands. The central display test also checks that spectators never see the hint.
- Additional browser checks covered larger text in Omaha, Five-Card Draw and Short Deck, a fold at a three-player table, and a disconnected actor. See the [Casino and Light screenshots](docs/waiting-1.8.1.png).
- Exported web and iOS bundles and assembled the ARM64 release. Verified the bundled source map against 69 app files, the Hermes bytecode against the release output, 16 KiB alignment, ZIP integrity and Android v2 and v3 signatures. The Preview package and signing certificate match 1.8.0. Android version code increased from 11 to 12. An on-device upgrade remains untested.
- `FELTLINE-1.8.1-arm64.apk` is 46,343,874 bytes. SHA-256 is `8cd797b4e5b1fd8d377bcda8f4721a3cd5fad15b87d8d4dd6123424534b3b68f`.

## 1.8.0 · Private hands and angled photos

- Each active player in a room can open **My cards** from the deal. A local draft belongs to that table, seat and hand. A bet does not close an editor. The saved draft stays hidden when the host requests hands. **Review my cards → Confirm my cards** sends a hand through the existing showdown command. Community conflicts block submission. Folding, leaving or finishing the hand removes the draft.
- The full camera frame or selected file is bounded before JPEG decoding. The reader finds bright paper, traces convex outlines, fits four edges and samples two opposing indices through a projective transform. If paper regions touch, it tries to separate their centres before fitting the edges again. The earlier row reader remains available for closely cropped shots. The scanner can return a partial suggestion with an explicit one-corner warning or a gap for manual entry.
- Board scans compare saved card identities regardless of photo rotation. The host can keep a scanned flop and add either later street by hand. Spectator permissions, on-disk schema, automatic showdown messages and shared-phone settlement are unchanged.
- The offline checker shares the bounded photo size, full-card detection and arbitrary-angle corner matcher. The condensed rank masks were generated from the CC0 deck by Letele Motebang. The deck is a development dependency. No photos or room data are bundled.

### Verification on 2026-12-15

- TypeScript, ESLint, 57 Node tests, the encrypted Android TCP integration test and 46 Playwright tests passed. Browser checks included a tilted simulated video stream, file selection, private editing across another player's bet, duplicate handling, board conflicts, manual completion, explicit submission and clearing at the next deal.
- The perspective test rendered 13 rotated JPEG scenes with one to five cards, including touching corners. Additional checks covered 6 rotated close-ups, unreadable indices, mismatched counts and all 52 illustrated CC0 cards. The latter deck contributed rank masks and is a regression fixture. Accuracy on a held-out physical deck remains unmeasured.
- Generated 16 room saves with 1.7.0 across all variants and two to five seats. All rooms reopened and all 72 replay positions matched. Imported a 1.7.0 JSON save in the browser, verified its public flop, host and room reopening option, then continued offline on one phone.
- Exported web and iOS bundles. Android Gradle assembled the ARM64 release with R8 and lintVitalRelease. Compared 69 app source files to the Android source map and the packaged Hermes bytecode to the generated bundle. All 1,282 non-signature entries matched the Gradle output, including 30 native libraries. The APK passed zip integrity, 16 KiB alignment and signature v2 and v3 verification. Device camera checks, Android installation and native iOS testing remain open.
- The previous Android signing key was unavailable. The distributed APK uses the separate package `com.johnpablovoid.feltline.preview`, version code 11, minimum API 24 and target API 36. Set `FELTLINE_SIDE_BY_SIDE=1` for prebuild and assembly. Keep both signing credentials and backups outside version control. Existing installations retain their own storage.
- Preview certificate SHA-256 is `c42658d456922bb80186a16bb2ec4d9a02f1b198d614906227be9d39cfb1c958`.
- `FELTLINE-1.8.0-arm64.apk` is 46,343,874 bytes. SHA-256 is `1579d9195d66ab800f521ff6f38a15ccf166b1565577866fd52477c4dfd4e8cc`.
- `FELTLINE-1.8.0-card-check.zip` contains the offline single-card checker. SHA-256 is `70d6e8332ce6e1a2a4cf87bf6da6bd73d3441fd135a6d12e1e1b73289a08ffdc`.

## 1.7.0 · Hole cards and progressive community scans

- The camera and photo picker support a horizontal row of two to five cards. The reader locates light card faces, falls back to evenly spaced guide cells on pale surfaces and checks both opposing indices on every card. A width comparison above the stem helps distinguish spades from clubs after video resampling. A failed read leaves the existing selection untouched.
- The host publishes the flop, turn and river during play. Later scans compare the existing cards in order and add only the unseen suffix. The same selection accepts manual picks and individual card scans. Players confirm their own hole cards at showdown. Five-Card Draw skips community entry.
- Version 1 records can carry an optional hand number and public community cards. A street save preserves betting history, the current action revision and clock. Undo trims unrevealed cards. Settlement clears the live annotation. The existing evaluated payout retains the winning five and board. Backups and reopened rooms validate the stage, deck and uniqueness. Private drafts, photo data and failed scans stay out of public state.
- New clients understand an optional community list in the room snapshot. The host checks role, stage, revision and deck before broadcasting. Existing player and spectator authentication is unchanged.

### Verification on 2026-12-14

- TypeScript, ESLint, 56 Node tests, the Android TCP integration test and all 40 Playwright tests passed. Checked live and showdown-only entry, mixing manual and scanned cards, a changed flop, duplicate rejection, guest and spectator restrictions, resumed games, privacy, two-card submissions and final payouts. Reviewed all four themes and the compact 568×320 layout.
- Imported 16 room saves generated by the 1.6.1 engine across all four variants with two through five players. All 128 undo positions reproduced the previous state. Reopened each room and verified public board updates for every community-card variant.
- A simulated 1280×720 camera stream exercised capture, crop, decoding and confirmation. Generated rows covered all 52 identities, off-centre cards, light surfaces, duplicates and a missing index. The earlier exploratory 676-corner batch yielded 671 correct, five rescans and zero incorrect suggestions. Real printed decks, camera framing on native hardware and an OS upgrade over a populated install still need testing.
- Exported web and iOS JavaScript bundles and verified an offline browser save and resume. Checked all 67 applicable app source files against the Android bundle map, all 1,282 non-signature APK entries against the Gradle release and 30 aligned ARM64 libraries. The application ID is `com.johnpablovoid.feltline`, version code 10. The v2 and v3 signatures verified with the previous preview certificate.
- Certificate SHA-256 is `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`.
- `FELTLINE-1.7.0-arm64.apk` is 46,323,394 bytes. SHA-256 is `1dddc0770dbecbe1c873ea25244d1bc222475aa49f84d731fddf525ab082af28`.
- `FELTLINE-1.7.0-card-check.zip` contains the offline single-card checker. SHA-256 is `310ecc6a1bc2d6e6c0ef3fbcc63c59cb88bf566aa58176795f7469a65c08b6d3`.

## 1.6.1 · Offline card reader

- The scanner estimates local paper brightness, extracts connected ink marks and compensates for small rotations before comparing rank and suit shapes. It accounts for two-part tens and detached suit stems. Whole-card mode requires independent matching reads of both opposite corners. No training images are bundled.
- The system picker accepts JPEG and PNG files. The app removes temporary copies it created and keeps the original photo. The existing card-selection flow requires an explicit review, then confirmation of the board or hand. No storage format or room protocol changes.
- The optional ZIP checker bundles the same classifier with a local browser decoder. Its only ZIP dependency is for development. It reads image entries in memory, bounds decoded entry bytes, uses text for filenames and excludes filenames and photos from exported reports. Camera and browser resampling can differ.
- The web room transport ignores late heartbeats after page teardown. On-device TCP transport is unchanged.

### Verification on 2026-12-14

- TypeScript, ESLint, 52 Node tests, the Android TCP integration test and 36 Playwright tests passed. The browser checks include photo selection, a rescan, duplicate blocking, privacy before confirmation, manual input, settlement and the offline ZIP report. Reviewed the scanner in all four themes at 844×390 and in Light at 568×320.
- Regression fixtures cover 208 clean and 104 tilted or shaded JPEG corners, 52 whole cards, a missing corner and a mismatched pair. The two negative whole-card examples both required a rescan.
- Exploratory comparison on 676 generated corner JPEGs across 13 rendering conditions gave 279 correct, 12 incorrect and 385 rescans on 1.6.0. On 1.6.1 the same batch gave 671 correct, no incorrect suggestions and five rescans. This batch informed tuning. It cannot establish accuracy on unseen decks.
- A separate 66,608,762-byte ZIP contained 52 synthetic 1520×2160 whole-card JPEGs with paper noise. The standalone checker ran with network disabled after page load. It matched 51 labels and requested a rescan for 10♠. No physical photos were included in these checks. Real camera alignment, exposure, OS picker behavior and installation over an older build still need device tests.
- Exported web and iOS JavaScript bundles. Verified the signed Android release against the Gradle output, including 66 source files in the Metro map, the Hermes bundle and 30 aligned ARM64 libraries. The application ID is `com.johnpablovoid.feltline`, version code 9. Both v2 and v3 signatures verified against the previous preview certificate.
- Certificate SHA-256 is `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`.
- `FELTLINE-1.6.1-arm64.apk` is 46,315,202 bytes. SHA-256 is `67aa299f370045ebd505803d5deb325928e75259b7b1464dfde978c2a23c63fb`.
- `FELTLINE-1.6.1-card-check.zip` contains only the standalone HTML file. SHA-256 is `2f114020541f290fffc51c3efcf6d154c58becb987441f15b404de2209ac38b4`.

## 1.6.0 · Menus and seating

- Settings previews the selected theme, table, cards and chips. The Rulebook has a chapter index and ten example hands. Multi-phone uses separate illustrated actions for each role. Profiles pair a player card with lifetime results. Saved Games shows the table layout with the latest seat colours.
- With two or three players, setup and the lobby accept a drag to any side or a tap on a player followed by a side. The roster follows clockwise order at setup. During play the seat permutation is independent of actor, dealer and stack ownership. Existing saves use the original layout by default. Optional sides in a version 1 record and an optional side in a seat event preserve gaps. Late registration fills a gap and a fourth player restores the four-seat layout.
- The host publishes the layout through the existing room protocol. The new viewer uses the same side order. Older displays can show their original seat positions. Upgrade all devices for matching layouts.

### Verification on 2026-12-14

- TypeScript, ESLint, 51 Node tests, the Android TCP integration test and all 33 Playwright tests passed. The evaluator checked each five-card illustration. Tests visited all 12 two-player and 24 three-player arrangements. Covered drag and tap placement, rotating labels, swaps, host-only moves, undo, redo, backup validation, late entry, reconnects and the viewing device.
- Generated 16 sample room saves with the 1.5.1 engine at 9b382af, covering all four variants with two through five players. Imported each at every undo position and compared 232 complete game states and statistics reports with 1.5.1. All matched.
- Reviewed 568×320 and 844×390 layouts, including larger text and high contrast on the compact display. The screenshot gallery has 14 browser views in each of Casino, Light, Dark and Mirage. Browser rooms use tabs, while the Android app uses Wi-Fi. Physical installation, camera, haptics, device networking and native iOS checks remain on the [roadmap](ROADMAP.md).
- Exported web and iOS bundles and built the ARM64 release with Gradle. Metro uses file resolution for the @noble/hashes/crypto.js subpath. Matched all 65 applicable app sources to the Android source map, verified the updated Hermes bundle and checked 1,282 non-signature entries against Gradle output, ZIP integrity and all 30 native libraries for 16 KiB alignment. Android version code 8 uses the same package and preview signing certificate as 1.5.1. APK signatures v2 and v3 verified.
- Certificate SHA-256 is `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`.
- `FELTLINE-1.6-arm64.apk` is 46,302,914 bytes. SHA-256 is `6b7b216fd46cdefcc5254375feb1ff8e1f037e8449171e79f9efa9bf7851d19d`.
- Checked the bundled desktop viewer with top, bottom and side coordinates and its public display restriction. `FELTLINE-1.6-display.zip` SHA-256 is `8cc31f0b06d8dd2b91909cc262b5512a3f6ecb90b060a03749e61e3f4a233d4d`.

## 1.5.1 · Hand history, table controls and standings

- **Saved games.** A device-local hint remembers the last game opened for play or hosting. It is separate from the record, skipped on guests and checked against the current save before display. The home button issues a new invite when reopening a room. Search accepts common keyboard substitutions for names and variants.
- **History and standings.** The hand index uses the current undo branch. It snapshots payouts, returns and stacks at settlement and groups actions by street. Shared results and the awards view use the same rankings. Stack comparisons include open wagers, and net chips exclude purchases. Later rebuys remove an exit. For simultaneous eliminations, a larger starting stack ranks higher and equal starting stacks share a place.
- **Table controls.** The tournament clock opens a schedule. The next deal shows break time or links to seat management when necessary. The keypad adds legal minimum and pot-limit shortcuts. A submitted hand is hidden locally until revealed for up to five seconds. Tap a selected card to replace it. The room protocol, event schema, manual settlement and desktop viewer stay at their 1.5.0 versions.

### Verification on 2026-12-14

- TypeScript, ESLint, 47 Node tests, the Android TCP loopback integration test and all 29 Playwright tests passed. The browser suite includes 28 app flows and a test of 208 synthetic JPEG card corners. Reviewed both 568×320 and 844×390 layouts. The compact light-theme regression checks large text against measured label widths and verifies seven-digit chip balances.
- Generated timed room saves with the 1.5.0 engine at `87066bc` for all four variants. Imported and compared state at all 50 undo positions, covering automatic payouts, an add-on and a level change. Each replay and statistics report matched the original engine state.
- Exported web, Android and iOS bundles. Metro still uses file-based resolution for the `@noble/hashes/crypto.js` subpath. Native iOS, Android installation over a populated preview, physical Wi-Fi rooms, haptics and real card scans remain device checks in [ROADMAP.md](ROADMAP.md).
- Gradle assembled Android version code 7. Compared the final Android source map with the source files, including the compact home screen. Checked v2 and v3 signatures, ZIP integrity, every non-signature entry against Gradle, the changed Hermes bundle and all 30 ARM64 libraries for 16 KiB alignment. The package and preview certificate match 1.5.0. Certificate SHA-256 is `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`.
- `FELTLINE-1.5.1-arm64.apk` is 46,278,338 bytes. SHA-256 is `e4dad12d2c332ba96b603176c86be0f76257413a5f95075892f36ff8455e07be`.

## 1.5.0 · Offline competition and multiplayer tools

The four groups in [ROADMAP.md](ROADMAP.md) share one Android preview. The event format remains version 1. Optional fields preserve the original Hold’em defaults and legacy ranked awards. Version 1.5 uses a new wire protocol, so every device in a room needs the update.

- **Showdown and replay.** The host accepts a board and per-seat submissions only at showdown. The rules engine enumerates legal combinations, ranks the five cards and resolves each pot against eligible players. The host checks a revision before committing. Only exposed winning combinations and the board enter history. Replays use the current undo cursor. The reader works on a cropped card index, discards temporary photos and always requires confirmation.
- **Competition.** Timed levels, advisory banks, antes, late entries and chip purchases share the hand engine. The wall clock stays outside replay. Elapsed times that affect the deal and registration are part of the corresponding actions. Stack conservation includes issued chips. The original hand-based schedule remains available.
- **Profiles and reports.** A device-local link between a profile and a seat keeps personal results separate from the shared record. The original table identifier follows an explicit host transfer. A guest receives only their own report. The host derives aggregate statistics, placements and awards from the active history. JSON imports validate the complete record including undone actions, then create a new table.
- **Connections.** The host verifies identity, turn and revision. The invite and ephemeral X25519 exchange derive independent keys for each connection. Display connections receive a filtered snapshot and cannot act. Hosts transfer an acknowledged, validated copy between hands using separate staging storage and a check code on both phones. Read the recovery procedure before testing interruptions.

### Verification on 2026-12-14

- TypeScript and ESLint passed. All 42 Node tests, the Android TCP integration test, 25 browser flows and a separate JPEG recognition test passed. The socket test runs the Java transport on loopback with the app protocol and a browser viewer. It checks read-only access and rejects invalid paths and POST requests.
- Replayed a saved room created by 1.4.0 at commit `07b3fd6`, including a ranked distribution, undo and redo. Full state matched at both cursors. Exercised transfer cancellation, a failed staging write and an interrupted activation. Confirmed the source remains protected after an acknowledged handoff.
- Reviewed 568×320 and 844×390 layouts plus a 1280×720 spectator. Decoded both rendered invite types independently. The final regression test checks 52 JPEG card corners in each of four fonts. A row threshold had clipped narrow spade tips. The reader now looks for adjacent ink pixels, and all 208 synthetic examples passed. This does not measure accuracy on real decks.
- Exported Android and iOS Hermes bundles. Metro uses file-based resolution for the `@noble/hashes/crypto.js` subpath. No native iOS build was made. Physical device validation remains in the roadmap.
- Gradle built the ARM64 release for Android 7.0 and up, version code 6. Verified APK v2 and v3 signatures, ZIP integrity, every non-signature entry against Gradle, the packaged Hermes bundle and 16 KiB alignment of all 30 native libraries. The application ID and signing certificate match 1.4. Certificate SHA-256 is `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`.
- `FELTLINE-1.5-arm64.apk` is 46,257,858 bytes. SHA-256 is `2a85d9a1de427fdfc3d548805ac955dd0cfaf1b6780cb898371737ca65baba24`.

## 1.4.0 · Local rooms and hand results

The host runs the game engine and commits each action to the local game record before publishing a snapshot. Guests can submit a betting action only for their own seat at the current revision. The host can undo, redo, deal and approve returning seats. The optional room host in the record lets the same game continue on one phone and later reopen with a fresh code. The winner stays on the table with each player's net change until the host starts a hand. Blind badges enlarge during pre-flop.

The local Expo module in `modules/feltline-lan` uses TCP port 42839. The 12-character room code combines a private IPv4 address and a random 35-bit secret. Each connection uses a fresh challenge and ordered XChaCha20-Poly1305 messages. Use this short code only on a trusted local network. Rebuild the native app after module changes. The browser test transport connects same-origin tabs using BroadcastChannel.

### Verification

- TypeScript, ESLint, 32 Node tests and 21 Chromium tests passed. A separate `npm run test:lan` integration test connected the Android Java socket implementation over loopback and exercised encrypted joins, moves, heartbeat, undo and reconnect.
- Reviewed a three-player session across browser tabs, including seat changes, a win, closing and reopening the room, guest approval and switching to one phone. Checked enlarged blind badges and per-seat results with ten players at 568×320.
- Expo exported the Android and iOS Hermes bundles. Gradle built the ARM64 release with version code 5. Physical Wi-Fi and haptic testing on separate phones, native iOS compilation and signing remain open.
- Verified v2 and v3 APK signatures, ZIP integrity, aligned native libraries, the packaged LAN module and updated Hermes bundle. The preview signing certificate matches 1.3 with SHA-256 `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`.
- `FELTLINE-1.4-arm64.apk` is 38,817,746 bytes. SHA-256 is `702d9d3c7c0881f8a4dd11c2355c83626e375e8a4f12a678112652f0e3e83d25`.

## 1.3.0 · Betting controls and player statistics

The table, action labels, icons, acting player's name and amount to call share one angle from the physical seat. The touch areas remain fixed. Rotating content scales to fit the bar, including during turns. Dialogs align with the nearest edge. For side seats, the keypad places the amount above the number pad and respects landscape safe areas.

**Statistics** opens from the table menu, an individual seat or saved history. The report visits each event up to the undo cursor during replay and counts each settlement once. It uses the original payouts of older saves. Only players dealt into that hand accumulate results. Bets are measured after uncalled chips have been returned. The 20-hand chart keeps a starting point and up to 20 results. The history export includes totals from the same calculation.

### Verification

- TypeScript, ESLint, 27 Node tests and 19 Chromium tests passed. Coverage includes betting control angles over a full orbit, diagonal seats, live seat changes, a rotated raise and confirmation at 568×320, and statistics after undo, redo, restart and seat selection.
- Checked the screen and text export for a five-player game with 24 completed hands and an open hand. Each net result agreed with the settled stack change. A player with two shared wins in 12 wins had a win rate of 50%, received 1,975 chips and bet 840 for a net gain of 1,135.
- Exported Android and iOS Hermes bundles. Built the Android ARM64 release with version code 4. The preview signing certificate matches 1.2 with SHA-256 `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`. Physical Android testing and iOS signing remain open.
- Verified v2 and v3 signatures, ZIP integrity, 16 KB alignment, all 27 native libraries and the bundled JavaScript. Files outside META-INF matched Gradle’s output.
- `FELTLINE-1.3-arm64.apk` is 38,731,730 bytes. SHA-256 is `46d8e1a6eb5c55f0c1d8d93907cef1646c5a756ef7c37aea98c247e6b16defa1`.

## 1.2.0 · Turn direction, action icons and pot chips

**Face the active player** is optional in Interface settings. The physical seat layout determines the angle of the on-table text. Off-centre seats along the long edges have diagonal angles for tables of five or more. Applying the transform inside each touch target keeps gestures and the betting controls stable. The angle returns to zero when betting closes. Reduced motion skips the transition.

The action bar pairs icons with the existing text labels. The centre pile uses up to 30 illustrated chips in five stacks. It grows logarithmically with the committed amount measured in big blinds. The displayed total and the breakdown still come directly from the game state. Retired preferences are ignored when loading and dropped on the next settings write. Accepted moves advance directly to the next turn.

### Verification

- TypeScript, ESLint, 24 Node tests and 17 Chromium tests passed. These cover the reading direction for two to ten seats, changing seats mid-hand, undo and resume, chip growth and reversal, button labels and pot details at 568×320.
- Tested old preferences in Chromium with the previous pause enabled. Play advanced directly, then saving the new preference dropped the old keys and retained Light and reduced motion. Reviewed browser captures at 888×400 and 568×320.
- Expo exported the Android and iOS Hermes bundles. Gradle built the ARM64 release with version code 3 and the same package and preview signing certificate as versions 1.0 and 1.1. Physical Android testing and iOS signing remain open.
- Android apksigner verified v2 and v3 signatures. ZIP integrity and alignment checks passed. All files outside META-INF matched Gradle’s output, including the updated Hermes bundle. The 27 native libraries passed the 16 KB ELF segment alignment check.
- `FELTLINE-1.2-arm64.apk` is 38,719,442 bytes. SHA-256 is `415101eab0e6790a8dadf858ea7fdf2fec8ac0982fb1479bdcbeb80b9e90080f`.

## 1.1.0 · Setup, showdown and table feedback

The three setup steps start with two players. Before the first deal, the numbered seats define the clockwise roster. After the deal, a display swap leaves the roster untouched. Editing starting chips applies the proposed small blind, big blind and minimum opening bet to the actual rules. All three remain editable.

The showdown screen, confirmation and payout use the same per-pot calculation. A selected group must have categories for everyone or for nobody. Only the strongest category receives chips in a ranked group. The dealer still compares cards and kickers for hands in the same category. A new marker on each distribution event distinguishes rank-aware payments from 1.0 payments. Replay and export both preserve completed 1.0 awards.

The vertical menu uses about a quarter of the landscape width, with a wider minimum on small phones and a height capped by the available screen. The winner stays at the table for 2.7 seconds at default settings. A tap can skip ahead. The deal, blind changes, chip transfers, all-in and payout effects respect motion preferences. The searchable rulebook has six sections, and the hand guide opens directly from showdown.

### Verification

- TypeScript, ESLint, `git diff --check` and 21 Node tests passed. Coverage includes category ordering, equal ranks, side pots, incomplete rankings, suggestion limits, saves and SQLite replay.
- Exported production web assets and passed 15 browser tests. A three-way pot with a royal flush, full house and straight paid 30 chips to the royal flush. Tested that changing starting chips to 5,000 applies 25/50 blinds and a 50 minimum, and that a manual 75 minimum persists. Reviewed Light theme captures at 888×400 and 568×320.
- Reopened a simulated 1.0 browser save with the three-way split. Verified the old 10/10/10 split before undo, then awarded the full 30 to the royal flush. Checked the saved balances and journal after reopening through Saved Games.
- Expo exported both Hermes bundles. Android bundled 2,048 modules and iOS bundled 2,066 modules. Physical device, native gesture, audio and iOS signing checks remain open.

### Android preview

Gradle assembled the ARM64 release in 7 minutes 42 seconds with R8 and lintVitalRelease enabled. The APK uses package `com.johnpablovoid.feltline`, version 1.1.0, version code 2, minimum API 24 and target API 36. It retains the 1.0 preview certificate with SHA-256 `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`. The signing key stays outside the repository and source archive.

`FELTLINE-1.1-arm64.apk` is 38,711,250 bytes. SHA-256 is `a44ab8cd5b0180f4caabd9d46a45f68f4a2a8985b6073fcea7aa356014ec6fc5`. Android apksigner verified v2 and v3 signatures. ZIP integrity and 16 KB alignment checks passed, including ELF load segment alignment for 27 native libraries. All 1,213 entries outside META-INF matched Gradle’s output, including the updated Hermes bundle.

## 1.0.0 · Original delivery

**Stage 13 · Signed Android preview delivered.** The local ARM64 release build, automated checks, browser review and both mobile JavaScript exports are complete. Native device validation remains open. See [README.md](README.md) for reproduction, installation and the rules used by the engine.

## 01 · Workspace and toolchain

- Inspected the initial checkout. It contained a one-line README and no existing application or native projects.
- The Expo plugin was unavailable. The Codex marketplace command failed twice at the proxy tunnel. Used the official Expo skills repository and the skills CLI fallback.

```sh
codex plugin add expo2@openai-curated-remote
npx skills@latest add expo/skills --skill expo-overview expo-project-structure expo-router expo-animation expo-design-system expo-ui --agent codex -y
npx skills@latest list --agent codex
```

- Read all six project SKILL.md files directly. The Codex app server skills list reported all six enabled. The installation lock is in skills-lock.json. No unrelated skills were added.
- Started with Expo default@sdk-58 and the current stable npm package 58.1.3. Kept strict TypeScript and Router. The Expo compatibility API was blocked, so package alignment used the bundled SDK version map. Linux host with Node 24, JDK 21, no preinstalled Android SDK or Apple toolchain.

## 02–03 · Foundation and storage

Generated both native projects using Expo prebuild. Added four palettes, shared controls, fonts, original art, landscape navigation and system bar configuration. Initial TypeScript and app lint checks passed.

SQLite stores each versioned game in one atomic key replacement. The history cursor and redo tail are saved together. The UI publishes accepted changes only after a successful write. Web QA uses an independent localStorage adapter. Player indices define logical order and a separate permutation defines physical seating.

## 04 · Engine gate

The first 14 Node/TypeScript tests passed before gameplay integration. They included 200 seeded tournament simulations, cumulative short raises, heads-up changes, layered pot awards and a file-backed SQLite close/reopen at each undo and redo step. Added Node types explicitly for TypeScript 6. TypeScript and lint passed.

The poker engine has no UI dependencies. New events pass through the same deterministic reducer as replayed events. An invariant checks that all chips are accounted for after each transition. Pot and raise calculations use whole chip units. See the README for short blinds, increasing limits and odd-chip conventions.

## 05–10 · Creation, play and history

Implemented table creation, individual colours, order editor, dealer and first-player selection, blind preview, gesture-based seat swaps, hand stages and legal actions. Added a custom betting keypad, chip flights, separate pot selections, optional categories and confirmation, net results and persistent undo/redo. Captured the menu, setup, seating and live four-player table on web.

## 11–12 · Offline features, integration and polish

- Added searchable rules, preferences, archive, journal and text export. Selecting a saved game replays its own event stream. Gameplay default changes apply to new tables.
- During browser QA a drag could also open the player panel. Made pan and tap exclusive and tested a swap during a live hand followed by a call. Corrected the reload test to wait for navigation home. Added regression coverage for different winners of a main pot and a side pot.
- Switched to individual Lucide imports. The Android Hermes bundle fell from about 7.1 MB to 4.5 MB. No icon catalogue is loaded at runtime.
- Android now blocks recording, overlay and legacy external storage permissions. Disabled automatic Android backup. The app does not fetch gameplay data or require a server. Expo retains the standard network permission used by Metro during development.

### Automated evidence

| Check | Result |
| --- | --- |
| npm run typecheck and npm run lint | Both passed |
| npm test | 17/17 passed including 200 seeded simulations, undo branches, exports and real SQLite files using Node's SQLite driver |
| Production web export and npm run ui | 12/12 passed in Chromium, including reload, drag, keypad, a chip transfer, winner selection, per-pot distribution, preferences, archive, search, confirmations, storage failure recovery, accessibility preferences and turn changes with the network disabled after load |
| Landscape geometry | Ten players at 568×320, 740×360, 932×430 and 1280×720. The middle two include simulated horizontal cutouts of 32 and 54 px per side |
| Metro and Hermes exports | Android 2,038 modules, 4.5 MB. iOS 2,056 modules, 4.6 MB |
| Native configuration | Generated Android manifest requests landscape. iOS Info.plist contains both landscape orientations and full screen. EAS profile parser resolved internal Android APK for preview |

**Manual review.** Inspected browser captures of the main menu, live table, keypad, showdown and split results at 812×375. Browser viewport checks simulate space constraints. Device cutouts, native gestures and frame rates require hardware checks.

## 13 · Delivery

EAS CLI reported no logged-in account. No remote build was submitted. Installed Android command-line tools after licence acceptance, platform 37, build tools 36 and 37, NDK 27.1.12297006 and CMake. Used JDK 21 for Gradle with JDK 17 installed alongside it. The React Native Maven binary redirected to repo.reactnative.dev and the environment returned HTTP 403. The local build uses ReactAndroid from the installed React Native 0.88.2 sources via a Gradle composite build, matching Hermes 260318099.0.5 and Boost 1.83.0. A build-local Gradle task override supplies the Boost header directory because the upstream task references its own input. A stale Prefab cache initially omitted the Boost headers required by Screens and Worklets. Added the headers as an explicit task input. Used in-process Kotlin compilation to avoid a read-only daemon directory. The opt-in script in scripts/react-native-source.gradle keeps these build settings separate from a normal connected Expo build.

### Android build evidence

- The local Gradle assembleRelease run finished successfully with R8 and Android lintVitalRelease enabled. Gradle reported deprecations in dependencies and a read-only metrics directory. Android build tools reported package com.johnpablovoid.feltline, version 1.0.0, minimum API 24, target API 36, arm64-v8a, launchable MainActivity, landscape orientation and disabled Android backup.
- Repeated assembleRelease with the included scripts/react-native-source.gradle. This incremental run succeeded in 1 minute 42 seconds with 25 tasks executed and 569 up-to-date. The local APK checksum stayed unchanged. All 1,213 entries outside META-INF matched the delivered preview byte for byte. This repeat reused cached compilation outputs.
- The delivered FELTLINE-1.0-arm64.apk is 38,694,866 bytes. Re-signed with a dedicated local preview certificate kept outside the project. Its certificate SHA-256 digest is `23bb720607542b3e3c8cd0f313c52660fdaae8eec9bc00bd66cc1e025f2b65bf`. The file SHA-256 digest is `2013195a46f11769522a67ffdbacb01b33ec931ca0eec49e45ef431808220f88`. Local Gradle and EAS outputs use their own signing credentials.
- Android apksigner verified one signer and v2 and v3 signatures. ZIP integrity and zipalign -c -P 16 4 passed. Inspected all 27 native libraries. Their ELF load segments meet 16 KB alignment. All external dependencies listed in their dynamic tables are Android system libraries.
- Verified the bundled Hermes bytecode against the release output. Verified the sound, felt and wave textures and all three fonts byte for byte. Checked the Android resource table for the logo and splash artwork. The APK includes SQLite, Hermes, Reanimated, Worklets and React Native libraries.

### Open device and distribution checks

- Install on a physical Android phone, launch in airplane mode, verify real insets, rotate, tap and drag, test vibration, audio and Android back, then force-stop during betting and resume. Repeat with a split hand and undo across relaunch.
- Verify native SQLite through Expo on real devices, OS sharing, screen readers and performance on older phones. The automated persistence checks exercise the archive against real SQLite and the browser adapter.
- Build and sign iOS with Apple credentials via EAS or a Mac. Smoke-test on iOS hardware. EAS publishing, store signing and store submission are outside this local verification run.

### Reproduction check

Installed the lockfile with npm ci in a separate clean copy. This installed 831 packages and the 17 Node tests passed there as well. Started Expo Metro in offline mode from the clean copy and from the actual project. Verified the status endpoint, Android manifest, package ID and orientation. The SDK's dev server warned about downloading the asset schema in offline mode. Direct HTTP reads of the local icon and Manrope font returned bytes identical to the project assets. Aligned TypeScript include patterns with Expo to avoid a dev server rewrite and rechecked TypeScript, lint and all Node tests. Reviewed the separate Dark and Light table captures as well as Casino and Mirage.
