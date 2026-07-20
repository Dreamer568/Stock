import { useState, useEffect } from 'react';
import { Tab, StockInfo, Notification } from './types';
import { INITIAL_STOCKS, getNextStockPoint, STOCK_PRESETS } from './stockDatabase';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { StockTabContent } from './components/StockTabContent';
import { TickerTape } from './components/TickerTape';
import { HelpCircle, Sparkles, TrendingUp, RefreshCw } from 'lucide-react';

// Help to generate initial history points for custom stocks
function generateCustomHistory(basePrice: number): { time: string; price: number; volume: number }[] {
  const history = [];
  let currentPrice = basePrice;
  const now = new Date();

  for (let i = 19; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 5000);
    const timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const changePercent = (Math.random() - 0.49) * 0.005;
    currentPrice = Number((currentPrice * (1 + changePercent)).toFixed(2));
    const volume = Math.floor(Math.random() * 20000) + 5000;

    history.push({
      time: timeStr,
      price: currentPrice,
      volume,
    });
  }
  return history;
}

export default function App() {
  const userEmail = 'kushbhandari21@gmail.com';

  // 1. Core State
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('market_sandbox_dark_mode');
    return saved ? saved === 'true' : false;
  });

  useEffect(() => {
    localStorage.setItem('market_sandbox_dark_mode', String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const [tabs, setTabs] = useState<Tab[]>([
    { id: 'home', type: 'home', title: 'Home', active: true },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('home');
  const [stocks, setStocks] = useState<Record<string, StockInfo>>(INITIAL_STOCKS);
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    const saved = localStorage.getItem('market_sandbox_watchlist');
    return saved ? JSON.parse(saved) : ['HDFCBANK', 'INFY', 'ICICIGI', 'TATATECH', 'AAPL', 'NVDA', 'BTC'];
  });
  const [isFeedPaused, setIsFeedPaused] = useState<boolean>(false);

  useEffect(() => {
    localStorage.setItem('market_sandbox_watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  const handleToggleWatchlist = (symbol: string) => {
    setWatchlist(prev =>
      prev.includes(symbol) ? prev.filter(s => s !== symbol) : [...prev, symbol]
    );
  };
  const [notifications, setNotifications] = useState<Notification[]>([
    {
      id: 'n-init',
      title: 'Feed Connected',
      message: 'Real-time WebSocket feed is now active. Stocks update every 5 seconds.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false,
      type: 'info',
    },
  ]);

  // 1.5 Fetch initial real-world data for presets
  useEffect(() => {
    const loadPresetData = async () => {
      const presets = Object.keys(STOCK_PRESETS).filter(k => k !== 'list');
      const promises = presets.map(async (symbol) => {
        try {
          const infoRes = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/info/${symbol}`, {
            headers: { 'ngrok-skip-browser-warning': 'any-value' }
          });
          const histRes = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/history/${symbol}?period=1mo&interval=1d`, {
            headers: { 'ngrok-skip-browser-warning': 'any-value' }
          });
          
          if (infoRes.ok && histRes.ok) {
            const info = await infoRes.json();
            const history = await histRes.json();
            
            if (Array.isArray(history) && history.length > 0) {
              const mappedHistory = history.map((pt: any) => ({
                time: pt.Date ? pt.Date.split('T')[0] : 'N/A',
                price: pt.Close,
                volume: pt.Volume,
              }));
              
              const currentPrice = info.currentPrice || info.regularMarketPrice || mappedHistory[mappedHistory.length - 1]?.price || 100;
              const prevPrice = mappedHistory[0]?.price || currentPrice;
              const change = currentPrice - prevPrice;
              const changePercent = prevPrice ? (change / prevPrice) * 100 : 0;
              
              setStocks(prev => {
                if (!prev[symbol]) return prev;
                return {
                  ...prev,
                  [symbol]: {
                    ...prev[symbol],
                    name: info.longName || prev[symbol].name,
                    price: currentPrice,
                    change,
                    changePercent,
                    category: info.sector || info.industry || prev[symbol].category,
                    history: mappedHistory,
                  }
                };
              });
            }
          }
        } catch (err) {
          console.warn(`Failed to fetch real data for preset ${symbol}, relying on high-quality simulated fallback.`, err);
        }
      });
      await Promise.all(promises);
    };

    loadPresetData();
  }, []);

  // 2. Real-time Tick updates
  useEffect(() => {
    if (isFeedPaused) return;

    const interval = setInterval(() => {
      setStocks(prevStocks => {
        const updated = { ...prevStocks };
        
        // Loop through all currently active stocks in state and tick them
        Object.keys(updated).forEach(symbol => {
          const currentStock = updated[symbol];
          const nextPoint = getNextStockPoint(currentStock.price, symbol);
          
          // Limit history array to last 40 samples to optimize memory and performance
          const newHistory = [...currentStock.history, nextPoint].slice(-40);
          
          // Calculate cumulative change from initial starting price
          const startingPrice = newHistory[0]?.price || currentStock.price;
          const change = nextPoint.price - startingPrice;
          const changePercent = (change / startingPrice) * 100;

          // Randomly trigger a notification alert for significant swings (15% chance of swing alert per tick)
          if (Math.random() < 0.08) {
            const isGain = change >= 0;
            const notifId = `n-${symbol}-${Date.now()}`;
            const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            // Avoid overloading notifications
            setNotifications(prev => [
              {
                id: notifId,
                title: `${symbol} ${isGain ? 'gained' : 'slipped'} significantly`,
                message: `${symbol} is trading at $${nextPoint.price.toFixed(2)} (${isGain ? '+' : ''}${changePercent.toFixed(2)}% total session fluctuation)`,
                time: timeStr,
                read: false,
                type: isGain ? 'success' : 'warning',
              },
              ...prev.slice(0, 19), // Keep latest 20 alerts
            ]);
          }

          updated[symbol] = {
            ...currentStock,
            price: nextPoint.price,
            change,
            changePercent,
            history: newHistory,
          };
        });

        return updated;
      });
    }, 5000); // Ticks every 5 seconds

    return () => clearInterval(interval);
  }, [isFeedPaused]);

  // 3. Tab Management functions
  const handleSelectTab = (id: string) => {
    setActiveTabId(id);
    setTabs(prev =>
      prev.map(tab => ({
        ...tab,
        active: tab.id === id,
      }))
    );
  };

  const handleAddTab = (symbol?: string) => {
    let targetSymbol = symbol?.toUpperCase() || '';

    // If no symbol requested, choose an un-opened preset stock ticker
    if (!targetSymbol) {
      const openSymbols = tabs.filter(t => t.type === 'stock').map(t => t.symbol);
      const availablePreset = STOCK_PRESETS.list.find(s => !openSymbols.includes(s));
      
      if (availablePreset) {
        targetSymbol = availablePreset;
      } else {
        // Fallback to random symbol
        targetSymbol = 'AAPL';
      }
    }

    // Initialize custom stock if it does not exist in state
    if (!stocks[targetSymbol]) {
      const randomBasePrice = Math.floor(Math.random() * 450) + 40;
      const customStock: StockInfo = {
        symbol: targetSymbol,
        name: `${targetSymbol} Corporation`,
        price: randomBasePrice,
        change: 0,
        changePercent: 0,
        color: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
        category: 'Market Equity',
        history: generateCustomHistory(randomBasePrice),
      };

      setStocks(prev => ({
        ...prev,
        [targetSymbol]: customStock,
      }));

      // Asynchronously fetch the actual yfinance data to replace the placeholder
      (async () => {
        try {
          const infoRes = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/info/${targetSymbol}`, {
            headers: { 'ngrok-skip-browser-warning': 'any-value' }
          });
          const histRes = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/history/${targetSymbol}?period=1mo&interval=1d`, {
            headers: { 'ngrok-skip-browser-warning': 'any-value' }
          });
          
          if (infoRes.ok && histRes.ok) {
            const info = await infoRes.json();
            const history = await histRes.json();
            
            if (Array.isArray(history) && history.length > 0) {
              const mappedHistory = history.map((pt: any) => ({
                time: pt.Date ? pt.Date.split('T')[0] : 'N/A',
                price: pt.Close,
                volume: pt.Volume,
              }));
              
              const currentPrice = info.currentPrice || info.regularMarketPrice || mappedHistory[mappedHistory.length - 1]?.price || randomBasePrice;
              const prevPrice = mappedHistory[0]?.price || currentPrice;
              const change = currentPrice - prevPrice;
              const changePercent = prevPrice ? (change / prevPrice) * 100 : 0;

              setStocks(prev => ({
                ...prev,
                [targetSymbol]: {
                  ...prev[targetSymbol],
                  name: info.longName || `${targetSymbol} Corp`,
                  price: currentPrice,
                  change,
                  changePercent,
                  category: info.sector || info.industry || 'Market Equity',
                  history: mappedHistory,
                }
              }));
            }
          }
        } catch (err) {
          console.warn(`Failed to fetch live details for custom symbol ${targetSymbol}, using placeholder.`, err);
        }
      })();
    }

    // Create unique ID for this stock tab
    const tabId = `tab-stock-${targetSymbol.toLowerCase()}`;

    // Check if the tab already exists
    const existingTab = tabs.find(t => t.id === tabId);
    if (existingTab) {
      handleSelectTab(tabId);
      return;
    }

    // Add new tab
    const newTab: Tab = {
      id: tabId,
      type: 'stock',
      title: targetSymbol,
      symbol: targetSymbol,
      active: true,
    };

    setTabs(prev => {
      const updated = prev.map(t => ({ ...t, active: false }));
      return [...updated, newTab];
    });
    setActiveTabId(tabId);

    // Push notification about adding tab
    setNotifications(prev => [
      {
        id: `add-tab-${targetSymbol}-${Date.now()}`,
        title: `Loaded ${targetSymbol} stream`,
        message: `Dynamic tracking tab created for ${targetSymbol}. Inspect real-time performance indicators.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
        type: 'info',
      },
      ...prev.slice(0, 19),
    ]);
  };

  const handleCloseTab = (id: string) => {
    // Prevent closing the Home tab
    if (id === 'home') return;

    const tabIndex = tabs.findIndex(t => t.id === id);
    const updatedTabs = tabs.filter(t => t.id !== id);

    // Calculate which tab should be active after deletion
    let nextActiveId = 'home';
    if (tabs.find(t => t.id === id)?.active) {
      if (updatedTabs.length > 0) {
        // If there are other tabs, activate the one before it, or the first one
        const previousIndex = Math.max(0, tabIndex - 1);
        nextActiveId = updatedTabs[previousIndex].id;
      }
    } else {
      nextActiveId = activeTabId;
    }

    const finalTabs = updatedTabs.map(t => ({
      ...t,
      active: t.id === nextActiveId,
    }));

    setTabs(finalTabs);
    setActiveTabId(nextActiveId);
  };

  // Switch ticker symbol inside an active tab
  const handleTabSymbolChange = (tabId: string, newSymbol: string) => {
    // Verify custom stock initialized
    if (!stocks[newSymbol]) {
      const randomBasePrice = Math.floor(Math.random() * 450) + 40;
      const customStock: StockInfo = {
        symbol: newSymbol,
        name: `${newSymbol} Corporation`,
        price: randomBasePrice,
        change: 0,
        changePercent: 0,
        color: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
        category: 'Market Equity',
        history: generateCustomHistory(randomBasePrice),
      };

      setStocks(prev => ({
        ...prev,
        [newSymbol]: customStock,
      }));
    }

    setTabs(prev =>
      prev.map(tab => {
        if (tab.id === tabId) {
          return {
            ...tab,
            title: newSymbol,
            symbol: newSymbol,
          };
        }
        return tab;
      })
    );
  };

  // Notification managers
  const handleMarkRead = (id: string) => {
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleClearAllNotifs = () => {
    setNotifications([]);
  };

  // Manual tick injector for testing or direct response
  const triggerManualTick = (symbol: string) => {
    setStocks(prev => {
      if (!prev[symbol]) return prev;
      const currentStock = prev[symbol];
      const nextPoint = getNextStockPoint(currentStock.price, symbol);
      const newHistory = [...currentStock.history, nextPoint].slice(-40);
      const startingPrice = newHistory[0]?.price || currentStock.price;
      
      return {
        ...prev,
        [symbol]: {
          ...currentStock,
          price: nextPoint.price,
          change: nextPoint.price - startingPrice,
          changePercent: ((nextPoint.price - startingPrice) / startingPrice) * 100,
          history: newHistory,
        },
      };
    });
  };

  // Determine active component to render in the content body
  const activeTab = tabs.find(t => t.id === activeTabId);

  return (
    <div className={`min-h-screen flex flex-col antialiased selection:bg-blue-500 selection:text-white transition-colors duration-200 ${
      darkMode ? 'dark bg-[#121212] text-gray-100' : 'bg-[#fafafa] text-gray-900'
    }`}>
      {/* 1. Universal Top Header bar */}
      <Header
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={handleSelectTab}
        onAddTab={handleAddTab}
        onCloseTab={handleCloseTab}
        notifications={notifications}
        onMarkNotificationRead={handleMarkRead}
        onClearAllNotifications={handleClearAllNotifs}
        userEmail={userEmail}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />

      {/* 2. Main content viewport area */}
      <main className="flex-1 w-full bg-white dark:bg-[#121212] transition-colors duration-200">
        {activeTabId === 'home' && (
          <HomeView
            onAddTab={handleAddTab}
            stocks={stocks}
            watchlist={watchlist}
            onToggleWatchlist={handleToggleWatchlist}
          />
        )}

        {activeTab?.type === 'stock' && activeTab.symbol && stocks[activeTab.symbol] && (
          <StockTabContent
            stock={stocks[activeTab.symbol]}
            isPaused={isFeedPaused}
            onTogglePlayPause={() => setIsFeedPaused(!isFeedPaused)}
            onRefreshData={() => triggerManualTick(activeTab.symbol!)}
            onSymbolChange={(newSym) => handleTabSymbolChange(activeTab.id, newSym)}
          />
        )}
      </main>
    </div>
  );
}
