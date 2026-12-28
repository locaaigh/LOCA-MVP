// SOLO server: settings de carruseles efectivos (default + override del admin).
import { getAppSettingRow } from "./app-settings";
import {
  CAROUSEL_SETTINGS_KEY,
  DEFAULT_CAROUSEL_SETTINGS,
  normalizeCarouselSettings,
  type CarouselSettings,
} from "@/lib/ai/carousel-settings";

export async function getCarouselSettings(force = false): Promise<CarouselSettings> {
  const row = await getAppSettingRow<unknown>(CAROUSEL_SETTINGS_KEY, force);
  return row ? normalizeCarouselSettings(row.value) : DEFAULT_CAROUSEL_SETTINGS;
}

export async function getCarouselSettingsRow(force = false) {
  const row = await getAppSettingRow<unknown>(CAROUSEL_SETTINGS_KEY, force);
  return {
    settings: row ? normalizeCarouselSettings(row.value) : DEFAULT_CAROUSEL_SETTINGS,
    overridden: !!row,
    updatedByEmail: row?.updatedByEmail ?? null,
    updatedAt: row?.updatedAt ?? null,
  };
}
