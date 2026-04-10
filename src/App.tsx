/**
 * App — root React component for the Focus Music generator.
 *
 * Architecture notes:
 *  - The AudioEngine is instantiated once and kept in a ref so it survives
 *    React re-renders without re-creating the audio graph.
 *  - All engine interactions happen through the engine ref; React state is
 *    used only for UI feedback (transport state, elapsed time, etc.).
 *  - Parameter changes are debounced by the engine's own ramp-time logic.
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { AudioEngine } from './engine';
import { PRESETS, getPresetById } from './presets';
import { AudioRecorder } from './export/recorder';
import Controls from './components/Controls';
import PresetSelector from './components/PresetSelector';
import TransportBar from './components/TransportBar';
import type { EngineParams, TransportState, RecordingState, SessionState } from './types';

// ──────────────────────────────────────────────────────────────────────────────
// Default params (Deep Focus preset)
// ──────────────────────────────────────────────────────────────────────────────

function buildDefaultParams(): EngineParams {
  const preset = PRESETS[0];
  return {
    key: 'A',
    scale: 'dorian',
    bpm: 62,
    energy: 0.45,
    density: 0.3,
    variation: 0.3,
    brightness: 0.4,
    volume: 0.8,
    seed: 42,
    layers: { pad: true, texture: true, motif: false, sub: true, noise: true },
    ...preset.params,
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// App
// ──────────────────────────────────────────────────────────────────────────────

const App: React.FC = () => {
  const engineRef = useRef<AudioEngine | null>(null);
  const recorderRef = useRef<AudioRecorder>(new AudioRecorder());

  const [params, setParams] = useState<EngineParams>(buildDefaultParams);
  const [activePreset, setActivePreset] = useState<string>(PRESETS[0].id);
  const [session, setSession] = useState<SessionState>({
    transport: 'stopped',
    elapsed: 0,
    recording: 'idle',
    evolutionPhase: 0,
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Engine initialisation (lazy — on first user interaction)
  // ──────────────────────────────────────────────────────────────────────────

  const getEngine = useCallback((): AudioEngine => {
    if (!engineRef.current) {
      const engine = new AudioEngine();
      engine.onElapsedUpdate = (seconds) =>
        setSession((s) => ({ ...s, elapsed: seconds }));
      engine.onPhaseUpdate = (phase) =>
        setSession((s) => ({ ...s, evolutionPhase: phase }));
      engineRef.current = engine;
    }
    return engineRef.current;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // Transport
  // ──────────────────────────────────────────────────────────────────────────

  const handlePlay = useCallback(async () => {
    const engine = getEngine();
    if (!engine.isInitialized()) {
      await engine.init();
    }
    engine.applyParams(params);
    await engine.start();
    setSession((s) => ({ ...s, transport: 'playing' }));
  }, [getEngine, params]);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
    setSession((s) => ({ ...s, transport: 'paused' }));
  }, []);

  const handleStop = useCallback(() => {
    engineRef.current?.stop();
    setSession((s) => ({
      ...s,
      transport: 'stopped',
      elapsed: 0,
      evolutionPhase: 0,
    }));
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // Params
  // ──────────────────────────────────────────────────────────────────────────

  const handleParamChange = useCallback(
    (partial: Partial<EngineParams>) => {
      setParams((prev) => {
        const next = { ...prev, ...partial };
        // Apply immediately if engine is running
        if (engineRef.current?.isInitialized()) {
          engineRef.current.applyParams(next);
        }
        return next;
      });
      // Deselect preset when user tweaks manually
      setActivePreset('');
    },
    [],
  );

  const handlePresetSelect = useCallback(
    (id: string) => {
      const preset = getPresetById(id);
      if (!preset) return;
      const next: EngineParams = { ...params, ...preset.params };
      setParams(next);
      setActivePreset(id);
      if (engineRef.current?.isInitialized()) {
        engineRef.current.applyParams(next);
      }
    },
    [params],
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Recording
  // ──────────────────────────────────────────────────────────────────────────

  const handleRecord = useCallback(async () => {
    const rec = recorderRef.current;
    if (rec.isRecording()) {
      setSession((s) => ({ ...s, recording: 'saving' }));
      try {
        await rec.stop();
      } finally {
        setSession((s) => ({ ...s, recording: 'idle' }));
      }
    } else {
      rec.start();
      setSession((s) => ({ ...s, recording: 'recording' }));
    }
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // Render
  // ──────────────────────────────────────────────────────────────────────────

  const transportState: TransportState = session.transport;

  return (
    <div className="app">
      <header className="header">
        <h1 className="app-title">Focus Music</h1>
        <p className="app-subtitle">generative ambient &amp; focus sessions</p>
      </header>

      {/* Preset selection */}
      <section className="section">
        <div className="section-label">Preset</div>
        <PresetSelector
          activeId={activePreset}
          onSelect={handlePresetSelect}
          disabled={transportState === 'playing'}
        />
        {activePreset && (
          <p className="preset-description">
            {getPresetById(activePreset)?.description}
          </p>
        )}
      </section>

      {/* Transport */}
      <section className="section">
        <TransportBar
          state={transportState}
          elapsed={session.elapsed}
          recording={session.recording as RecordingState}
          phase={session.evolutionPhase}
          onPlay={handlePlay}
          onPause={handlePause}
          onStop={handleStop}
          onRecord={handleRecord}
        />
      </section>

      {/* Controls */}
      <section className="section">
        <Controls
          params={params}
          onChange={handleParamChange}
          disabled={false}
        />
      </section>

      <footer className="footer">
        <span>headphones recommended · sounds evolve over long sessions</span>
      </footer>
    </div>
  );
};

export default App;
