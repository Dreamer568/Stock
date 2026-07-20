import React, { useState, useEffect } from 'react';
import { Search, Sparkles, SlidersHorizontal, Star, ArrowUpRight, ArrowDownRight, Plus, Check, X } from 'lucide-react';
import { StockInfo } from '../types';
import { STOCK_PRESETS } from '../stockDatabase';
import { TickerTape } from './TickerTape';

interface HomeViewProps {
  onAddTab: (symbol: string) => void;
  stocks: Record<string, StockInfo>;
  watchlist: string[];
  onToggleWatchlist: (symbol: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onAddTab,
  stocks,
  watchlist,
  onToggleWatchlist,
}) => {
  const [searchVal, setSearchVal] = useState('');
  const [isStuck, setIsStuck] = useState(false);
  const [addTickerInput, setAddTickerInput] = useState('');
  const [addSuccess, setAddSuccess] = useState(false);
  const [suggestions, setSuggestions] = useState<{ symbol: string; name: string; exchange: string; type: string }[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Monitor scroll offset to trigger the sticky floating search bar
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 120) {
        setIsStuck(true);
      } else {
        setIsStuck(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Real-time autocomplete suggestions fetcher
  useEffect(() => {
    if (!searchVal.trim()) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      // Construct high-quality local fallback matches first
      const localMatches = Object.keys(STOCK_PRESETS)
        .filter(key => key !== 'list')
        .map(key => ({
          symbol: STOCK_PRESETS[key].symbol,
          name: STOCK_PRESETS[key].name,
          exchange: STOCK_PRESETS[key].exchange || 'NMS',
          type: key === 'BTC' ? 'CRYPTO' : 'EQUITY'
        }))
        .filter(item => 
          item.symbol.toLowerCase().includes(searchVal.toLowerCase()) ||
          item.name.toLowerCase().includes(searchVal.toLowerCase())
        );

      try {
        const res = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/search?q=${encodeURIComponent(searchVal)}`, {
          headers: {
            'ngrok-skip-browser-warning': 'any-value',
            'Content-Type': 'application/json'
          }
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            // Merge remote items, avoiding duplicates
            const remoteSymbols = new Set(data.map(item => item.symbol.toUpperCase()));
            const filteredLocal = localMatches.filter(item => !remoteSymbols.has(item.symbol.toUpperCase()));
            setSuggestions([...data, ...filteredLocal].slice(0, 8));
          } else {
            setSuggestions(localMatches.slice(0, 8));
          }
        } else {
          setSuggestions(localMatches.slice(0, 8));
        }
      } catch (err) {
        console.warn("Error loading remote search autocomplete, falling back to local stock presets:", err);
        setSuggestions(localMatches.slice(0, 8));
      } finally {
        setIsSearching(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [searchVal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchVal.trim()) {
      onAddTab(searchVal.trim().toUpperCase());
      setSearchVal('');
      setSuggestions([]);
    }
  };

  const handleAddCustomWatchlist = (e: React.FormEvent) => {
    e.preventDefault();
    const sym = addTickerInput.trim().toUpperCase();
    if (sym) {
      onToggleWatchlist(sym);
      setAddTickerInput('');
      setAddSuccess(true);
      setTimeout(() => setAddSuccess(false), 2000);
    }
  };

  // Format currency dynamically based on stock market exchange (NSE -> ₹, else -> $)
  const formatStockPrice = (symbol: string, price: number) => {
    const isIndian = ['HDFCBANK', 'INFY', 'ICICIGI', 'TATATECH'].includes(symbol) || 
                     STOCK_PRESETS[symbol]?.exchange === 'NSE';
    if (isIndian) {
      return `₹${price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Color mapper for Heat Map boxes
  const getHeatmapBg = (changePercent: number) => {
    if (changePercent >= 1.5) {
      return 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500';
    }
    if (changePercent >= 0.5) {
      return 'bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-400';
    }
    if (changePercent > 0.05) {
      return 'bg-emerald-100 dark:bg-emerald-950/70 hover:bg-emerald-200 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900/40';
    }
    if (changePercent <= -1.5) {
      return 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500';
    }
    if (changePercent <= -0.5) {
      return 'bg-rose-500 hover:bg-rose-600 text-white border-rose-400';
    }
    if (changePercent < -0.05) {
      return 'bg-rose-100 dark:bg-rose-950/70 hover:bg-rose-200 dark:hover:bg-rose-900/50 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-900/40';
    }
    return 'bg-gray-100 dark:bg-zinc-800/80 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-zinc-700/60';
  };

  // High-fidelity custom brand logo representations matching the user's screenshot
  const renderLogo = (symbol: string, color: string) => {
    if (symbol === 'HDFCBANK') {
      return (
        <div id="hdfc-logo-container" className="w-10 h-10 rounded-xl bg-[#1c3f94] flex items-center justify-center text-white relative overflow-hidden flex-shrink-0 shadow-sm border border-[#142e6d]">
          <div className="w-6 h-6 border-2 border-white flex items-center justify-center">
            <div className="w-2.5 h-2.5 bg-[#d12630]" />
          </div>
        </div>
      );
    }
    if (symbol === 'INFY') {
      return (
        <div id="infosys-logo-container" className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex flex-col items-center justify-center text-[#007cc3] p-1 flex-shrink-0 shadow-sm font-sans">
          <span className="text-[9px] font-black tracking-tighter leading-none text-[#007cc3]">Infosys</span>
        </div>
      );
    }
    if (symbol === 'ICICIGI') {
      return (
        <div id="icici-logo-container" className="w-10 h-10 rounded-xl bg-[#d12630] flex flex-col items-center justify-center text-white relative flex-shrink-0 shadow-sm overflow-hidden font-display">
          <div className="font-extrabold text-[8px] tracking-tight leading-none">ICICI</div>
          <div className="text-[6px] opacity-90 tracking-tighter leading-none mt-0.5">Lombard</div>
        </div>
      );
    }
    if (symbol === 'TATATECH') {
      return (
        <div id="tata-logo-container" className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex flex-col items-center justify-center p-1 flex-shrink-0 shadow-sm overflow-hidden">
          <div className="w-full h-full bg-[#00a5df]/10 rounded-lg flex flex-col items-center justify-center text-[#00a5df]">
            <span className="text-[7px] font-black tracking-widest leading-none">TATA</span>
            <span className="text-[5px] font-bold leading-none scale-75 mt-0.5">TECH</span>
          </div>
        </div>
      );
    }

    // Modern styled circle for US Equities / Cryptocurrencies
    return (
      <div
        id={`generic-logo-${symbol}`}
        className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold font-display shadow-sm text-xs flex-shrink-0 uppercase transition-all duration-300 hover:scale-105"
        style={{ backgroundColor: color || '#6B7280' }}
      >
        {symbol.substring(0, 3)}
      </div>
    );
  };

  // Core popular list for showcase blocks above heatmap
  const popularBlocks = ['AAPL', 'MSFT', 'NVDA', 'TSLA', 'BTC'];

  return (
    <div className="w-full bg-white dark:bg-[#121212] transition-colors duration-200">
      
      {/* 1. Hero Folder: Occupies exactly full viewport, centering the search input and pushing the ticker tape to the bottom fold */}
      <div 
        id="home-hero-fold"
        className="w-full h-[calc(100vh-58px)] lg:h-[calc(100vh-66px)] flex flex-col justify-between items-center bg-white dark:bg-[#121212]"
      >
        {/* Empty space at the top to balance vertical alignment perfectly */}
        <div className="h-4" />

        {/* Center portion: Big Search UI */}
        <div className="w-full max-w-xl mx-auto px-4 flex flex-col items-center">
          <div className="text-center mb-6 animate-fade-in">
            <div className="inline-flex items-center space-x-1.5 bg-gray-50 dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 px-3 py-1 rounded-full text-xs text-gray-500 dark:text-gray-400 mb-4 font-display font-medium">
              <Sparkles className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
              <span>Real-Time Market Ticker Sandbox</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-display font-semibold tracking-tight text-gray-900 dark:text-white">
              Search Stock Workspace
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="relative w-full shadow-sm rounded-2xl group">
            <input
              id="home-central-search-bar"
              type="text"
              placeholder="Type stock ticker (e.g. AAPL, NVDA, INFY, HDFCBANK) & press Enter..."
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              className="w-full pl-12 pr-12 bg-gray-50 dark:bg-zinc-900/60 border border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700 rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white transition-all duration-200 font-sans py-4 text-base"
              autoFocus
            />
            <Search className="absolute left-4 text-gray-400 group-focus-within:text-blue-500 transition-colors top-5 w-5 h-5" />
            {searchVal && (
              <button
                type="button"
                onClick={() => {
                  setSearchVal('');
                  setSuggestions([]);
                }}
                className="absolute right-4 text-xs font-semibold text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer top-5"
              >
                Clear
              </button>
            )}

            {/* Central Autocomplete Dropdown */}
            {suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-zinc-950 border border-gray-150 dark:border-zinc-800 rounded-2xl shadow-xl max-h-60 overflow-y-auto z-50 divide-y divide-gray-50 dark:divide-zinc-900/60">
                {suggestions.map(item => (
                  <div
                    key={`center-${item.symbol}`}
                    onClick={() => {
                      onAddTab(item.symbol);
                      setSearchVal('');
                      setSuggestions([]);
                    }}
                    className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-zinc-900/50 cursor-pointer flex items-center justify-between text-left transition-colors"
                  >
                    <div>
                      <span className="font-extrabold text-sm font-mono text-gray-950 dark:text-white mr-2">
                        {item.symbol}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[10px] uppercase font-mono font-bold bg-gray-100 dark:bg-zinc-900 text-gray-500 dark:text-gray-400 px-1.5 py-0.5 rounded">
                        {item.exchange}
                      </span>
                      <span className="text-[9px] uppercase font-mono font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded">
                        {item.type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </form>

          <p className="text-center text-[11px] text-gray-400 dark:text-gray-500 mt-3 font-display">
            Pressing Enter launches a live updating trend chart workspace tab for that asset.
          </p>
        </div>

        {/* 1.5 Real-Time Ticker Train aligned exactly to the bottom fold */}
        <div id="home-ticker-train" className="w-full mb-8">
          <TickerTape
            stocks={stocks}
            symbols={STOCK_PRESETS.list}
            onSelectStock={onAddTab}
          />
        </div>
      </div>

      {/* 2. Floating Sticky Search Bar (Only visible when user scrolls down past the hero fold) */}
      <div
        id="home-search-sticky-container"
        className={`fixed top-[58px] lg:top-[66px] left-0 right-0 z-40 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-md py-3 border-b border-gray-200 dark:border-zinc-800 shadow-md px-4 transition-all duration-300 ${
          isStuck ? 'translate-y-0 opacity-100 pointer-events-auto' : '-translate-y-12 opacity-0 pointer-events-none'
        }`}
      >
        <div className="w-full max-w-4xl mx-auto">
          <form onSubmit={handleSubmit} className="relative w-full shadow-sm rounded-2xl group">
            <input
              id="home-sticky-search-bar"
              type="text"
              placeholder="Type stock ticker (e.g. AAPL, NVDA, INFY, HDFCBANK) & press Enter..."
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              className="w-full pl-11 pr-12 bg-gray-50 dark:bg-zinc-900/60 border border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700 rounded-xl focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white transition-all duration-200 font-sans py-2 text-sm"
            />
            <Search className="absolute left-3.5 text-gray-400 group-focus-within:text-blue-500 transition-colors top-3 w-4 h-4" />
            {searchVal && (
              <button
                type="button"
                onClick={() => {
                  setSearchVal('');
                  setSuggestions([]);
                }}
                className="absolute right-4 text-xs font-semibold text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer top-2.5"
              >
                Clear
              </button>
            )}

            {/* Sticky Autocomplete Dropdown */}
            {suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-zinc-950 border border-gray-150 dark:border-zinc-800 rounded-xl shadow-xl max-h-60 overflow-y-auto z-50 divide-y divide-gray-50 dark:divide-zinc-900/60">
                {suggestions.map(item => (
                  <div
                    key={`sticky-${item.symbol}`}
                    onClick={() => {
                      onAddTab(item.symbol);
                      setSearchVal('');
                      setSuggestions([]);
                    }}
                    className="px-4 py-2 hover:bg-gray-50 dark:hover:bg-zinc-900/50 cursor-pointer flex items-center justify-between text-left transition-colors"
                  >
                    <div>
                      <span className="font-extrabold text-xs font-mono text-gray-950 dark:text-white mr-2">
                        {item.symbol}
                      </span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <span className="text-[9px] uppercase font-mono font-bold bg-gray-100 dark:bg-zinc-900 text-gray-500 dark:text-gray-400 px-1 py-0.5 rounded">
                        {item.exchange}
                      </span>
                      <span className="text-[8px] uppercase font-mono font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-1 py-0.5 rounded">
                        {item.type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      </div>

      {/* 3. Main Grid Layout: left side features, right side watchlist */}
      <div id="home-dashboard-grid" className="max-w-7xl mx-auto px-4 pb-32 grid grid-cols-1 lg:grid-cols-12 gap-8 mt-4">
        
        {/* Left Side: Heat Map */}
        <div id="home-left-workspace" className="col-span-1 lg:col-span-8 space-y-8">
          
          {/* Interactive Live Heat Map Panel */}
          <div id="market-heatmap-panel" className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 pb-2">
              <div>
                <h2 className="text-sm font-semibold tracking-wider text-gray-400 dark:text-zinc-500 uppercase font-mono">
                  Live Market Heat Map
                </h2>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 font-sans">
                  Sectors block intensity changes dynamically in real-time. Click to inspect chart.
                </p>
              </div>
              <div className="flex items-center space-x-3 text-xs font-mono text-gray-400">
                <span className="flex items-center"><span className="w-2.5 h-2.5 bg-rose-600 rounded mr-1" /> Loss</span>
                <span className="flex items-center"><span className="w-2.5 h-2.5 bg-zinc-400 rounded mr-1" /> Flat</span>
                <span className="flex items-center"><span className="w-2.5 h-2.5 bg-emerald-600 rounded mr-1" /> Gain</span>
              </div>
            </div>

            {/* Treemap/Bento block heatmap layout */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {Object.keys(stocks).map(symbol => {
                const stock = stocks[symbol];
                const bgClass = getHeatmapBg(stock.changePercent);
                const isPositive = stock.changePercent >= 0;

                return (
                  <div
                    key={symbol}
                    id={`heatmap-cell-${symbol}`}
                    onClick={() => onAddTab(symbol)}
                    className={`p-4 rounded-xl border flex flex-col justify-between h-28 cursor-pointer shadow-xs transition-all duration-200 select-none ${bgClass}`}
                  >
                    <div className="flex items-start justify-between w-full">
                      <div className="flex flex-col">
                        <span className="font-extrabold text-sm font-mono tracking-tight">{symbol}</span>
                        <span className="text-[10px] opacity-75 truncate max-w-[100px] leading-tight font-medium">
                          {stock.category}
                        </span>
                      </div>
                      <span className="text-[10px] opacity-80 uppercase font-mono">
                        {stock.exchange || 'USD'}
                      </span>
                    </div>

                    <div className="text-left">
                      <p className="text-[10px] opacity-75 leading-none">Last price</p>
                      <p className="text-sm font-bold font-mono mt-0.5">
                        {formatStockPrice(symbol, stock.price)}
                      </p>
                      <span className="text-[11px] font-black font-mono block mt-0.5">
                        {isPositive ? '▲' : '▼'} {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Create Watchlist */}
        <div id="home-right-watchlist" className="col-span-1 lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-zinc-900 border border-gray-150 dark:border-zinc-800 rounded-3xl p-6 shadow-sm">
            
            {/* Watchlist Header */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-display font-semibold text-gray-900 dark:text-white flex items-center space-x-2">
                <span>Create Watchlist</span>
              </h2>
              <SlidersHorizontal className="w-4.5 h-4.5 text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer" />
            </div>

            {/* Watchlist Custom Search/Add Row */}
            <form onSubmit={handleAddCustomWatchlist} className="mb-6 flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Add stock to watchlist..."
                  value={addTickerInput}
                  onChange={e => setAddTickerInput(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 text-xs bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900 dark:text-white"
                />
                {addTickerInput && (
                  <button
                    type="button"
                    onClick={() => setAddTickerInput('')}
                    className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center justify-center min-w-[50px]"
              >
                {addSuccess ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              </button>
            </form>

            {/* Watchlist Items matching screenshot */}
            <div id="watchlist-items-list" className="space-y-4">
              {watchlist.map(symbol => {
                const stock = stocks[symbol];
                if (!stock) return null;
                const isPositive = stock.changePercent >= 0;

                return (
                  <div
                    key={symbol}
                    id={`watchlist-item-${symbol}`}
                    className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-zinc-800/40 cursor-pointer transition-all duration-150 border border-transparent hover:border-gray-100 dark:hover:border-zinc-850 group"
                    onClick={() => onAddTab(symbol)}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      {/* Brand Logo Card */}
                      {renderLogo(symbol, stock.color)}
                      
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-900 dark:text-white truncate font-display group-hover:text-blue-500">
                          {stock.name}
                        </p>
                        <p className="text-[10px] text-gray-400 dark:text-zinc-500 font-mono mt-0.5">
                          {symbol} • {stock.exchange || 'NYSE'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3.5">
                      <div className="text-right">
                        <p className="text-xs font-bold text-gray-900 dark:text-white font-mono">
                          {formatStockPrice(symbol, stock.price)}
                        </p>
                        <span className={`text-[10px] font-semibold font-mono flex items-center justify-end mt-0.5 ${
                          isPositive ? 'text-emerald-600' : 'text-rose-600'
                        }`}>
                          {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
                        </span>
                      </div>

                      {/* Favorite Watchlist Trigger Star (Amber when active) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(symbol);
                        }}
                        className="p-1 rounded-full text-amber-500 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                        title="Remove from watchlist"
                      >
                        <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {watchlist.length === 0 && (
                <div className="text-center py-10">
                  <p className="text-xs text-gray-400 dark:text-zinc-500">Your watchlist is empty.</p>
                  <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-1">Search stocks or add symbols above to start monitoring.</p>
                </div>
              )}
            </div>

            {/* Quick Suggestions to add */}
            <div className="mt-6 pt-5 border-t border-gray-100 dark:border-zinc-800">
              <p className="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wider font-mono mb-2">
                Suggested Assets
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STOCK_PRESETS.list.filter(s => !watchlist.includes(s)).slice(0, 5).map(symbol => (
                  <button
                    key={symbol}
                    onClick={() => onToggleWatchlist(symbol)}
                    className="px-2.5 py-1 text-[10px] font-semibold bg-gray-50 hover:bg-gray-100 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white rounded-lg border border-gray-100 dark:border-zinc-800 cursor-pointer transition-colors"
                  >
                    + {symbol}
                  </button>
                ))}
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};
