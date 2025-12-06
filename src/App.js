import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import SerialCommunication from './utils/serialCommunication';
import { autoCorrelate, frequencyToNote } from './utils/pitchDetection';

const App = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [redValue, setRedValue] = useState(0);
  const [greenValue, setGreenValue] = useState(0);
  const [blueValue, setBlueValue] = useState(0);
  const [status, setStatus] = useState('Not connected');
  const [micMode, setMicMode] = useState(false);
  const [currentNote, setCurrentNote] = useState(null);
  const [frequency, setFrequency] = useState(0);
  const [volume, setVolume] = useState(0);

  const serialRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const micStreamRef = useRef(null);
  const animationFrameRef = useRef(null);

  // Initialize serial communication on mount
  useEffect(() => {
    serialRef.current = new SerialCommunication();
    serialRef.current.setStatusCallback((newStatus) => {
      setStatus(newStatus);
    });
    return () => {
      if (serialRef.current) {
        serialRef.current.disconnect();
      }
    };
  }, []);

  // Function to connect to serial port
  const connectSerial = async () => {
    const success = await serialRef.current.connect();
    if (success) {
      setIsConnected(true);
    }
  };

  // Function to disconnect from serial port
  const disconnectSerial = async () => {
    await serialRef.current.disconnect();
    setIsConnected(false);
    // Also stop microphone if active
    if (micMode) {
      toggleMicrophone();
    }
  };

  // Function to send RGB values to ESP32
  const sendRGBValues = async (r, g, b) => {
    if (serialRef.current && isConnected) {
      await serialRef.current.sendRGBValues(r, g, b);
    }
  };

  // Function to send hex color to ESP32
  const sendHexColor = async (hexColor) => {
    if (serialRef.current && isConnected) {
      await serialRef.current.sendHexColor(hexColor);
    }
  };

  // Function to start/stop microphone
  const toggleMicrophone = async () => {
    if (!micMode) {
      // Start microphone
      try {
        console.log('🎤 Requesting microphone access...');
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          }
        });
        console.log('✅ Microphone access granted!', stream);
        console.log('Audio tracks:', stream.getAudioTracks());

        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        audioContextRef.current = audioContext;
        console.log('🔊 Audio context created, sample rate:', audioContext.sampleRate);

        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.8;
        analyserRef.current = analyser;
        console.log('📊 Analyser created, FFT size:', analyser.fftSize);

        const microphone = audioContext.createMediaStreamSource(stream);
        micStreamRef.current = microphone;
        microphone.connect(analyser);
        console.log('🔌 Microphone connected to analyser');

        setMicMode(true);
        setStatus('Microphone active - listening for pitch');
        console.log('🎵 Starting pitch detection...');
        detectPitch();
      } catch (error) {
        console.error('❌ Error accessing microphone:', error);
        setStatus('Microphone access denied: ' + error.message);
      }
    } else {
      // Stop microphone
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (micStreamRef.current && micStreamRef.current.mediaStream) {
        micStreamRef.current.mediaStream.getTracks().forEach(track => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      setMicMode(false);
      setCurrentNote(null);
      setFrequency(0);
      setVolume(0);
      setStatus(isConnected ? 'Connected to ESP32' : 'Not connected');
    }
  };

  // Helper function to convert hex to RGB
  const hexToRgb = (hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  };

  // Helper function to interpolate between two colors
  const interpolateColor = (color1, color2, factor) => {
    const rgb1 = hexToRgb(color1);
    const rgb2 = hexToRgb(color2);

    const r = Math.round(rgb1.r + (rgb2.r - rgb1.r) * factor);
    const g = Math.round(rgb1.g + (rgb2.g - rgb1.g) * factor);
    const b = Math.round(rgb1.b + (rgb2.b - rgb1.b) * factor);

    return { r, g, b };
  };

  // Function to detect pitch from microphone
  const detectPitch = () => {
    if (!analyserRef.current) {
      console.log('detectPitch called but analyser is not available');
      return;
    }

    const bufferLength = analyserRef.current.fftSize;
    const buffer = new Float32Array(bufferLength);
    analyserRef.current.getFloatTimeDomainData(buffer);

    // Calculate RMS volume
    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      sum += buffer[i] * buffer[i];
    }
    const rms = Math.sqrt(sum / bufferLength);
    const volumePercent = Math.min(100, Math.floor(rms * 500));
    setVolume(volumePercent);

    // Log volume continuously (throttled)
    if (Math.random() < 0.1) { // Log roughly every 10 frames
      console.log(`🎤 RMS: ${rms.toFixed(4)}, Volume: ${volumePercent}%, Buffer has data: ${buffer.some(v => v !== 0)}`);
    }

    const sampleRate = audioContextRef.current.sampleRate;
    const detectedFreq = autoCorrelate(buffer, sampleRate);

    // Log what autocorrelate returned
    if (detectedFreq !== -1) {
      console.log(`📊 AutoCorrelate returned: ${detectedFreq.toFixed(2)} Hz, RMS: ${rms.toFixed(4)}`);
    }

    // Only process if we have good volume and frequency
    if (detectedFreq > 0 && rms > 0.01) {
      console.log(`✅ PASSED threshold check - Freq: ${Math.round(detectedFreq)} Hz, RMS: ${rms.toFixed(4)}, Volume: ${volumePercent}%`);

      const note = frequencyToNote(detectedFreq);
      console.log(`🎵 frequencyToNote returned:`, note);

      if (note) {
        setCurrentNote(note);
        setFrequency(Math.round(detectedFreq));

        // Color mapping for all 12 notes
        const colorMapping = {
          'C': '#FF0000',    // Red
          'C#': '#FF7F00',   // Orange
          'D': '#FFFF00',    // Yellow
          'D#': '#7FFF00',   // Chartreuse
          'E': '#00FF00',    // Green
          'F': '#00FF7F',    // Spring Green
          'F#': '#00FFFF',   // Cyan
          'G': '#007FFF',    // Azure
          'G#': '#0000FF',   // Blue
          'A': '#7F00FF',    // Violet
          'A#': '#FF00FF',   // Magenta
          'B': '#FF007F'     // Rose
        };

        // Get the order of notes for interpolation
        const noteOrder = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        const currentNoteIndex = noteOrder.indexOf(note.name);

        // Calculate interpolation factor from cents (-50 to +50)
        // cents is the deviation from the perfect note in hundredths of a semitone
        const cents = note.cents;
        let finalRgb;

        if (Math.abs(cents) < 5) {
          // Very close to the note, use exact color
          const color = colorMapping[note.name];
          finalRgb = hexToRgb(color);
        } else if (cents > 0) {
          // Sharp (between current note and next note)
          const nextNoteIndex = (currentNoteIndex + 1) % 12;
          const currentColor = colorMapping[noteOrder[currentNoteIndex]];
          const nextColor = colorMapping[noteOrder[nextNoteIndex]];
          const factor = cents / 100; // Convert cents to 0-1 range (0-50 cents -> 0-0.5)
          finalRgb = interpolateColor(currentColor, nextColor, factor);
        } else {
          // Flat (between previous note and current note)
          const prevNoteIndex = (currentNoteIndex - 1 + 12) % 12;
          const prevColor = colorMapping[noteOrder[prevNoteIndex]];
          const currentColor = colorMapping[noteOrder[currentNoteIndex]];
          const factor = (cents + 100) / 100; // Convert cents to 0-1 range (-50 to 0 cents -> 0.5-1)
          finalRgb = interpolateColor(prevColor, currentColor, factor);
        }

        // Update RGB slider values
        setRedValue(finalRgb.r);
        setGreenValue(finalRgb.g);
        setBlueValue(finalRgb.b);

        // Send to ESP32
        if (isConnected) {
          sendRGBValues(finalRgb.r, finalRgb.g, finalRgb.b);
        }

        // Log the recognized note
        console.log(`🎼 FINAL NOTE: ${note.name}${note.octave}, Frequency: ${Math.round(detectedFreq)} Hz, Cents: ${cents}, RGB: (${finalRgb.r}, ${finalRgb.g}, ${finalRgb.b})`);
      } else {
        console.log(`❌ frequencyToNote returned null for frequency: ${detectedFreq}`);
      }
    } else if (detectedFreq > 0) {
      console.log(`⚠️ Freq detected but below RMS threshold - Freq: ${detectedFreq.toFixed(2)} Hz, RMS: ${rms.toFixed(4)} (need > 0.01)`);
    }

    animationFrameRef.current = requestAnimationFrame(detectPitch);
  };

  // Update RGB values when sliders change (only in manual mode)
  useEffect(() => {
    if (isConnected && !micMode) {
      sendRGBValues(redValue, greenValue, blueValue);
    }
  }, [redValue, greenValue, blueValue, isConnected, micMode]);

  // Get current color as hex
  const getCurrentColor = () => {
    const r = redValue.toString(16).padStart(2, '0');
    const g = greenValue.toString(16).padStart(2, '0');
    const b = blueValue.toString(16).padStart(2, '0');
    return `#${r}${g}${b}`;
  };

  return (
    <div className="app-container">
      <div className="app-content">
        <h1 className="app-title">RGB LED Controller</h1>
        <p className="app-subtitle">Control your ESP32 LED band via Serial</p>

        {/* Connection Section */}
        <div className="connection-section">
          <button
            onClick={isConnected ? disconnectSerial : connectSerial}
            className={`connect-button ${isConnected ? 'disconnect-button' : ''}`}
          >
            {isConnected ? '🔌 Disconnect' : '🔌 Connect to ESP32'}
          </button>
          <button
            onClick={toggleMicrophone}
            className={`connect-button ${micMode ? 'disconnect-button' : ''}`}
            disabled={!isConnected}
            style={{ marginLeft: '10px' }}
          >
            {micMode ? '🎤 Stop Microphone' : '🎤 Start Microphone'}
          </button>
          <div className={`status-indicator ${isConnected ? 'connected' : ''}`}>
            <span className="status-dot"></span>
            <span className="status-text">{status}</span>
          </div>
        </div>

        {/* Current Note Display (when mic is active) */}
        {micMode && (
          <div className="note-display-section">
            <div className="note-display">
              {currentNote ? (
                <>
                  <div className="note-name">{currentNote.name}{currentNote.octave}</div>
                  <div className="note-frequency">{frequency} Hz</div>
                  <div className="note-cents">
                    {currentNote.cents > 0 ? '+' : ''}{currentNote.cents} cents
                    {Math.abs(currentNote.cents) > 5 && (
                      <span style={{ fontSize: '0.8em', marginLeft: '10px' }}>
                        ({currentNote.cents > 0 ? 'sharp ↑' : 'flat ↓'})
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="note-name" style={{ fontSize: '2rem', opacity: 0.6 }}>
                  Play a note...
                </div>
              )}
              {/* Volume indicator */}
              <div style={{ marginTop: '15px' }}>
                <div style={{ fontSize: '0.9rem', marginBottom: '5px', opacity: 0.8 }}>
                  Volume: {volume}%
                </div>
                <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${volume}%`,
                    height: '100%',
                    backgroundColor: volume > 5 ? '#48bb78' : '#f56565',
                    transition: 'width 0.1s'
                  }} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Color Preview */}
        <div className="color-preview-section">
          <div 
            className="color-preview"
            style={{ backgroundColor: getCurrentColor() }}
          >
            <span className="color-hex">{getCurrentColor().toUpperCase()}</span>
          </div>
        </div>

        {/* RGB Sliders */}
        <div className="sliders-section">
          {/* Red Slider */}
          <div className="slider-container">
            <div className="slider-header">
              <label className="slider-label">Red</label>
              <span className="slider-value">{redValue}</span>
            </div>
            <input
              type="range"
              min="0"
              max="255"
              value={redValue}
              onChange={(e) => setRedValue(parseInt(e.target.value))}
              className="slider red-slider"
              disabled={!isConnected || micMode}
            />
            <div className="slider-range">
              <span>0</span>
              <span>255</span>
            </div>
          </div>

          {/* Green Slider */}
          <div className="slider-container">
            <div className="slider-header">
              <label className="slider-label">Green</label>
              <span className="slider-value">{greenValue}</span>
            </div>
            <input
              type="range"
              min="0"
              max="255"
              value={greenValue}
              onChange={(e) => setGreenValue(parseInt(e.target.value))}
              className="slider green-slider"
              disabled={!isConnected || micMode}
            />
            <div className="slider-range">
              <span>0</span>
              <span>255</span>
            </div>
          </div>

          {/* Blue Slider */}
          <div className="slider-container">
            <div className="slider-header">
              <label className="slider-label">Blue</label>
              <span className="slider-value">{blueValue}</span>
            </div>
            <input
              type="range"
              min="0"
              max="255"
              value={blueValue}
              onChange={(e) => setBlueValue(parseInt(e.target.value))}
              className="slider blue-slider"
              disabled={!isConnected || micMode}
            />
            <div className="slider-range">
              <span>0</span>
              <span>255</span>
            </div>
          </div>
        </div>

        {/* Voltage Display */}
        {isConnected && (
          <div className="voltage-display">
            <h3>Voltage Output (0-3.3V)</h3>
            <div className="voltage-values">
              <div className="voltage-item">
                <span className="voltage-label">Red (A1):</span>
                <span className="voltage-value">{(redValue / 255 * 3.3).toFixed(2)}V</span>
              </div>
              <div className="voltage-item">
                <span className="voltage-label">Green (A0):</span>
                <span className="voltage-value">{(greenValue / 255 * 3.3).toFixed(2)}V</span>
              </div>
              <div className="voltage-item">
                <span className="voltage-label">Blue (A2):</span>
                <span className="voltage-value">{(blueValue / 255 * 3.3).toFixed(2)}V</span>
              </div>
            </div>
          </div>
        )}

        {/* Instructions */}
        {!isConnected && (
          <div className="instructions">
            <h3>Instructions:</h3>
            <ol>
              <li>Upload the Arduino code to your ESP32</li>
              <li>Click "Connect to ESP32" button</li>
              <li>Select the correct COM port</li>
              <li>Use the sliders to control RGB values manually</li>
              <li>OR click "Start Microphone" to control LEDs with pitch detection</li>
            </ol>
            <p className="note">
              <strong>Note:</strong> This requires a browser that supports Web Serial API and Web Audio API (Chrome, Edge, Opera)
            </p>
          </div>
        )}

        {/* Mic Mode Info */}
        {isConnected && !micMode && (
          <div className="instructions">
            <h3>Microphone Mode:</h3>
            <p>Click "Start Microphone" to enable pitch detection. Each note will be mapped to a unique color:</p>
            <div style={{ fontSize: '0.9em', marginTop: '10px' }}>
              C=Red, C#=Orange, D=Yellow, D#=Chartreuse, E=Green, F=Spring Green,<br/>
              F#=Cyan, G=Azure, G#=Blue, A=Violet, A#=Magenta, B=Rose
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;