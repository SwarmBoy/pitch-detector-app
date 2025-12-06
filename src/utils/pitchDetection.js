// Autocorrelation pitch detection algorithm
export const autoCorrelate = (buffer, sampleRate) => {
  let SIZE = buffer.length;
  let rms = 0;

  for (let i = 0; i < SIZE; i++) {
    const val = buffer[i];
    rms += val * val;
  }
  rms = Math.sqrt(rms / SIZE);

  // Lowered threshold for better sensitivity (even more sensitive for singing)
  if (rms < 0.001) return -1;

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

// Convert frequency to note name
export const frequencyToNote = (freq) => {
  const noteStrings = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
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

  //conversion en RGB
  const hexToRgb = (hex) => {
    const bigint = parseInt(hex.slice(1), 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return { r, g, b };
  };

  // Accept frequencies from 30 Hz (very low) to 4000 Hz (very high)
  if (freq < 30 || freq > 4000) return null;

  const noteNum = 12 * (Math.log(freq / 440) / Math.log(2));
  const noteIndex = Math.round(noteNum) + 69;
  const octave = Math.floor(noteIndex / 12) - 1;
  const noteName = noteStrings[noteIndex % 12];
  const cents = Math.floor((noteNum - Math.round(noteNum)) * 100);
  return { name: noteName, octave, cents, noteIndex };
};
