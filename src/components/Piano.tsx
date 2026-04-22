import React, { useState, useEffect, useRef } from 'react';
import * as Tone from 'tone';

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const ENHARMONIC_NAMES: Record<string, string> = {
  'C#': 'Db',
  'D#': 'Eb',
  'F#': 'Gb',
  'G#': 'Ab',
  'A#': 'Bb',
};

type ChordMode = 'Single' | 'Major' | 'Minor' | 'Aug' | 'Dim' | 'Sus2' | '7sus4' | 'Maj7' | 'Min7' | 'Dom7' | 'Dim7';
type ToneType = 'Moonlight' | 'Electric' | 'Vibrant' | 'Neon' | 'Custom';
type SynthKind = 'Synth' | 'FMSynth' | 'AMSynth';

const CHORD_MODES: Record<ChordMode, number[]> = {
  'Single': [0],
  'Major': [0, 4, 7],
  'Minor': [0, 3, 7],
  'Aug': [0, 4, 8],
  'Dim': [0, 3, 6],
  'Sus2': [0, 2, 7],
  '7sus4': [0, 5, 7, 10],
  'Maj7': [0, 4, 7, 11],
  'Min7': [0, 3, 7, 10],
  'Dom7': [0, 4, 7, 10],
  'Dim7': [0, 3, 6, 9],
};

const CHORD_DESCRIPTIONS: Record<ChordMode, string> = {
  'Single': 'Single Note (No Harmony)',
  'Major': 'Major Triad (1-3-5)',
  'Minor': 'Minor Triad (1-b3-5)',
  'Aug': 'Augmented Triad (1-4-8)',
  'Dim': 'Diminished Triad (1-b3-b5)',
  'Sus2': 'Suspended 2nd (1-2-5)',
  '7sus4': '7th Suspended 4th (1-4-5-b7)',
  'Maj7': 'Major 7th (1-3-5-7)',
  'Min7': 'Minor 7th (1-3-5-b7)',
  'Dom7': 'Dominant 7th (1-3-5-b7)',
  'Dim7': 'Diminished 7th (1-b3-b5-bb7)',
};

const SYNTH_CONSTRUCTORS: Record<SynthKind, any> = {
  Synth: Tone.Synth,
  FMSynth: Tone.FMSynth,
  AMSynth: Tone.AMSynth,
};

const TONE_PRESETS: Record<Exclude<ToneType, 'Custom'>, { synth: SynthKind, options: any }> = {
  Moonlight: {
    synth: 'Synth',
    options: { oscillator: { type: 'triangle' }, envelope: { attack: 0.05, release: 1 } }
  },
  Electric: {
    synth: 'FMSynth',
    options: { harmonicity: 3, modulationIndex: 10, envelope: { attack: 0.01, release: 0.5 } }
  },
  Vibrant: {
    synth: 'AMSynth',
    options: { harmonicity: 1.5, detune: 2, envelope: { attack: 0.1, release: 1.5 } }
  },
  Neon: {
    synth: 'Synth',
    options: { oscillator: { type: 'square' }, envelope: { attack: 0.02, release: 0.4 } }
  }
};

interface KeyProps {
  note: string;
  octave: number;
  isActive: boolean;
  isRoot: boolean;
  onPlay: (note: string, octave: number) => void;
  onStop: (note: string, octave: number) => void;
}

const Key: React.FC<KeyProps> = ({ note, octave, isActive, isRoot, onPlay, onStop }) => {
  const isBlack = note.includes('#');

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    onPlay(note, octave);
  };

  const handleMouseUp = () => {
    onStop(note, octave);
  };

  const handleMouseLeave = () => {
    onStop(note, octave);
  };

  return (
    <div
      className={`piano-key ${isBlack ? 'black' : 'white'} ${isActive ? 'active' : ''} ${isRoot ? 'root' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onTouchStart={(e) => {
        e.preventDefault();
        onPlay(note, octave);
      }}
      onTouchEnd={() => {
        onStop(note, octave);
      }}
    >
      <span className="key-label">
        {note}
        {isBlack && ENHARMONIC_NAMES[note] && (
          <>
            <span className="enharmonic-sep">/</span>
            <span className="enharmonic-name">{ENHARMONIC_NAMES[note]}</span>
          </>
        )}
      </span>
    </div>
  );
};

export const Piano: React.FC = () => {
  const synth = useRef<Tone.PolySynth | null>(null);
  const [baseOctave, setBaseOctave] = useState(3);
  const [selectedMode, setSelectedMode] = useState<ChordMode>('Single');
  const [selectedTone, setSelectedTone] = useState<ToneType>('Moonlight');
  const [activeNotes, setActiveNotes] = useState<Set<string>>(new Set());
  const [rootNote, setRootNote] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.8);

  // Synth Parameters State
  const [synthParams, setSynthParams] = useState<any>(TONE_PRESETS.Moonlight.options);
  const [customSynthKind, setCustomSynthKind] = useState<SynthKind>('Synth');

  useEffect(() => {
    // Release previous synth if it exists
    if (synth.current) {
      synth.current.releaseAll();
      synth.current.dispose();
    }

    let synthKind: SynthKind;
    let options: any;

    if (selectedTone === 'Custom') {
      synthKind = customSynthKind;
      options = synthParams;
    } else {
      const preset = TONE_PRESETS[selectedTone as Exclude<ToneType, 'Custom'>];
      synthKind = preset.synth;
      options = preset.options;
    }
    
    const Constructor = SYNTH_CONSTRUCTORS[synthKind];
    synth.current = new Tone.PolySynth(Constructor, options).toDestination();
    synth.current.volume.value = Tone.gainToDb(volume);

    return () => {
      synth.current?.dispose();
    };
  }, [selectedTone, selectedTone === 'Custom' ? customSynthKind : null]);

  // Sync parameters when tone changes
  useEffect(() => {
    if (selectedTone !== 'Custom') {
      setSynthParams(TONE_PRESETS[selectedTone as Exclude<ToneType, 'Custom'>].options);
    }
  }, [selectedTone]);
  
  // Sync volume
  useEffect(() => {
    if (synth.current) {
      synth.current.volume.value = Tone.gainToDb(volume);
    }
  }, [volume]);

  const updateParam = (path: string, value: number) => {
    setSynthParams((prev: any) => {
      const next = JSON.parse(JSON.stringify(prev));
      const keys = path.split('.');
      let current = next;
      for (let i = 0; i < keys.length - 1; i++) {
        const key = keys[i];
        if (!current[key]) current[key] = {};
        current = current[key];
      }
      current[keys[keys.length - 1]] = value;
      
      if (synth.current) {
        synth.current.set(next);
      }
      return next;
    });
  };

  const resetToMoonlight = () => {
    const moonlightOptions = TONE_PRESETS.Moonlight.options;
    setCustomSynthKind('Synth');
    setSynthParams(moonlightOptions);
  };

  const getChordNotes = (rootName: string, rootOctave: number, mode: ChordMode) => {
    const rootIndex = NOTES.indexOf(rootName);
    const intervals = CHORD_MODES[mode] || [0];
    
    return intervals.map(interval => {
      let noteIndex = rootIndex + interval;
      let noteOctave = rootOctave + Math.floor(noteIndex / 12);
      noteIndex = noteIndex % 12;
      return `${NOTES[noteIndex]}${noteOctave}`;
    });
  };

  const playHarmony = (note: string, octave: number) => {
    if (Tone.context.state !== 'running') {
      Tone.start();
    }
    
    const fullRoot = `${note}${octave}`;
    const chord = getChordNotes(note, octave, selectedMode);
    
    setRootNote(fullRoot);
    setActiveNotes(prev => {
      const next = new Set(prev);
      chord.forEach(n => next.add(n));
      return next;
    });

    try {
      synth.current?.triggerAttack(chord);
    } catch (e) {
      console.warn('Audio trigger failed:', e);
    }
  };

  const stopHarmony = (note: string, octave: number) => {
    const chord = getChordNotes(note, octave, selectedMode);
    
    setRootNote(null);
    setActiveNotes(prev => {
      const next = new Set(prev);
      chord.forEach(n => next.delete(n));
      return next;
    });

    try {
      synth.current?.triggerRelease(chord);
    } catch (e) {
      console.warn('Audio release failed:', e);
    }
  };

  const shiftOctave = (delta: number) => {
    setBaseOctave(prev => Math.max(0, Math.min(prev + delta, 6)));
  };

  const currentOctaves = [baseOctave, baseOctave + 1, baseOctave + 2];
  const allKeys = currentOctaves.flatMap(octave => 
    NOTES.map(note => ({ note, octave }))
  );

  return (
    <div className="piano-container">
      <div className="piano-header">
        <h1>Hue's Piano</h1>
        
        <div className="selector-group">
          <div className="selector-section">
            <span className="selector-label">Harmony Mode</span>
            <div className="mode-selector">
              {(Object.keys(CHORD_MODES) as ChordMode[]).map(mode => (
                <button
                  key={mode}
                  className={`mode-chip ${selectedMode === mode ? 'active' : ''}`}
                  onClick={() => setSelectedMode(mode)}
                  title={CHORD_DESCRIPTIONS[mode]}
                  data-tooltip={CHORD_DESCRIPTIONS[mode]}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="selector-section">
            <span className="selector-label">Sound Tone</span>
            <div className="tone-selector">
              {(['Moonlight', 'Electric', 'Vibrant', 'Neon', 'Custom'] as ToneType[]).map(tone => (
                <button
                  key={tone}
                  className={`tone-chip ${selectedTone === tone ? 'active' : ''}`}
                  onClick={() => setSelectedTone(tone)}
                >
                  {tone}
                </button>
              ))}
            </div>
          </div>
        </div>

        {selectedTone === 'Custom' && synthParams && (
          <div className="synth-editor animate-in">
            <div className="editor-header">
              <span className="editor-title">Custom Synth Settings</span>
              <button className="reset-btn" onClick={resetToMoonlight}>Reset to Moonlight</button>
            </div>
            
            <div className="editor-grid">
              <div className="control-item">
                <label>Attack: {synthParams.envelope?.attack ?? 0.05}s</label>
                <input 
                  type="range" min="0.01" max="2" step="0.01" 
                  value={synthParams.envelope?.attack ?? 0.05} 
                  onChange={(e) => updateParam('envelope.attack', parseFloat(e.target.value))} 
                />
              </div>
              <div className="control-item">
                <label>Release: {synthParams.envelope?.release ?? 1}s</label>
                <input 
                  type="range" min="0.1" max="5" step="0.1" 
                  value={synthParams.envelope?.release ?? 1} 
                  onChange={(e) => updateParam('envelope.release', parseFloat(e.target.value))} 
                />
              </div>
              
              {synthParams.harmonicity !== undefined && (
                <div className="control-item">
                  <label>Harmonicity: {synthParams.harmonicity}</label>
                  <input 
                    type="range" min="0.1" max="10" step="0.1" 
                    value={synthParams.harmonicity} 
                    onChange={(e) => updateParam('harmonicity', parseFloat(e.target.value))} 
                  />
                </div>
              )}
              {synthParams.modulationIndex !== undefined && (
                <div className="control-item">
                  <label>Mod Index: {synthParams.modulationIndex}</label>
                  <input 
                    type="range" min="0" max="50" step="1" 
                    value={synthParams.modulationIndex} 
                    onChange={(e) => updateParam('modulationIndex', parseFloat(e.target.value))} 
                  />
                </div>
              )}
              {synthParams.detune !== undefined && (
                <div className="control-item">
                  <label>Detune: {synthParams.detune}</label>
                  <input 
                    type="range" min="-1200" max="1200" step="10" 
                    value={synthParams.detune} 
                    onChange={(e) => updateParam('detune', parseFloat(e.target.value))} 
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <div className="octave-controls">
          <button 
            className="octave-btn" 
            onClick={() => shiftOctave(-1)}
            disabled={baseOctave <= 0}
            title="Shift Down"
          >
            -
          </button>
          <div className="octave-info">
            <span className="label">Octave Range</span>
            <span className="value">{baseOctave} — {baseOctave + 2}</span>
          </div>
          <button 
            className="octave-btn" 
            onClick={() => shiftOctave(1)}
            disabled={baseOctave >= 6}
            title="Shift Up"
          >
            +
          </button>

          <div className="volume-control">
            <div className="volume-info">
              <span className="label">Volume</span>
              <span className="value">{Math.round(volume * 100)}%</span>
            </div>
            <input 
              type="range" 
              min="0" 
              max="1" 
              step="0.01" 
              value={volume} 
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="volume-slider"
            />
          </div>
        </div>
      </div>

      <div className="piano-keyboard">
        {allKeys.map(({ note, octave }) => {
          const fullNote = `${note}${octave}`;
          return (
            <Key 
              key={fullNote} 
              note={note} 
              octave={octave} 
              isActive={activeNotes.has(fullNote)}
              isRoot={rootNote === fullNote}
              onPlay={playHarmony} 
              onStop={stopHarmony} 
            />
          );
        })}
      </div>
      <p className="instruction-text">Customize your sound and play with multi-note harmonies.</p>
    </div>
  );
};
