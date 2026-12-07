import { useState } from 'react';
import { useLab } from '../state/store';
import { NumberField } from './Fields';
import type { Config } from '../simulation/types';
export function SettingsPanel() {
  const s = useLab(),
    [config, setConfig] = useState({ ...s.config });
  const fields: Array<[keyof Config, string, number, number, number]> = [
    ['seed', 'Random seed', 0, 4294967295, 1],
    ['prepDuration', 'Preparation (s)', 0, 120, 1],
    ['matchDuration', 'Seeking duration (s)', 1, 600, 1],
    ['hiders', 'Hiders', 1, 4, 1],
    ['seekers', 'Seekers', 1, 4, 1],
    ['moveSpeed', 'Movement speed (m/s)', 0.5, 8, 0.1],
    ['tagDistance', 'Tag distance (m)', 0.85, 2.5, 0.05],
    ['visionRange', 'Vision range (m)', 2, 30, 0.5],
    ['fov', 'Field of view (°)', 30, 360, 5],
  ];
  return (
    <>
      <div className="panel-heading">
        <span>EXPERIMENT SETTINGS</span>
      </div>
      <p className="muted">Changes start a fresh round. The seeking timer excludes preparation.</p>
      {fields.map(([key, label, min, max, step]) => (
        <NumberField
          key={key}
          label={label}
          value={config[key]}
          min={min}
          max={max}
          step={step}
          onChange={(n) => setConfig({ ...config, [key]: step === 1 ? Math.round(n) : n })}
        />
      ))}
      <button className="primary wide" disabled={s.loading} onClick={() => s.reset(s.map, config)}>
        Apply settings & reset
      </button>
      <div className="section-label">RENDERING</div>
      <label className="field">
        <span>Visual quality</span>
        <select
          aria-label="Visual quality"
          value={s.quality}
          onChange={(e) => useLab.setState({ quality: e.target.value as 'high' | 'low' })}
        >
          <option value="high">High · soft shadows</option>
          <option value="low">Low · reduced resolution</option>
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.labels}
          onChange={(e) => useLab.setState({ labels: e.target.checked })}
        />{' '}
        Agent labels
      </label>
      <div className="note">
        Physics: 60 Hz · decisions: 10 Hz
        <br />
        The simulation slows under heavy load instead of skipping physics steps. Repeatability is
        tested in this runtime; cross-device determinism is not guaranteed.
      </div>
    </>
  );
}
