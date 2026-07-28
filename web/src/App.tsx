// ============================================
// App Component
// Main application entry with page navigation
// Supports switching between landing page and chat interface
// ============================================

import { useState, Suspense, lazy, useEffect } from 'react';
import { TranslationProvider, useTranslation } from './i18n/TranslationContext';
import { HeroSection } from './components/HeroSection';
import { FeatureCards } from './components/FeatureCards';
import { IntegrationLogos } from './components/IntegrationLogos';
import { ChatInterface } from './components/ChatInterface';
import { AnimalIslandLogin } from './animal-island/AnimalIslandLogin';

// Lazy load ChatPreview - heavy component with animation logic (pattern: bundle-dynamic-imports)
const ChatPreview = lazy(() => import('./components/ChatPreview').then(m => ({ default: m.ChatPreview })));

// Footer component using translation hook
function Footer() {
  const { t } = useTranslation();
  return <span>{t('footer')}</span>;
}

// Page state type
type PageState = 'landing' | 'chat';

// Top-level UI mode: Animal Island (new default) vs Original landing/chat UI
type UiMode = 'animal-island' | 'original';

const UI_MODE_KEY = 'pi-web-ui-mode';

function readUiMode(): UiMode {
  try {
    const v = localStorage.getItem(UI_MODE_KEY);
    if (v === 'original' || v === 'animal-island') return v;
  } catch {
    // ignore
  }
  return 'animal-island';
}

function App() {
  // Top-level UI switch
  const [uiMode, setUiMode] = useState<UiMode>(readUiMode);

  useEffect(() => {
    try {
      localStorage.setItem(UI_MODE_KEY, uiMode);
    } catch {
      // ignore
    }
  }, [uiMode]);

  // Track current page view (used only in 'original' mode)
  const [currentPage, setCurrentPage] = useState<PageState>('landing');

  // Navigate to chat interface
  const handleTryNow = () => {
    setCurrentPage('chat');
  };

  // Return to landing page
  const handleBackToLanding = () => {
    setCurrentPage('landing');
  };

  // Floating UI switcher — small, persistent, top-right corner.
  // Always visible so the user can flip back from anywhere.
  const toggleLabel = uiMode === 'animal-island' ? '切换到原版' : '切换到动物岛';
  const uiToggle = (
    <button
      onClick={() => setUiMode((m) => (m === 'animal-island' ? 'original' : 'animal-island'))}
      title={toggleLabel}
      aria-label={toggleLabel}
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 9999,
        padding: '6px 12px',
        borderRadius: 999,
        border: '1px solid rgba(0,0,0,0.12)',
        background: 'rgba(255,255,255,0.85)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
        fontSize: 12,
        fontWeight: 600,
        color: '#3b4a3a',
        cursor: 'pointer',
        backdropFilter: 'blur(6px)',
      }}
    >
      {toggleLabel}
    </button>
  );

  if (uiMode === 'animal-island') {
    return (
      <>
        {uiToggle}
        <AnimalIslandLogin />
      </>
    );
  }

  return (
    <TranslationProvider>
      {uiToggle}
      {currentPage === 'chat' ? (
        // Full-screen chat interface
        <ChatInterface onBack={handleBackToLanding} />
      ) : (
        // Landing page
        <div className="min-h-screen bg-neutral-50">
          {/* Hero section with CTA */}
          <HeroSection onTryNow={handleTryNow} />

          {/* Chat preview demo - lazy loaded */}
          <section className="py-16 px-4">
            <Suspense
              fallback={
                <div className="glass-effect rounded-xl p-4 max-w-md mx-auto text-center text-neutral-500">
                  Loading demo...
                </div>
              }
            >
              <ChatPreview />
            </Suspense>
          </section>

          {/* Feature cards section */}
          <section className="py-12 px-4 feature-section">
            <div className="max-w-4xl mx-auto">
              <FeatureCards />
            </div>
          </section>

          {/* Integration logos section */}
          <IntegrationLogos />

          {/* Footer */}
          <footer className="py-8 text-center text-neutral-500 border-t border-neutral-200">
            <Footer />
          </footer>
        </div>
      )}
    </TranslationProvider>
  );
}

export default App;
