export const HOME_WIDGETS = [
  { id: "screentime", label: "Screen Time" },
  { id: "system", label: "System" },
  { id: "weather", label: "Weather" },
  { id: "focus", label: "Focus" },
  { id: "clipboard", label: "Clipboard" },
  { id: "notes", label: "Notes" },
  { id: "clock", label: "Clock" },
  { id: "calendar", label: "Calendar" },
  { id: "nowplaying", label: "Now Playing" },
  { id: "links", label: "Links" },
  { id: "shelf", label: "File Shelf" },
  { id: "units", label: "Units" },
  { id: "converter", label: "File Converter" },
  { id: "message", label: "Message" },
  { id: "water", label: "Water" },
  { id: "stopwatch", label: "Stopwatch" },
  { id: "analytics", label: "Analytics" },
  { id: "revenue", label: "Revenue" },
  { id: "aicoding", label: "AI Coding" },
  { id: "custom", label: "Custom Widgets" },
] as const;

export type WidgetId = (typeof HOME_WIDGETS)[number]["id"];

export const MAX_HOME_WIDGETS = 6;

export const DEFAULT_HOME: WidgetId[] = [
  "screentime", "system", "weather", "focus", "clipboard", "notes",
];