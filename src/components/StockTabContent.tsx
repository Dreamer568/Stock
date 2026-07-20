import React, { useState, useEffect } from 'react';
import {
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  Area,
  LineChart,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Clock,
  Play,
  Pause,
  RefreshCw,
  Info,
  DollarSign,
  Briefcase,
  ChevronRight,
  ChevronDown,
  HelpCircle,
  Sparkles,
  Layers,
  FileText,
  Calendar,
  Activity,
  ExternalLink,
  Globe,
} from 'lucide-react';
import { StockInfo } from '../types';
import { STOCK_PRESETS } from '../stockDatabase';

interface StockTabContentProps {
  stock: StockInfo;
  isPaused: boolean;
  onTogglePlayPause: () => void;
  onRefreshData: () => void;
  onSymbolChange: (newSymbol: string) => void;
  darkMode: boolean;
}

// Helper functions for Technical Indicators
function calculateSMA(data: any[], windowSize: number) {
  return data.map((d, idx) => {
    if (idx < windowSize - 1) return { ...d, [`sma_${windowSize}`]: null };
    const sum = data.slice(idx - windowSize + 1, idx + 1).reduce((acc, curr) => acc + curr.price, 0);
    return { ...d, [`sma_${windowSize}`]: Number((sum / windowSize).toFixed(2)) };
  });
}

function calculateBollingerBands(data: any[], windowSize = 20, numSD = 2) {
  return data.map((d, idx) => {
    if (idx < windowSize - 1) {
      return { ...d, bb_middle: null, bb_upper: null, bb_lower: null };
    }
    const slice = data.slice(idx - windowSize + 1, idx + 1);
    const sum = slice.reduce((acc, curr) => acc + curr.price, 0);
    const mean = sum / windowSize;
    
    const variance = slice.reduce((acc, curr) => acc + Math.pow(curr.price - mean, 2), 0) / windowSize;
    const sd = Math.sqrt(variance);
    
    return {
      ...d,
      bb_middle: Number(mean.toFixed(2)),
      bb_upper: Number((mean + numSD * sd).toFixed(2)),
      bb_lower: Number((mean - numSD * sd).toFixed(2)),
    };
  });
}

function calculateRSI(data: any[], period = 14) {
  if (data.length <= period) return data.map(d => ({ ...d, rsi: null }));
  
  let uValues: number[] = [];
  let dValues: number[] = [];
  
  for (let i = 1; i < data.length; i++) {
    const change = data[i].price - data[i - 1].price;
    if (change > 0) {
      uValues.push(change);
      dValues.push(0);
    } else {
      uValues.push(0);
      dValues.push(Math.abs(change));
    }
  }
  
  return data.map((d, idx) => {
    if (idx < period) {
      return { ...d, rsi: null };
    }
    
    const sliceU = uValues.slice(idx - period, idx);
    const sliceD = dValues.slice(idx - period, idx);
    
    const avgU = sliceU.reduce((a, b) => a + b, 0) / period;
    const avgD = sliceD.reduce((a, b) => a + b, 0) / period;
    
    if (avgD === 0) {
      return { ...d, rsi: 100 };
    }
    const rs = avgU / avgD;
    const rsiVal = 100 - (100 / (1 + rs));
    return { ...d, rsi: Number(rsiVal.toFixed(2)) };
  });
}

export const apiCache = {
  history: {} as Record<string, any[]>,      // key: `${symbol}_${period}`
  info: {} as Record<string, any>,          // key: `${symbol}`
  financials: {} as Record<string, any>,    // key: `${symbol}`
  actions: {} as Record<string, any[]>,     // key: `${symbol}`
  options: {} as Record<string, string[]>,   // key: `${symbol}`
  aiAnalysis: {} as Record<string, any>,    // key: `${symbol}`
};

export const StockTabContent: React.FC<StockTabContentProps> = ({
  stock,
  isPaused,
  onTogglePlayPause,
  onRefreshData,
  onSymbolChange,
  darkMode,
}) => {
  const [activeMetric, setActiveMetric] = useState<'price' | 'volume'>('price');
  const [period, setPeriod] = useState<string>('1mo');
  const [refreshCount, setRefreshCount] = useState<number>(0);
  const [historyData, setHistoryData] = useState<any[]>(() => {
    const key = `${stock.symbol}_1mo`;
    return apiCache.history[key] || stock.history;
  });
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [infoData, setInfoData] = useState<any>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState<boolean>(false);

  // Sub-tabs below the chart
  const [activeSubTab, setActiveSubTab] = useState<'ai_analyst' | 'overview' | 'financials' | 'actions' | 'options'>('ai_analyst');
  const [financialsData, setFinancialsData] = useState<any>(null);
  const [isLoadingFinancials, setIsLoadingFinancials] = useState<boolean>(false);
  const [actionsData, setActionsData] = useState<any[] | null>(null);
  const [isLoadingActions, setIsLoadingActions] = useState<boolean>(false);
  const [optionsData, setOptionsData] = useState<string[] | null>(null);
  const [isLoadingOptions, setIsLoadingOptions] = useState<boolean>(false);

  // AI Analysis states
  const [aiAnalysisData, setAiAnalysisData] = useState<any>(null);
  const [isLoadingAiAnalysis, setIsLoadingAiAnalysis] = useState<boolean>(false);
  const [aiAnalysisError, setAiAnalysisError] = useState<string | null>(null);

  // Technical Indicators toggles
  const [showSMA5, setShowSMA5] = useState(false);
  const [showSMA20, setShowSMA20] = useState(false);
  const [showBollinger, setShowBollinger] = useState(false);
  const [showRSI, setShowRSI] = useState(false);

  const isUp = stock.change >= 0;

  // Sync historical prices from live API based on Period and Symbol
  useEffect(() => {
    let interval = '1d';
    if (period === '1d') interval = '5m';
    else if (period === '5d') interval = '1h';
    else interval = '1d';

    const historyKey = `${stock.symbol}_${period}`;
    const infoKey = stock.symbol;

    const cachedHistory = apiCache.history[historyKey];
    if (cachedHistory) {
      setHistoryData(cachedHistory);
    } else {
      setHistoryData(stock.history);
      const loadHistory = async () => {
        setIsLoadingHistory(true);
        try {
          const res = await fetch(
            `https://impaired-creature-staging.ngrok-free.dev/api/history/${stock.symbol}?period=${period}&interval=${interval}`,
            { headers: { 'ngrok-skip-browser-warning': 'any-value' } }
          );
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
              const mapped = data.map((point: any) => {
                let label = point.Date;
                if (label) {
                  if (label.includes('T')) {
                    const dt = new Date(label);
                    label = period === '1d' 
                      ? dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
                  } else {
                    const dt = new Date(label);
                    label = dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
                  }
                }
                return {
                  time: label || '',
                  price: point.Close,
                  volume: point.Volume,
                  open: point.Open,
                  high: point.High,
                  low: point.Low,
                };
              });
              apiCache.history[historyKey] = mapped;
              setHistoryData(mapped);
            }
          } else {
            setHistoryData(stock.history);
          }
        } catch (err) {
          console.error('Error loading history:', err);
          setHistoryData(stock.history);
        } finally {
          setIsLoadingHistory(false);
        }
      };
      loadHistory();
    }

    const cachedInfo = apiCache.info[infoKey];
    if (cachedInfo) {
      setInfoData(cachedInfo);
    } else {
      setInfoData(null);
      const loadInfo = async () => {
        setIsLoadingInfo(true);
        try {
          const res = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/info/${stock.symbol}`, {
            headers: { 'ngrok-skip-browser-warning': 'any-value' }
          });
          if (res.ok) {
            const data = await res.json();
            apiCache.info[infoKey] = data;
            setInfoData(data);
          } else {
            setInfoData(null);
          }
        } catch (err) {
          console.error('Error loading info:', err);
          setInfoData(null);
        } finally {
          setIsLoadingInfo(false);
        }
      };
      loadInfo();
    }
    
    // Sync sub-tab data with cache or reset to null
    const cachedFinancials = apiCache.financials[infoKey];
    setFinancialsData(cachedFinancials || null);

    const cachedActions = apiCache.actions[infoKey];
    setActionsData(cachedActions || null);

    const cachedOptions = apiCache.options[infoKey];
    setOptionsData(cachedOptions || null);

    const cachedAiAnalysis = apiCache.aiAnalysis[infoKey];
    setAiAnalysisData(cachedAiAnalysis || null);

    setActiveSubTab('ai_analyst');
  }, [stock.symbol, period, refreshCount]);

  // Automatic sub-tab data fetch manager
  useEffect(() => {
    handleLoadSecondaryTab(activeSubTab);
  }, [stock.symbol, activeSubTab, refreshCount, infoData]);

  // Load secondary sub-tab data on click
  const handleLoadSecondaryTab = async (tabName: 'ai_analyst' | 'overview' | 'financials' | 'actions' | 'options') => {
    setActiveSubTab(tabName);
    const infoKey = stock.symbol;

    if (tabName === 'ai_analyst') {
      const cached = apiCache.aiAnalysis[infoKey];
      if (cached) {
        setAiAnalysisData(cached);
        return;
      }
      setIsLoadingAiAnalysis(true);
      setAiAnalysisError(null);
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            symbol: stock.symbol,
            name: infoData?.longName || stock.name,
            price: stock.price,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.analysis) {
            apiCache.aiAnalysis[infoKey] = data;
            setAiAnalysisData(data);
          } else {
            setAiAnalysisError(data.error || "Failed to generate stock analysis");
          }
        } else {
          const errData = await res.json();
          setAiAnalysisError(errData.error || "Failed to contact analysis server");
        }
      } catch (err: any) {
        console.error("Error loading AI analysis:", err);
        setAiAnalysisError(err.message || "Failed to fetch AI analysis report");
      } finally {
        setIsLoadingAiAnalysis(false);
      }
    } else if (tabName === 'financials') {
      const cached = apiCache.financials[infoKey];
      if (cached) {
        setFinancialsData(cached);
        return;
      }
      setIsLoadingFinancials(true);
      try {
        const res = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/financials/${stock.symbol}`, {
          headers: { 'ngrok-skip-browser-warning': 'any-value' }
        });
        if (res.ok) {
          const data = await res.json();
          apiCache.financials[infoKey] = data;
          setFinancialsData(data);
        }
      } catch (err) {
        console.error('Error loading financials:', err);
      } finally {
        setIsLoadingFinancials(false);
      }
    } else if (tabName === 'actions') {
      const cached = apiCache.actions[infoKey];
      if (cached) {
        setActionsData(cached);
        return;
      }
      setIsLoadingActions(true);
      try {
        const res = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/actions/${stock.symbol}`, {
          headers: { 'ngrok-skip-browser-warning': 'any-value' }
        });
        if (res.ok) {
          const data = await res.json();
          apiCache.actions[infoKey] = data;
          setActionsData(data);
        }
      } catch (err) {
        console.error('Error loading actions:', err);
      } finally {
        setIsLoadingActions(false);
      }
    } else if (tabName === 'options') {
      const cached = apiCache.options[infoKey];
      if (cached) {
        setOptionsData(cached);
        return;
      }
      setIsLoadingOptions(true);
      try {
        const res = await fetch(`https://impaired-creature-staging.ngrok-free.dev/api/options/${stock.symbol}`, {
          headers: { 'ngrok-skip-browser-warning': 'any-value' }
        });
        if (res.ok) {
          const data = await res.json();
          apiCache.options[infoKey] = data;
          setOptionsData(data);
        }
      } catch (err) {
        console.error('Error loading options:', err);
      } finally {
        setIsLoadingOptions(false);
      }
    }
  };

  const handleManualRefresh = async () => {
    const historyKey = `${stock.symbol}_${period}`;
    const infoKey = stock.symbol;

    delete apiCache.history[historyKey];
    delete apiCache.info[infoKey];
    delete apiCache.financials[infoKey];
    delete apiCache.actions[infoKey];
    delete apiCache.options[infoKey];

    setFinancialsData(null);
    setActionsData(null);
    setOptionsData(null);

    setRefreshCount(prev => prev + 1);

    if (onRefreshData) {
      onRefreshData();
    }
  };

  // Compute stats on-the-fly from the active period's historical points
  const pricesList = historyData.map(h => h.price);
  const highestPrice = pricesList.length > 0 ? Math.max(...pricesList) : stock.price;
  const lowestPrice = pricesList.length > 0 ? Math.min(...pricesList) : stock.price;
  const averagePrice = pricesList.length > 0 ? pricesList.reduce((acc, curr) => acc + curr, 0) / pricesList.length : stock.price;
  const totalVolume = historyData.reduce((acc, curr) => acc + (curr.volume || 0), 0);

  // Inject technical indicators in plotted list
  let processedChartData = [...historyData];
  if (showSMA5) {
    processedChartData = calculateSMA(processedChartData, 5);
  }
  if (showSMA20) {
    processedChartData = calculateSMA(processedChartData, 20);
  }
  if (showBollinger) {
    processedChartData = calculateBollingerBands(processedChartData, 20);
  }
  if (showRSI) {
    processedChartData = calculateRSI(processedChartData, 14);
  }

  // Format currency based on asset marketplace
  const formatValueSymbol = (val: number) => {
    const isIndian = ['HDFCBANK', 'INFY', 'ICICIGI', 'TATATECH'].includes(stock.symbol);
    return isIndian
      ? `₹${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Custom tooltips to look ultra slick in both light and dark modes
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-zinc-950 border border-gray-150 dark:border-zinc-800 rounded-xl p-3 shadow-xl font-display text-gray-900 dark:text-gray-100 z-50">
          <p className="text-[10px] text-gray-400 dark:text-zinc-500 font-mono font-bold uppercase">{payload[0].payload.time}</p>
          <p className="text-xs font-mono font-bold text-gray-950 dark:text-white mt-1">
            Price: {formatValueSymbol(payload[0].value)}
          </p>
          {payload[0].payload.volume && (
            <p className="text-[10px] text-gray-500 dark:text-gray-400 font-mono mt-0.5">
              Vol: {payload[0].payload.volume.toLocaleString()}
            </p>
          )}
          {payload.map((item: any) => {
            if (item.dataKey !== 'price' && item.dataKey !== 'volume' && item.value !== null) {
              return (
                <p key={item.dataKey} className="text-[10px] font-mono mt-0.5" style={{ color: item.color }}>
                  {item.name}: {Number(item.value).toFixed(2)}
                </p>
              );
            }
            return null;
          })}
        </div>
      );
    }
    return null;
  };

  // Secondary sub-tab rendering options
  const renderOverviewSubTab = () => {
    if (isLoadingInfo) {
      return (
        <div className="p-8 text-center">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-500 mx-auto" />
          <p className="text-xs text-gray-400 mt-2">Loading corporate overview...</p>
        </div>
      );
    }

    if (!infoData) {
      return (
        <div className="text-left py-4">
          <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Company Information</p>
          <p className="text-xs text-gray-400 leading-relaxed mb-4">
            No long-form description is available for {stock.symbol} in Yahoo Finance.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="flex justify-between border-b border-gray-50 dark:border-zinc-800/50 pb-2">
              <span className="text-gray-400">Sector</span>
              <span className="text-gray-900 dark:text-white">{stock.category}</span>
            </div>
            <div className="flex justify-between border-b border-gray-50 dark:border-zinc-800/50 pb-2">
              <span className="text-gray-400">Listed Symbol</span>
              <span className="text-gray-900 dark:text-white">{stock.symbol}</span>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">
        <div className="lg:col-span-2 space-y-4">
          <h4 className="text-sm font-semibold text-gray-950 dark:text-white">Business Summary</h4>
          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed max-h-48 overflow-y-auto pr-1">
            {infoData.longBusinessSummary || `Corporate profile for ${stock.symbol}`}
          </p>
          {infoData.website && (
            <a
              href={infoData.website}
              target="_blank"
              referrerPolicy="no-referrer"
              className="inline-flex items-center text-xs font-bold text-blue-500 hover:text-blue-700 font-mono"
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1" /> Visit Official Website
            </a>
          )}
        </div>
        <div className="space-y-4 bg-gray-50/50 dark:bg-zinc-950/20 p-4 rounded-2xl border border-gray-150/60 dark:border-zinc-800/50">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 font-mono">Key Financial Metrics</h4>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between border-b border-gray-100 dark:border-zinc-800 pb-1.5">
              <span className="text-gray-400">Sector</span>
              <span className="font-bold text-gray-800 dark:text-gray-200">{infoData.sector || stock.category}</span>
            </div>
            <div className="flex justify-between border-b border-gray-100 dark:border-zinc-800 pb-1.5">
              <span className="text-gray-400">Industry</span>
              <span className="font-bold text-gray-800 dark:text-gray-200 truncate max-w-[140px]">{infoData.industry || 'N/A'}</span>
            </div>
            <div className="flex justify-between border-b border-gray-100 dark:border-zinc-800 pb-1.5">
              <span className="text-gray-400">Market Cap</span>
              <span className="font-bold text-gray-800 dark:text-gray-200">
                {infoData.marketCap ? `${(infoData.marketCap / 1e9).toFixed(2)}B` : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between border-b border-gray-100 dark:border-zinc-800 pb-1.5">
              <span className="text-gray-400">Trailing P/E</span>
              <span className="font-bold text-gray-800 dark:text-gray-200">{infoData.trailingPE?.toFixed(2) || 'N/A'}</span>
            </div>
            <div className="flex justify-between border-b border-gray-100 dark:border-zinc-800 pb-1.5">
              <span className="text-gray-400">Dividend Yield</span>
              <span className="font-bold text-gray-800 dark:text-gray-200">{infoData.dividendRate ? `${infoData.dividendRate}%` : 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">52W Range</span>
              <span className="font-bold text-gray-800 dark:text-gray-200">
                {infoData.fiftyTwoWeekLow && infoData.fiftyTwoWeekHigh
                  ? `${infoData.fiftyTwoWeekLow.toFixed(1)} - ${infoData.fiftyTwoWeekHigh.toFixed(1)}`
                  : 'N/A'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderAiAnalystSubTab = () => {
    if (isLoadingAiAnalysis) {
      return (
        <div className="p-8 text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full border-4 border-blue-500/20 animate-pulse" />
            <RefreshCw className="w-16 h-16 animate-spin text-blue-500" />
            <Sparkles className="w-6 h-6 text-blue-400 absolute inset-0 m-auto animate-pulse" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-805 dark:text-gray-200">Consulting Gemini Market Intelligence...</p>
            <p className="text-xs text-gray-400 mt-1">Analyzing SEC filings, scouring search grounding indexes, and synthesizing price-news correlations.</p>
          </div>
        </div>
      );
    }

    if (aiAnalysisError) {
      return (
        <div className="p-8 text-center bg-red-50/50 dark:bg-red-950/10 rounded-2xl border border-red-100 dark:border-red-900/30">
          <Info className="w-8 h-8 text-red-500 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white">AI Analyst Unavailable</h4>
          <p className="text-xs text-red-600 dark:text-red-450 mt-1 max-w-md mx-auto">{aiAnalysisError}</p>
          <button
            onClick={() => {
              const infoKey = stock.symbol;
              delete apiCache.aiAnalysis[infoKey];
              handleLoadSecondaryTab('ai_analyst');
            }}
            className="mt-4 px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-xs font-semibold rounded-xl transition shadow-xs cursor-pointer"
          >
            Retry Analysis
          </button>
        </div>
      );
    }

    if (!aiAnalysisData) return <div className="text-sm text-gray-450">No AI analysis report loaded.</div>;

    // Support both the direct analysis and wrapped responses gracefully
    const data = aiAnalysisData.analysis || aiAnalysisData;
    const isFallback = aiAnalysisData.isFallback ?? false;
    const sources = aiAnalysisData.sources || [];

    const recColor = data.recommendation === 'BUY' 
      ? 'text-green-600 dark:text-green-400 bg-green-50/80 dark:bg-green-950/30 border-green-200/50 dark:border-green-900/40' 
      : data.recommendation === 'SELL'
        ? 'text-red-600 dark:text-red-400 bg-red-50/80 dark:bg-red-950/30 border-red-200/50 dark:border-red-900/40'
        : 'text-amber-600 dark:text-amber-400 bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/50 dark:border-amber-900/40';

    return (
      <div className="space-y-8 text-left animate-fade-in">
        
        {/* Recommendation Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={`lg:col-span-1 rounded-2xl border p-5 flex flex-col justify-between ${recColor}`}>
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold tracking-widest uppercase opacity-75">
                  Gemini AI Rating
                </span>
                {isFallback && (
                  <span className="text-[9px] font-mono font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded border border-amber-500/20 animate-pulse">
                    Demo Mode
                  </span>
                )}
              </div>
              <h3 className="text-4xl font-display font-extrabold tracking-tight mt-1">
                {data.recommendation}
              </h3>
              <p className="text-xs font-medium mt-3 leading-relaxed opacity-90">
                {data.summary}
              </p>
            </div>
            
            <div className="mt-6 pt-4 border-t border-current/10">
              <div className="flex justify-between text-xs font-mono font-semibold">
                <span>Confidence Index</span>
                <span>{data.confidence}%</span>
              </div>
              <div className="w-full bg-current/10 h-1.5 rounded-full mt-2 overflow-hidden">
                <div 
                  className="bg-current h-1.5 rounded-full transition-all duration-1000"
                  style={{ width: `${data.confidence}%` }}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-gray-50/30 dark:bg-zinc-900/20 border border-gray-150/60 dark:border-zinc-800/45 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-xs font-mono font-bold tracking-wider text-green-600 dark:text-green-400 uppercase flex items-center mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-2" />
                Catalysts & Pros
              </h4>
              <ul className="space-y-2.5 text-xs text-gray-600 dark:text-gray-300">
                {data.pros?.map((pro: string, i: number) => (
                  <li key={i} className="flex items-start">
                    <span className="text-green-500 mr-1.5 flex-shrink-0">✓</span>
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-mono font-bold tracking-wider text-red-600 dark:text-red-400 uppercase flex items-center mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-2" />
                Risks & Cons
              </h4>
              <ul className="space-y-2.5 text-xs text-gray-650 dark:text-gray-300">
                {data.cons?.map((con: string, i: number) => (
                  <li key={i} className="flex items-start">
                    <span className="text-red-500 mr-1.5 flex-shrink-0">⚠</span>
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Live News grounding feed */}
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-gray-950 dark:text-white flex items-center">
            <span className="p-1 rounded-md bg-blue-500/10 text-blue-500 mr-2">
              <Activity className="w-4 h-4" />
            </span>
            Real-Time Catalysts & Market News
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.news?.map((item: any, i: number) => {
              const impactColor = item.impact === 'Positive'
                ? 'bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400 border-green-100 dark:border-green-900/30'
                : item.impact === 'Negative'
                  ? 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-100 dark:border-red-900/30'
                  : 'bg-gray-50 dark:bg-zinc-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-zinc-700';

              const CardTag = item.url ? 'a' : 'div';
              const cardProps = item.url ? {
                href: item.url,
                target: "_blank",
                referrerPolicy: "no-referrer" as const,
                className: "bg-white dark:bg-zinc-950/30 border border-gray-150/60 dark:border-zinc-800/40 rounded-2xl p-4 shadow-2xs flex flex-col justify-between hover:border-indigo-400/70 dark:hover:border-indigo-500/50 hover:bg-white/90 dark:hover:bg-zinc-900/35 hover:shadow-xs cursor-pointer group transition-all duration-200"
              } : {
                className: "bg-white dark:bg-zinc-950/30 border border-gray-150/60 dark:border-zinc-800/40 rounded-2xl p-4 shadow-2xs flex flex-col justify-between"
              };

              return (
                <CardTag key={i} {...cardProps}>
                  <div className="space-y-2.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-mono text-gray-400 font-bold uppercase">
                        {item.source}
                      </span>
                      <div className="flex items-center space-x-1.5">
                        <span className={`text-[9px] font-semibold px-2 py-0.5 rounded border ${impactColor}`}>
                          {item.impact}
                        </span>
                        {item.url && (
                          <ExternalLink className="w-3 h-3 text-gray-400 group-hover:text-indigo-500 transition-colors duration-150" />
                        )}
                      </div>
                    </div>
                    <h5 className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors duration-150 leading-snug">
                      {item.headline}
                    </h5>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                  {item.url && (
                    <div className="mt-3 pt-3 border-t border-gray-50 dark:border-zinc-900/50 flex justify-end">
                      <span className="inline-flex items-center text-[10px] font-bold text-indigo-600 dark:text-indigo-400 group-hover:text-indigo-700 font-mono">
                        Source Article <ExternalLink className="w-2.5 h-2.5 ml-1" />
                      </span>
                    </div>
                  )}
                </CardTag>
              );
            })}
          </div>
        </div>

        {/* Hidden potential related stocks */}
        <div className="bg-gradient-to-br from-blue-50/20 to-indigo-50/10 dark:from-zinc-950/20 dark:to-zinc-950/10 border border-blue-100/60 dark:border-zinc-850 rounded-2xl p-5 space-y-4">
          <div className="flex items-center">
            <span className="p-1 rounded-md bg-indigo-500/10 text-indigo-500 mr-2">
              <Sparkles className="w-4 h-4" />
            </span>
            <h4 className="text-sm font-semibold text-gray-950 dark:text-white">
              Under-The-Radar Value Candidates
            </h4>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-2xl leading-relaxed">
            These less-known companies share a critical strategic link (such as direct supply-chain relationships, platform partners, or highly promising niche competitors) with {stock.symbol}, and represent high investment potential.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {data.hiddenPotential?.map((item: any, i: number) => (
              <a
                key={i}
                href={`https://finance.yahoo.com/quote/${item.symbol}`}
                target="_blank"
                referrerPolicy="no-referrer"
                className="bg-white/60 dark:bg-zinc-900/20 border border-gray-200/50 dark:border-zinc-800/40 rounded-xl p-4 flex flex-col justify-between hover:border-indigo-400/70 dark:hover:border-indigo-500/50 hover:bg-white/90 dark:hover:bg-zinc-900/35 hover:shadow-xs cursor-pointer group transition-all duration-200"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-baseline space-x-2">
                      <span className="text-xs font-mono font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded group-hover:bg-indigo-500 group-hover:text-white transition-colors duration-150">
                        {item.symbol}
                      </span>
                      <span className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors duration-150">{item.name}</span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-gray-350 group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-colors duration-150" />
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider font-mono mt-2">Strategic Link</p>
                    <p className="text-xs text-gray-600 dark:text-gray-300 font-medium mt-0.5 leading-relaxed">{item.relation}</p>
                  </div>
                  <div className="mt-2">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider font-mono">Opportunity Thesis</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">{item.whyPromising}</p>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Grounded Sources Footer */}
        {sources.length > 0 && (
          <div className="pt-6 border-t border-gray-150/60 dark:border-zinc-800/50">
            <p className="text-[10px] font-mono font-bold text-gray-400 dark:text-zinc-505 uppercase tracking-widest flex items-center mb-2.5">
              <Globe className="w-3.5 h-3.5 mr-1.5 text-blue-500 animate-pulse" />
              Verified Search Grounding References
            </p>
            <div className="flex flex-wrap gap-2">
              {sources.map((source: any, i: number) => (
                <a
                  key={i}
                  href={source.uri}
                  target="_blank"
                  referrerPolicy="no-referrer"
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-gray-150/65 dark:border-zinc-850 bg-gray-50/40 dark:bg-zinc-900/40 hover:bg-gray-100/50 dark:hover:bg-zinc-800/50 text-[11px] font-medium text-gray-600 dark:text-gray-300 transition duration-150 cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                  <span className="max-w-[240px] truncate">{source.title}</span>
                  <ExternalLink className="w-3 h-3 text-gray-400" />
                </a>
              ))}
            </div>
          </div>
        )}

      </div>
    );
  };

  const renderFinancialsSubTab = () => {
    if (isLoadingFinancials) {
      return (
        <div className="p-8 text-center">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-500 mx-auto" />
          <p className="text-xs text-gray-400 mt-2">Loading corporate accounting sheets...</p>
        </div>
      );
    }

    if (!financialsData) return <div className="text-sm text-gray-400">No financials loaded.</div>;
    
    const isIndian = ['HDFCBANK', 'INFY', 'ICICIGI', 'TATATECH'].includes(stock.symbol);
    const currencySym = isIndian ? '₹' : '$';

    const income = financialsData.income_statement || {};
    const balance = financialsData.balance_sheet || {};
    const cash = financialsData.cash_flow || {};
    
    const dates = Array.from(new Set([
      ...Object.keys(income),
      ...Object.keys(balance),
      ...Object.keys(cash)
    ])).sort((a, b) => b.localeCompare(a)); // Sort descending

    if (dates.length === 0) {
      return (
        <div className="p-8 text-center text-gray-500 dark:text-gray-400">
          No historical accounting spreadsheets found.
        </div>
      );
    }

    const formatValue = (val: any) => {
      if (val === null || val === undefined) return '-';
      if (typeof val !== 'number') return val;
      if (Math.abs(val) >= 1e12) {
        return `${currencySym}${(val / 1e12).toFixed(2)}T`;
      }
      if (Math.abs(val) >= 1e9) {
        return `${currencySym}${(val / 1e9).toFixed(2)}B`;
      }
      if (Math.abs(val) >= 1e6) {
        return `${currencySym}${(val / 1e6).toFixed(2)}M`;
      }
      return `${currencySym}${val.toLocaleString()}`;
    };

    return (
      <div className="overflow-x-auto text-left">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-gray-150 dark:border-zinc-800 text-gray-400 dark:text-zinc-500">
              <th className="py-2.5 font-semibold">Reporting Period</th>
              {dates.map(date => (
                <th key={date} className="py-2.5 px-4 font-mono font-bold text-gray-800 dark:text-gray-200">
                  {date}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-gray-700 dark:text-gray-300">
            <tr className="bg-gray-50/50 dark:bg-zinc-950/20 font-bold text-gray-900 dark:text-white">
              <td className="py-2.5 pl-2" colSpan={dates.length + 1}>Income Statement</td>
            </tr>
            <tr>
              <td className="py-2.5 pl-4 text-gray-500">Total Revenue</td>
              {dates.map(date => (
                <td key={date} className="py-2.5 px-4 font-mono">{formatValue(income[date]?.['Total Revenue'] || income[date]?.['Revenue'])}</td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pl-4 text-gray-500">Gross Profit</td>
              {dates.map(date => (
                <td key={date} className="py-2.5 px-4 font-mono">{formatValue(income[date]?.['Gross Profit'])}</td>
              ))}
            </tr>
            <tr className="border-b border-gray-150 dark:border-zinc-800 font-medium">
              <td className="py-2.5 pl-4 text-gray-800 dark:text-white">Net Income</td>
              {dates.map(date => (
                <td key={date} className="py-2.5 px-4 font-mono">{formatValue(income[date]?.['Net Income'])}</td>
              ))}
            </tr>

            <tr className="bg-gray-50/50 dark:bg-zinc-950/20 font-bold text-gray-900 dark:text-white">
              <td className="py-2.5 pl-2" colSpan={dates.length + 1}>Balance Sheet</td>
            </tr>
            <tr>
              <td className="py-2.5 pl-4 text-gray-500">Total Assets</td>
              {dates.map(date => (
                <td key={date} className="py-2.5 px-4 font-mono">{formatValue(balance[date]?.['Total Assets'])}</td>
              ))}
            </tr>
            <tr className="border-b border-gray-150 dark:border-zinc-800">
              <td className="py-2.5 pl-4 text-gray-500">Total Liabilities</td>
              {dates.map(date => (
                <td key={date} className="py-2.5 px-4 font-mono">
                  {formatValue(balance[date]?.['Total Liabilities Net Minority Interest'] || balance[date]?.['Total Liabilities'])}
                </td>
              ))}
            </tr>

            <tr className="bg-gray-50/50 dark:bg-zinc-950/20 font-bold text-gray-900 dark:text-white">
              <td className="py-2.5 pl-2" colSpan={dates.length + 1}>Cash Flow History</td>
            </tr>
            <tr>
              <td className="py-2.5 pl-4 text-gray-500">Operating Cash Flow</td>
              {dates.map(date => (
                <td key={date} className="py-2.5 px-4 font-mono">{formatValue(cash[date]?.['Operating Cash Flow'])}</td>
              ))}
            </tr>
            <tr>
              <td className="py-2.5 pl-4 text-gray-500">Free Cash Flow</td>
              {dates.map(date => (
                <td key={date} className="py-2.5 px-4 font-mono">{formatValue(cash[date]?.['Free Cash Flow'])}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    );
  };

  const renderActionsSubTab = () => {
    if (isLoadingActions) {
      return (
        <div className="p-8 text-center">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-500 mx-auto" />
          <p className="text-xs text-gray-400 mt-2">Loading actions timeline...</p>
        </div>
      );
    }

    if (!actionsData) return <div className="text-sm text-gray-400">No actions loaded.</div>;
    if (actionsData.length === 0) {
      return (
        <div className="p-8 text-center text-gray-500 dark:text-gray-400">
          No corporate actions (dividends or stock splits) recorded.
        </div>
      );
    }

    const dividends = actionsData.filter(a => a.Dividends > 0);
    const splits = actionsData.filter(a => a['Stock Splits'] > 0);

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-left">
        <div>
          <h4 className="font-semibold text-gray-900 dark:text-white border-b border-gray-150 dark:border-zinc-800 pb-2 mb-3 font-display">
            Dividend Yield Payments
          </h4>
          {dividends.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {dividends.map((div, i) => (
                <div key={i} className="flex justify-between items-center py-2 border-b border-gray-50 dark:border-zinc-900">
                  <span className="font-mono text-gray-500">{div.Date.split('T')[0]}</span>
                  <span className="font-bold text-green-600 dark:text-green-400 font-mono">+${div.Dividends.toFixed(4)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 dark:text-zinc-500">No recent dividends paid.</p>
          )}
        </div>

        <div>
          <h4 className="font-semibold text-gray-900 dark:text-white border-b border-gray-150 dark:border-zinc-800 pb-2 mb-3 font-display">
            Stock Splits History
          </h4>
          {splits.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {splits.map((split, i) => (
                <div key={i} className="flex justify-between items-center py-2 border-b border-gray-50 dark:border-zinc-900">
                  <span className="font-mono text-gray-500">{split.Date.split('T')[0]}</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400 font-mono">Ratio: {split['Stock Splits']}:1</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 dark:text-zinc-500">No stock split events.</p>
          )}
        </div>
      </div>
    );
  };

  const renderOptionsSubTab = () => {
    if (isLoadingOptions) {
      return (
        <div className="p-8 text-center">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-500 mx-auto" />
          <p className="text-xs text-gray-400 mt-2">Loading upcoming expirations...</p>
        </div>
      );
    }

    if (!optionsData) return <div className="text-sm text-gray-400">No options dates loaded.</div>;
    if (optionsData.length === 0) {
      return (
        <div className="p-8 text-center text-gray-500 dark:text-gray-400">
          No upcoming options contracts listed for this asset.
        </div>
      );
    }

    return (
      <div className="text-left">
        <h4 className="font-semibold text-gray-950 dark:text-white mb-3 font-display">
          Upcoming Option Expiration Dates
        </h4>
        <div className="flex flex-wrap gap-2.5">
          {optionsData.map(date => (
            <div key={date} className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-zinc-950 border border-gray-200/60 dark:border-zinc-800 text-gray-700 dark:text-gray-300 font-mono text-xs shadow-xs">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              <span className="font-bold">{date}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 md:py-8 animate-fade-in text-gray-900 dark:text-gray-100 font-sans">
      
      {/* 1. Header Information Section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-gray-100 dark:border-zinc-800 pb-6 mb-6 gap-6">
        <div>
          <div className="flex items-center space-x-3">
            {/* Stock selector dropdown within tab */}
            <div className="relative group">
              <select
                id={`symbol-selector-${stock.symbol}`}
                value={stock.symbol}
                onChange={e => onSymbolChange(e.target.value)}
                className="font-mono text-xl md:text-2xl font-bold text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-zinc-900 hover:bg-gray-100 dark:hover:bg-zinc-800 px-3 py-1 rounded-xl border border-gray-200 dark:border-zinc-700 focus:outline-none focus:border-gray-400 dark:focus:border-zinc-500 cursor-pointer appearance-none pr-8 transition-colors"
              >
                {STOCK_PRESETS.list.map(sym => (
                  <option key={sym} value={sym} className="dark:bg-zinc-900 text-gray-900 dark:text-gray-100">
                    {sym}
                  </option>
                ))}
                {!STOCK_PRESETS.list.includes(stock.symbol) && (
                  <option value={stock.symbol} className="dark:bg-zinc-900 text-gray-900 dark:text-gray-100">
                    {stock.symbol}
                  </option>
                )}
              </select>
              <ChevronDown className="absolute right-2 top-2.5 w-4 h-4 text-gray-500 dark:text-gray-400 pointer-events-none" />
            </div>

            <span className="text-xs bg-gray-100 dark:bg-zinc-900 text-gray-500 dark:text-gray-400 px-2.5 py-1 rounded-full font-display font-medium">
              {infoData?.sector || stock.category}
            </span>
          </div>

          <h2 className="text-sm text-gray-500 dark:text-gray-400 mt-2 font-display">
            {infoData?.longName || stock.name}
          </h2>
        </div>

        {/* Dynamic price ticker widget */}
        <div className="flex items-center space-x-5">
          <div className="text-left md:text-right">
            <p className="text-3xl md:text-4xl font-display font-bold text-gray-900 dark:text-white tracking-tight transition-all duration-300">
              {formatValueSymbol(stock.price)}
            </p>
            <div className="flex items-center mt-1 space-x-1.5 md:justify-end">
              <span
                className={`inline-flex items-center text-xs font-semibold font-mono ${
                  isUp ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {isUp ? '+' : ''}
                {stock.change.toFixed(2)} ({isUp ? '+' : ''}
                {stock.changePercent.toFixed(2)}%)
              </span>
              <span className="text-[10px] text-gray-400 dark:text-gray-500">24H TICK CHANGE</span>
            </div>
          </div>

          <div className="h-10 w-[1px] bg-gray-200 dark:bg-zinc-800" />

          {/* Real-time ticker configuration controls */}
          <div className="flex items-center space-x-1.5">
            <button
              id={`play-pause-btn-${stock.symbol}`}
              onClick={onTogglePlayPause}
              className={`p-2.5 rounded-xl border transition-all duration-200 flex items-center justify-center cursor-pointer ${
                isPaused
                  ? 'bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-400 dark:hover:bg-blue-900/40'
                  : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100 dark:bg-zinc-900 dark:border-zinc-700 dark:text-gray-300 dark:hover:bg-zinc-800'
              }`}
              title={isPaused ? 'Resume Real-time Updates' : 'Pause Real-time Updates'}
            >
              {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              id={`refresh-data-btn-${stock.symbol}`}
              onClick={handleManualRefresh}
              className="p-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all duration-200 cursor-pointer"
              title="Refresh Data from yfinance"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Chart Workspace Canvas Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main interactive graph */}
        <div className="lg:col-span-3 bg-white dark:bg-zinc-900/40 border border-gray-100 dark:border-zinc-800/80 rounded-3xl p-4 md:pl-2 md:pr-6 md:py-6 shadow-sm flex flex-col justify-between transition-colors duration-200">
          
          <div className="flex items-center justify-between mb-6 flex-wrap gap-4 border-b border-gray-50 dark:border-zinc-800 pb-4">
            
            {/* Metric Mode */}
            <div className="flex items-center space-x-1 bg-gray-50 dark:bg-zinc-950 p-1 rounded-xl">
              <button
                onClick={() => setActiveMetric('price')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-display transition-all cursor-pointer ${
                  activeMetric === 'price'
                    ? 'bg-white dark:bg-zinc-800 text-gray-900 dark:text-white shadow-xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Price Plot
              </button>
              <button
                onClick={() => setActiveMetric('volume')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-display transition-all cursor-pointer ${
                  activeMetric === 'volume'
                    ? 'bg-white dark:bg-zinc-800 text-gray-900 dark:text-white shadow-xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Volume Chart
              </button>
            </div>

            {/* Timeframe Interval Selectors */}
            <div className="flex items-center space-x-1 bg-gray-50 dark:bg-zinc-950 p-1 rounded-xl">
              {['1d', '5d', '1mo', '1y', 'max'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold font-mono uppercase transition-all cursor-pointer ${
                    period === p
                      ? 'bg-white dark:bg-zinc-800 text-gray-950 dark:text-white shadow-xs'
                      : 'text-gray-400 dark:text-gray-500 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-2 text-xs">
              <span className="flex items-center text-gray-400 dark:text-gray-500">
                <Clock className="w-3.5 h-3.5 mr-1" />
                {isLoadingHistory ? 'Connecting...' : `Interval: ${period === '1d' ? '5m' : period === '5d' ? '1h' : '1d'}`}
              </span>
              <span className={`w-2 h-2 rounded-full ${isLoadingHistory ? 'bg-amber-500 animate-pulse' : 'bg-green-500'}`} />
            </div>
          </div>

          {/* Recharts Canvas */}
          <div className="h-80 w-full min-h-[320px]">
            {isLoadingHistory ? (
              <div className="w-full h-full flex flex-col justify-center items-center">
                <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mb-2" />
                <p className="text-xs text-gray-400 font-display">Loading historical market candlesticks...</p>
              </div>
            ) : activeMetric === 'price' ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={processedChartData}
                  margin={{ top: 10, right: 10, left: -32, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={stock.color}
                        stopOpacity={0.2}
                      />
                      <stop
                        offset="95%"
                        stopColor={stock.color}
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#27272a' : '#f0f0f0'} />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 9, fill: darkMode ? '#71717a' : '#888888', fontFamily: 'monospace' }}
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 9, fill: darkMode ? '#71717a' : '#888888', fontFamily: 'monospace' }}
                    axisLine={false}
                    tickLine={false}
                    dx={-8}
                    orientation="left"
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="price"
                    stroke={stock.color}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorPrice)"
                    name="Close Price"
                  />
                  
                  {/* Technical Indicator Lines */}
                  {showSMA5 && (
                    <Line
                      type="monotone"
                      dataKey="sma_5"
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      dot={false}
                      name="SMA 5"
                    />
                  )}
                  {showSMA20 && (
                    <Line
                      type="monotone"
                      dataKey="sma_20"
                      stroke="#3b82f6"
                      strokeWidth={1.5}
                      dot={false}
                      name="SMA 20"
                    />
                  )}
                  {showBollinger && (
                    <>
                      <Line
                        type="monotone"
                        dataKey="bb_middle"
                        stroke="#71717a"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                        dot={false}
                        name="BB Middle"
                      />
                      <Line
                        type="monotone"
                        dataKey="bb_upper"
                        stroke="#ef4444"
                        strokeDasharray="4 4"
                        strokeWidth={1}
                        dot={false}
                        name="BB Upper"
                      />
                      <Line
                        type="monotone"
                        dataKey="bb_lower"
                        stroke="#10b981"
                        strokeDasharray="4 4"
                        strokeWidth={1}
                        dot={false}
                        name="BB Lower"
                      />
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={processedChartData}
                  margin={{ top: 10, right: 10, left: -32, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#27272a' : '#f0f0f0'} />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 9, fill: darkMode ? '#71717a' : '#888888', fontFamily: 'monospace' }}
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 9, fill: darkMode ? '#71717a' : '#888888', fontFamily: 'monospace' }}
                    axisLine={false}
                    tickLine={false}
                    dx={-8}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="volume"
                    fill={stock.color}
                    radius={[4, 4, 0, 0]}
                    fillOpacity={0.7}
                    animationDuration={300}
                    name="Volume"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* RSI indicator panel below main chart if toggled */}
          {showRSI && !isLoadingHistory && (
            <div className="mt-4 h-28 border-t border-gray-150 dark:border-zinc-800 pt-4 text-left">
              <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-widest font-mono mb-1 flex items-center justify-between">
                <span>RSI (14-Period Strength Index)</span>
                <span className="text-[9px] lowercase font-normal">purple region indicates overbought(70) / oversold(30)</span>
              </p>
              <div className="h-20 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={processedChartData} margin={{ top: 5, right: 10, left: -32, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#27272a' : '#f0f0f0'} />
                    <XAxis dataKey="time" hide />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[30, 70]}
                      tick={{ fontSize: 8, fill: '#71717a', fontFamily: 'monospace' }}
                      axisLine={false}
                      tickLine={false}
                      dx={-8}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Line type="monotone" dataKey="rsi" stroke="#8b5cf6" strokeWidth={1.5} dot={false} name="RSI" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Chart footer detail indicators */}
          <div className="mt-4 pt-4 border-t border-gray-50 dark:border-zinc-800 flex flex-wrap gap-4 items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <p className="flex items-center text-left">
              <Info className="w-3.5 h-3.5 mr-1.5 text-gray-400 dark:text-gray-500 flex-shrink-0" />
              <span>Hover over curves to inspect technical indicators & detailed price metrics.</span>
            </p>
            <span className="font-semibold text-gray-700 dark:text-gray-300 font-mono">
              Live samples count: {historyData.length}
            </span>
          </div>
        </div>

        {/* Right side widgets */}
        <div className="space-y-6 flex flex-col justify-between">
          {/* Technical Analysis Overlays Selector */}
          <div className="bg-white dark:bg-zinc-900/40 border border-gray-100 dark:border-zinc-800/80 rounded-3xl p-5 shadow-sm text-left">
            <h3 className="font-display font-semibold text-gray-900 dark:text-white text-sm mb-4 flex items-center">
              <Layers className="w-4 h-4 mr-1.5 text-blue-500" />
              Chart Analysis Overlays
            </h3>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSMA5}
                  onChange={() => setShowSMA5(!showSMA5)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="flex items-center">
                  <span className="w-2.5 h-2.5 rounded bg-amber-500 mr-2 inline-block" />
                  SMA (5-Period Avg)
                </span>
              </label>

              <label className="flex items-center space-x-3 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSMA20}
                  onChange={() => setShowSMA20(!showSMA20)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="flex items-center">
                  <span className="w-2.5 h-2.5 rounded bg-blue-500 mr-2 inline-block" />
                  SMA (20-Period Avg)
                </span>
              </label>

              <label className="flex items-center space-x-3 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showBollinger}
                  onChange={() => setShowBollinger(!showBollinger)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="flex items-center">
                  <span className="w-2.5 h-2.5 rounded bg-red-400 mr-2 inline-block" />
                  Bollinger Bands (20, 2)
                </span>
              </label>

              <label className="flex items-center space-x-3 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer select-none border-t border-gray-50 dark:border-zinc-800/80 pt-3">
                <input
                  type="checkbox"
                  checked={showRSI}
                  onChange={() => setShowRSI(!showRSI)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="flex items-center">
                  <span className="w-2.5 h-2.5 rounded bg-purple-500 mr-2 inline-block" />
                  RSI (14-Period oscillator)
                </span>
              </label>
            </div>
          </div>

          {/* Statistics snapshot card */}
          <div className="bg-white dark:bg-zinc-900/40 border border-gray-100 dark:border-zinc-800/80 rounded-3xl p-5 shadow-sm transition-colors duration-200 text-left flex-1 flex flex-col justify-between mt-6 lg:mt-0">
            <div>
              <h3 className="font-display font-semibold text-gray-900 dark:text-white text-sm mb-4">
                Period Snapshot ({period.toUpperCase()})
              </h3>
              <div className="space-y-3.5">
                <div className="flex items-center justify-between text-xs border-b border-gray-50 dark:border-zinc-800/50 pb-2.5">
                  <span className="text-gray-400 dark:text-gray-500">Highest Close</span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white">
                    {formatValueSymbol(highestPrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs border-b border-gray-50 dark:border-zinc-800/50 pb-2.5">
                  <span className="text-gray-400 dark:text-gray-500">Lowest Close</span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white">
                    {formatValueSymbol(lowestPrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs border-b border-gray-50 dark:border-zinc-800/50 pb-2.5">
                  <span className="text-gray-400 dark:text-gray-500">Period Average</span>
                  <span className="font-mono font-semibold text-gray-850 dark:text-gray-200">
                    {formatValueSymbol(averagePrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs border-b border-gray-50 dark:border-zinc-800/50 pb-2.5">
                  <span className="text-gray-400 dark:text-gray-500">Cumulative Volume</span>
                  <span className="font-mono font-semibold text-gray-850 dark:text-gray-200">
                    {totalVolume.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400 dark:text-gray-500">Volatility Profile</span>
                  <span className="font-display font-bold text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40 px-2 py-0.5 rounded text-[10px] uppercase font-mono">
                    {stock.symbol === 'BTC' ? 'High Risk' : 'Standard'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Tabbed Corporate Analysis Center */}
      <div className="mt-8 bg-white dark:bg-zinc-900/40 border border-gray-100 dark:border-zinc-800/80 rounded-3xl p-6 shadow-sm">
        
        {/* Navigation row */}
        <div className="flex border-b border-gray-100 dark:border-zinc-800 pb-3 mb-6 overflow-x-auto scrollbar-none space-x-1">
          <button
            onClick={() => handleLoadSecondaryTab('ai_analyst')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold font-display transition-all cursor-pointer ${
              activeSubTab === 'ai_analyst'
                ? 'bg-blue-500 text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Market Analyst</span>
          </button>

          <button
            onClick={() => handleLoadSecondaryTab('overview')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold font-display transition-all cursor-pointer ${
              activeSubTab === 'overview'
                ? 'bg-blue-500 text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>Company Profile</span>
          </button>

          <button
            onClick={() => handleLoadSecondaryTab('financials')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold font-display transition-all cursor-pointer ${
              activeSubTab === 'financials'
                ? 'bg-blue-500 text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-zinc-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Financial Statements</span>
          </button>

          <button
            onClick={() => handleLoadSecondaryTab('actions')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold font-display transition-all cursor-pointer ${
              activeSubTab === 'actions'
                ? 'bg-blue-500 text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Corporate Actions</span>
          </button>

          <button
            onClick={() => handleLoadSecondaryTab('options')}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold font-display transition-all cursor-pointer ${
              activeSubTab === 'options'
                ? 'bg-blue-500 text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Options Chain</span>
          </button>
        </div>

        {/* Dynamic content rendering container */}
        <div className="min-h-[180px]">
          {activeSubTab === 'ai_analyst' && renderAiAnalystSubTab()}
          {activeSubTab === 'overview' && renderOverviewSubTab()}
          {activeSubTab === 'financials' && renderFinancialsSubTab()}
          {activeSubTab === 'actions' && renderActionsSubTab()}
          {activeSubTab === 'options' && renderOptionsSubTab()}
        </div>
      </div>
    </div>
  );
};
