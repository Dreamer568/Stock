import React, { useState, useRef, useEffect } from 'react';
import { Home, Plus, Bell, X, Sparkles, Check, TrendingUp, Search, Moon, Sun } from 'lucide-react';
import { Tab, Notification } from '../types';

interface HeaderProps {
  tabs: Tab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onAddTab: (symbol?: string) => void;
  onCloseTab: (id: string) => void;
  notifications: Notification[];
  onMarkNotificationRead: (id: string) => void;
  onClearAllNotifications: () => void;
  userEmail: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onAddTab,
  onCloseTab,
  notifications,
  onMarkNotificationRead,
  onClearAllNotifications,
  userEmail,
  darkMode,
  onToggleDarkMode,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfile(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="sticky top-0 z-50 w-full flex flex-col">
      {/* 1. Dynamic Browser Tab Bar Row (Chrome style blending) */}
      <div className="w-full bg-tab-bar px-4 pt-2.5 flex items-end justify-between select-none border-b border-tab-divider transition-colors duration-250">
        
        {/* Dynamic tabs list */}
        <div className="flex items-end flex-1 overflow-x-auto scrollbar-none space-x-0">
          {/* Home tab (always present) */}
          <button
            id="home-tab-trigger"
            onClick={() => onSelectTab('home')}
            className={`flex items-center space-x-2 px-4 py-2 text-xs font-display font-medium transition-all duration-200 cursor-pointer ${
              activeTabId === 'home'
                ? 'chrome-tab-active text-gray-900 dark:text-white'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/10 dark:hover:bg-white/5 rounded-t-xl'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>

          {/* Tab lists */}
          {tabs
            .filter(tab => tab.id !== 'home')
            .map((tab, idx, filteredArray) => {
              const isActive = tab.active;
              return (
                <React.Fragment key={tab.id}>
                  {/* Subtle divider line between inactive tabs */}
                  {!isActive && idx > 0 && !filteredArray[idx - 1].active && (
                    <span className="h-4.5 w-[1.5px] border-tab-divider border-l self-center mb-2 mx-1 flex-shrink-0 opacity-60" />
                  )}

                  <div
                    id={`tab-${tab.id}`}
                    onClick={() => onSelectTab(tab.id)}
                    className={`group flex items-center space-x-2 px-4 py-2 transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'chrome-tab-active text-gray-900 dark:text-white font-semibold'
                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/10 dark:hover:bg-white/5 rounded-t-xl'
                    }`}
                  >
                    {/* Sleek Candlestick / Stock graph icon in stock tabs */}
                    <TrendingUp className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-green-500' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white'}`} />
                    
                    <span className="text-xs font-mono font-medium tracking-wide">
                      {tab.title}
                    </span>

                    {/* Close Tab Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(tab.id);
                      }}
                      className={`p-0.5 rounded-md transition-all duration-150 cursor-pointer ${
                        isActive
                          ? 'hover:bg-black/10 dark:hover:bg-white/10 text-gray-600 dark:text-white/60 hover:text-gray-900 dark:hover:text-white'
                          : 'hover:bg-black/10 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                      }`}
                      title={`Close ${tab.title} tab`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </React.Fragment>
              );
            })}

          {/* Plus button to add tabs */}
          <button
            id="plus-new-tab-button"
            onClick={() => onAddTab()}
            className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/10 dark:hover:bg-white/5 transition-all duration-200 flex items-center justify-center cursor-pointer mb-1.5 ml-1.5"
            title="Create a New Stock Tab"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right tools (Notifications, Profile) styled to match the browser header */}
        <div className="flex items-center space-x-2.5 mb-1.5 ml-4 flex-shrink-0">
          {/* Notifications bell */}
          <div ref={notifRef} className="relative">
            <button
              id="notification-bell-button"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfile(false);
              }}
              className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/10 dark:hover:bg-white/5 rounded-lg transition-all duration-200 relative cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-red-500 rounded-full ring-1 ring-[var(--tab-bar-bg)] animate-pulse" />
              )}
            </button>

            {/* Notifications Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-xl z-50 overflow-hidden text-gray-900 dark:text-gray-100">
                <div className="p-3 bg-gray-50/50 dark:bg-zinc-950/50 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <h3 className="font-display font-semibold text-sm text-gray-800 dark:text-gray-200">
                      Live Market Alerts
                    </h3>
                    <span className="text-[10px] bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded-full font-semibold">
                      Real-time
                    </span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={onClearAllNotifications}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 cursor-pointer font-medium"
                    >
                      Clear all
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 dark:divide-zinc-800">
                  {notifications.length > 0 ? (
                    notifications.map(notif => (
                      <div
                        key={notif.id}
                        onClick={() => onMarkNotificationRead(notif.id)}
                        className={`p-3 text-left hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors duration-150 cursor-pointer flex items-start space-x-2.5 ${
                          !notif.read ? 'bg-blue-50/20 dark:bg-blue-900/10' : ''
                        }`}
                      >
                        <div className="mt-0.5 flex-shrink-0">
                          {notif.type === 'success' ? (
                            <div className="p-1 rounded-full bg-green-100 dark:bg-green-950/60 text-green-600 dark:text-green-400">
                              <TrendingUp className="w-3.5 h-3.5" />
                            </div>
                          ) : notif.type === 'warning' ? (
                            <div className="p-1 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                              <TrendingUp className="w-3.5 h-3.5 transform rotate-180" />
                            </div>
                          ) : (
                            <div className="p-1 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                              <Sparkles className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-gray-950 dark:text-gray-100 truncate">
                              {notif.title}
                            </p>
                            <span className="text-[9px] text-gray-400 font-mono flex-shrink-0">
                              {notif.time}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                            {notif.message}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center">
                      <Check className="w-8 h-8 text-green-500 mx-auto mb-2" />
                      <p className="text-xs text-gray-500 dark:text-gray-400 font-display">
                        All caught up! No unread stock alerts.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Circle */}
          <div ref={profileRef} className="relative">
            <button
              id="user-profile-button"
              onClick={() => {
                setShowProfile(!showProfile);
                setShowNotifications(false);
              }}
              className="w-7.5 h-7.5 rounded-full bg-white dark:bg-zinc-800 text-gray-800 dark:text-white hover:bg-gray-100 dark:hover:bg-zinc-700 flex items-center justify-center font-display font-semibold text-[10px] tracking-wider transition-all duration-150 cursor-pointer border border-gray-200 dark:border-zinc-700 uppercase"
              title="User Profile"
            >
              {userEmail ? userEmail.slice(0, 2) : 'KB'}
            </button>

            {/* Profile Dropdown */}
            {showProfile && (
              <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-xl z-50 overflow-hidden text-gray-900 dark:text-gray-100">
                <div className="p-4 bg-gray-50/50 dark:bg-zinc-950/50 border-b border-gray-100 dark:border-zinc-800">
                  <p className="text-xs text-gray-400 font-semibold tracking-wider font-display uppercase">
                    ACTIVE TRADER ACCOUNT
                  </p>
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 mt-1 truncate">
                    {userEmail || 'kushbhandari21@gmail.com'}
                  </p>
                  <div className="mt-2.5 flex items-center space-x-1">
                    <span className="inline-block w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">
                      Connected to Stream
                    </span>
                  </div>
                </div>
                
                <div className="p-3 bg-white dark:bg-zinc-900">
                  <div className="bg-gray-50 dark:bg-zinc-950 rounded-xl p-3 mb-2.5">
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider">
                      Mock Account Balance
                    </span>
                    <div className="flex items-baseline space-x-1 mt-0.5">
                      <span className="text-lg font-display font-bold text-gray-900 dark:text-white">$84,152.64</span>
                      <span className="text-xs font-semibold text-green-600 font-mono">+1.24% today</span>
                    </div>
                  </div>

                  {/* Dynamic Dark Mode Switch Toggle requested by user */}
                  <div className="flex items-center justify-between p-2.5 mb-2.5 bg-gray-50 dark:bg-zinc-950 border border-gray-100 dark:border-zinc-800 rounded-xl transition-colors duration-200">
                    <div className="flex flex-col text-left">
                      <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">Dark Interface</span>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500">Toggle dark theme</span>
                    </div>
                    <button
                      onClick={onToggleDarkMode}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 cursor-pointer focus:outline-none ${
                        darkMode ? 'bg-blue-600' : 'bg-gray-200'
                      }`}
                      title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform duration-200 ${
                          darkMode ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 px-1 py-1">
                      <span>Brokerage Tier</span>
                      <span className="font-semibold text-gray-800 dark:text-gray-200 font-display flex items-center">
                        <Sparkles className="w-3 h-3 text-amber-500 mr-1 animate-pulse" /> Premium
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 px-1 py-1">
                      <span>Routing Node</span>
                      <span className="font-mono text-gray-600 dark:text-gray-400">us-east.stream</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Chrome lower border blending strip (Active Tab links directly into this bar) */}
      <div className="h-1.5 w-full bg-tab-active border-b border-gray-100 dark:border-zinc-800 transition-colors duration-250" />
    </div>
  );
};
