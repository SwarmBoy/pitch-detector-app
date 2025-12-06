import React from 'react';

const Piano = ({ currentNote }) => {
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
    const whiteNotes = [0, 2, 4, 5, 7, 9, 11];
    const blackNotes = [1, 3, 6, 8, 10];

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

  return (
    <div className="bg-gray-800 rounded-2xl p-8 shadow-2xl overflow-x-auto">
      <h2 className="text-2xl font-bold mb-4 text-center">Piano</h2>
      {renderPiano()}
    </div>
  );
};

export default Piano;
