/*
 * Larpcord, a standalone Discord client for local cosmetic larping
 * Copyright (c) 2026 Larpcord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { setImmediate as nextTurn } from "node:timers/promises";

// Run the actual TypeScript modules with their Electron/Vencord dependencies stubbed.
// This keeps the regression tests dependency-free and avoids starting/login to Discord.
function load(relative, stubs, exports) {
    const source = readFileSync(new URL(`../${relative}`, import.meta.url), "utf8")
        .replace(/^import(?:\s+type)?\s+[^;]+;\s*$/gm, "")
        .replace(/^export\s+(?=(?:const|function|async function|class)\b)/gm, "");
    const js = stripTypeScriptTypes(source, { mode: "transform" });
    return runInNewContext(`${js}\n;({ ${exports.join(", ")} })`, { URL, ...stubs });
}
const media = load("core/src/plugins/larpCore/mediaLimits.ts", {}, ["safeMusicUrl", "MAX_SONG_BYTES", "MAX_PRESET_FILE_BYTES", "MAX_URL"]);
const defaults = () => ({ badges: { builtin: [], custom: [] }, nitro: { enabled: false }, profile: {}, extras: { verifiedCheck: false, ownerCrown: false }, names: { overrideNicknames: true }, servers: {}, watermark: false });
const logger = { error() {}, info() {}, warn() {}, log() {} };
const validation = load("core/src/plugins/larpCore/validate.ts", {
    ...media, OFFICIAL_BADGE_IDS: [], createDefaultProfile: defaults, LarpError: Error, LARP_EXPORT_VERSION: 2
}, ["parseExportFile", "sanitizeMusic"]);
const makeData = n => `data:audio/wav;base64,${Buffer.alloc(n).toString("base64")}`;

test("embedded audio at the native picker limit survives export/import without truncation", async () => {
    const data = makeData(media.MAX_SONG_BYTES);
    let saved;
    class MockFileReader {
        readAsDataURL(blob) { this.result = data; this.onload(); }
    }
    const exporter = load("core/src/plugins/larpCore/exportFile.ts", {
        ...media, IS_VESKTOP: true, VesktopNative: { larpcord: { music: { url: () => "mock://local" } } },
        fetch: async () => ({ ok: true, blob: async () => ({ size: media.MAX_SONG_BYTES }) }),
        FileReader: MockFileReader, File, LARP_EXPORT_VERSION: 2, LarpError: Error, logger,
        t: s => s, errorText: e => e.message, formatLarpNumber: String,
        Alerts: { show: options => options.onConfirm() }, saveFile: file => saved = file
    }, ["exportPresets"]);
    await exporter.exportPresets([{ name: "Fixture", profile: { ...defaults(), music: { source: { kind: "file", id: "local-test", title: "Synthetic" } } } }], "fixture.larp.json", true);
    assert.ok(saved.size > 20_000_000 && saved.size <= media.MAX_PRESET_FILE_BYTES);
    const parsed = validation.parseExportFile(await saved.text());
    assert.equal(parsed.presets[0].profile.music.source.url, data);
    assert.equal(parsed.presets[0].profile.music.source.title, "Synthetic");
    assert.equal(media.safeMusicUrl(makeData(media.MAX_SONG_BYTES + 1)), undefined);
    assert.equal(media.safeMusicUrl("data:audio/wav;base64,AAAAA"), undefined);
});

test("missing local music never silently exports a broken file reference", async () => {
    let alerts = [], saved = false;
    const exporter = load("core/src/plugins/larpCore/exportFile.ts", {
        ...media, IS_VESKTOP: true, VesktopNative: { larpcord: { music: { url: () => "mock://missing" } } },
        fetch: async () => ({ ok: false, status: 404 }), File, LARP_EXPORT_VERSION: 2,
        LarpError: Error, logger, t: s => s, errorText: e => e.message, formatLarpNumber: String,
        Alerts: { show: options => alerts.push(options) }, saveFile: () => saved = true
    }, ["exportPresets"]);
    await exporter.exportPresets([{ name: "Fixture", profile: { ...defaults(), music: { source: { kind: "file", id: "missing" } } } }], "fixture.larp.json", true);
    assert.equal(saved, false);
    assert.equal(alerts[0].body, "core.export.embedFailed");
});

test("URL mode and playback settings survive sanitizing before a source is chosen", () => {
    const draft = validation.sanitizeMusic({ sourceKind: "url", enabled: false, volume: 12 });
    assert.equal(draft.sourceKind, "url");
    assert.equal(draft.source, undefined);
    assert.equal(draft.enabled, false);
    assert.equal(draft.volume, 12);
    const complete = validation.sanitizeMusic({ ...draft, source: { kind: "url", url: "https://example.invalid/audio.wav" } });
    assert.equal(complete.source.url, "https://example.invalid/audio.wav");
    assert.equal(complete.sourceKind, "url");
});

test("releasing the preview twice cannot stop an independently acquired player", async () => {
    class AudioFixture {
        paused = true; readyState = 1; currentTime = 0;
        play() { this.paused = false; return Promise.resolve(); }
        pause() { this.paused = true; }
        addEventListener() {}
    }
    const player = load("core/src/plugins/larpMusic/audio.ts", {
        LarpStore: { get: () => ({ music: { enabled: true, source: { kind: "url", url: "https://example.invalid/synthetic.wav" }, volume: 50, fade: 0, loop: true, start: 0 } }) },
        Audio: AudioFixture, logger, clearInterval, setInterval
    }, ["acquire", "isPlaying"]);
    const releaseProfile = player.acquire();
    const releasePreview = player.acquire();
    releasePreview();
    releasePreview();
    assert.equal(player.isPlaying(), true);
    releaseProfile();
    assert.equal(player.isPlaying(), false);
    await Promise.resolve();
});

function updaterFixture(initialChannel = "beta", autoUpdate = true) {
    const updater = new EventEmitter();
    const ipc = {};
    let checks = 0, installs = 0;
    updater.checkForUpdates = async () => { checks++; updater.emit("checking-for-update"); };
    updater.quitAndInstall = () => { installs++; };
    const Settings = { store: { larpUpdater: { channel: initialChannel, autoUpdate } } };
    const IpcEvents = new Proxy({}, { get: (_, key) => key });
    load("desktop/src/main/updater.ts", {
        app: { isPackaged: true, getVersion: () => "0.4.6" }, BrowserWindow: { getAllWindows: () => [] },
        autoUpdater: updater, IpcEvents, PORTABLE: false, AppEvents: new EventEmitter(), Settings,
        handle: (name, fn) => ipc[name] = (...args) => fn(null, ...args),
        process: { env: {}, platform: "win32" }, console: logger,
        clearInterval() {}, setInterval() {}, setTimeout() {}, setImmediate
    }, ["checkForUpdates"]);
    return { updater, ipc, checks: () => checks, installs: () => installs, status: () => ipc.LARP_UPDATER_GET_STATUS() };
}

test("switching to stable mid-download revokes beta installation and rechecks stable", async () => {
    const { updater, ipc, checks, installs, status } = updaterFixture();
    await ipc.LARP_UPDATER_CHECK();
    updater.emit("update-available", { version: "0.5.0-beta.1" });
    ipc.LARP_UPDATER_SET_OPTIONS({ channel: "stable" });
    assert.equal(updater.autoInstallOnAppQuit, false);
    updater.emit("update-downloaded", { version: "0.5.0-beta.1" });
    assert.notEqual(status().state, "downloaded");
    assert.equal(ipc.LARP_UPDATER_INSTALL(), false);
    await nextTurn();
    assert.equal(checks(), 2);
    assert.equal(installs(), 0);
    assert.equal(updater.allowPrerelease, false);
    updater.emit("update-available", { version: "0.5.0" });
    updater.emit("update-downloaded", { version: "0.5.0" });
    assert.equal(status().state, "downloaded");
    assert.equal(updater.autoInstallOnAppQuit, true);
    assert.equal(ipc.LARP_UPDATER_INSTALL(), true);
    await nextTurn();
    assert.equal(installs(), 1);
});

test("channel switch also revokes a downloaded beta and a queued manual install", async () => {
    const { updater, ipc, installs, status } = updaterFixture("beta", false);
    updater.emit("update-available", { version: "0.5.0-beta.1" });
    updater.emit("update-downloaded", { version: "0.5.0-beta.1" });
    assert.equal(ipc.LARP_UPDATER_INSTALL(), true);
    ipc.LARP_UPDATER_SET_OPTIONS({ channel: "stable" });
    await nextTurn();
    assert.equal(status().state, "idle");
    assert.equal(updater.autoInstallOnAppQuit, false);
    assert.equal(installs(), 0);
});
