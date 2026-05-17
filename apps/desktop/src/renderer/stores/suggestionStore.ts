import { create } from 'zustand';

interface Suggestion {
  id: string;
  text: string;
  type: 'question' | 'statement' | 'proposal' | 'agreement' | 'disagreement';
  tone: 'formal' | 'casual' | 'neutral';
  reasoning: string;
  audioUrl: string;
  confidence: number;
  timestamp: number;
}

interface SuggestionState {
  suggestions: Suggestion[];
  selectedSuggestion: Suggestion | null;
  isLoading: boolean;
  
  // Actions
  setSuggestions: (suggestions: Suggestion[]) => void;
  selectSuggestion: (suggestion: Suggestion | null) => void;
  clearSuggestions: () => void;
  setLoading: (loading: boolean) => void;
  addSuggestion: (suggestion: Suggestion) => void;
}

export const useSuggestionStore = create<SuggestionState>((set) => ({
  suggestions: [],
  selectedSuggestion: null,
  isLoading: false,

  setSuggestions: (suggestions) => set({ suggestions }),

  selectSuggestion: (suggestion) => set({ selectedSuggestion: suggestion }),

  clearSuggestions: () => set({ 
    suggestions: [], 
    selectedSuggestion: null 
  }),

  setLoading: (loading) => set({ isLoading: loading }),

  addSuggestion: (suggestion) => set((state) => ({
    suggestions: [...state.suggestions, suggestion],
  })),
}));

// Made with Bob
