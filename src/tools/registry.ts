import type { ComponentType } from "react";
import type { ToolId } from "../stores/notchStore";
import NotesTool from "./notes/NotesTool";
import CalculatorTool from "./calculator/CalculatorTool";
import TimerTool from "./timer/TimerTool";
import RemindersTool from "./reminders/RemindersTool";
import MessageTool from "./message/MessageTool";
import ClipboardTool from "./clipboard/ClipboardTool";
import ScreenTimeTool from "./screentime/ScreenTimeTool";
import SystemTool from "./system/SystemTool";
import QuickSettingsTool from "./quick/QuickSettingsTool";
import ShelfTool from "./shelf/ShelfTool";
import ScreenshotTool from "./screenshot/ScreenshotTool";
import LauncherTool from "./launcher/LauncherTool";
import MusicTool from "./music/MusicTool";
import WeatherTool from "./weather/WeatherTool";
import CalendarTool from "./calendar/CalendarTool";
import ClockTool from "./clock/ClockTool";
import PhoneTool from "./phone/PhoneTool";
import NotificationsTool from "./notifications/NotificationsTool";
import WidgetsTool from "./widgets/WidgetsTool";


// A tool listed here is built. Everything else still shows "arrives in Phase N".
export const TOOL_VIEWS: Partial<Record<ToolId, ComponentType>> = {
  notes: NotesTool,
  calculator: CalculatorTool,
  timer: TimerTool,
  reminders: RemindersTool,
  message: MessageTool,
  clipboard: ClipboardTool,
  screentime: ScreenTimeTool,
  system: SystemTool,
  quick: QuickSettingsTool,
  shelf: ShelfTool,
  screenshot: ScreenshotTool,
  launcher: LauncherTool,
  music: MusicTool,
  weather: WeatherTool,
  calendar: CalendarTool,
  clock: ClockTool,
  transfer: PhoneTool,
  notifications: NotificationsTool,
  widgets: WidgetsTool,
};