import React from 'react';

const NoteDisplay = ({ currentNote, frequency, volume }) => {
  return (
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
  );
};

export default NoteDisplay;
