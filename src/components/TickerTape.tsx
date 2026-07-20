import React from 'react';
import { StockInfo } from '../types';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface TickerTapeProps {
  stocks: Record<string, StockInfo>;
  symbols: string[];
  onSelectStock: (symbol: string) => void;
}

export const TickerTape: React.FC<TickerTapeProps> = ({ stocks, symbols, onSelectStock }) => {
  // Render a tiny responsive SVG sparkline path for a given stock history
  const renderSparkline = (history: { price: number }[], color: string) => {
    if (!history || history.length < 2) return null;
    
    // Take the last 10 points
    const points = history.slice(-10);
    const prices = points.map(p => p.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const range = max - min === 0 ? 1 : max - min;

    const width = 50;
    const height = 20;
    const padding = 2;

    // Map prices to coordinate strings
    const coords = points.map((p, index) => {
      const x = (index / (points.length - 1)) * (width - padding * 2) + padding;
      // Invert Y because SVG coordinates start from top-left
      const y = height - ((p.price - min) / range) * (height - padding * 2) - padding;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

    return (
      <svg className="w-12 h-6 flex-shrink-0" viewBox={`0 0 ${width} ${height}`}>
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coords}
        />
      </svg>
    );
  };

  // We duplicate the list to make the infinite marquee animation seamless
  const doubledSymbols = [...symbols, ...symbols, ...symbols];

  return (
    <div className="w-full bg-white dark:bg-[#121212] py-3 overflow-hidden select-none transition-all duration-200 relative">
      {/* Decorative gradient shadows on left & right edge */}
      <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-white dark:from-[#121212] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-white dark:from-[#121212] to-transparent z-10 pointer-events-none" />

      {/* Marquee Train Wrapper */}
      <div className="animate-marquee flex items-center space-x-6">
        {doubledSymbols.map((symbol, idx) => {
          const stock = stocks[symbol];
          if (!stock) return null;

          const isUp = stock.change >= 0;
          const trendColor = isUp ? '#22c55e' : '#ef4444'; // green-500 or red-500

          return (
            <div
              key={`${symbol}-${idx}`}
              onClick={() => onSelectStock(symbol)}
              className="flex items-center space-x-3 bg-gray-50/60 dark:bg-zinc-900/40 hover:bg-gray-100/80 dark:hover:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800 rounded-xl px-3 py-1.5 transition-all duration-200 cursor-pointer flex-shrink-0 font-display hover:scale-[1.02]"
              title={`Click to analyze ${symbol}`}
            >
              {/* Indicator Dot */}
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ backgroundColor: stock.color }}
              />

              {/* Ticker Info */}
              <div className="flex flex-col">
                <span className="text-xs font-mono font-bold text-gray-900 dark:text-gray-100">{symbol}</span>
                <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium uppercase">{stock.category.split(' ')[0]}</span>
              </div>

              {/* Price & Change */}
              <div className="flex flex-col items-end">
                <span className="text-xs font-mono font-bold text-gray-900 dark:text-gray-100">
                  ${stock.price.toFixed(2)}
                </span>
                <span
                  className="text-[9px] font-mono font-semibold flex items-center"
                  style={{ color: trendColor }}
                >
                  {isUp ? '+' : ''}
                  {stock.changePercent.toFixed(2)}%
                </span>
              </div>

              {/* Real-time Sparkline Mini-graph */}
              <div className="pl-1 flex items-center">
                {renderSparkline(stock.history, trendColor)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
