import { useState } from 'react';
import { ControlScheme, Settings } from '../game/types';
import { X } from 'lucide-react';

interface SettingsPanelProps {
  settings: Settings;
  onChange: (next: Settings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsPanel({
  settings,
  onChange,
  onResetProgress,
  onClose,
}: SettingsPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const schemes: { id: ControlScheme; label: string }[] = [
    { id: 'AUTO', label: 'Auto' },
    { id: 'KEYBOARD', label: 'Keyboard' },
    { id: 'TOUCH', label: 'Touch' },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 kw-scrim">
      <div className="kw-panel kw-animate-in flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-[#FBF6EC]/12 px-5 py-4 sm:px-7">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FBF6EC]">
            Settings
          </h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FBF6EC]/20 text-[#FBF6EC]/85 hover:border-[#FFD166] hover:text-[#FFD166] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="kw-scroll flex-1 space-y-6 p-5 sm:p-7">
          {/* Audio sliders */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#FBF6EC]">Audio</h3>

            <label className="flex items-center justify-between gap-4 text-sm text-[#FBF6EC]/85">
              <span>Mute all audio</span>
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => onChange({ ...settings, muted: e.target.checked })}
                className="h-4 w-4 accent-[#E8B954] cursor-pointer"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <div className="flex justify-between text-[#FBF6EC]/80">
                <span>Sound effects</span>
                <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
                className="w-full accent-[#E8B954] cursor-pointer"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <div className="flex justify-between text-[#FBF6EC]/80">
                <span>Wind ambience</span>
                <span className="font-mono-num">{Math.round(settings.windVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.windVolume}
                onChange={(e) => onChange({ ...settings, windVolume: Number(e.target.value) })}
                className="w-full accent-[#E8B954] cursor-pointer"
              />
            </label>
          </div>

          <hr className="border-[#FBF6EC]/12" />

          {/* Accessibility & Controls */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#FBF6EC]">Comfort & Controls</h3>

            <label className="flex items-center justify-between gap-4 text-sm text-[#FBF6EC]/85">
              <span>Reduced motion</span>
              <input
                type="checkbox"
                checked={settings.reducedMotion}
                onChange={(e) => onChange({ ...settings, reducedMotion: e.target.checked })}
                className="h-4 w-4 accent-[#E8B954] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm text-[#FBF6EC]/85">
              <span>High-contrast outlines</span>
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(e) => onChange({ ...settings, highContrast: e.target.checked })}
                className="h-4 w-4 accent-[#E8B954] cursor-pointer"
              />
            </label>

            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-[#FBF6EC]/85">On-screen buttons</span>
              <div className="inline-flex items-center gap-1 rounded-lg bg-[#FBF6EC]/[0.06] p-1">
                {schemes.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => onChange({ ...settings, controlScheme: s.id })}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      settings.controlScheme === s.id
                        ? 'bg-[#E8B954] text-[#111C2B]'
                        : 'text-[#FBF6EC]/72 hover:text-[#FBF6EC]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <hr className="border-[#FBF6EC]/12" />

          {/* Save Management */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#FBF6EC]">Saved progress</p>
              <p className="text-xs text-[#FBF6EC]/60">Stored locally on this device.</p>
            </div>
            {confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#DF4B3E] text-xs font-semibold text-[#FBF6EC] cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-lg border border-[#FBF6EC]/25 text-xs text-[#FBF6EC]/85 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className="px-3.5 py-1.5 rounded-lg border border-[#DF4B3E]/55 text-xs font-medium text-[#FF9B8C] hover:bg-[#DF4B3E]/15 transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
