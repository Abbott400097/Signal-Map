import React from 'react';
import { createRoot } from 'react-dom/client';
import { MapPanel } from './components/map-panel';
import type { BuildingSummary } from './lib/types';
import buildings from '../assets/building-index.json';
import './app/globals.css';

const initialBuildings: BuildingSummary[] = buildings.map(b => ({
  ...b, campus: b.campus === 'NORTH' || b.campus === 'SOUTH' ? b.campus : 'OTHER',
  eventCount: 0, heatLevel: 0, happeningNowCount: 0, nextEventStartsAt: null, cleCount: 0,
}));
createRoot(document.getElementById('root')!).render(<MapPanel initialBuildings={initialBuildings} />);
