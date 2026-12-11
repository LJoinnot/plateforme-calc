// Point d'entrée du paquet Univer : expose window.UniverBundle pour le site (sans étape de build côté site).
import { createUniver, LocaleType, mergeLocales } from "@univerjs/presets";
import { UniverSheetsCorePreset } from "@univerjs/preset-sheets-core";
import frFR from "@univerjs/preset-sheets-core/locales/fr-FR";
import "@univerjs/preset-sheets-core/lib/index.css";

window.UniverBundle = { createUniver, LocaleType, mergeLocales, UniverSheetsCorePreset, frFR };
