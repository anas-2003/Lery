
import React, { useState, useEffect } from 'react';
import BottomNavigation from './components/BottomNavigation';
import CardList from './components/CardList';
import TextsView from './components/TextsView';
import AIChat from './components/AIChat';
import AnalysisDashboard from './components/AnalysisDashboard';
import TrainingSession from './components/TrainingSession';
import ProfileView from './components/ProfileView';
import GrammarView from './components/GrammarView';
import { Tab, Screen, Deck } from './types';
import { getDecks, seedDemoData } from './services/storage';

const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>({ name: Tab.HOME });
  
  useEffect(() => {
    seedDemoData();
  }, []);

  const handleDeckSelect = (deck: Deck) => {
      if (deck.type === 'grammar') {
          setScreen({ name: 'GRAMMAR_VIEW', deckId: deck.id });
      } else if (deck.type === 'text') {
          setScreen({ name: 'TEXT_READER', deckId: deck.id });
      } else {
          setScreen({ name: 'TRAINING', deckId: deck.id });
      }
  };

  const renderContent = () => {
    // Full Screen Modes
    if (screen.name === 'TRAINING') {
      const decks = getDecks();
      const activeDeck = decks.find(d => d.id === screen.deckId);
      if (!activeDeck) return <div>Deck not found</div>;
      
      return (
        <TrainingSession 
          deck={activeDeck} 
          onClose={() => setScreen({ name: Tab.HOME })} 
        />
      );
    }

    if (screen.name === 'TEXT_READER') {
       return <TextsView initialDeckId={screen.deckId} onCloseReader={() => setScreen({name: Tab.TEXTS})} />;
    }

    if (screen.name === 'GRAMMAR_VIEW') {
      const decks = getDecks();
      const activeDeck = decks.find(d => d.id === screen.deckId);
      if (!activeDeck) return <div>Deck not found</div>;

      return (
          <GrammarView 
              deck={activeDeck}
              onClose={() => setScreen({ name: Tab.HOME })}
          />
      );
    }

    // Tab Navigation Views
    switch (screen.name) {
      case Tab.HOME:
        return <CardList onSelectDeck={handleDeckSelect} />;
      case Tab.TEXTS:
        return <TextsView />;
      case Tab.AI:
        return <AIChat onDeckCreated={() => setScreen({ name: Tab.HOME })} />;
      case Tab.ANALYSIS:
        return <AnalysisDashboard />;
      case Tab.PROFILE:
        return <ProfileView />;
      default:
        return <CardList onSelectDeck={handleDeckSelect} />;
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white font-sans selection:bg-cyan-500/30 overflow-hidden relative">
      <main className="h-full overflow-y-auto no-scrollbar">
        {renderContent()}
      </main>
      
      {/* Hide Bottom Nav when in Training/Focus Mode */}
      {screen.name !== 'TRAINING' && screen.name !== 'TEXT_READER' && screen.name !== 'GRAMMAR_VIEW' && (
        <BottomNavigation 
          currentTab={screen.name as Tab} 
          onTabChange={(tab) => setScreen({ name: tab })} 
        />
      )}
    </div>
  );
};

export default App;
