import { useState, useMemo, useCallback } from 'react';
import { Settings, Box, Ruler, Compass, Info, RefreshCw } from 'lucide-react';
import CrystalViewer from './components/CrystalViewer';
import { CrystalParams, calculateDSpacing, getPlaneNormal } from './lib/crystal';

export default function App() {
  const [params, setParams] = useState<CrystalParams>({
    a: 5.0,
    b: 7.0,
    c: 3.0,
    alpha: 90,
    beta: 90,
    gamma: 30,
    h: 1,
    k: 1,
    l: 1,
  });

  // Key to force re-render of the viewer if needed
  const [viewerKey, setViewerKey] = useState(0);

  const dSpacing = useMemo(() => calculateDSpacing(params), [params]);
  const normal = useMemo(() => getPlaneNormal(params), [params]);

  const handleChange = (key: keyof CrystalParams, value: string) => {
    // If empty, set to 0 but keep as string for intermediate state if we used a string state
    // Since we use number in state, we parse it.
    if (value === '') {
      setParams((prev) => ({ ...prev, [key]: 0 }));
      return;
    }

    const num = parseFloat(value);
    if (!isNaN(num)) {
      setParams((prev) => ({ ...prev, [key]: num }));
    }
  };

  const refreshVisualization = useCallback(() => {
    setViewerKey(prev => prev + 1);
  }, []);

  return (
    <div className="flex h-screen w-full bg-[#0a0a0a] text-gray-300 font-sans overflow-hidden">
      {/* Sidebar */}
      <div className="w-80 border-r border-gray-800 flex flex-col bg-[#111111] shadow-xl z-10">
        <div className="p-6 border-bottom border-gray-800 flex justify-between items-center">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Box className="w-5 h-5 text-green-500" />
              <h1 className="text-lg font-bold tracking-tight text-white uppercase">Crystal Engine</h1>
            </div>
            <p className="text-xs text-gray-500 font-mono">v5.1 - SYNC FIX</p>
          </div>
          <button 
            onClick={refreshVisualization}
            className="p-2 hover:bg-gray-800 rounded-full transition-colors text-gray-400 hover:text-white"
            title="Refresh Visualization"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Lattice Parameters */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Settings className="w-4 h-4 text-gray-400" />
              <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400">Lattice Constants</h2>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {['a', 'b', 'c'].map((key) => (
                <div key={key} className="space-y-1">
                  <label className="text-[10px] uppercase font-mono text-gray-500">{key}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={params[key as keyof CrystalParams] === 0 ? '' : params[key as keyof CrystalParams]}
                    placeholder="0"
                    onChange={(e) => handleChange(key as keyof CrystalParams, e.target.value)}
                    className="w-full bg-[#1a1a1a] border border-gray-800 rounded px-2 py-1 text-sm focus:outline-none focus:border-green-500 transition-colors font-mono text-white"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Angles */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Compass className="w-4 h-4 text-gray-400" />
              <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400">Angles (deg)</h2>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {[
                { key: 'alpha', label: 'α' },
                { key: 'beta', label: 'β' },
                { key: 'gamma', label: 'γ' },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-1">
                  <label className="text-[10px] uppercase font-mono text-gray-500">{label}</label>
                  <input
                    type="number"
                    value={params[key as keyof CrystalParams] === 0 ? '' : params[key as keyof CrystalParams]}
                    placeholder="0"
                    onChange={(e) => handleChange(key as keyof CrystalParams, e.target.value)}
                    className="w-full bg-[#1a1a1a] border border-gray-800 rounded px-2 py-1 text-sm focus:outline-none focus:border-green-500 transition-colors font-mono text-white"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Miller Indices */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Ruler className="w-4 h-4 text-gray-400" />
              <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400">Miller Indices (hkl)</h2>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {['h', 'k', 'l'].map((key) => (
                <div key={key} className="space-y-1">
                  <label className="text-[10px] uppercase font-mono text-gray-500">{key}</label>
                  <input
                    type="number"
                    value={params[key as keyof CrystalParams] === 0 ? '' : params[key as keyof CrystalParams]}
                    placeholder="0"
                    onChange={(e) => handleChange(key as keyof CrystalParams, e.target.value)}
                    className="w-full bg-[#1a1a1a] border border-gray-800 rounded px-2 py-1 text-sm focus:outline-none focus:border-green-500 transition-colors font-mono text-white"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Results */}
          <section className="pt-4 border-t border-gray-800">
            <div className="flex items-center gap-2 mb-4">
              <Info className="w-4 h-4 text-green-500" />
              <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400">Calculations</h2>
            </div>
            <div className="space-y-4 font-mono text-xs">
              <div className="bg-[#1a1a1a] p-3 rounded border border-gray-800">
                <p className="text-gray-500 mb-1 uppercase text-[10px]">Interplanar Distance (d)</p>
                <p className="text-green-400 text-lg">{dSpacing.toFixed(5)} Å</p>
              </div>
              <div className="bg-[#1a1a1a] p-3 rounded border border-gray-800">
                <p className="text-gray-500 mb-1 uppercase text-[10px]">Normal Vector (G)</p>
                <div className="grid grid-cols-3 gap-1 text-white">
                  <span>x: {normal.x.toFixed(4)}</span>
                  <span>y: {normal.y.toFixed(4)}</span>
                  <span>z: {normal.z.toFixed(4)}</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="p-6 border-t border-gray-800 bg-[#0d0d0d]">
          <p className="text-[10px] text-gray-600 leading-relaxed">
            Calculated using reciprocal lattice basis. The normal vector represents the scattering vector G for the given plane.
          </p>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="flex-1 relative">
        <CrystalViewer key={viewerKey} params={params} />
        
        {/* Overlay Info */}
        <div className="absolute top-6 right-6 pointer-events-none space-y-2 text-right">
          <div className="bg-black/60 backdrop-blur-md border border-gray-800 p-4 rounded-lg">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Active Cell</p>
            <p className="text-sm font-mono text-white">
              {params.a.toFixed(2)}x{params.b.toFixed(2)}x{params.c.toFixed(2)} Å
            </p>
            <p className="text-xs font-mono text-gray-400">
              {params.alpha}°, {params.beta}°, {params.gamma}°
            </p>
          </div>
          <div className="bg-black/60 backdrop-blur-md border border-gray-800 p-4 rounded-lg inline-block">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Plane</p>
            <p className="text-sm font-mono text-yellow-500">
              ({params.h} {params.k} {params.l})
            </p>
          </div>
        </div>

        {/* Legend */}
        <div className="absolute bottom-6 left-6 flex gap-4 text-[10px] font-mono uppercase tracking-widest">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#ff7777]" />
            <span className="text-gray-400">Axis A</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#7777ff]" />
            <span className="text-gray-400">Axis B</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#77ff77]" />
            <span className="text-gray-400">Axis C</span>
          </div>
        </div>
      </div>
    </div>
  );
}
