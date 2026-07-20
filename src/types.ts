export interface StockDataPoint {
  time: string;
  price: number;
  volume: number;
}

export interface StockInfo {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  history: StockDataPoint[];
  color: string;
  category: string;
}

export interface Tab {
  id: string;
  type: 'home' | 'stock';
  title: string;
  symbol?: string;
  active: boolean;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'info' | 'success' | 'warning';
}
