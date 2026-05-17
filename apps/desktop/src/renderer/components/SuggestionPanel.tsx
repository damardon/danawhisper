import { useSuggestionStore } from '../stores/suggestionStore';

export function SuggestionPanel() {
  const { suggestions, selectedSuggestion, selectSuggestion, isLoading } = useSuggestionStore();

  const handlePlayAudio = (audioUrl: string) => {
    const audio = new Audio(audioUrl);
    audio.play();
  };

  const getToneColor = (tone: string) => {
    switch (tone) {
      case 'formal': return 'text-blue-400';
      case 'casual': return 'text-green-400';
      default: return 'text-gray-400';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'statement': return '💬';
      case 'proposal': return '🧭';
      case 'agreement': return '👍';
      case 'disagreement': return '🤔';
      case 'question': return '❓';
      default: return '💬';
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-800">
      <div className="bg-gray-900 px-6 py-4 border-b border-gray-700">
        <h2 className="text-lg font-semibold text-white">AI Suggestions</h2>
        <p className="text-sm text-gray-400">Smart responses for you</p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500" />
          </div>
        )}

        {!isLoading && suggestions.length === 0 && (
          <div className="flex items-center justify-center h-full text-gray-500">
            <div className="text-center">
              <div className="text-4xl mb-2">💡</div>
              <p className="text-sm">Suggestions will appear here</p>
            </div>
          </div>
        )}

        {suggestions.map((suggestion) => (
          <div
            key={suggestion.id}
            onClick={() => selectSuggestion(suggestion)}
            className={`
              bg-gray-900 rounded-lg p-4 cursor-pointer transition-all
              border-2 ${
                selectedSuggestion?.id === suggestion.id
                  ? 'border-purple-500 shadow-lg shadow-purple-500/20'
                  : 'border-gray-700 hover:border-gray-600'
              }
            `}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-2">
                <span className="text-xl">{getTypeIcon(suggestion.type)}</span>
                <span className="text-xs font-semibold text-gray-400 uppercase">
                  {suggestion.type}
                </span>
              </div>
              <span className={`text-xs font-medium ${getToneColor(suggestion.tone)}`}>
                {suggestion.tone}
              </span>
            </div>

            <p className="text-white text-sm leading-relaxed mb-3">
              {suggestion.text}
            </p>

            <div className="flex items-center justify-between">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayAudio(suggestion.audioUrl);
                }}
                className="flex items-center space-x-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"
              >
                <span>▶️</span>
                <span>Play</span>
              </button>
              <span className="text-xs text-gray-500">
                {Math.round(suggestion.confidence * 100)}% match
              </span>
            </div>

            {selectedSuggestion?.id === suggestion.id && (
              <div className="mt-3 pt-3 border-t border-gray-700">
                <p className="text-xs text-gray-400 italic">
                  {suggestion.reasoning}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      {selectedSuggestion && (
        <div className="bg-gray-900 px-4 py-4 border-t border-gray-700">
          <button
            onClick={() => {
              // In real app, this would use the suggestion
              handlePlayAudio(selectedSuggestion.audioUrl);
            }}
            className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 rounded-lg font-semibold transition-all transform hover:scale-105"
          >
            Use This Suggestion
          </button>
        </div>
      )}
    </div>
  );
}

// Made with Bob
