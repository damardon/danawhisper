import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../stores/appStore';

type PhraseRecord = {
  id: string;
  userId: string;
  phrase: string;
  translation: string;
  category: string;
  context: Record<string, unknown> | string | null;
  frequency: number;
  lastUsed: string | number | null;
  confidence: number;
  isAutoLearned: boolean;
  createdAt: string | number;
  updatedAt: string | number;
};

type PhraseCategoryRecord = {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  sortOrder: number;
};

const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

function formatDate(value: string | number | null) {
  if (!value) {
    return 'No recent usage';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'No recent usage';
  }

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatContext(context: PhraseRecord['context']) {
  if (!context) {
    return null;
  }

  if (typeof context === 'string') {
    return context.trim() || null;
  }

  const record = context as Record<string, unknown>;
  const candidateValues = [
    record.topic,
    record.project,
    record.meeting,
    record.phase,
    record.intent,
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);

  if (candidateValues.length > 0) {
    return candidateValues.join(' · ');
  }

  const tagValues = record.tags;
  if (Array.isArray(tagValues) && tagValues.length > 0) {
    return tagValues.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).join(' · ') || null;
  }

  return null;
}

export function PhrasesLibraryPanel() {
  const { userId, isPhrasesLibraryOpen, closePhrasesLibrary } = useAppStore();
  const [phrases, setPhrases] = useState<PhraseRecord[]>([]);
  const [categories, setCategories] = useState<PhraseCategoryRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);

  useEffect(() => {
    if (!isPhrasesLibraryOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePhrasesLibrary();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closePhrasesLibrary, isPhrasesLibraryOpen]);

  useEffect(() => {
    if (!isPhrasesLibraryOpen) {
      return;
    }

    if (!userId) {
      setPhrases([]);
      setCategories([]);
      setError('No user profile found. Complete setup first to load your learned phrases.');
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const loadPhrases = async () => {
      setLoading(true);
      setError(null);

      try {
        const baseParams = selectedCategory === 'All' ? '' : `?category=${encodeURIComponent(selectedCategory)}`;
        const phrasesUrl = search.trim()
          ? `${apiBaseUrl}/phrases/search/${userId}?q=${encodeURIComponent(search.trim())}`
          : `${apiBaseUrl}/phrases/user/${userId}${baseParams}`;

        const [phrasesResponse, categoriesResponse] = await Promise.all([
          fetch(phrasesUrl, { signal: controller.signal }),
          fetch(`${apiBaseUrl}/phrases/categories/all`, { signal: controller.signal }),
        ]);

        if (!phrasesResponse.ok) {
          throw new Error(`Failed to load phrases (${phrasesResponse.status})`);
        }

        if (!categoriesResponse.ok) {
          throw new Error(`Failed to load categories (${categoriesResponse.status})`);
        }

        const phrasesPayload = (await phrasesResponse.json()) as PhraseRecord[];
        const categoriesPayload = (await categoriesResponse.json()) as PhraseCategoryRecord[];

        setPhrases(phrasesPayload);
        setCategories(categoriesPayload);
      } catch (loadError) {
        if (controller.signal.aborted) {
          return;
        }

        const message = loadError instanceof Error ? loadError.message : String(loadError);
        setError(message);
        setPhrases([]);
        setCategories([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadPhrases();

    return () => controller.abort();
  }, [apiBaseUrl, isPhrasesLibraryOpen, search, selectedCategory, userId]);

  const normalizedCategories = useMemo(() => {
    const merged = new Map<string, PhraseCategoryRecord>();

    categories.forEach((category) => {
      merged.set(category.name, category);
    });

    phrases.forEach((phrase) => {
      if (!merged.has(phrase.category)) {
        merged.set(phrase.category, {
          id: phrase.category,
          name: phrase.category,
          description: null,
          icon: null,
          color: null,
          sortOrder: 999,
        });
      }
    });

    return [
      { id: 'all', name: 'All', description: null, icon: null, color: null, sortOrder: -1 },
      ...Array.from(merged.values()).sort((left, right) => {
        if (left.sortOrder !== right.sortOrder) {
          return left.sortOrder - right.sortOrder;
        }

        return left.name.localeCompare(right.name);
      }),
    ];
  }, [categories, phrases]);

  const visiblePhrases = useMemo(() => {
    return phrases.filter((phrase) => selectedCategory === 'All' || phrase.category === selectedCategory);
  }, [phrases, selectedCategory]);

  const groupedPhrases = useMemo(() => {
    return visiblePhrases.reduce<Record<string, PhraseRecord[]>>((acc, phrase) => {
      const key = phrase.category || 'uncategorized';
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(phrase);
      return acc;
    }, {});
  }, [visiblePhrases]);

  const handleCopy = async (phrase: PhraseRecord) => {
    try {
      await navigator.clipboard.writeText(phrase.phrase);
      setCopiedPhraseId(phrase.id);
      window.setTimeout(() => {
        setCopiedPhraseId((current) => (current === phrase.id ? null : current));
      }, 1500);
    } catch (copyError) {
      console.error('Failed to copy phrase:', copyError);
      setError('Could not copy to clipboard. Please copy the phrase manually.');
    }
  };

  if (!isPhrasesLibraryOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close phrases library overlay"
        onClick={closePhrasesLibrary}
        className="absolute inset-0 h-full w-full bg-gray-950/70 backdrop-blur-sm"
      />

      <aside className="absolute right-0 top-0 h-full w-full max-w-[540px] border-l border-gray-700 bg-gradient-to-b from-gray-900 to-gray-950 shadow-2xl">
        <div className="flex h-full flex-col">
          <div className="border-b border-gray-700 px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-purple-300">Knowledge Base</p>
                <h2 className="mt-1 text-2xl font-semibold text-white">Phrases Library</h2>
                <p className="mt-2 text-sm text-gray-400">
                  Frequent and learned phrases for quicker responses during meetings.
                </p>
              </div>

              <button
                type="button"
                onClick={closePhrasesLibrary}
                className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-200 transition-colors hover:border-gray-500 hover:bg-gray-700"
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs uppercase tracking-[0.18em] text-gray-500">Search</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search your phrases"
                  className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs uppercase tracking-[0.18em] text-gray-500">Category</span>
                <select
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value)}
                  className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-3 text-sm text-white focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                >
                  {normalizedCategories.map((category) => (
                    <option key={category.id} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {!userId && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                Complete setup first so the app can load your frequent phrases.
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
                {error}
              </div>
            )}

            {loading && (
              <div className="rounded-2xl border border-gray-700 bg-gray-800/80 p-4 text-sm text-gray-300">
                Loading phrases from the Phrases Service...
              </div>
            )}

            {!loading && !error && visiblePhrases.length === 0 && (
              <div className="rounded-2xl border border-dashed border-gray-700 bg-gray-800/50 p-6 text-center text-sm text-gray-400">
                <div className="text-4xl">📚</div>
                <p className="mt-3 font-medium text-gray-200">No learned phrases yet</p>
                <p className="mt-2">
                  As you keep using the app, frequent phrases will appear here automatically.
                </p>
              </div>
            )}

            <div className="space-y-5">
              {Object.entries(groupedPhrases).map(([category, items]) => (
                <section key={category} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-gray-300">
                      {category}
                    </h3>
                    <span className="text-xs text-gray-500">{items.length} phrases</span>
                  </div>

                  <div className="space-y-3">
                    {items.map((phrase) => (
                      <article
                        key={phrase.id}
                        className="rounded-2xl border border-gray-700 bg-gray-800/90 p-4 transition-colors hover:border-purple-500/40 hover:bg-gray-800"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-base font-medium text-white">{phrase.phrase}</p>
                            <p className="mt-1 text-sm text-gray-400">{phrase.translation}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopy(phrase)}
                            className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-1.5 text-xs font-semibold text-gray-200 transition-colors hover:border-purple-500 hover:text-purple-100"
                          >
                            {copiedPhraseId === phrase.id ? 'Copied' : 'Copy'}
                          </button>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-gray-400">
                          <span className="rounded-full bg-purple-500/10 px-2.5 py-1 text-purple-200">
                            {phrase.frequency} uses
                          </span>
                          {phrase.isAutoLearned && (
                            <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-emerald-200">
                              Auto learned
                            </span>
                          )}
                          <span className="rounded-full bg-gray-700 px-2.5 py-1 text-gray-200">
                            Confidence {Math.round(phrase.confidence * 100)}%
                          </span>
                        </div>

                        <div className="mt-3 grid gap-2 text-xs text-gray-500 sm:grid-cols-2">
                          <div>
                            <span className="block uppercase tracking-[0.18em] text-gray-600">Last used</span>
                            <span className="mt-1 block text-gray-300">{formatDate(phrase.lastUsed)}</span>
                          </div>
                          <div>
                            <span className="block uppercase tracking-[0.18em] text-gray-600">Context</span>
                            <span className="mt-1 block text-gray-300">
                              {formatContext(phrase.context) || 'No context recorded'}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

// Made with Bob
