/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { contextBridge, ipcRenderer, webFrame } from "electron/renderer";

import { IpcEvents } from "../shared/IpcEvents";
import { VesktopNative } from "./VesktopNative";

/**
 * Runs in Discord's JavaScript world (stringified, so it must not use anything from this module).
 * Resolves with the first uncaught error if Discord has rendered nothing 10 seconds after loading,
 * otherwise with undefined. Based on Vesktop's startup error detection.
 */
function watchDiscordStartup() {
    return new Promise<string | undefined>(resolve => {
        let startupError: string | undefined;

        function recordError(message: string, filename: string, error: unknown) {
            const detail = error instanceof Error ? error.message : message.replace(/^Uncaught Error: /, "");
            if (
                detail === "Sentry successfully disabled" ||
                detail === "ResizeObserver loop completed with undelivered notifications." ||
                detail === "ResizeObserver loop limit exceeded"
            ) {
                return;
            }

            const stack = error instanceof Error ? error.stack : undefined;
            if (!filename && !stack) return;

            startupError ??= stack ?? message;
        }

        function onError(event: ErrorEvent) {
            recordError(event.message, event.filename, event.error);
        }

        function onUnhandledRejection(event: PromiseRejectionEvent) {
            if (event.reason instanceof Error) recordError(event.reason.message, "", event.reason);
        }

        function onLoad() {
            window.setTimeout(() => {
                window.removeEventListener("error", onError);
                window.removeEventListener("unhandledrejection", onUnhandledRejection);

                const appMount = document.getElementById("app-mount");
                resolve(appMount?.childElementCount === 0 ? startupError : undefined);
            }, 10_000);
        }

        window.addEventListener("error", onError);
        window.addEventListener("unhandledrejection", onUnhandledRejection);

        if (document.readyState === "complete") onLoad();
        else window.addEventListener("load", onLoad, { once: true });
    });
}

function reportStartupError(error: unknown) {
    console.error("[Larpcord] Discord failed to start:", error);
    ipcRenderer.invoke(IpcEvents.RENDERER_STARTUP_ERROR, String(error)).catch(() => {});
}

contextBridge.exposeInMainWorld("VesktopNative", VesktopNative);

// Only Discord itself is checked: Electron also runs this preload on Chromium's error page while the
// navigation is retried, and in popouts. Registered before the core runs, so errors from both are seen.
if (location.protocol === "https:" && window.top === window) {
    webFrame
        .executeJavaScript(`(${watchDiscordStartup.toString()})()`)
        .then(error => {
            if (error) reportStartupError(error);
        })
        .catch(error => console.error("[Larpcord] Startup check failed:", error));
}

try {
    // While sandboxed, Electron "polyfills" these APIs as local variables.
    // We have to pass them as arguments as they are not global
    Function(
        "require",
        "Buffer",
        "process",
        "clearImmediate",
        "setImmediate",
        ipcRenderer.sendSync(IpcEvents.GET_VENCORD_PRELOAD_SCRIPT)
    )(require, Buffer, process, clearImmediate, setImmediate);

    webFrame
        .executeJavaScript(`${ipcRenderer.sendSync(IpcEvents.GET_VENCORD_RENDERER_SCRIPT)}\n;window.Vencord != null`)
        .then(hasCore => {
            if (!hasCore)
                reportStartupError(new Error("The Larpcord core did not initialize (window.Vencord is missing)"));
        })
        .catch(reportStartupError);
    webFrame.executeJavaScript(ipcRenderer.sendSync(IpcEvents.GET_VESKTOP_RENDERER_SCRIPT)).catch(reportStartupError);
} catch (error) {
    reportStartupError(error);
}
