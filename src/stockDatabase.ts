import { StockInfo, StockDataPoint } from './types';

// Helper to generate realistic starting stock history
function generateInitialHistory(basePrice: number, pointsCount = 24): StockDataPoint[] {
  const history: StockDataPoint[] = [];
  let currentPrice = basePrice;
  const now = new Date();

  for (let i = pointsCount - 1; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 5000); // 5 seconds interval
    const timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    // Add realistic random walk
    const changePercent = (Math.random() - 0.49) * 0.008; // slight upward drift
    currentPrice = Number((currentPrice * (1 + changePercent)).toFixed(2));
    const volume = Math.floor(Math.random() * 50000) + 10000;

    history.push({
      time: timeStr,
      price: currentPrice,
      volume,
    });
  }
  return history;
}

export interface StockPresetItem {
  symbol: string;
  name: string;
  color: string;
  category: string;
}

export const STOCK_PRESETS: {
  list: string[];
  [key: string]: any;
} = {
  list: ['AAPL', 'MSFT', 'NVDA', 'TSLA', 'GOOGL', 'AMZN', 'BTC', 'HDFCBANK', 'INFY', 'ICICIGI', 'TATATECH'],
  AAPL: {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    color: '#000000',
    category: 'Technology',
  },
  MSFT: {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    color: '#00A4EF',
    category: 'Technology / Cloud',
  },
  NVDA: {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    color: '#76B900',
    category: 'Semiconductors',
  },
  TSLA: {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    color: '#E82127',
    category: 'Automotive / Energy',
  },
  GOOGL: {
    symbol: 'GOOGL',
    name: 'Alphabet Inc.',
    color: '#4285F4',
    category: 'Internet Services',
  },
  AMZN: {
    symbol: 'AMZN',
    name: 'Amazon.com, Inc.',
    color: '#FF9900',
    category: 'E-Commerce / Cloud',
  },
  BTC: {
    symbol: 'BTC',
    name: 'Bitcoin Index',
    color: '#F7931A',
    category: 'Cryptocurrency',
  },
  HDFCBANK: {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Limited',
    color: '#1c3f94',
    category: 'Financial Services',
    exchange: 'NSE',
  },
  INFY: {
    symbol: 'INFY',
    name: 'Infosys Limited',
    color: '#007cc3',
    category: 'Technology',
    exchange: 'NSE',
  },
  ICICIGI: {
    symbol: 'ICICIGI',
    name: 'ICICI Lombard General Insurance',
    color: '#d12630',
    category: 'Financial Services',
    exchange: 'NSE',
  },
  TATATECH: {
    symbol: 'TATATECH',
    name: 'Tata Technologies Limited',
    color: '#00a5df',
    category: 'Automotive',
    exchange: 'NSE',
  },
};

export const INITIAL_STOCKS: Record<string, StockInfo> = {
  AAPL: {
    ...STOCK_PRESETS.AAPL,
    price: 184.25,
    change: 1.45,
    changePercent: 0.79,
    history: generateInitialHistory(182.80),
  },
  MSFT: {
    ...STOCK_PRESETS.MSFT,
    price: 415.50,
    change: -2.30,
    changePercent: -0.55,
    history: generateInitialHistory(417.80),
  },
  NVDA: {
    ...STOCK_PRESETS.NVDA,
    price: 875.12,
    change: 12.40,
    changePercent: 1.44,
    history: generateInitialHistory(862.72),
  },
  TSLA: {
    ...STOCK_PRESETS.TSLA,
    price: 171.05,
    change: -4.15,
    changePercent: -2.37,
    history: generateInitialHistory(175.20),
  },
  GOOGL: {
    ...STOCK_PRESETS.GOOGL,
    price: 151.60,
    change: 0.85,
    changePercent: 0.56,
    history: generateInitialHistory(150.75),
  },
  AMZN: {
    ...STOCK_PRESETS.AMZN,
    price: 178.15,
    change: 2.10,
    changePercent: 1.19,
    history: generateInitialHistory(176.05),
  },
  BTC: {
    ...STOCK_PRESETS.BTC,
    price: 67250.00,
    change: 1450.00,
    changePercent: 2.20,
    history: generateInitialHistory(65800.00),
  },
  HDFCBANK: {
    ...STOCK_PRESETS.HDFCBANK,
    price: 824.95,
    change: 7.45,
    changePercent: 0.91,
    history: generateInitialHistory(817.50),
  },
  INFY: {
    ...STOCK_PRESETS.INFY,
    price: 1068.00,
    change: 17.20,
    changePercent: 1.64,
    history: generateInitialHistory(1050.80),
  },
  ICICIGI: {
    ...STOCK_PRESETS.ICICIGI,
    price: 1826.20,
    change: 31.60,
    changePercent: 1.76,
    history: generateInitialHistory(1794.60),
  },
  TATATECH: {
    ...STOCK_PRESETS.TATATECH,
    price: 718.55,
    change: 6.95,
    changePercent: 0.98,
    history: generateInitialHistory(711.60),
  },
};

export function getNextStockPoint(currentPrice: number, symbol: string): StockDataPoint {
  const drift = symbol === 'BTC' ? 0.001 : 0.0005;
  const volatility = symbol === 'BTC' ? 0.004 : 0.002;
  const changePercent = (Math.random() - 0.48) * volatility + drift;
  const nextPrice = Number((currentPrice * (1 + changePercent)).toFixed(2));
  const volume = Math.floor(Math.random() * 20000) + 5000;
  
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return {
    time: timeStr,
    price: nextPrice,
    volume,
  };
}
