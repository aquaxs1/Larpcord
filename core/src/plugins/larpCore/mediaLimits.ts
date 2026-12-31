/*
 * Larpcord, a standalone Discord client for local cosmetic larping
 * Copyright (c) 2026 Larpcord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Keep the native picker, music URL validator and preset import/export in agreement.
export const MAX_SONG_BYTES = 20 * 1024 * 1024;
export const MAX_PRESET_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_URL = 2_000_000;

/** Never truncate base64: either preserve the complete song or reject invalid/oversized data. */
export function safeMusicUrl(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const url = value.trim();
    if (!url) return undefined;
    if (url.startsWith("data:audio/")) {
        const comma = url.indexOf(",");
        if (comma < 0 || !/^data:audio\/[\w.+-]+;base64$/.test(url.slice(0, comma))) return undefined;
        const payload = url.slice(comma + 1);
        if (!payload || payload.length % 4 !== 0 || payload.length > 4 * Math.ceil(MAX_SONG_BYTES / 3)) return undefined;
        const padding = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
        if (payload.length / 4 * 3 - padding > MAX_SONG_BYTES || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return undefined;
        return url;
    }
    if (url.length > MAX_URL) return undefined;
    try {
        return new URL(url).protocol === "https:" ? url : undefined;
    } catch {
        return undefined;
    }
}
