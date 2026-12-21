import type { ThemeId } from "../stores/settingsStore";

export const THEMES: Record<
  ThemeId,
  { name: string; desc: string; accent: string; panel: string; light: boolean }
> = {
  pure: { name: "Pure Black", desc: "Monochrome on true black", accent: "#ffffff", panel: "#000000", light: false },
  ember: { name: "Ember Dark", desc: "Black with an orange accent", accent: "#fb923c", panel: "#000000", light: false },
  vivid: { name: "Vivid", desc: "Black with a blue accent", accent: "#3b82f6", panel: "#000000", light: false },
  silver: { name: "Silver", desc: "Light panel; the notch stays black", accent: "#3b82f6", panel: "#e9e9ef", light: true },
};