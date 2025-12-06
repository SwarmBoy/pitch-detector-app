import React from 'react';

const Waveform = ({ waveform }) => {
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
    <div className="mb-8">
      <h2 className="text-2xl font-bold mb-4 text-center">Waveform</h2>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="bg-gray-900 rounded-lg">
        <path d={pathData} stroke="#3b82f6" strokeWidth="2" fill="none" />
        <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#374151" strokeWidth="1" />
      </svg>
    </div>
  );
};

export default Waveform;
