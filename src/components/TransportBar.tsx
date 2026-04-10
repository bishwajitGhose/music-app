/**
 * TransportBar — play / pause / stop buttons + recording toggle + session timer.
 */

import React from 'react';
import type { TransportState, RecordingState } from '../types';

interface TransportBarProps {
  state: TransportState;
  elapsed: number;
  recording: RecordingState;
  phase: number;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onRecord: () => void;
}

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const TransportBar: React.FC<TransportBarProps> = ({
  state,
  elapsed,
  recording,
  phase,
  onPlay,
  onPause,
  onStop,
  onRecord,
}) => {
  const isPlaying = state === 'playing';
  const isPaused = state === 'paused';
  const isStopped = state === 'stopped';

  return (
    <div className="transport">
      {/* Play / Pause */}
      <button
        type="button"
        className={`transport-btn primary ${isPlaying ? 'active' : ''}`}
        onClick={isPlaying ? onPause : onPlay}
        title={isPlaying ? 'Pause' : 'Play'}
      >
        {isPlaying ? '⏸' : isPaused ? '▶ Resume' : '▶ Play'}
      </button>

      {/* Stop */}
      <button
        type="button"
        className="transport-btn"
        onClick={onStop}
        disabled={isStopped}
        title="Stop"
      >
        ■ Stop
      </button>

      {/* Record */}
      <button
        type="button"
        className={`transport-btn record-btn ${recording === 'recording' ? 'active' : ''}`}
        onClick={onRecord}
        disabled={isStopped}
        title={recording === 'recording' ? 'Stop recording & save' : 'Record session'}
      >
        {recording === 'recording' ? '● Stop Rec' : recording === 'saving' ? 'Saving…' : '● Rec'}
      </button>

      {/* Timer & phase */}
      <div className="timer">
        <span className="timer-elapsed">{formatTime(elapsed)}</span>
        {!isStopped && (
          <div className="phase-bar">
            <div className="phase-fill" style={{ width: `${Math.round(phase * 100)}%` }} />
          </div>
        )}
      </div>
    </div>
  );
};

export default TransportBar;
