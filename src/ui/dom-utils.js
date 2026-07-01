// ============================================================
//  ui/dom-utils.js - shared DOM lookup helper for the UI layer
//
//  Moved out of core/config.js: core/** must never touch document.*
//  directly. $ belongs here because every caller is either ui/**
//  itself or main.js.
// ============================================================

export const $ = id => document.getElementById(id);
