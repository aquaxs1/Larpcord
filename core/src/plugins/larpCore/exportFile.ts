/*
 * Larpcord, a standalone Discord client for local cosmetic larping
 * Copyright (c) 2026 Larpcord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { saveFile } from "@utils/web";
import { Alerts } from "@webpack/common";

import { errorText, formatLarpNumber, LarpError, t } from "./i18n";
import { MAX_PRESET_FILE_BYTES, MAX_SONG_BYTES, safeMusicUrl } from "./mediaLimits";
import { logger } from "./store";
import { LARP_EXPORT_VERSION, LarpExportFile, LarpPreset } from "./types";

/*
 * Export von Presets als *.larp.json.
 *
 * Bilder liegen schon als data:-URL im Preset, Musik nicht: Songs liegen als Datei im
 * Datenordner und werden nur auf Wunsch eingebettet. Weil eingebettete Dateien die Datei
 * schnell sehr groß machen, gibt es vor dem Speichern eine Größenwarnung.
 */

/** Ab dieser Größe wird vor dem Speichern gewarnt */
const WARN_BYTES = 4_000_000;
// i18n-keys: core.export.embedFailed, core.export.errorTooLarge (LarpError)

function megabytes(bytes: number) {
    return formatLarpNumber(bytes / 1_000_000, { maximumFractionDigits: 1 });
}

/** Song-Datei aus dem Datenordner als data:-URL holen (nur Desktop) */
async function embedSong(id: string): Promise<string> {
    try {
        const url = IS_VESKTOP && VesktopNative?.larpcord?.music?.url?.(id);
        if (!url) throw new Error("Missing music URL");
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Music response: ${response.status}`);
        const blob = await response.blob();
        if (blob.size > MAX_SONG_BYTES) throw new Error("Oversized song");
        const data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        });
        if (!safeMusicUrl(data)) throw new Error("Invalid music data URL");
        return data;
    } catch (e) {
        logger.warn("Song konnte nicht eingebettet werden", e);
        throw new LarpError("core.export.embedFailed");
    }
}

/** Kopie der Presets, in der Datei-Songs als data:-URL stecken */
async function withEmbeddedFiles(presets: LarpPreset[]): Promise<LarpPreset[]> {
    const out: LarpPreset[] = [];
    let musicBytes = 0;
    for (const preset of presets) {
        const source = preset.profile.music?.source;
        if (source?.kind !== "file" || !source.id) {
            out.push(preset);
            continue;
        }
        const data = await embedSong(source.id);
        musicBytes += data.length;
        if (musicBytes > MAX_PRESET_FILE_BYTES) throw new LarpError("core.export.errorTooLarge");
        out.push({ ...preset, profile: { ...preset.profile, music: { ...preset.profile.music!, source: { kind: "url", url: data, title: source.title }, sourceKind: "url" } } });
    }
    return out;
}

/** Gibt es in den Presets überhaupt eine Song-Datei zum Einbetten? */
export function hasSongFile(presets: LarpPreset[]) {
    return presets.some(p => p.profile.music?.source?.kind === "file" && !!p.profile.music.source.id);
}

/**
 * Presets speichern. `embed` bettet Song-Dateien ein. Ist die Datei größer als WARN_BYTES,
 * fragt Larpcord vorher nach.
 */
export async function exportPresets(presets: LarpPreset[], filename: string, embed = false) {
    let file: File;
    try {
        const prepared = embed ? await withEmbeddedFiles(presets) : presets;
        const data: LarpExportFile = {
            version: LARP_EXPORT_VERSION,
            presets: prepared.map(({ name, profile }) => ({ name, profile }))
        };
        const json = JSON.stringify(data, null, 2);
        file = new File([json], filename, { type: "application/json" });
        if (file.size > MAX_PRESET_FILE_BYTES) throw new LarpError("core.export.errorTooLarge");
    } catch (e) {
        logger.error("Preset-Export fehlgeschlagen", e);
        Alerts.show({ title: t("core.export.failed"), body: errorText(e), confirmText: t("common.cancel") });
        return;
    }

    if (file.size < WARN_BYTES) return saveFile(file);

    Alerts.show({
        title: t("core.export.sizeTitle"),
        body: t("core.export.sizeBody", { size: megabytes(file.size) }),
        confirmText: t("core.export.sizeConfirm"),
        cancelText: t("common.cancel"),
        onConfirm: () => saveFile(file)
    });
}
