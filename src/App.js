import React, { useState, useEffect, useRef } from 'react';

const PitchDetector = () => {
  const [isListening, setIsListening] = useState(false);
  const [currentNote, setCurrentNote] = useState(null);
  const [frequency, setFrequency] = useState(0);
  const [volume, setVolume] = useState(0);
  const [waveform, setWaveform] = useState([]);
  
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const microphoneRef = useRef(null);
  const animationFrameRef = useRef(null);

  const noteStrings = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  // Convert frequency to note name
  const frequencyToNote = (freq) => {
    if (freq < 20) return null;
    const noteNum = 12 * (Math.log(freq / 440) / Math.log(2));
    const noteIndex = Math.round(noteNum) + 69;
    const octave = Math.floor(noteIndex / 12) - 1;
    const noteName = noteStrings[noteIndex % 12];
    const cents = Math.floor((noteNum - Math.round(noteNum)) * 100);
    return { name: noteName, octave, cents, noteIndex };
  };

  // Autocorrelation pitch detection algorithm
  const autoCorrelate = (buffer, sampleRate) => {
    let SIZE = buffer.length;
    let rms = 0;

    for (let i = 0; i < SIZE; i++) {
      const val = buffer[i];
      rms += val * val;
    }
    rms = Math.sqrt(rms / SIZE);
    
    if (rms < 0.01) return -1;

    let r1 = 0, r2 = SIZE - 1, thres = 0.2;
    for (let i = 0; i < SIZE / 2; i++) {
      if (Math.abs(buffer[i]) < thres) { r1 = i; break; }
    }
    for (let i = 1; i < SIZE / 2; i++) {
      if (Math.abs(buffer[SIZE - i]) < thres) { r2 = SIZE - i; break; }
    }

    buffer = buffer.slice(r1, r2);
    SIZE = buffer.length;

    let c = new Array(SIZE).fill(0);
    for (let i = 0; i < SIZE; i++) {
      for (let j = 0; j < SIZE - i; j++) {
        c[i] = c[i] + buffer[j] * buffer[j + i];
      }
    }

    let d = 0;
    while (c[d] > c[d + 1]) d++;
    let maxval = -1, maxpos = -1;
    for (let i = d; i < SIZE; i++) {
      if (c[i] > maxval) {
        maxval = c[i];
        maxpos = i;
      }
    }
    let T0 = maxpos;

    let x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1];
    let a = (x1 + x3 - 2 * x2) / 2;
    let b = (x3 - x1) / 2;
    if (a) T0 = T0 - b / (2 * a);

    return sampleRate / T0;
  };

  const detectPitch = () => {
    if (!analyserRef.current) return;

    const bufferLength = analyserRef.current.fftSize;
    const buffer = new Float32Array(bufferLength);
    const waveformData = new Uint8Array(analyserRef.current.frequencyBinCount);
    
    analyserRef.current.getFloatTimeDomainData(buffer);
    analyserRef.current.getByteTimeDomainData(waveformData);

    // Calculate volume
    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      sum += buffer[i] * buffer[i];
    }
    const rms = Math.sqrt(sum / bufferLength);
    setVolume(Math.min(100, Math.floor(rms * 500)));

    // Update waveform for visualization
    setWaveform(Array.from(waveformData));

    // Detect pitch
    const freq = autoCorrelate(buffer, audioContextRef.current.sampleRate);
    
    if (freq > 0 && rms > 0.01) {
      setFrequency(Math.round(freq * 10) / 10);
      const note = frequencyToNote(freq);
      setCurrentNote(note);
    } else {
      setFrequency(0);
      setCurrentNote(null);
    }

    animationFrameRef.current = requestAnimationFrame(detectPitch);
  };

  const startListening = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      microphoneRef.current = audioContextRef.current.createMediaStreamSource(stream);
      
      analyserRef.current.fftSize = 2048;
      microphoneRef.current.connect(analyserRef.current);
      
      setIsListening(true);
      detectPitch();
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Could not access microphone. Please allow microphone permissions.');
    }
  };

  const stopListening = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (microphoneRef.current && microphoneRef.current.mediaStream) {
      microphoneRef.current.mediaStream.getTracks().forEach(track => track.stop());
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    setIsListening(false);
    setCurrentNote(null);
    setFrequency(0);
    setVolume(0);
  };

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  // Piano keyboard visualization
  const renderPianoKey = (noteIndex, isWhiteKey) => {
    const isActive = currentNote && currentNote.noteIndex === noteIndex;
    const baseClasses = isWhiteKey 
      ? 'w-12 h-32 border-2 border-gray-800 bg-white' 
      : 'w-8 h-20 border-2 border-gray-800 bg-gray-900 absolute';
    
    const activeClasses = isActive
      ? isWhiteKey 
        ? 'bg-blue-400 shadow-lg shadow-blue-500/50' 
        : 'bg-blue-600 shadow-lg shadow-blue-500/50'
      : '';

    return (
      <div 
        className={`${baseClasses} ${activeClasses} transition-all duration-100 rounded-b-md flex items-end justify-center pb-2`}
        style={!isWhiteKey ? { left: '-1rem', zIndex: 10 } : {}}
      >
        {isActive && isWhiteKey && (
          <span className="text-xs font-bold text-gray-800">{currentNote.name}{currentNote.octave}</span>
        )}
      </div>
    );
  };

  const renderPiano = () => {
    const octaves = [3, 4, 5];
    const whiteNotes = [0, 2, 4, 5, 7, 9, 11]; // C, D, E, F, G, A, B
    const blackNotes = [1, 3, 6, 8, 10]; // C#, D#, F#, G#, A#
    
    return (
      <div className="flex justify-center items-end my-8">
        {octaves.map(octave => (
          <div key={octave} className="flex relative">
            {whiteNotes.map((note, idx) => {
              const noteIndex = octave * 12 + note;
              return (
                <div key={noteIndex} className="relative">
                  {renderPianoKey(noteIndex, true)}
                  {idx < whiteNotes.length - 1 && blackNotes.includes(note + 1) && (
                    <div className="absolute left-full -translate-x-1/2" style={{ zIndex: 20 }}>
                      {renderPianoKey(noteIndex + 1, false)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  // Waveform visualization
  const renderWaveform = () => {
    if (waveform.length === 0) return null;
    
    const width = 800;
    const height = 150;
    const sliceWidth = width / waveform.length;
    
    let pathData = '';
    for (let i = 0; i < waveform.length; i++) {
      const v = waveform[i] / 128.0;
      const y = v * height / 2;
      const x = i * sliceWidth;
      
      if (i === 0) {
        pathData += `M ${x} ${y}`;
      } else {
        pathData += ` L ${x} ${y}`;
      }
    }
    
    return (
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="bg-gray-900 rounded-lg">
        <path d={pathData} stroke="#3b82f6" strokeWidth="2" fill="none" />
        <line x1="0" y1={height/2} x2={width} y2={height/2} stroke="#374151" strokeWidth="1" />
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 text-white p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-5xl font-bold text-center mb-2 bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
          Pitch Detector
        </h1>
        <p className="text-center text-gray-400 mb-8">Real-time musical note detection</p>

        {/* Control Button */}
        <div className="flex justify-center mb-8">
          <button
            onClick={isListening ? stopListening : startListening}
            className={`px-8 py-4 rounded-full font-bold text-lg transition-all transform hover:scale-105 ${
              isListening 
                ? 'bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/50' 
                : 'bg-blue-500 hover:bg-blue-600 shadow-lg shadow-blue-500/50'
            }`}
          >
            {isListening ? '🛑 Stop Listening' : '🎤 Start Listening'}
          </button>
        </div>

        {/* Note Display */}
        {isListening && (
          <>
            <div className="bg-gray-800 rounded-2xl p-8 mb-8 shadow-2xl">
              <div className="text-center">
                {currentNote ? (
                  <>
                    <div className="text-8xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
                      {currentNote.name}
                      <span className="text-5xl">{currentNote.octave}</span>
                    </div>
                    <div className="text-3xl text-gray-300 mb-2">
                      {frequency} Hz
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <div className="text-xl text-gray-400">
                        {currentNote.cents > 0 ? '+' : ''}{currentNote.cents} cents
                      </div>
                      <div className="w-48 h-2 bg-gray-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-red-500 via-green-500 to-red-500 transition-all"
                          style={{ 
                            width: '100%',
                            transform: `translateX(${currentNote.cents}%)`
                          }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-4xl text-gray-500">
                    Play a note...
                  </div>
                )}
              </div>

              {/* Volume Meter */}
              <div className="mt-6">
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-400 w-16">Volume</span>
                  <div className="flex-1 h-4 bg-gray-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-green-500 via-yellow-500 to-red-500 transition-all"
                      style={{ width: `${volume}%` }}
                    />
                  </div>
                  <span className="text-sm text-gray-400 w-12">{volume}%</span>
                </div>
              </div>
            </div>

            {/* Waveform */}
            <div className="mb-8">
              <h2 className="text-2xl font-bold mb-4 text-center">Waveform</h2>
              {renderWaveform()}
            </div>

            {/* Piano Keyboard */}
            <div className="bg-gray-800 rounded-2xl p-8 shadow-2xl overflow-x-auto">
              <h2 className="text-2xl font-bold mb-4 text-center">Piano</h2>
              {renderPiano()}
            </div>
          </>
        )}

        {!isListening && (
          <div className="text-center text-gray-400 mt-8">
            <p className="text-xl">Click "Start Listening" to begin detecting notes</p>
            <p className="mt-2">Make sure to allow microphone access when prompted</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PitchDetector;