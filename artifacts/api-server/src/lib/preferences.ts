import { UpdateSettingsBody } from "@workspace/api-zod";

export const defaultPreferences = {
  name: "",
  defaultTone: "Professional",
  summaryLength: "balanced",
  prioritySensitivity: "balanced",
  batchLimit: 10,
  automaticProcessing: false,
  theme: "light",
  model: "gpt-5.4-mini",
} as const;

export function preferences(raw: Record<string, unknown>, name = "") {
  return UpdateSettingsBody.parse({ ...defaultPreferences, name, ...raw });
}
