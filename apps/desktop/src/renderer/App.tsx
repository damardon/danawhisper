import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MeetingView } from './components/MeetingView';
import { SetupView } from './components/SetupView';
import { useAppStore } from './stores/appStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function App() {
  const { isSetupComplete, checkSetup } = useAppStore();

  useEffect(() => {
    void checkSetup();
  }, [checkSetup]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="h-screen w-screen bg-gray-900 text-white overflow-hidden">
        {isSetupComplete ? <MeetingView /> : <SetupView />}
      </div>
    </QueryClientProvider>
  );
}

export default App;

// Made with Bob
