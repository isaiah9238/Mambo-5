/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { Orbit, Cog, Activity, CircleDot } from 'lucide-react';
import SphereIntegralLab from './moving-parts/SphereIntegralLab';
import { CrankSliderLab, PlanetaryGearLab, HarmonicWaveLab } from './moving-parts/MechanicalLabs';

export type MovingPartModelId = 'sphere-integral' | 'crank-slider' | 'planetary-gears' | 'harmonic-wave';

interface MovingPartsLabProps {
  isDarkMode: boolean;
  onGenerateInfographic?: (topic: string) => void;
}

const MODEL_TABS: Array<{
  id: MovingPartModelId;
  label: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'sphere-integral',
    label: 'Sphere Integral',
    category: 'Calculus & Geometry',
    icon: CircleDot,
  },
  {
    id: 'crank-slider',
    label: 'Crank-Slider Piston',
    category: 'Mechanical Linkage',
    icon: Activity,
  },
  {
    id: 'planetary-gears',
    label: 'Planetary Gears',
    category: 'Epicyclic Gear Train',
    icon: Cog,
  },
  {
    id: 'harmonic-wave',
    label: 'Circle to Sine Wave',
    category: 'Harmonic Motion',
    icon: Orbit,
  },
];

const MovingPartsLab: React.FC<MovingPartsLabProps> = ({
  isDarkMode,
  onGenerateInfographic,
}) => {
  const [activeModel, setActiveModel] = useState<MovingPartModelId>('sphere-integral');

  const activeMeta = MODEL_TABS.find((t) => t.id === activeModel) || MODEL_TABS[0];

  return (
    <section className="max-w-7xl mx-auto w-full space-y-6 animate-in fade-in duration-500">
      {/* Header & Model Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Interactive Mechanisms</span>
            <span aria-hidden="true">·</span>
            <span>{activeMeta.category}</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight mt-1">
            Systems That Move by Moving Parts
          </h1>
        </div>

        {/* Interactive Model Selector Tabs */}
        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto"
          role="tablist"
          aria-label="Select moving-part model"
        >
          {MODEL_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeModel === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveModel(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-600 dark:text-cyan-400' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Coupled-Motion Sandbox */}
      <div>
        {activeModel === 'sphere-integral' && (
          <SphereIntegralLab
            isDarkMode={isDarkMode}
            onGenerateInfographic={onGenerateInfographic}
          />
        )}
        {activeModel === 'crank-slider' && (
          <CrankSliderLab
            isDarkMode={isDarkMode}
            onGenerateInfographic={onGenerateInfographic}
          />
        )}
        {activeModel === 'planetary-gears' && (
          <PlanetaryGearLab
            isDarkMode={isDarkMode}
            onGenerateInfographic={onGenerateInfographic}
          />
        )}
        {activeModel === 'harmonic-wave' && (
          <HarmonicWaveLab
            isDarkMode={isDarkMode}
            onGenerateInfographic={onGenerateInfographic}
          />
        )}
      </div>
    </section>
  );
};

export default MovingPartsLab;
