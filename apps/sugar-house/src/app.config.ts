/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-lead', name: 'Clara Vance', email: 'clara@example.com', isAdmin: true, role: 'FinOps lead' },
  { sub: 'demo-owner', name: 'Devon Park', email: 'devon@example.com', isAdmin: false, role: 'Engineer' },
  { sub: 'demo-owner2', name: 'Nadia Okafor', email: 'nadia@example.com', isAdmin: false, role: 'Engineer' },
  { sub: 'demo-finance', name: 'Martin Chen', email: 'martin@example.com', isAdmin: false, role: 'Finance' },
];

export const config: AppConfig<Schema> = {
  appId: 'sugar-house',
  title: 'Sugar House',
  tagline: 'Cloud savings evaporator',
  accent: 'ginger',
  logoPaths: [
    'M4 15h16v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4Z',
    'M7 15v-3a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3',
    'M9 7c0-1.5 1-2.5 1-4',
    'M14 7c0-1.5 1-2.5 1-4',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Evaporator', end: true },
    { to: '/sap-book', label: 'Sap book' },
    { to: '/draw-off', label: 'Draw-off valve' },
    { to: '/sight-glass', label: 'Sight glass' },
    { to: '/syrup-ledger', label: 'Syrup ledger' },
    { to: '/invoice-import', label: 'Invoice import' },
    { to: '/about', label: 'About' },
  ],
};
