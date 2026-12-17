import {
  DEFAULT_UNIFIED_SETTINGS,
  type HandheldTalkRelease,
  type HandheldTextSize,
  type InterfaceMode,
} from "@t3tools/contracts/settings";
import { msg, T, useGT, useMessages, type Msg } from "gt-react";

import { supportsCompactText } from "../../handheld/handheldMode";
import { setFullscreen, toggleFullscreen } from "../../handheld/systemStatus";
import { Button } from "../ui/button";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Switch } from "../ui/switch";
import { SettingResetButton, SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

const LAYOUT_LABELS: Record<InterfaceMode, string | Msg> = {
  handheld: msg("Handheld"),
  desktop: msg({ context: "app layout for a computer" })`Desktop`,
};

const TEXT_SIZE_LABELS: Record<HandheldTextSize, string | Msg> = {
  large: msg({ context: "text size" })`Large`,
  compact: msg({ context: "text size" })`Compact`,
};

const TALK_RELEASE_LABELS: Record<HandheldTalkRelease, string | Msg> = {
  review: msg("Show the draft"),
  send: msg("Send right away"),
};

function ChoiceSelect<Value extends string>({
  label,
  labels,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  labels: Record<Value, string | Msg>;
  value: Value;
  disabled?: boolean;
  onChange: (value: Value) => void;
}) {
  const m = useMessages();
  const values = Object.keys(labels) as Value[];
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        const choice = values.find((candidate) => candidate === next);
        if (choice) onChange(choice);
      }}
    >
      <SelectTrigger size="sm" className="w-full sm:w-44" aria-label={label}>
        <SelectValue>{m(labels[value])}</SelectValue>
      </SelectTrigger>
      <SelectPopup align="end" alignItemWithTrigger={false}>
        {values.map((candidate) => (
          <SelectItem hideIndicator key={candidate} value={candidate}>
            {m(labels[candidate])}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}

export function HandheldSettingsSection() {
  const gt = useGT();
  const searchableSetting = useSearchableSetting();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const handheld = settings.interfaceMode === "handheld";
  const compactAvailable = supportsCompactText({
    width: window.innerWidth,
    devicePixelRatio: window.devicePixelRatio,
  });
  const defaults = DEFAULT_UNIFIED_SETTINGS;

  return (
    <SettingsSection id="handheld" title={gt`Handheld`}>
      <SettingsRow
        {...searchableSetting("interface-mode")}
        description={gt`Handheld fills the screen and works with a controller. Desktop has the thread sidebar.`}
        resetAction={
          settings.interfaceMode !== defaults.interfaceMode ? (
            <SettingResetButton
              ariaLabel={gt`Reset layout to default`}
              onClick={() => updateSettings({ interfaceMode: defaults.interfaceMode })}
            />
          ) : null
        }
        control={
          <ChoiceSelect
            label={gt`Layout`}
            labels={LAYOUT_LABELS}
            value={settings.interfaceMode}
            onChange={(interfaceMode) => {
              updateSettings({ interfaceMode });
              void setFullscreen(interfaceMode === "handheld");
            }}
          />
        }
      />
      <SettingsRow
        {...searchableSetting("handheld-text-size")}
        description={
          compactAvailable
            ? gt`Compact fits about a quarter more on screen. Press the right stick to switch.`
            : gt`Compact needs a 1080p screen.`
        }
        resetAction={
          settings.handheldTextSize !== defaults.handheldTextSize ? (
            <SettingResetButton
              ariaLabel={gt`Reset handheld text size to default`}
              onClick={() => updateSettings({ handheldTextSize: defaults.handheldTextSize })}
            />
          ) : null
        }
        control={
          <ChoiceSelect
            label={gt`Handheld text size`}
            labels={TEXT_SIZE_LABELS}
            value={compactAvailable ? settings.handheldTextSize : "large"}
            disabled={!handheld || !compactAvailable}
            onChange={(handheldTextSize) => updateSettings({ handheldTextSize })}
          />
        }
      />
      <SettingsRow
        {...searchableSetting("handheld-talk-release")}
        description={
          settings.handheldTalkRelease === "send"
            ? gt`Your words are sent as soon as you let go. Press B first to keep them as a draft instead.`
            : gt`Your words land in the composer. Press X to send them.`
        }
        resetAction={
          settings.handheldTalkRelease !== defaults.handheldTalkRelease ? (
            <SettingResetButton
              ariaLabel={gt`Reset what letting go of the talk trigger does`}
              onClick={() => updateSettings({ handheldTalkRelease: defaults.handheldTalkRelease })}
            />
          ) : null
        }
        control={
          <ChoiceSelect
            label={gt`When you let go of the talk trigger`}
            labels={TALK_RELEASE_LABELS}
            value={settings.handheldTalkRelease}
            disabled={!handheld}
            onChange={(handheldTalkRelease) => updateSettings({ handheldTalkRelease })}
          />
        }
      />
      <SettingsRow
        {...searchableSetting("handheld-color-buttons")}
        description={gt`Show A, B, X and Y in green, red, blue and yellow.`}
        resetAction={
          settings.handheldColorButtons !== defaults.handheldColorButtons ? (
            <SettingResetButton
              ariaLabel={gt`Reset colored buttons to default`}
              onClick={() =>
                updateSettings({ handheldColorButtons: defaults.handheldColorButtons })
              }
            />
          ) : null
        }
        control={
          <Switch
            checked={settings.handheldColorButtons}
            disabled={!handheld}
            onCheckedChange={(checked) => updateSettings({ handheldColorButtons: checked })}
            aria-label={gt`Colored buttons`}
          />
        }
      />
      <SettingsRow
        {...searchableSetting("handheld-fullscreen")}
        description={gt`Press the left stick to switch at any time.`}
        control={
          <Button size="sm" variant="outline" onClick={() => void toggleFullscreen()}>
            <T context="verb, turns full screen on or off">Switch full screen</T>
          </Button>
        }
      />
    </SettingsSection>
  );
}
