// Point d'entrée du paquet Univer : expose window.UniverBundle pour le site (sans étape de build côté site).
import { createUniver, LocaleType, mergeLocales } from "@univerjs/presets";
import { UniverSheetsCorePreset } from "@univerjs/preset-sheets-core";
import frFR from "@univerjs/preset-sheets-core/locales/fr-FR";
import { UniverSheetsConditionalFormattingPreset } from "@univerjs/preset-sheets-conditional-formatting";
import cfFR from "@univerjs/preset-sheets-conditional-formatting/locales/fr-FR";
// Service des descriptions de fonctions : la couche française (js/app/tableur.js) y remplace
// les fonctions anglaises par le catalogue français (suggestions et bulle d'aide).
import { IDescriptionService } from "@univerjs/engine-formula";
import "@univerjs/preset-sheets-core/lib/index.css";
import "@univerjs/preset-sheets-conditional-formatting/lib/index.css";

window.UniverBundle = { createUniver, LocaleType, mergeLocales, UniverSheetsCorePreset, frFR, UniverSheetsConditionalFormattingPreset, cfFR, IDescriptionService };
