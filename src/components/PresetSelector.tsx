/**
 * PresetSelector — picks a named preset and applies it to engine params.
 */

import React from 'react';
import { PRESETS } from '../presets';

interface PresetSelectorProps {
  activeId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
}

const PresetSelector: React.FC<PresetSelectorProps> = ({
  activeId,
  onSelect,
  disabled,
}) => {
  return (
    <div className="presets">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          className={`preset-btn ${activeId === p.id ? 'active' : ''}`}
          disabled={disabled}
          onClick={() => onSelect(p.id)}
          title={p.description}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
};

export default PresetSelector;
