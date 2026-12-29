=== Nuvipello Display Tools ===
Contributors: ugur44kaymaz
Tags: accessibility, reading, read aloud, font size, display preferences
Requires at least: 6.3
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 0.9.52
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Let visitors enlarge text, adjust contrast, listen to a page or a selected passage, and save reading notes in their browser.

== Description ==

Nuvipello Display Tools adds a movable **Display Tools** button to your WordPress site. Each visitor can change how they read a page without changing it for anyone else.

For example, a reader can select a paragraph, listen to it at a slower speed and save a sentence to **My notes**. Another reader can open **See** and use **Quick fix** to increase text size and line spacing together.

= Make text easier to follow =

* Enlarge text up to 200%, adjust letter and word spacing, or switch to a system font.
* Choose a contrast setting, such as cream and navy, or underline links.
* Follow a line of text with a reading guide, dim the surrounding page with a mask or magnify text under the pointer.

= Listen, navigate and take notes =

* Read a selection or the main page aloud. Choose a voice, set the speed from 0.5x to 2x and move between sentences.
* Jump to a heading or link, look up words in the English starter dictionary or explore an image's existing description.
* Copy saved passages or download your notes as a plain text file.

= Start with a profile =

Choose from ten **Smart Profiles**, including Reading Comfort, Study Mode and Low Vision. Preview a profile, apply it and adjust individual tools. Visitors can also reduce motion, strengthen keyboard focus and turn on visual alerts for media playback.

= For site owners =

Open **Settings > Display Tools** to choose the button's default side, control its visibility on small screens and link to your accessibility statement. Check the panel with your theme, especially near menus and cookie notices.

== Installation ==

1. Back up your site before installation.
2. Deactivate any pre-directory Display Tools copy before activating this build. In Plugins > Add New, install Nuvipello Display Tools, or use Upload Plugin with the Display Tools ZIP.
3. If the older LittleBloom Access Bubble plugin is active, deactivate it first. Shared settings are kept while that plugin remains installed.
4. Activate Display Tools and configure Settings > Display Tools. An optional Freemius connection can be skipped.
5. Visit the public site and check the button and panel with your theme, menus, cookie notice and mobile layout.

== Frequently Asked Questions ==

= Do I need an account or licence? =

No. All tools in this download work without an account, licence or trial. You can skip the Freemius connection during setup. A separate Pro add-on includes Reading Studio and export to Word and Excel.

= How do I open the panel with a keyboard? =

Press Alt + Shift + D to open or close the panel. With text selected, press Alt + Shift + N to save it to My notes.

= Can I move the button? =

Yes. Drag it with a mouse, pen or finger, or choose a position in the panel. The button stays in place as you scroll.

= How can I undo display changes without losing my notes? =

On desktop, open **Active tools** and choose **Turn off all display changes**. Your notes, privacy settings and panel layout stay in place.

= Why do voices and highlighting vary between devices? =

Read aloud uses the voices available in your browser and operating system. Sentence highlighting requires browser support for CSS Custom Highlight. Word highlighting also depends on the voice.

= Does Read aloud send text to an online service? =

An online voice may send text to its speech provider. Select **Only use voices on this device** to hide online voices. Site owners can also restrict voices under **Settings > Display Tools > Privacy**.

= Why are my notes missing on another device? =

Notes and preferences stay in the browser you used on this site. Clearing site data can erase them. To keep a copy, open **My notes** and choose **Notepad (.txt)**.

= Does Image reader describe a photo automatically? =

It uses existing alt text, captions and nearby text. It cannot generate a description from the picture itself.

= Can it add captions to videos? =

It can display existing caption tracks on supported videos. You need to supply the captions. Embedded players such as YouTube and Vimeo have their own controls.

= Does the plugin make my site accessible? =

Font and colour choices are personal preferences. These tools cannot correct colour vision or guarantee WCAG or ADA compliance. Check your content and theme with a keyboard, a screen reader, larger text and a small screen.

== Screenshots ==

1. Visitors open Display Tools to choose from five groups of controls — See, Read, Hear, Focus and Interact.
2. Smart Profiles group ten presets by what visitors want to do, from reading comfortably to reducing distractions.
3. The See panel lets visitors enlarge text and adjust spacing. Quick fix applies both changes in one step.
4. Read aloud offers playback controls, sentence navigation and a choice of where to stop reading.
5. Select a passage to read it aloud or save it to My notes.
6. My notes keeps saved passages in the visitor’s browser and lets visitors copy them or download a text file.
7. On a phone, visitors can adjust text size, spacing and contrast from the See panel.
8. Site owners can choose where the Display Tools button appears and link to their accessibility statement.

== Privacy and external services ==

= Visitor data =

Visitor preferences, panel position and My notes are stored in local browser storage on the site. The plugin does not upload these records to Nuvipello or Freemius. Browser storage can be cleared or blocked by the visitor; uninstalling the plugin does not erase browser storage.

Read aloud uses the browser's speech synthesis capability. Online voices may transmit the text to the browser or operating system speech provider. The site administrator or visitor can restrict voice selection to on-device voices through the privacy controls. Voice availability depends on the browser and device.

= Freemius =

The plugin bundles the Freemius WordPress SDK (version 2.13.5) for optional administrator account connection, usage insights and management of the separate Pro add-on. Free visitor tools do not require a Freemius account or paid subscription.

* During setup, administrators can choose whether to connect to Freemius or skip the optional connection. The opt-in screen describes the available permissions.
* When an administrator connects, Freemius can process account and site details, including name, email, site URL, environment and plugin version information, and installation or activation events. Optional plugin and theme information or usage insights depend on the permissions and account settings. A Pro trial or licence activation also involves licensing information.
* The SDK communicates with Freemius for connected account services, including licence status and periodic background synchronisation (via WordPress scheduled tasks). Account and connection controls are available under Settings > Display Tools. Free features remain available if the administrator skips the connection or a Pro entitlement expires.
* Freemius is not used to process visitors' reading selections, notes or display preferences. Pro downloads and updates are handled separately; the Free package is intended to receive updates from WordPress.org.

Service: https://freemius.com/
Terms: https://freemius.com/terms/
Privacy policy: https://freemius.com/privacy/
SDK source: https://github.com/Freemius/wordpress-sdk/tree/2.13.5
The SDK includes its own GPLv3 licence in vendor/freemius/LICENSE.txt.

== Source code ==

The human-readable, editable first-party source is included directly in this package: PHP in display-tools.php and includes/, JavaScript in assets/js/ (including widget.js, dictionary.js and admin.js), and stylesheets in assets/css/. These are the actual files loaded by WordPress. No compiling, bundling or minification step is required to modify or run the first-party plugin. Vocabulary data is supplied as JSON in assets/language-packs/. The bundled Freemius SDK has its own maintained source repository, linked in the Freemius section above.

== Changelog ==

= 0.9.52 =
* Use the approved nuvipello-display-tools directory and translation domain. Detect the installed Free path for Freemius and preserve settings when another Free copy is present.

= 0.9.51 =
* Removed the package check that ran during plugin installation and the check that stopped activation of the older LittleBloom Access Bubble plugin. Display Tools no longer intervenes when other plugins are installed, updated or activated.

= 0.9.50 =
* Restored shared Back and Forward navigation across toolbar sections, including mobile and layout settings. Back returns to the actual previous screen and restores its scroll position without undoing display preferences.

= 0.9.49 =
* All four built-in visitor experiences are available in Free, including Study Focus, and collection filtering works for the included starter dictionary.
* Removed the default developer attribution and the interactive Pro-only settings demo; separate add-on information remains in the admin only.
* Validated CSS colours at output, hardened settings values and inline JSON encoding.
* Improved source readability and documented source files; WordPress.org handles Free translations.

= 0.9.48 =
* First proposed public release based on 0.9.48-rc9.
* Includes legacy Access Bubble compatibility safeguards, Free and Pro separation, and uninstall compatibility with Display Tools Pro.
* Updates release metadata and documentation; no visitor feature changes from RC9.

Earlier release-candidate history is included in CHANGELOG.md.
