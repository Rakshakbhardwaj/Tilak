import { emit } from "@tauri-apps/api/event";
import { useSettings } from "../stores/settingsStore";
import { Page, Section, Row, Seg, Toggle, Btn } from "./ui";

export default function LivePage() {
  const s = useSettings();

  return (
    <Page title="Live Activities" subtitle="Which events may expand the notch">
      <Section title="Music">
        <Row title="Now playing" desc="Music from your player">
          <Toggle on={s.liveMusic} onChange={(v) => s.set("liveMusic", v)} />
        </Row>
        <Row title="Show browser media in notch" desc="Includes videos and ads reported by your browser">
          <Toggle on={s.liveBrowserMedia} onChange={(v) => s.set("liveBrowserMedia", v)} />
        </Row>
        <Row title="Music color" desc="Beat color for now playing">
          <div className="flex items-center gap-2 text-xs text-white/60">
            Custom
            <input
              type="color" value={s.musicColor}
              onChange={(e) => s.set("musicColor", e.target.value)}
              className="h-6 w-9 cursor-pointer rounded bg-transparent"
            />
          </div>
        </Row>
      </Section>

      <Section title="Charging">
        <Row title="Battery charging" desc="Plugged in, unplugged and fully charged">
          <Toggle on={s.liveCharging} onChange={(v) => s.set("liveCharging", v)} />
        </Row>
        <Row title="Volume" desc="When you change the volume">
          <Toggle on={s.liveVolume} onChange={(v) => s.set("liveVolume", v)} />
        </Row>
      </Section>

      <Section title="Copied">
        <Row title="Clipboard copied" desc="A short confirmation when you copy something">
          <Toggle on={s.liveCopied} onChange={(v) => s.set("liveCopied", v)} />
        </Row>
        <Row title="Hide copied text" desc={'Show "Text" or "Image" instead of what you copied'}>
          <Toggle on={s.hideCopiedText} onChange={(v) => s.set("hideCopiedText", v)} />
        </Row>
      </Section>

      <Section title="Reminders">
        <Row
          title="Running timers"
          desc="Show a running Pomodoro, countdown or stopwatch on the closed notch; click it to open Timers"
        >
          <Toggle on={s.liveRunningTimers} onChange={(v) => s.set("liveRunningTimers", v)} />
        </Row>
        <Row title="Timers" desc="Pomodoro, countdown and water reminders when they finish">
          <Toggle on={s.liveTimers} onChange={(v) => s.set("liveTimers", v)} />
        </Row>
        <Row title="Calendar alerts" desc="Upcoming events and reminders that are due">
          <Toggle on={s.liveCalendar} onChange={(v) => s.set("liveCalendar", v)} />
        </Row>
        <Row title="Reminders" desc="Where upcoming reminders appear">
          <Seg
            value={s.reminderWhere}
            onChange={(v) => s.set("reminderWhere", v)}
            options={[
              { v: "notch", label: "Notch only" },
              { v: "both", label: "Notch + Windows" },
            ]}
          />
        </Row>
      </Section>

      <Section title="Timing">
        <Row title="Event duration" desc="How long an event stays before the notch settles">
          <div className="flex items-center gap-3">
            <Btn onClick={() => emit("notch-event", "Preview event")}>Preview</Btn>
            <Seg
              value={s.eventDuration}
              onChange={(v) => s.set("eventDuration", v)}
              options={[
                { v: 2, label: "2 s" },
                { v: 3, label: "3 s" },
                { v: 5, label: "5 s" },
              ]}
            />
          </div>
        </Row>
        <Row title="Auto-close delay" desc="How long the open notch waits after your mouse leaves">
          <Seg
            value={s.closeDelay}
            onChange={(v) => s.set("closeDelay", v)}
            options={[
              { v: 1000, label: "1 s" },
              { v: 1500, label: "1.5 s" },
              { v: 2000, label: "2 s" },
            ]}
          />
        </Row>
      </Section>
    </Page>
  );
}