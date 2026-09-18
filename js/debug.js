"use strict";

export function enableFetchDebug() {
    const originalFetch = window.fetch;

    window.fetch = async (...args) => {
        console.group("FETCH DEBUG");

        console.log("Request URL:", args[0]);
        console.log("Request options:", args[1]);

        const response = await originalFetch(...args);

        console.log("HTTP status:", response.status);
        console.log("Status text:", response.statusText);
        console.log("OK:", response.ok);
        console.log(
            "Content-Type:",
            response.headers.get("Content-Type")
        );

        // response.body può essere letto una sola volta.
        // clone() ci permette di leggere una copia senza
        // interferire con il fetch originale.
        const debugResponse = response.clone();

        const text = await debugResponse.text();

        console.log("Raw response:", text);

        try {
            console.log("Parsed JSON:", JSON.parse(text));
        } catch {
            console.warn("Response is not valid JSON.");
        }

        console.groupEnd();

        return response;
    };
}