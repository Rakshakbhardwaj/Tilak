import {
  Home, ClipboardList, Music, Timer, CalendarDays, ListChecks, CloudSun,
  StickyNote, Layers, Smartphone, BarChart3, Cpu, SlidersHorizontal,
  Calculator, Camera, LayoutGrid, Bell, Puzzle, Clock, Ruler, Link as LinkIcon,
  MessageSquare, FileOutput, Activity, Terminal, CircleDollarSign,
} from "lucide-react";
import type { ToolId } from "../stores/notchStore";

export type ToolGroup = "ESSENTIALS" | "PRODUCTIVITY" | "INSIGHTS" | "MORE TOOLS";

export type Tool = {
  id: ToolId;
  label: string;
  desc: string;
  Icon: typeof Home;
  phase: number;
  group: ToolGroup;
};

export const GROUPS: ToolGroup[] = ["ESSENTIALS", "PRODUCTIVITY", "INSIGHTS", "MORE TOOLS"];

export const TOOLS: Tool[] = [
  // ESSENTIALS
  { id: "home", label: "Home", desc: "Now playing, your next event and quick stats", Icon: Home, phase: 2, group: "ESSENTIALS" },
  { id: "system", label: "System", desc: "CPU, memory, disk and battery", Icon: Cpu, phase: 5, group: "ESSENTIALS" },
  { id: "timer", label: "Timers", desc: "Pomodoro, countdown, stopwatch and water", Icon: Timer, phase: 4, group: "ESSENTIALS" },
  { id: "weather", label: "Weather", desc: "Now, hourly and five-day forecast", Icon: CloudSun, phase: 7, group: "ESSENTIALS" },
  { id: "clock", label: "Clock", desc: "World clocks, digital or analog", Icon: Clock, phase: 7, group: "ESSENTIALS" },
  { id: "calendar", label: "Calendar", desc: "Agenda, festivals and reminders", Icon: CalendarDays, phase: 7, group: "ESSENTIALS" },
  // PRODUCTIVITY
  { id: "clipboard", label: "Clipboard", desc: "Everything you copied, searchable", Icon: ClipboardList, phase: 6, group: "PRODUCTIVITY" },
  { id: "notes", label: "Notes", desc: "Quick notes that stay with the notch", Icon: StickyNote, phase: 4, group: "PRODUCTIVITY" },
  { id: "shelf", label: "File Shelf", desc: "Park files and drag them anywhere", Icon: Layers, phase: 6, group: "PRODUCTIVITY" },
  { id: "transfer", label: "Tilak Drop", desc: "Share with your phone on your private network", Icon: Smartphone, phase: 8, group: "PRODUCTIVITY" },
  { id: "units", label: "Units", desc: "Length, weight, temperature and more", Icon: Ruler, phase: 10, group: "PRODUCTIVITY" },
  { id: "links", label: "Links", desc: "Bookmarks and quick web searches", Icon: LinkIcon, phase: 10, group: "PRODUCTIVITY" },
  { id: "message", label: "Message", desc: "Flash your own text on the notch", Icon: MessageSquare, phase: 10, group: "PRODUCTIVITY" },
  { id: "converter", label: "File Converter", desc: "Convert images and documents", Icon: FileOutput, phase: 10, group: "PRODUCTIVITY" },
  // INSIGHTS
  { id: "screentime", label: "Screen Time", desc: "Where your day went, app by app", Icon: BarChart3, phase: 5, group: "INSIGHTS" },
  { id: "analytics", label: "Analytics", desc: "Website visitors, pages and sources", Icon: Activity, phase: 12, group: "INSIGHTS" },
  { id: "aicoding", label: "AI Coding", desc: "Claude Code and Codex usage", Icon: Terminal, phase: 12, group: "INSIGHTS" },
  { id: "revenue", label: "Revenue", desc: "Sales and license revenue at a glance", Icon: CircleDollarSign, phase: 12, group: "INSIGHTS" },
  // MORE TOOLS
  { id: "music", label: "Music", desc: "Now playing and media controls", Icon: Music, phase: 7, group: "MORE TOOLS" },
  { id: "reminders", label: "Reminders", desc: "Tasks and due-time alerts", Icon: ListChecks, phase: 4, group: "MORE TOOLS" },
  { id: "quick", label: "Quick Settings", desc: "Volume, brightness, Wi-Fi and more", Icon: SlidersHorizontal, phase: 5, group: "MORE TOOLS" },
  { id: "calculator", label: "Calculator", desc: "Fast calculations", Icon: Calculator, phase: 4, group: "MORE TOOLS" },
  { id: "screenshot", label: "Screenshot", desc: "Capture screen, window or area", Icon: Camera, phase: 6, group: "MORE TOOLS" },
  { id: "launcher", label: "Apps", desc: "Launch your favorite apps", Icon: LayoutGrid, phase: 6, group: "MORE TOOLS" },
  { id: "notifications", label: "Notifications", desc: "Notification center", Icon: Bell, phase: 9, group: "MORE TOOLS" },
  { id: "widgets", label: "Widgets", desc: "Your own custom widgets", Icon: Puzzle, phase: 9, group: "MORE TOOLS" },
];

// The 18 core tools, in the default dock order
export const DEFAULT_DOCK: ToolId[] = [
  "home", "system", "timer", "weather", "calendar", "clipboard", "notes", "shelf", "transfer",
  "screentime", "music", "reminders", "quick", "calculator", "screenshot", "launcher",
  "notifications", "widgets",
];

export function dockTools(dock: ToolId[]): Tool[] {
  return dock
    .map((id) => TOOLS.find((t) => t.id === id))
    .filter((t): t is Tool => !!t);
}