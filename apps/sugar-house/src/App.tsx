import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { DrawOffPage } from './pages/DrawOffPage';
import { HomePage } from './pages/HomePage';
import { InvoiceImportPage } from './pages/InvoiceImportPage';
import { SapBookPage } from './pages/SapBookPage';
import { SightGlassPage } from './pages/SightGlassPage';
import { SyrupLedgerPage } from './pages/SyrupLedgerPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/sap-book" element={<SapBookPage />} />
      <Route path="/draw-off" element={<DrawOffPage />} />
      <Route path="/sight-glass" element={<SightGlassPage />} />
      <Route path="/syrup-ledger" element={<SyrupLedgerPage />} />
      <Route path="/invoice-import" element={<InvoiceImportPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
