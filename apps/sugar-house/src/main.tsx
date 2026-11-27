import type { ReactNode } from 'react';
import { BookOpen, Droplets, Eye, Flame, Info, SlidersHorizontal, Upload } from 'lucide-react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, ReactNode> = {
  '/': <Flame className="h-4 w-4" />,
  '/sap-book': <BookOpen className="h-4 w-4" />,
  '/draw-off': <SlidersHorizontal className="h-4 w-4" />,
  '/sight-glass': <Eye className="h-4 w-4" />,
  '/syrup-ledger': <Droplets className="h-4 w-4" />,
  '/invoice-import': <Upload className="h-4 w-4" />,
  '/about': <Info className="h-4 w-4" />,
};

const nav = config.nav.map((item) => ({
  ...item,
  icon: icons[item.to],
}));

mountApp({ ...config, nav }, <App />);
