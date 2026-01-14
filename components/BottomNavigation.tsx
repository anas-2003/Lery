
import React from 'react';
import { Home, Bot, BarChart2, User, BookOpen } from 'lucide-react';
import { Tab } from '../types';

interface Props {
  currentTab: Tab;
  onTabChange: (tab: Tab) => void;
}

const BottomNavigation: React.FC<Props> = ({ currentTab, onTabChange }) => {
  const navItems = [
    { id: Tab.HOME, icon: Home, label: 'Home' },
    { id: Tab.TEXTS, icon: BookOpen, label: 'Reading' },
    { id: Tab.AI, icon: Bot, label: 'AI' },
    { id: Tab.ANALYSIS, icon: BarChart2, label: 'Analysis' },
    { id: Tab.PROFILE, icon: User, label: 'Profile' },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-navy-900 border-t border-navy-700 pb-safe pt-2 px-6">
      <div className="flex justify-between items-center h-16 max-w-md mx-auto">
        {navItems.map((item) => {
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center justify-center space-y-1 transition-colors ${
                isActive ? 'text-cyan-400' : 'text-gray-500'
              }`}
            >
              <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default BottomNavigation;
