# FELTLINE development roadmap

**Current milestone · Android 1.8.3 preview, version code 14.** This update keeps the 1.5.0 room protocol and version 1 game records. The next milestone is testing the preview on physical devices. See [DEVELOPMENT.md](DEVELOPMENT.md) for the verification log and [README.md](README.md) for the user guide.

## Architecture and order

1. **Cards and information boundaries.** Keep the engine deterministic. Represent physical cards once, enumerate legal five-card subsets per variant and compare lexicographic tiebreak vectors. Award each existing eligibility layer using the same odd-chip policy as manual settlement. Collect private entries only on the host in volatile memory. Send each player only their own submission and public board. Save a compact settlement with the exposed winning combinations for replay. Clear drafts on undo, pause, fallback and settlement. Guests never select a seat ID for an action.
2. **History as a shared data source.** Keep version 1 saves and respect the active undo cursor and legacy awards. Use the same replay visitor for reports, awards, replay frames, profiles and backup validation. Derive contributions from actions and stack deltas, excluding forced posts from voluntary decisions. Keep profile IDs, preferences and local guest results separate from the shared game. Link a seat to a profile only when the player chooses it.
3. **Timed competition and variants.** Put optional settings on rules, with classic defaults for old saves. Snapshot clock decisions in actions so reload and replay never consult wall time. Apply blind changes, entries and chip purchases at hand boundaries. Account for all issued chips. Keep position and eligibility in the engine. Configure the evaluator, betting limits, streets and rulebook from variant rules.
4. **Device features.** Isolate native camera, scanning, sharing and room transport from the engine. Treat scans as untrusted drafts. Keep spectators on a public projection with independent access and no mutation path. A host transfer must target a consenting connected player, validate the entire save, acknowledge durability and retire the old writer. Never silently elect competing hosts after a partition.

## Release A · Cards and viewing

- [x] Multiplayer-only automatic showdown. Host board, own-card entry, correction, duplicate prevention, exact ties, kickers, side pots, winning five, host confirmation and manual fallback. One phone stays manual.
- [x] Read-only spectators and large central display. Investigate browser clients on a LAN, including transport isolation, authentication and private-data exposure.
- [x] Animated history replay with recorded cards, wagers, folds, payouts, pause, speeds, seeking and step controls.

## Release B · Personal history

- [x] Advanced metrics, normalized BB results, position, streaks, all-ins, biggest results and charts. Verify against undo and old records.
- [x] Reusable local profiles, IDs, avatar and colour, personal records, lifetime charts and tournament history. Retain guest results on their own phone without a host save.
- [x] Optional achievements, table awards and shareable end-of-game report.
- [x] Portable, validated game backups and reusable presets. Avoid destructive imports.

## Release C · Table rules

- [x] Timed levels, editable schedules, breaks, countdown and upcoming blinds. Antes, rebuys, add-ons, late registration, placements and progress.
- [x] Optional turn clocks, time banks, pot and BB shortcuts, sit out and return.
- [x] Omaha, Short Deck and Five-Card Draw. Cover deck limits, forced bets, legal raises, draw flow, evaluation, rules and fallback.

## Release D · Connections and camera

- [x] QR joining and on-device card recognition with explicit correction and confirmation. The scanner is a beta. See the physical device checks below.
- [x] Reconnection, explicit secure host transfer, and investigation of unexpected host loss. Test interrupted transfer and stale peers. Never replicate private cards.

## Release 1.5.1 · Playing and reviewing a session

- [x] Add a local shortcut for the latest table, searchable saves and a filterable hand browser with replay and pot details.
- [x] Show tied leaders and share the same standings. Recalculate placements after rebuys and late entries.
- [x] Make the clock open the schedule. Display the break countdown and link blocked deals to seat management.
- [x] Add minimum and pot-limit keypad shortcuts, individual card removal, timed private card previews and compact landscape layouts.

## Release 1.6.0 · Menus, theme previews and seating

- [x] Let two or three players use any table side. Support drag and tap controls, clockwise setup, fixed turn order during play, host control, replay, reconnection, player-facing text and the desktop display.
- [x] Add an interactive theme preview and compact category list to Settings.
- [x] Give the Rulebook a searchable index and illustrated hand guide. Validate every five-card example with the evaluator.
- [x] Explain host, player and spectator roles with separate illustrated choices. Keep access and room state unchanged.
- [x] Show player cards and lifetime results together. Show seat colours, date and variant on saved tables.
- [x] Include Casino, Dark, Light and Mirage when sharing screenshots. Check large text and compact layouts.

## Release 1.6.1 · Offline card reading

- [x] Improve corner reads with uneven light, tilt, noise, two-digit ranks and separated suit stems.
- [x] Add an optional whole-card check that requires matching opposite corners. Keep explicit review, correction, deck checks and manual fallback.
- [x] Offer local JPEG and PNG selection without camera access. Keep photos out of multiplayer traffic, persistent records and backups.
- [x] Provide a separate browser checker for ZIPs and loose photos. Reuse the app classifier and export a report without images or filenames.
- [ ] Measure reads, mismatches and rescans on labelled physical decks held out from tuning. Include glare, occlusion, variation between printers and nonstandard suits. Validate the preview crop on several camera sensors.

## Release 1.7.0 · Multi-card scans and live community cards

- [x] Read two hole cards or rows of three, four and five cards in one capture. Check both opposite corners and reject duplicate or unreadable cards.
- [x] Let hosts enter public cards at each street or during showdown. Match the earlier board before adding new cards and support manual entry at any time.
- [x] Restore confirmed public cards after reopening a room. Hide future cards after an undo. Keep temporary images and private drafts off disk and out of shared state.
- [x] Exercise camera capture with a synthetic video stream, file selection, host-only controls, spectators, duplicate checks and manual completion on a small screen.
- [ ] Check the camera guide on real phones using different field-of-view settings, card spacing, shadows and printed decks.

## Release 1.8.0 · Private hands and angled photos

- [x] Make My cards available to active players, including the host, from the deal. Keep drafts on one phone and ask for review before submission.
- [x] Find individual paper outlines across the full frame. Correct camera rotation and perspective. Try separating touching cards and flag uncertain reads.
- [x] Keep earlier board selections when the camera turns around. Let players fill in unreadable cards by hand.
- [x] Check condensed ranks and illustrated cards, simulated camera capture, private entry across betting actions and the next hand.
- [ ] Verify on physical decks, especially fans of two cards, glossy paper, large corner indices, steep viewing angles and low-end devices.
- [ ] Verify the original signing certificate if the old key is recovered. Keep the 1.8 preview key in private storage for future updates.

## Release 1.8.1 · Card entry while waiting

- [x] Give host and guests a quiet shortcut beside the current player’s name in the action row. Reopen partial hands without displaying private cards.
- [x] Give betting controls priority. Hide the shortcut for complete hands, folded players and spectators.

## Release 1.8.2 · Private confirmation and overlapping cards

- [x] Keep saved, newly entered and submitted hands hidden at showdown. Reveal the cards during a hold, with separate actions to edit or send the hand.
- [x] Let players check a private scan with the same eye. Keep the public board visible.
- [x] Train an offline classifier for overlapping pairs, flag single-corner reads and test rotated fans and unreadable cards.
- [ ] Validate real fanned cards across print sizes, four-index decks, motion blur and phone cameras. Check release, drag-off, interruption and backgrounding on physical devices.

## Release 1.8.3 · Practice scans, one-phone profiles and final results

- [x] Add an offline test under Settings → Data with the real scanner, readable card previews, correctable grades and temporary counters.
- [x] Let players create and choose profiles from one-phone setup, switch to a guest and link unassigned seats during a game.
- [x] Open a persistent champion screen with standings, optional awards, replay, statistics, sharing and an explicit exit. Let guests keep their own summary after the host closes the room.
- [x] Start a one-phone rematch through a new editable setup without modifying completed hands.
- [ ] Check the practice camera with real decks, file permissions and a range of native Android font sizes.

## Verification and release policy

Run focused tests during each slice, then typecheck, lint, engine/storage tests, Android TCP integration and the browser suite. Check narrow landscape, large display, all four colour themes, reduced motion and labelled controls. Test old saves and malformed or unauthorized messages. Build signed Android milestones with the original package and signing certificate, increasing version codes. Compare the packaged bundle and signature against Gradle output, publish source and APK on GitHub and verify the fetched checksum. Track physical-device gaps separately from simulated results.

## Decisions for 1.5

- The host keeps the authoritative event log. An evaluated award records the board and each winning five. Losing cards and temporary scans stay out of saves, transfers, personal reports and backups. Only rooms offer automatic entry.
- Player and display invites have separate keys. A computer uses a small Node.js helper because standard browsers cannot connect directly to the existing encrypted TCP listener. The helper serves a temporary page on loopback. A tablet can use Watch directly.
- A planned handoff requires both people to compare codes and confirm between hands. The recipient validates and stages the history. The original host disables writes before the recipient activates the save. An interrupted handoff can be recovered explicitly after checking the receiving device. Normal host loss uses that phone’s autosave or an existing backup. Automatic election would risk two incompatible histories after a network partition.
- Stakes update at the next deal. Turn clocks are advisory. Draw uses a single exchange with up to five seats. Short Deck uses regular blinds, an A–6–7–8–9 low straight and flushes above full houses. Omaha uses pot-limit betting.

## Next milestone · physical device validation

- [ ] Install 1.8.0 beside a populated 1.7.0, export and import game backups, and verify offline launch, file picking, sharing and large system fonts. Verify an in-place update from 1.8.0 through 1.8.2 to 1.8.3 with a populated Preview installation.
- [ ] Check top and bottom placement on a real phone with rotation enabled, then verify the same seats after the host reopens a saved room.
- [ ] Test two or more Android phones and a spectator over Wi-Fi and a hotspot. Cover device sleep, reconnection, haptics, screen rotation, transfer interruption and host process loss.
- [ ] Check the camera permission prompt, denial, cancellation and repeated scanning on real phones. Measure incorrect suggestions and rejected scans separately across physical decks, lighting, tilt and glare. Keep explicit human confirmation.
- [ ] Verify a native iOS build, camera and LAN permissions on Apple hardware. Linux validation covers the iOS JavaScript bundle.

## Session log

- 2026-12-13 · Planned the complete dependency order against the 1.4 engine, journal, archive, LAN protocol and UI. Start with release A. Existing local room transport uses encrypted TCP and browser tests use same-origin tabs.
- 2026-12-13 · Integrated groups A–D. Verified a room created with the 1.4 engine, including a ranked manual award, undo, resume and redo. Built and signed an Android candidate. Fixed interrupted transfer recovery, a short all-in ante refund, Omaha remaining-stack text and compact card spacing.
- 2026-12-14 · Resumed release checks. Independent JPEG samples exposed a spade/club error. Preserved narrow suit tips, added a regression test for 208 rendered card corners and reran the signing and compatibility checks. Keep the hardware checks above open.
- 2026-12-14 · Polished table navigation, hand review, tournament controls and card entry for 1.5.1. Compared four 1.5.0 room saves at all 50 undo positions and verified the complete state for each. Physical device checks remain open.
- 2026-12-14 · Reworked Settings, Rulebook, room selection, profiles and saved games for 1.6. Added illustrated examples and four-theme previews. Tested all 36 physical layouts for two and three players, including moving the active seat. Kept existing record and protocol versions. Older clients use their default geometry.
- 2026-12-14 · Verified the 1.6.1 reader on synthetic JPEGs, including tilted corners, dual indices and ambiguous scans. Tested a 66.6 MB generated archive with the browser offline. Physical deck validation remains open.
- 2026-12-14 · Added two-card and community row scanning. Verified saved boards, mixing scans with manual picks, undo and the live camera path with simulated video. Hardware testing remains open.
- 2026-12-15 · Added private hand drafts and full-frame angled photo recognition. Preserved room and record formats. Used a separate Android package to protect installations signed with the unavailable earlier key.
- 2026-12-15 · Added the waiting row shortcut to private card entry and checked its layout in Casino and Light.
- 2026-12-15 · Added hold-to-peek review and trained the two-card reader on generated fans. Checked the new confirmation screen in Dark and Mirage.
- 2026-12-17 · Added scanner diagnostics, profile creation and linking during one-phone play, and a final results screen with an editable rematch. Kept room messages and save formats compatible.
