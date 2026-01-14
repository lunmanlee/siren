"use client";

import type { AudioProcessingSettings } from "@/types/audio";

interface SilenceControlsProps {
  settings: AudioProcessingSettings;
  onChange: (settings: AudioProcessingSettings) => void;
  disabled?: boolean;
}

const TARGET_GAP_OPTIONS = [
  { value: 0.25, label: "0.25s" },
  { value: 0.5, label: "0.5s" },
  { value: 1, label: "1s" },
  { value: 1.5, label: "1.5s" },
  { value: 2, label: "2s" },
];

export function SilenceControls({ settings, onChange, disabled }: SilenceControlsProps) {
  return (
    <div className="bg-surface rounded-lg p-4 space-y-5">
      <h3 className="text-sm font-medium text-foreground">Processing Settings</h3>

      {/* Target Gap Duration */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm text-muted">Target Gap Duration</label>
          <span className="text-sm font-mono text-accent">{settings.targetGapDuration}s</span>
        </div>
        <div className="flex gap-2">
          {TARGET_GAP_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => onChange({ ...settings, targetGapDuration: opt.value })}
              disabled={disabled}
              className={`
                px-3 py-1.5 text-sm rounded-md transition-colors
                ${settings.targetGapDuration === opt.value
                  ? "bg-accent text-white"
                  : "bg-surface-hover text-muted hover:text-foreground"
                }
                disabled:opacity-50 disabled:cursor-not-allowed
              `}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">Long silences will be shortened to this duration</p>
      </div>

      {/* Silence Threshold */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm text-muted">Silence Threshold</label>
          <span className="text-sm font-mono text-accent">{settings.silenceThreshold} dB</span>
        </div>
        <input
          type="range"
          min="-60"
          max="-20"
          step="1"
          value={settings.silenceThreshold}
          onChange={(e) => onChange({ ...settings, silenceThreshold: parseInt(e.target.value) })}
          disabled={disabled}
          className="w-full accent-accent"
        />
        <p className="text-xs text-muted">
          Lower = more sensitive (detects quieter sounds as silence)
        </p>
      </div>

      {/* Minimum Silence Duration */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm text-muted">Min Silence to Detect</label>
          <span className="text-sm font-mono text-accent">{settings.minSilenceDuration}s</span>
        </div>
        <input
          type="range"
          min="0.3"
          max="3"
          step="0.1"
          value={settings.minSilenceDuration}
          onChange={(e) => onChange({ ...settings, minSilenceDuration: parseFloat(e.target.value) })}
          disabled={disabled}
          className="w-full accent-accent"
        />
        <p className="text-xs text-muted">
          Only silences longer than this will be detected
        </p>
      </div>
    </div>
  );
}
