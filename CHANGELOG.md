# Display Tools changelog

## 0.9.52
* Use the approved nuvipello-display-tools directory and translation domain. Detect the installed Free path for Freemius and preserve settings when another Free copy is present.

## 0.9.51
* WordPress.org review: removed the upgrader_source_selection filter and the check that stopped activation of LittleBloom Access Bubble. Display Tools still pauses itself, with an admin notice, while Access Bubble is active.

## 0.9.50
* Shared accessible Back/Forward navigation on subpages in every panel mode; true route history, layout tab and scroll restoration. Home remains a separate explicit action.

## 0.9.49
* WordPress.org review: all four visitor experiences available in Free, no default developer attribution, no interactive Pro-only demo. Export formats supplied by the separate extension, input/output validation, source documentation, WordPress.org translation delivery.

## 0.9.48-rc9
* Restore the compatible Pro uninstall callback after SDK code-type changes; no visitor-facing or update-routing changes.

The full history of Display Tools (free). The readme.txt keeps only the most recent entries.

## 0.9.48-rc8
* Fix: activating Display Tools while the older LittleBloom Access Bubble plugin is active no longer causes a PHP fatal error. Both use the same internal lbab_ names.
  * Display Tools now pauses itself and explains why on the admin screens. It never deactivates or deletes the other plugin.
  * Activating Access Bubble while Display Tools runs is stopped with a message instead of an error.
  * Uninstall keeps the shared lbab_options setting while Access Bubble is still installed.
* Fix: with Display Tools Pro installed but inactive, Freemius now compares updates against the installed Pro version. This removes "update to the same version" notices, the purchase prompt on that row and the "Requires: Display Tools Pro" label.
* WordPress.org: Freemius helper names now use the nuvipello_dt_ prefix (Plugin Check prefix warnings). Older Pro versions are still recognised.
* No visitor-facing changes. The toolbar code moved from display-tools.php to includes/core.php unchanged.

## 0.9.48-rc7
* WordPress.org compliance (feature freeze; no visitor-facing changes).
* Update handling: Display Tools no longer reads, adds or changes any WordPress update data. WordPress.org alone updates this plugin. Premium update routing for the separate Pro add-on moved to Display Tools Pro 0.14.12. One install safety check remains: a package containing Display Tools Pro is refused for the display-tools folder.
* Security: toolbar icons are printed through wp_kses() with an allow-list of the SVG elements and attributes they use (appearance unchanged). The Visitor Test Centre audience preview now checks the administrator capability and the Test Centre nonce, and unslashes and sanitizes its value.
* Translations: added translators comments for the 23 strings with placeholders (strings and text domain unchanged).
* Readme: shorter summary, and older changelog entries moved to CHANGELOG.md.

## 0.9.48-rc6
* Critical fix: premium updates are routed to Display Tools Pro only. The Freemius SDK keeps one identity per product and caches its main file. When that cache pointed at Display Tools, the premium Pro update was listed for Display Tools (display-tools/display-tools.php), and WordPress showed "Requires: Display Tools Pro" under Pro.
* Display Tools now registers its own basename explicitly and keeps only WordPress.org update data. Any Freemius premium update entry is moved to display-tools-pro/display-tools-pro.php.
* Safeguards: a premium package can never be downloaded as an update of Display Tools, and Pro code can never be installed into the display-tools folder (or Free code into display-tools-pro).
* WordPress's plugin information for "display-tools" (the "View details" link and Pro's dependency label) describes Display Tools again. Update and dependency caches with the old target are cleared once.
* No interface, feature, licence, settings or visitor-data changes. Uses WordPress hooks and the SDK's own caller filter; the SDK files are unchanged.

## 0.9.48-rc5
* Final packaging before controlled Freemius deployment (feature freeze, no visitor-facing changes).
* Tested up to WordPress 7.2. Tested scope: LocalWP with WordPress 7.2 and PHP 8.2.29, single site. Verified there: Freemius SDK integration and dashboard Check, parallel activation with Display Tools Pro, Pro licence and 14-day trial activation, licence deactivation with Free fallback, reactivation, preservation of saved notes, and Smart Translation. Multisite, other PHP versions and screen readers were not part of this test. This is not a claim of full WCAG conformance.
* Freemius product icon: the Freemius opt-in, licence, pricing and trial screens use the Display Tools icon (plugin_icon filter, local file) when it is included in the package. The visitor toolbar logo is unchanged.
* Privacy section updated: administrator opt-in, licence activation, Freemius data, optional usage tracking, external connections and browser-local notes and preferences.
* Uninstall unchanged: deleting Display Tools removes only its own site setting (lbab_options). It never removes Display Tools Pro data. This package keeps uninstall.php because it is distributed through WordPress.org, not deployed through Freemius.

## 0.9.48-rc4
* Commercial integration only (feature freeze): bundles the Freemius WordPress SDK 2.13.5 in vendor/freemius for product 48874 with parallel activation, so Display Tools and Display Tools Pro stay active together. No interface or feature changes for visitors.
* Opt-in is optional and only in the admin area (Settings > Display Tools). Free works fully without registration, payment or a connection; Freemius never loads anything on the public site.
* Added a "Privacy and external services" section describing Freemius.
* This WordPress.org package contains no premium code and no wp_org_gatekeeper entry. "Tested up to" is still to be set after testing on the target WordPress version.

## 0.9.48-rc3
* Final UX corrections before Freemius integration. No redesign; Pro 0.14.8 recommended for the Reading Studio fixes.
* Navigation: the desktop toolbar order is now Display Tools, Move, All tools, Profiles, My Panels, My Appearance, My notes, Undo, Pause, Layout (Active tools stays in the horizontal toolbar and in All tools). In left and right docks My Panels, My Appearance and My notes are direct rail buttons; the rail switches to two columns below 760 px height and scrolls on very short screens, so no button is hidden behind Hide. My notes is always shown; its count badge appears only when there are notes.
* Undo: keeps its text label in top and bottom docks (it was icon-only on narrower toolbars); the disabled state stays visibly muted. Mobile keeps the footer Undo.
* My notes: each note has a selection checkbox and one compact Export button (Copy, Notepad .txt, and Word/Excel when the licensed Pro add-on provides them). A selection bar offers Select all, Clear selection, a selected count, Copy selected and Export selected (one combined file). Copy all and the existing all-notes exports are unchanged. Selecting never changes or deletes stored notes, and no disabled premium formats are shown to visitors.
* "Tested up to" is still intentionally absent until the release build is checked on the target WordPress version.

## 0.9.48-rc2
* Release candidate 2 after independent review of RC1. No new features or redesign. Pro 0.14.7 unchanged.
* Accessibility: the full-screen mobile panel now also protects page content inserted while it is open, leaves Display Tools and Pro dialogs (including Reading Studio and dialogs marked aria-modal) untouched, keeps inert states that the page set itself, and sets aria-modal only while the panel actually covers the screen (full mode, after rotation and after full/half/compact changes).
* Visitor panel: Word (.docx) and Excel (.xlsx) note exports are shown only when the licensed Pro add-on provides them. No Pro badge or disabled premium buttons are shown to visitors; Copy all and Notepad (.txt) are unchanged.
* Layout: top and bottom dock width grips stay inside the viewport at intermediate desktop widths (previously up to 9 px off-screen). Same appearance, pointer and keyboard behaviour.
* Hearing: when the native caption notice is shown, the duplicate "Turn on Show captions to apply these settings" line is no longer shown under Caption language.
* Mobile Smart Profiles Undo was verified with the visible footer Undo button; the RC1 test timeout came from a test selector that targeted the hidden desktop Undo button. No code change was needed.
* "Tested up to" is still intentionally absent until the plugin is tested on a real WordPress installation.

## 0.9.48-rc1
* Release candidate from a stability audit of 0.9.47.3; no feature or design changes. Pro 0.14.7 unchanged and compatible (minimum core 0.9.21).
* Accessibility: when the mobile panel covers the whole screen, the page behind it is made inert and the panel is marked modal, so keyboard and screen reader focus can no longer move to hidden page content. Half and compact mobile sheets, desktop docks and floating layouts are unchanged. Page content is restored when the panel closes, changes size or the device rotates.
* Accessibility: the toolbar Panel mode select now shows the same 3px focus outline as other toolbar controls, in the current toolbar text colour.
* Audit notes, not code changes: "Tested up to" must be added to this readme after testing on a real WordPress installation; the disabled Word/Excel note export buttons with a Pro badge are shown to site visitors when Pro is not active (decision pending).

## 0.9.47.3
* Replace floating profile application/removal notices with polite, visually hidden announcements. Profile Undo also uses a nonfloating announcement; other tool notices are unchanged.
* Add a separate, keyboard-accessible 44px Off button beside the Active badge on the active card. Remove passive Off labels. Keep preview and summary controls, active tools and mobile profile header.
* Keep the desktop Profiles button width unchanged with a small check mark and full accessible active name. Stack summary buttons and profile cards in narrow content areas.
* No changes to profile recipes, stored preferences, restoration, Undo transaction or Pro.

## 0.9.47.2
* Show an explicit Active check badge and thicker border on the active profile. Add equally sized Turn off profile and Edit profile tools buttons to the existing summary, keeping the Fine-tune link.
* Add a six-second confirmation with Turn off and Undo, pausing dismissal while hovered or focused. Clear obsolete actions when preferences change; the notice also closes when opening the mobile menu and does not cover the mobile header. Show active profile name in desktop navigation and mobile accordion; put a direct profile-off card first in Active tools.
* All entry points reuse the existing restoration and undo transaction. No changes to profile storage, recipe values, notes, hearing or Pro. New actions respect Pause on this site. New English source strings added to the translation template; existing locale files unchanged.

## 0.9.47.1
* Add a direct desktop Profiles shortcut beside My Panels in horizontal/wide floating layouts and in the persistent rail for side/compact floating layouts. It opens the existing Smart Profiles view, reflects its expanded state, and is disabled while changes are paused. Mobile retains its existing Smart Profiles accordion.
* Reuse the existing translatable Profiles label. No change to profile logic, stored preferences, hearing tools, My Panels, notes or Pro. Turning off a profile retains the existing custom marker; this does not mean a named profile is active.
* Chromium fixtures: 97 navigation checks across desktop docks (1440 and 900 px) and the 390 px mobile accordion; 112 profile and 102 hearing/caption regression checks. WordPress and local storage simulated; physical-device and screen-reader testing pending.

## 0.9.47
* Smart Profiles: preview suggested tools, customise individual tools, text size and supported contrast/colour options before applying. Keep unrelated settings, including speech, hearing, notes and toolbar appearance. One Undo transaction per profile change.
* Retain the existing ten profile identifiers, labels and Pro site-defined profiles. No automatic health inference or new external requests. Explicitly configured site page profiles retain their existing behaviour.
* Track only the preference values changed by a newly applied visitor profile in the existing local preference record. Switching/removing a profile restores those values unless the visitor subsequently edits them. Legacy profiles without restoration data keep their current tools on removal. Reset all remains available.
* Explicitly resolve readable/monospace font, contrast/colour and calm/motion conflicts; keep saved website palettes and fonts when overridden. Existing larger text is preferred in the preview.
* Build a My Panel draft from selected available tools without saving or applying it automatically. Existing personal panels remain unchanged.
* English source strings and translation template updated; existing language packs retain English fallback for new strings. Pro unchanged.
* Chromium fixtures at 1440 and 390 px: 112 profile checks (all ten built-ins and one simulated site-defined profile, preview/cancel, Undo, preferences, keyboard, saved-record reload and My Panel draft), plus 102 existing hearing/caption checks. WordPress and storage were simulated; physical devices, screen readers, real Pro licensing and live WordPress acceptance remain pending.

## 0.9.46.1
* Caption language, size and colour changes enable Show captions in one Undo-able preference transaction, with a visible confirmation.
* Native caption notice and direct activation button when a player shows its own captions while Display Tools captions are off.
* Observe native TextTrackList changes without feeding back our own changes or transcript loading. Reflect the player's current language; local native selections stay local, while choosing a language in Display Tools applies to supported media. Browser/OS caption appearance preferences cannot be read through the standard media API.
* Pro, storage schema and other tools unchanged.
* Chromium fixture tests at 1440 and 390 px: 44 targeted caption handover/Undo checks using the supplied MP4 and English/Turkish VTT files, and 58 existing hearing regression checks. Native selections tested through real TextTrack mode changes, not physical native-menu taps. WordPress and storage simulated; physical devices, screen readers and live WordPress remain pending.

## 0.9.46
* Advanced Hearing Tools: native caption language selection, four caption sizes, three high-contrast caption styles, media volume preference and original-volume restore, media overview and transcript viewer for existing WebVTT cues.
* Keep existing caption, sound alert, mute and autoplay preference keys; new hearing preferences use the same browser record and Undo/reset/pause system. No changes to Pro integration or note/reading engines.
* Playback alert reports unmuted media playback, not detected sound. Native autoplay suppression is best-effort, not a guarantee; browser/device volume support varies.
* Embedded players no longer reload automatically when captions are enabled. Their own controls remain available. No new external service, media API SDK or automatic transcription. The browser may load a site's existing caption file when requested.
* New interface strings use English source text and the existing WordPress translation configuration. Full international language packs are a separate release.
* Chromium tests: 58 targeted hearing checks at 1440/390 px, 11 additional checks (local WebVTT files, old preference migration, Pause/Resume and no-media fallback), 46 previous My notes/Reader checks with Pro 0.14.7. Browser media playback and native text-track APIs were real; WordPress and storage were simulated, and audio was not acoustically verified. Physical device, screen reader and real WordPress integration tests are pending.

## 0.9.45.18
* Targeted Chromium checks: page/Reader/translation Open actions, note-count changes, all four reading styles and mobile menu; storage events simulated. Real WordPress, cross-tab browser persistence and physical mobile testing remain pending.
* Add direct My notes navigation in Read, mobile Menu, All tools and desktop rail; actionable six-second save confirmations. Existing note storage and exports unchanged.

## 0.9.45.17
* Backward-compatible speech API: optional matching online translation voice, policy query, and stop optional online translation speech. Existing callers remain device-only by default.
* Visitor local-only and site administrator local-only policies always override the optional online voice choice. No unrelated UI, settings, or translation changes.
* Online browser voices may send spoken text to the browser speech service. Translation itself is on-device or site dictionary based; no external translation provider added.
* Fixture tests with simulated voices verify language matching, opt-out, and visitor/admin privacy restrictions. Actual device voices and speech service not verified.

## 0.9.45.16
* Branding maintenance: Nuvipello theme compatibility labels and Turkish translations; preserve old theme detection, selectors, stylesheet handle and settings. Add equivalent Nuvipello theme class aliases. No changes to product slug, reader, notes, speech, mobile controls or saved preferences.
* Publisher remains Nuvipello; product name remains Display Tools. Historical test-site references are described without obsolete branding.

## 0.9.45.15
* Optional licensed translation selection hook, strict local target-language speech and compatible bilingual note fields.

## 0.9.45.14
* Capture native pointer/mouse/touch selection release before theme handlers; move selection actions to viewport-level body children and into the Reader modal while open.
* Preserve visible selections across release handlers and use clamped positioning instead of hiding. Optional ?dt-debug=selection logs reasons without text.
* Global speech player and preference storage unchanged.

## 0.9.45.13
* Persistent shared speech transport, with page-exit stop and Reader-aware visibility.
* Selection actions remain visible when a panel overlaps the selection; mount inside the modal Reader with the companion Pro release. Selected text is read exactly and notes use the existing shared storage.
* Tested dock and mobile controls in Chromium using rendered WordPress-like markup and simulated speech synthesis. Real voice output, physical devices and screen-reader announcements require further verification.

## 0.9.45.12
* Add shared speech playback API for Reading Studio: pause/resume, sentence navigation, precise shared speed and voice selection, and speech-state subscriptions. Existing local-only policy and main panel retained.

## 0.9.45.11
* Migrate a legacy saved left/right width below 460px once when opening the expanded desktop side panel; retain the existing size storage key and a per-side migration marker.
* Enforce the side resize minimum with overlay fallback for insufficient page space; Reset panel size clears only the current dock dimensions, leaving location, mode, auto-fit and other preferences untouched.
* Companion Pro 0.13.1 filters original-page Reading view content, including Focus and Kids, before calculating reading time or pages. No Pro licensing or integration changes.
* Kids pagination: identical local legacy theme-style regression fixture, Pro 0.13.0 = 9 pages; Pro 0.13.1 = 5 pages. Actual test-site homepage: previous count of 37 pages reported by the user; new live count not measured. No change to Kids pagination engine.

## 0.9.45.10
* Distinguish mobile Page navigator and My notes icons; frame existing Pro dictionary practice buttons without changing their logic.
* Place the side-rail Undo hint beside the rail; improve side card widths and description legibility while retaining saved sizes.
* Keep mute and autoplay controls in Hear; remove repeated Focus controls from its More controls view and align mobile tool counts.
* Preserve preference keys, current-session Undo, tool engines, Pro integration and mobile navigation.

## 0.9.45.9
* Correct singular and plural mobile section accessibility labels.
* Increase mobile My notes Pro badge text to 13px and strengthen launcher checkbox borders, checked and focus states.
* Separate desktop Read aloud playback from Reading tools (reading line and guide settings); keep the speech engine, mobile accordion and existing preference keys unchanged.

## 0.9.45.8
* Mobile overlay Menu with grouped controls, dismiss and keyboard focus return.
* Mobile category subpage navigation, SVG arrows, live tool counts, profile switch rows and Done action.
* New mobile launcher default bottom-right; existing position and layout preferences retained.
* Floating panel responsive card grids and automatic height when no manual height is saved.
* No new tool engine or Pro integration changes.

## 0.9.45.7
* Mobile only: full screen default for visitors without a saved mode; half screen dismissible backdrop.
* Flatten category sections, expose additional controls, and add accessible two-column switch tiles.
* Reuse existing text size and typography spacing preferences in one mobile control; retain speech playback and studio routes.
* Desktop layout, preference keys and Pro integration remain unchanged.

## 0.9.45.6
* Preserve styled website links and native link decoration when using Website Colour Studio.
* Restore Undo on the compact rail; keep a branded launcher when closed.
* Mobile accordion uses existing tools, larger sheet and two primary footer actions.
* Balance eight-card sidebar layout and compact floating toolbar.

## 0.9.45.5
* Remove overlapping scroll cues and use native content scrolling. Keep the side rail consistent on all routes.
* Reinforce open-state launcher visibility and clarify floating resize.
* Fit horizontal dashboard height to content without deleting saved sizes.
* Move Experience into All tools, simplify Read navigation, style existing Reading view launch buttons, balance switch labels and show theme previews in a responsive grid.
* Remove redundant close tooltips while retaining accessible names.

## 0.9.45.4
* Hide the launcher in every open mode, including floating.
* Keep side-rail close at the bottom; move secondary controls to existing All tools and Layout drawers.
* Remove duplicate toolbar position choices; keep Layout and Move.
* Retain five-card fresh defaults and all valid stored presentation choices.

## 0.9.45.3
* Restore full-height side navigation while keeping close controls clear of content.
* Add independent, interactive scroll cues and clearer directional resize grips; preserve mobile layout and all existing tools.

## 0.9.45.2
* Replace the scrolling Hide control with a persistent, labelled X close button in every desktop dock; mobile uses the same close action.
* Explicit close returns to the draggable launcher without changing the selected dock or visitor preferences; Escape closes from inside the panel and focus returns to the launcher.
* Full-screen exit remains distinct from close; automatic edge recall remains available for unpinned bars.

## 0.9.45.1
* Dedicated mobile navigation with existing tools, profiles, My Panels and appearance.
* Compact, half and full mobile panel sizes; draggable launcher with separate position, optional snap and lock.
* Desktop workspace retained.

## 0.9.45
* Typography Studio: local font families, font scope, text size and independent spacing controls.
* Website Colour Studio: six colour presets, original colours, live accessible custom colours, heading highlighting and media saturation/brightness.
* Both studios integrate with My Appearance, See, All tools, My Panels, Pause, Undo and Active tools.
* Local fonts only; optional installed fonts fall back to system fonts. No external requests.

## 0.9.44.5
* Preserve selected side dock when the page cannot reflow; use overlay instead of switching to Bottom.
* Improve sidebar reading hierarchy and raised controls.

## 0.9.44.4
* Unified raised content cards, grouped reading controls and independent card spacing preferences.

## 0.9.44.3
* Replace the duplicate Dashboard control with a clickable C-model brand tile in horizontal and side toolbars.
* Preserve the existing colour collection and appearance settings.

## 0.9.44.2
* New colour presets in twelve different colour families: Butter, Peach, Sand, Lemon & Navy, Sage, Seafoam, Sky, Lavender, Blush, Terracotta, Deep Teal and Charcoal Mint, plus High Contrast. Each keeps button text above 11:1 contrast and button edges at least 3:1 against the bar.
* Each preset now has its own selected-button colour instead of one fixed green.
* Customise shows every colour change on the toolbar straight away, including changes that are too hard to read; those are shown as a preview only and are not saved. New Selected button and Selected text fields, and a Fix contrast button.
* Theme names saved by earlier versions move to the nearest new family; the default theme is now Sage.

## 0.9.44.1
* Live custom appearance with automatic local saving and contrast guard.
* Expanded 16 distinct toolbar palettes.

## 0.9.44
* My Appearance: eleven colour presets, independent button styles, local custom colours and sizing, contrast check and calmer category cards.
* Appearance changes are visitor-local browser preferences; the site administrator can select the default theme and button style. No new external service is used.

## 0.9.43
* Integrated Hide, persistent brand, direct workspace tabs and improved dimensional toolbar colours.

## 0.9.42
* Vibrant 3D toolbar, alternative appearances, contextual Back and Forward, and dock-aware Hide tab.

## 0.9.41
* Separate Dashboard and saved personal panels; create, use, edit, duplicate and delete.
* Horizontal width grips, compact resize handles and wider side navigation.

## 0.9.40
* Compact adaptive workspace, clearer dock icons, grouped personal tools, visible panel mode and resize cursor.

## 0.9.39
* Smart Dock shortcuts and locally saved My Panel builder; detail level moved to Layout.

## 0.9.38
* Restore the dashboard panel mode selector, synchronized with Layout.
* Integrate the native speech player, scope, speed and voice settings directly into Read; preserve the original controls and preferences.

## 0.9.37
* Restore the 0.9.35 visual foundation, edge resize and single Layout mode selector.
* Retain 0.9.36 speech lifecycle fixes and compact controls; move speech privacy information below player.

## 0.9.36
* Professional light workspace, visual panel mode picker, compact controls, reading lifecycle fixes and advanced layout grouping.

## 0.9.35
* Adaptive workspace with selectable 4, 5, 8 and Full panel modes. Existing tools, dock, stored preferences and translations are preserved.

## 0.9.34
* English-source translation template, immutable product names, updated locale metadata and Unicode filename hints.
* Translation regression coverage for partial, expanded and right-to-left locales.

## 0.9.33
* Category-scoped detail controls and compact card layout; existing settings retained.
* Active display changes list with individual and atomic undoable reset.
* Keep open in Layout, optional fit-to-content, corner recall for new installations.
* Selection actions dismiss when leaving the selection or navigating tools.

## 0.9.32
* Keep the Display Tools brand invariant across translations; English remains the source language.
* Modal position chooser with keyboard focus containment, Escape and backdrop dismissal.
* Left and right docks respect the measured WordPress admin bar offset.
* Compact short side rails while retaining scrolling and readable controls.

## 0.9.31
* Labelled Move control in every dock and floating panel, with mouse/pointer drag targets and a click/keyboard position picker.
* Separate labelled Resize handle, category-coloured Back and accessible launcher symbol.
* Side rail scrolls as a whole when space is limited; retains five categories and existing saved settings.

## 0.9.30
* Combine the flat attached edge tab and Aa brand emblem with the high-contrast Back control, responsive label and accessible launcher name.
* Compact the side-rail brand on shorter screens and keep categories reachable by scrolling.

## 0.9.29
* Use one bevelled Display Tools launcher with an accessibility emblem in floating and all edge-recall positions; side tabs size to their text.
* Give the existing Back control a bright, high-contrast face and thick arrow without changing navigation.
* Preserve custom branding, dock positions, focus offsets and workspace sizing.

## 0.9.28
* Width-aware floating toolbar and wrapping launcher labels.
* Raised side-rail brand button opens the main menu; configured brand is retained.
* Labelled category-coloured Back control; side drawers have their own persistent Back corner using the same route history.

## 0.9.27
* Flexible workspace: drag the resize handle on expanded docked panels or the floating panel; arrow keys, Home and Layout reset offer keyboard alternatives. Sizes are stored separately by position and clamped to the viewport.
* Direct, labelled off switches for enabled reading line and reading mask, without reopening the tool catalogue. Reading aids remain suspended while the workspace is open.
* Classify clicks by their original event path before route changes remove their target, preserving normal outside-click and focus safety behavior.
* Persistent full-screen Exit and Hide row, independent of the active route and scrolling toolbar.
* Visual density previews and grouped position controls; existing preferences, routes and feature keys retained.
* Development test release; real WordPress, assistive technology and physical-device testing remain required.

## 0.9.26
* Panel isolation: theme and page styles for links, headings, text, fonts and colours no longer change the text colour or typography inside the Display Tools panel.
* WordPress admin bar: a top toolbar and its edge tab now sit below the admin bar (32px on desktop, 46px on narrow screens, measured when possible).
* Cleaner workspace: the old full-width toggle list now uses the same cards; "More controls" is no longer repeated in All tools; Read and Stop are one "Read aloud" card with side-by-side buttons.
* Neutral reading labels: "Dyslexia Friendly" and "Kids" are now "Reading Comfort" and "Visual Guide"; saved preferences are unchanged.
* Mobile header: at most two compact rows; one clear exit (the back arrow, or Exit full screen in full screen) and Hide stays for hiding the bar.

## 0.9.25
* Adaptive Workspace: five stable, needs-based categories; dedicated hearing and caption controls using existing media functions.
* Readable colour-coded toolbar and explanatory cards, separate Layout, All tools search and For me density options.
* Existing preference engine, navigation history, pin, edge recall, passport and legacy tool screens retained; one undoable reading quick fix.
* Explicit full-screen workspace with modal focus handling and visible Hide; responsive side drawer and short-screen fallback.
* Turkish strings added. This is a design test release, not a claim of WCAG conformance or tested compatibility with all WordPress themes.

## 0.9.24
* Removed the redundant toolbar Experience selector; existing Learning experiences, profiles and preferences are unchanged.
* Visible Undo, Pause, Resume and preference import feedback, with polite live announcements. Import errors remain until dismissed or another toolbar action.
* Persistent visible notice when the focus safety fallback hides the bar; the edge control and site focus remain available.
* Short action labels for wide horizontal docks and a visible pinned check mark.
* Overflow fade and focused-control scrolling for narrow horizontal tool rows. Turkish strings updated.

## 0.9.23
* Persistent inline toolbar: compact four-category navigation, separate toolbar settings and route history.
* Keep current view after hide/reopen; restore selected dock and open state on reload.
* Return to balloon now changes the saved position to Floating.
* Original detailed tools, dictionary and Pro Studio integrations remain available.
* Focus protection rechecks actual covered controls after scrolling.

## 0.9.22
* Fixed: a docked bar no longer closes when you click or select text on the page. It stays open until you choose Hide bar, close it or return to the balloon, and it remembers that choice on the next page.
* Back button appears only inside a tool view and returns to the main tools.
* Bar position is now a one-tap switch (top, bottom, left, right, floating) instead of a drop-down; Keep open and Hide bar sit next to it.
* Focus under the bar is scrolled into view instead of hiding the bar. Turkish strings added.

## 0.9.21
* Reserved-space dock, compact/expanded view, pin, edge recall and unpinned hide on leaving the panel.
* Restore only plugin-owned layout styles; scroll padding, bounded fixed/sticky adaptation and focus fallback.
* Side docks adapt to horizontal when the viewport is narrow or new horizontal overflow is detected. Theme compatibility varies; verify on your site. No universal WCAG conformance claim.
* Complete Turkish strings for the dock and passport.

## 0.9.19
* Adaptive Dock foundation: four dock positions, four needs groups, preference undo and site pause. Existing tools remain available. Experimental integration.

## 0.9.18
* Visitor-controlled reading line: opt-in, text-only by default, configurable colour and opacity; no automatic activation by profiles.
* Settings navigation with back, forward, dashboard, section/scroll memory and unsaved-change warning.

## 0.9.17
* Experience home with Kids, Adults and Easy Access layouts. All standard tools remain available; the Pro add-on can configure audiences.
* Dictionary collection filter and independent visitor presentation preference.

## 0.9.16
* Free English Basic dictionary (8 starter words) and a dedicated visitor tab. Language-specific speech uses the existing privacy policy.

## 0.9.15
* Added an isolated test storage namespace and named frontend callbacks for the authenticated Pro visitor lab. Existing live preferences and notes retain their original keys.

## 0.9.14
* Reader theme compatibility, direct mode launch, sidebar and visitor testing improvements.

## 0.9.13
* Register modular Pro feature IDs, add optional note export metadata extension. Free tools remain unchanged.

## 0.9.12
* New: a notes API for add-ons (window.DisplayTools.core.notes: list, add, update, remove, onChange). An add-on can show, search, edit and add the visitor's notes without a second copy of them. Notes stay in the visitor's browser, with the same limits, cleaning and tab merging as before; every call reports honestly when the browser could not store the change.
* New: "Study & Research Studio" is listed as a Pro feature (it is part of the separate Display Tools Pro add-on, not of this plugin). Study Mode, My notes, the Notepad (.txt) export and all accessibility tools stay free.
* Changed: Turkish translation updated.

## 0.9.11
* Fixed: when the browser could not store a note (storage blocked or full), adding a selection from an add-on still said it was added. The panel now reports the failure and add-ons are told the note was not saved.
* Fixed: a code comment and the Reading view notes in this readme said nothing is sent anywhere; online browser voices may process the spoken text unless "Only use voices on this device" is on. The wording is now accurate.

## 0.9.10
* New extension point for the Reading Studio of the separate Display Tools Pro add-on: a full-screen reading view can be registered and opened from the panel. The panel shows the "Reading view" button only on sites where the add-on provides it and is licensed.
* The reading view uses the same read-aloud rules as this plugin, including "only voices on this device". The plugin itself sends no text anywhere; online browser voices may process the spoken text unless that option is on.
* My notes: adding a selection now reports whether it was added, already there, or whether notes are full, so add-ons can tell the visitor.

## 0.9.9
* Fixed: the old single notes box from version 0.6.0 is now removed only after the new notes storage has really saved it. If saving fails, the old note stays where it is.
* Fixed: when another tab changed a note while you were typing in the notes list, your field could still show the old text and overwrite the change. Open fields now show the newer text in place, and the whole list is refreshed when you leave it. A note deleted in another tab comes back if you keep typing in it.
* Fixed: reading the saved notes no longer cuts the list off at 1,000 notes. Nothing is dropped silently.
* Fixed: when the site owner allows only voices on the visitor's device, the "no voice found" message no longer tells the visitor to switch that option off (they cannot). It says that the site only allows voices on their device.
* Fixed: the Image reader description in Settings said "nothing is sent anywhere". It now says that no AI is used and that online browser voices may process the spoken text.
* Fixed: the Smart Profiles and Appearance sections no longer say "planned, not available yet" about features that the installed Display Tools Pro has. They follow the real state: Pro not installed, installed without a licence, or active.
* New: "Try Pro" tab (only when Display Tools Pro is not installed). Try a website type, panel name, brand colour and white label on a picture of the panel. Nothing is saved and nothing reaches visitors.
* New: add-on hooks for Display Tools Pro: custom profiles (lbab_custom_profiles), a profile a page starts with (lbab_page_profile; it is not saved, so a visitor's own saved choices are never replaced) and sections without a Save button (lbab_admin_tabs_no_save). All values from add-ons are checked against fixed lists here.
* Changed: Settings > Display Tools: Pro tabs carry a "Pro" mark, the Save button uses the plugin colour and is hidden on sections with nothing to save.
* Changed: Turkish translation updated.

## 0.9.8
* Fixed: when two browser tabs added notes at the same moment near the 200-note limit, a note could disappear without a message. Merging tabs never drops a note any more. If the total passes the limit, you see a message and can still read, copy and delete notes; only adding new ones is blocked.
* Fixed: when the same note was edited in two tabs, one version could be lost. Both versions are now kept (the second as its own note) and you see a message.
* Fixed: a note deleted in one tab but edited in another is kept.
* Fixed: with "Only voices on the visitor's device", every piece of text sent to the speech engine is checked to carry a voice that lives on the device. If it cannot, reading stops with a message instead of using the browser's default voice.
* New: when reading aloud fails (blocked by the browser, a voice that cannot be reached, a speech error), a clear message is shown instead of silence.
* Changed: the message on the locked Word and Excel buttons now says what is true: the add-on is not installed, or it is installed but no licence is active, or the export could not load.
* New: Settings > Display Tools has a new look: header with plan and version, switches, choice cards, feature cards and a clearer License section. Colours in Appearance come with six readable choices.
* New: the panel name, logo and brand colour can be changed by an add-on (the filter lbab_brand). On its own this plugin always shows its default look.
* Changed: Turkish translation updated.

## 0.9.7
* New: two small extension points for add-ons. The panel can show a "Suggested for this site" group of up to four profiles at the top (the filter lbab_featured_profiles), and Settings > Display Tools can show extra sections before License (the filter lbab_admin_tabs). On its own this plugin suggests nothing and adds no section, and no profile is ever hidden.
* Changed: the readme and the Smart Profiles section now say plainly that Word and Excel export come from the separate Display Tools Pro add-on.

## 0.9.6
* Changed: the Free plugin no longer contains the Word (.docx) and Excel (.xlsx) export code. It now lives in a separate add-on, Display Tools Pro, which is not available yet. Without it, those two buttons stay locked and show a short explanation. Copy all and Notepad (.txt) are unchanged.
* New: a small extension point (window.DisplayTools.registerExport and the lbab_plan and lbab_pro_feature_enabled filters) lets the Pro add-on plug in. This plugin cannot switch Pro on by itself.
* Removed: the developer switch for unlocking Pro on local sites. Nothing in this plugin unlocks Pro features any more.
* Changed: Settings > Display Tools > License tells you whether the Pro add-on is not installed, installed without a licence, or active.

## 0.9.5
* Fixed: with larger text (Low Vision profile or text size 130% and up), a big heading in a narrow column could be cut in the middle of a word, for example "LittleBloo / m". A heading whose longest word does not fit is now made slightly smaller until the word fits. It is never made smaller than the size the site gave it, or below 70% of the size the visitor chose. Body text keeps the chosen size.
* Changed: the legacy theme layout file no longer allows mid-word breaks in the hero heading on screens wider than 520 px, and uses less side padding there when text is large.
* Changed: when the site owner has chosen "Only voices on the visitor's device", the visitor setting cannot be switched off from the page.

## 0.9.4
* New: Settings > Display Tools now has six sections: General, Smart Profiles, Tools, Privacy, Appearance and License. All earlier settings are kept.
* New: the License section lists which features are Free, which are Pro and which are only planned. This version has no licence system, so the plan is always Free and nothing can be activated.
* Changed: Word (.docx) and Excel (.xlsx) export of My notes are Pro features and are locked in the Free plan. Copy all and Notepad (.txt) stay free.
* New: My notes checks that the browser really saved the notes. If saving fails, a message stays on screen until saving works again and points to Copy all and the export buttons.
* New: pending note edits are saved when the visitor leaves the page, and changes made in another browser tab are merged instead of overwritten.
* Changed: a note's source link keeps only parameters that identify the page (such as ?p=12). Tracking codes, search terms and tokens are dropped, including from notes saved by earlier versions.
* Changed: privacy wording no longer promises more than the plugin can control. Online voices are described as voices that "may" send text to a speech service.

## 0.9.3
* New: Settings > Display Tools > "Read aloud voices". Choose "Only voices on the visitor's device" to stop online browser voices on your site, for example for schools or children's sites. Visitors then see a note instead of the voice switch.
* Fixed: "Reset to defaults" no longer turns off a visitor's "Only use voices on this device" choice. It is a privacy choice, not a display setting.
* Fixed: if the browser refuses a device voice, reading now stops with a message. It no longer falls back to the browser's default voice, which could be an online one.
* Fixed: reading the whole page no longer reads button labels or symbol-only text such as gallery arrows ("left pointing arrow").
* Fixed: the WordPress toolbar for logged-in editors no longer appears in the page navigator or in read aloud.

## 0.9.2
* Fixed: when a site opens its own image viewer (lightbox), the Display Tools button, panel and "About this image" card were covered and dimmed by it. They now stay on top.
* Fixed: status messages in My notes, such as "Note deleted.", no longer stay on screen after the action. They clear after a few seconds.

## 0.9.1
* Fixed: the Read aloud description said nothing is sent to a server. This plugin sends nothing, but "online" browser voices may send text to the browser maker's speech service. The description, readme and voice list now say so.
* New: "Only use voices on this device" hides online voices. If no local voice matches the page language, reading stops with a message.
* New: Smart Profiles are grouped into Reading & learning, Seeing, hearing & movement, and Focus & comfort.
* New: Study Mode (reading line, left alignment, click to read, sentence highlight) with a tip for saving selected text to My notes.
* Changed: changing a tool after choosing a profile keeps the profile name and shows it as "Customised" instead of dropping to "Custom settings".

## 0.9.0
* New: the panel has two views, Smart Profiles and Display Tools. Profiles come first; the individual tools sit under the second tab.
* New: nine Smart Profiles (Kids, Dyslexia Friendly, Reading Support, Low Vision, Motor Support, Focus, Colour Vision, Comfort, Hearing). They replace Easy Mode, Calm View and Keyboard Use; saved choices of those are carried over (Easy Mode to Kids, Calm View to Focus, Keyboard Use to Motor Support).
* New: a summary under the profiles lists exactly which tools are on. Selecting the active profile again switches it off.
* Note: no profile installs fonts, rewrites page text or simplifies menus. Colour Vision adds cues beyond colour (underlined links, stronger focus); pick a colour filter under Display Tools if you want one.

## 0.8.2
* Changed: the panel header shows "Nuvipello" above the title.

## 0.8.1
* Changed: the panel header no longer shows the site name above the title.

## 0.8.0
* New: the panel is grouped into Listen, See and read, Move and remember, and Panel. Sections start collapsed so the panel is shorter to scan.
* New: eight quick profiles: Standard, Low Vision, Reading Support, Comfort, Easy Mode, Hearing, Calm View and Keyboard Use. A profile only switches on existing settings, and you can still change each one afterwards.
* New: "Larger click targets" makes buttons, form fields and menu links at least 44 px.
* New: "Darken grey text" turns light-grey text on light backgrounds into near-black. Text on images or gradients may not be detected.
* New: when sound starts and sound alerts are on, the screen edge fades softly once. It never flashes and is skipped when the visitor prefers reduced motion.
* Note: profiles do not install new fonts, simplify menus or wording, or create captions. Captions are shown only when a video already provides them.

## 0.7.1
* Fixed: reading now stops at the end of the selected text. Before, it could continue past the selection, for example when the selection was lost or when click-to-read was on.
* New: "How far to read" setting (only what I pick, until paragraph end, until section end, to end of page) for both selected text and click-to-read. The default stops at the end of your selection or the clicked paragraph.
* New: Previous sentence and Next sentence buttons while reading, and the status says whether your selection or the whole page is being read.

## 0.7.0
* New: Image reader. Click an image to hear and see what the page says about it (description, caption, heading, nearby text). Images with no description say so, and a hint from the file name is shown only when the image has no alt attribute and is labelled as a guess.
* New: Images list in the page navigator, including linked images and ones without a description.

## 0.6.2
* Fixed: "Add selected text" did nothing when the selection was lost by clicking inside the panel. The last text you selected on the page is now remembered.
* New: My notes are now sticky notes (one per passage, editable, four colours, with the source page and a link back). Add with the button, the floating "Add to notes" button or Alt + Shift + N.
* New: save all notes as Word (.docx), Excel (.xlsx) or Notepad (.txt), or copy them. Notes from 0.6.0 are moved into a sticky note automatically.

## 0.6.1
* Plugin author name updated to Nuvipello.

## 0.6.0
* New: the sentence being read is highlighted (and the current word when supported) and kept in view.
* New: optional "click a paragraph to read from there".
* New: Page navigator with a filterable list of headings, links and areas.
* New: colour adjustments (soft colours, grayscale, dark invert, three colour-weakness mixes) as appearance preferences.
* New: Hearing and sound tools: visual sound alert, mute page sounds, stop media that starts on its own, captions where available. New Hearing profile.
* New: My notes box (saved only in the browser) with add selected text, copy and download.
* Turkish translation updated for all new text.

## 0.5.1
* Read aloud speed is now a bar from 0.5x to 2x (1.0x is normal), with a 1x reset button. Changing speed or voice while reading continues from the current sentence.
* New: voice picker (voices that match the page language, local voices first). Some online voices ignore the speed setting; the panel says so.
* New: a floating "Read selected text" button appears next to selected text.
* Fixed: the panel no longer closes when you click or select text on the page.
* Fixed: "There is no text to read" on pages with several article or main areas; the largest text area is now read, with fallbacks.

## 0.5.0
* Renamed to Display Tools. Standalone, theme-independent product; the legacy theme layout rules now load only with the matching theme, or when switched on in Settings.
* New: Read aloud with pause, stop and three speeds, using the browser's own speech synthesis.
* New: reading mask, text magnifier and left-aligned text.
* New: Low Vision and Keyboard Use profiles (High Visibility is now Low Vision, with larger text and a larger cursor).
* New: Alt + Shift + D keyboard shortcut to open or close the panel.
* New: collapsible panel sections; panel eyebrow shows the site name.
* New: optional accessibility statement link, shown at the bottom of the panel.
* Improved: Windows High Contrast (forced colours) support for panel controls.
* Packaging: the ZIP uses standard folder separators and no longer includes backup files.

## 0.4.6
* Moved Legacy theme-specific header and announcement layout rules to the theme so Access Bubble remains reusable on other WordPress themes.
* Kept text reflow for content cards, hero and footer, and preserved visitor preferences.

## 0.4.3
* Large-text mode uses a filled, soft-corner background for the legacy theme daily-moments section so expanded cards remain inside their section. Normal 100% page design is unchanged.

## 0.4.2
* Add legacy theme reflow adjustments for 110–200% text size, preserving the original appearance at 100%.
* Prevent text enlargement from leaving information cards in narrow fixed columns.
* Keep all accessibility profiles, bubble positions and stored visitor preferences.

## 0.4.0
* Added four preference presets and preserved the existing bubble location and panel colour when choosing a preset.
* Added optional calm presentation and non-interactive, pointer-following reading guide.
* Added contrast choices: black/white, yellow on black, cream/navy, or original.
* Maintained previous saved visitor settings and removed-site-translation approach.
* Development test build: test with your site, keyboard, screen readers and assistive technology before publishing.

## 0.3.2
* Stronger off-state switch contrast, clearer supporting copy and 44px info controls.
* Matching left/right panel docking, vertical position presets and improved small-screen scroll layout.
* Fixed Reset footer remains visible while the preference controls scroll.
* Clear explanation that Auto/Light/Dark applies only to the preferences panel.
* Distinct section icons and optional letter/word spacing, stronger focus outlines and hiding images.
* Removed automatic website translation in the preceding release. No API key is needed.

## 0.3.1
* Keep the labelled floating bubble visible, clickable and draggable while its preferences panel is open.
* Reposition the open panel beside the bubble on wide screens, or above/below it on narrow screens; follow the bubble while dragging.
* Remove the v0.3.0 website-language picker and DeepL integration to focus exclusively on reading and display accessibility.
* Automatically discard any saved DeepL API credentials/configuration from the former experimental release.
* Preserve existing display preferences, button colour, mobile settings and saved drag position.

## 0.2.1
* Separated toggle and help controls with 44px info targets and a larger gap to prevent accidental taps.
* Raised A-/A+ touch targets to 52px and improved the Close button hover affordance.
* The v0.2.1 prototype hid its bubble when the dialog opened; v0.3.1 reverses this based on usability feedback.
* Keep Reset and the short drag hint always visible in a fixed panel footer while only settings scroll.
* Added bundled Turkish language translations, selected automatically by the WordPress site language.
* Preserved existing browser preference and position keys from v0.2.0.

## 0.2.0
* Larger, clearly labelled desktop/mobile draggable bubble.
* Grouped Reading, Visual, Motion and Position sections with inline SVG icons.
* Live text-size preview and prominent percentage pill.
* Readable system font, increased line spacing, link highlighting, larger cursor and grayscale-media toggles.
* Auto/Light/Dark appearance for the preferences panel and expandable help descriptions.
* Preserves settings and position keys from 0.1.0.
* Keeps reduced-motion CSS scoped away from the floating control to avoid a positioning regression.

## 0.1.0
* Initial developer test build with a fixed draggable bubble.
* Text size, high contrast, underlined links and reduced motion.

* 0.4.2: Reflow CSS is no longer gated on a specific legacy theme directory name; explicitly handle program, day cards and footer grid layouts at 130–200%.

## 0.4.5
* Header container scales with text; automatic compact mode only when the desktop navigation cannot fit.
* Centered logo, keyboard disclosure menu, upper bar and contrast-button color improvements.

## 0.4.4
* Grow header padding, logo and controls with text; only switch to keyboard-accessible menu if available width cannot hold the links.

