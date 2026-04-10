/**
 * Controls — parameter sliders and key/scale selectors.
 * Minimal, functional layout. Each control directly maps to an EngineParam.
 */

import React from 'react';
import type { EngineParams, NoteName, ScaleName } from '../types';

const NOTE_NAMES: NoteName[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
];

const SCALE_OPTIONS: { value: ScaleName; label: string }[] = [
  { value: 'dorian', label: 'Dorian (focus)' },
  { value: 'naturalMinor', label: 'Natural Minor' },
  { value: 'major', label: 'Major' },
  { value: 'lydian', label: 'Lydian (dreamy)' },
  { value: 'mixolydian', label: 'Mixolydian' },
  { value: 'phrygian', label: 'Phrygian (dark)' },
  { value: 'minorPentatonic', label: 'Minor Pentatonic' },
  { value: 'majorPentatonic', label: 'Major Pentatonic' },
];

interface ControlsProps {
  params: EngineParams;
  onChange: (partial: Partial<EngineParams>) => void;
  disabled?: boolean;
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
  disabled,
  unit,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  unit?: string;
}) {
  return (
    <div className="control-row">
      <label className="control-label">
        {label}
        <span className="control-value">
          {unit === 'bpm' ? `${Math.round(value)} BPM` : Math.round(value * 100)}
          {unit && unit !== 'bpm' ? '%' : ''}
        </span>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="slider"
      />
    </div>
  );
}

function LayerToggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      className={`layer-btn ${checked ? 'active' : ''}`}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      type="button"
    >
      {label}
    </button>
  );
}

const Controls: React.FC<ControlsProps> = ({ params, onChange, disabled }) => {
  return (
    <div className="controls">
      {/* Key / Scale */}
      <div className="control-section">
        <div className="section-title">Harmony</div>
        <div className="control-row control-row--select">
          <label className="control-label">Key</label>
          <select
            className="select"
            value={params.key}
            disabled={disabled}
            onChange={(e) => onChange({ key: e.target.value as NoteName })}
          >
            {NOTE_NAMES.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div className="control-row control-row--select">
          <label className="control-label">Scale</label>
          <select
            className="select"
            value={params.scale}
            disabled={disabled}
            onChange={(e) => onChange({ scale: e.target.value as ScaleName })}
          >
            {SCALE_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <Slider
          label="Tempo"
          min={30}
          max={90}
          step={1}
          value={params.bpm}
          unit="bpm"
          disabled={disabled}
          onChange={(v) => onChange({ bpm: v })}
        />
      </div>

      {/* Music parameters */}
      <div className="control-section">
        <div className="section-title">Music</div>
        <Slider
          label="Energy"
          min={0}
          max={1}
          step={0.01}
          value={params.energy}
          disabled={disabled}
          onChange={(v) => onChange({ energy: v })}
        />
        <Slider
          label="Density"
          min={0}
          max={1}
          step={0.01}
          value={params.density}
          disabled={disabled}
          onChange={(v) => onChange({ density: v })}
        />
        <Slider
          label="Variation"
          min={0}
          max={1}
          step={0.01}
          value={params.variation}
          disabled={disabled}
          onChange={(v) => onChange({ variation: v })}
        />
        <Slider
          label="Brightness"
          min={0}
          max={1}
          step={0.01}
          value={params.brightness}
          disabled={disabled}
          onChange={(v) => onChange({ brightness: v })}
        />
      </div>

      {/* Mix */}
      <div className="control-section">
        <div className="section-title">Mix</div>
        <Slider
          label="Volume"
          min={0}
          max={1}
          step={0.01}
          value={params.volume}
          disabled={disabled}
          onChange={(v) => onChange({ volume: v })}
        />
      </div>

      {/* Layers */}
      <div className="control-section">
        <div className="section-title">Layers</div>
        <div className="layer-toggles">
          {(
            [
              ['pad', 'Pad'],
              ['texture', 'Texture'],
              ['motif', 'Motif'],
              ['sub', 'Sub'],
              ['noise', 'Noise'],
            ] as [keyof EngineParams['layers'], string][]
          ).map(([key, label]) => (
            <LayerToggle
              key={key}
              label={label}
              checked={params.layers[key]}
              disabled={disabled}
              onChange={(v) =>
                onChange({ layers: { ...params.layers, [key]: v } })
              }
            />
          ))}
        </div>
      </div>

      {/* Seed */}
      <div className="control-section">
        <div className="section-title">Session Seed</div>
        <div className="control-row">
          <input
            type="number"
            className="seed-input"
            value={params.seed}
            min={0}
            max={999999}
            disabled={disabled}
            onChange={(e) => onChange({ seed: Math.max(0, parseInt(e.target.value, 10) || 0) })}
          />
          <button
            className="seed-btn"
            disabled={disabled}
            onClick={() => onChange({ seed: Math.floor(Math.random() * 999999) })}
            type="button"
          >
            Random
          </button>
        </div>
      </div>
    </div>
  );
};

export default Controls;
