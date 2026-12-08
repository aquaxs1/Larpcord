# Changelog

All notable changes to Larpcord. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/). The sections here automatically become
the GitHub release text and the changelog in the in-app update notice (`scripts/release-notes.mjs`).

## [Unreleased]

## [0.4.6] – 2026-12-08

### Fixed
- **Confirmation dialogs.** Discord changed its confirmation dialog, and every dialog that asks "Are you sure?" in
  Larpcord and the bundled plugins crashed when it opened. They work again.

### Added
- **Error message instead of an empty window.** If Discord does not start in Larpcord (for example after a Discord
  update that Larpcord does not support yet), you now get a message with the actual error instead of a grey window.
  You can copy the error and restart from there. Please report the copied error on GitHub so it can be fixed quickly.

## [0.4.5] – 2026-11-10

### Added
- **Larpcord for Android and iOS.** Every release now also has `Larpcord.apk` and `Larpcord.ipa`: Discord's web app
  with all Larpcord plugins, loaded before Discord starts like on the desktop. Android installs directly, the iOS
  file is installed with AltStore, SideStore or Sideloadly. The website has download buttons for both.

### Fixed
- **Blank window on startup.** A Discord update switched to a new build format, and Larpcord only showed an empty
  grey or white window instead of Discord. Larpcord now understands the new format again. The same update had also
  broken a few smaller things, which are fixed too: the local server banner and server badge, the real name being
  passed to games/overlays, the small confirmation toasts, the update notice bar and the "open settings" buttons.

### Changed
- **Name style fonts are now part of Larpcord** (first shipped in 0.4.5-beta.1): the name font preview in the
  Larpcord Hub no longer loads fonts from Google Fonts, so it contacts no one.

## [0.4.5-beta.1] – 2026-10-17

### Changed
- **Name style fonts are now part of Larpcord.** The name font preview in the Larpcord Hub used to load fonts from Google Fonts,
  so Google saw your IP address. The 11 fonts (Bangers, BioRhyme, Cherry Bomb One, Chicle, Kalam, MuseoModerno,
  New Rocker, Orbitron, Pixelify Sans, Playpen Sans, Zilla Slab; SIL Open Font License) now ship with the app,
  and the preview contacts no one.

## [0.4.4] – 2026-10-05

### Fixed
- **Screen sharing (Go Live):** clicking "Share your screen" crashed Discord's UI
  (`Cannot read properties of null (reading 'Modal')`). A Discord update renamed the dialog component the screen
  share picker is built on; Larpcord now finds it the same way current Vencord does. This also fixes every other
  dialog that uses it.

## [0.4.3] – 2026-10-05

### Fixed
- The **"Own activities"** switch in Hub → Activity couldn't be turned off while no own activity was set.

### Added
- **Crash details:** when Discord's UI crashes ("Discord has crashed! Attempting to recover…"), the notice now shows
  the error, and clicking it copies the full details. They are also always written to the console (Ctrl+Shift+I).
  This helps tracking down the crash when starting a screen share – please send us the text if it happens to you.

## [0.4.2] – 2026-10-05

### Fixed
- **"Open my real profile"** in the hub didn't open anything: Larpcord now closes the settings first and then opens
  Discord's real profile (with a fallback if Discord changes the call).
- **Larp accounts** all showed the profile picture of the active account. Each account now shows its own picture
  (Nitro tab → animated avatar of that account), or your real Discord picture if it has none.

### Added
- **Screen sharing diagnostics:** if "Share your screen" fails, Larpcord now shows the reason in a notice and in the
  console (Ctrl+Shift+I) instead of failing silently.

## [0.4.1] – 2026-10-05

### Changed
- **Hub preview closer to the real profile:** verified check, owner crown and clan tag are the exact same elements as
  on your profile, connections use Discord's own platform icons and verified icon, and your larp roles of the server
  that is open right now show up as role pills.
- New button **"Open my real profile"** under the preview: opens Discord's actual profile with every larp setting
  applied, 1:1.

## [0.4.0] – 2026-10-04

### Added
- **Larp accounts (new):** several complete larp profiles with separate settings that you switch between like real
  accounts - right in Discord's account switcher, below your real accounts. Optional Discord-style loading screen
  when switching. Presets are shared by all larp accounts, and your real profile is one click away.
  Existing settings become your first larp account automatically. Nothing is sent to Discord.

### Fixed
- **Screen sharing (Go Live):** clicking "Share your screen" could do nothing while a larp activity was set: Discord's
  stream setup could pick up the larp activity as if it were a running game. Functional lookups now only see your
  real activities. Larp activities still show up everywhere they are displayed.

## [0.3.0] – 2026-09-27

### Added
- **Connections (new):** add made-up connected accounts (Steam, Spotify, GitHub, Twitch, Xbox and more) to your
  profile with any name, an optional account ID and a verified check. Optionally hide your real connections.
  Not linked to any real account, only visible on your PC.
- Clan tag, verified check and owner crown now sit right next to your name on your profile.
- The hub preview now also shows your activity and connections.
- **Website** in `site/` (static, deploy on Vercel with root `site`): new tools, a live “try it” preview,
  download, comparison with regular Discord and a privacy page.
- Releases additionally include `Larpcord-Setup.zip` (the setup .exe as a ZIP), which the website links to.

### Fixed
- Name style: changing the font, effect or colors now updates the hub preview right away, and Discord re-renders
  your name immediately.
- Activities didn't show up in the client after a Discord update changed the presence store; they now hook in
  independently of Discord's exact method signature.
- Profile music files could get lost after saving because their ID was sanitized incorrectly.

### Changed
- English is now the main language of the project: website, README, changelog, release notes and repository
  docs are in English. Other languages (currently German) remain selectable in the client.

## [0.2.0] – 2026-09-23

### Added
- **Multiple languages:** Larpcord speaks English and German and follows Discord's language setting – no restart needed.
  Additional languages only need a new JSON file in `core/src/plugins/larpCore/i18n/locales/`.
- **Auto-updater:** Larpcord checks for new versions on startup and every 4 hours, downloads them in the background and
  shows a Discord-style notice with the changelog (“Restart now” / “Later”). “Stable” and “Beta” channels,
  can be turned off in the hub under “Updates”.
- **Discord-style installer:** one-click per-user installation, dark color scheme, custom icons, followed by a
  splash screen and a short onboarding on first launch. When uninstalling, Larpcord asks whether presets and
  settings should be kept.
- **Activities (new):** make up your own activities – Playing, Listening, Watching, Streaming, Competing or a custom
  status, with images, party size, buttons and timestamps (with a progress bar for music). Plus an
  activity changer that locally renames, re-images or hides real detected activities.
  No presence updates are sent: others keep seeing your real activity.
- **Local roles (new):** your own roles per server with color, gradient and icon. They appear as role pills
  on your own profile, color your name in chat and the member list and put an icon next to your name.
  Templates for Owner, Admin, Moderator and VIP. They grant no permissions.
- **Restyle servers (new):** change a server's name, icon and banner locally (URL or file, GIFs allowed),
  including “Reset to original”. The server itself stays unchanged.
- **Profile music (new):** your own song on your own profile, as a file (mp3, ogg, wav, m4a, up to 20 MB) or as a URL.
  With volume, start time, loop, fade in/out, a mini player on the profile and a global mute switch.

### Changed
- Larpcord no longer loads anything from Vencord or Vesktop servers (donor badges, cloud sync and updater removed).
- New official logo everywhere: app icon, installer, tray, loading screen, hub and watermark.
- Export files now have `version: 2`. Older `*.larp.json` files (version 1) can still be imported.
- Exports can embed the song file; if that makes the file large, Larpcord asks first.

## [0.1.0] – 2026-09-19

### Added
- First version: standalone Discord client with the Larpcord Hub, badges, Nitro look, decorations, names, server badges,
  themes and a custom layout. Everything visible only locally.
