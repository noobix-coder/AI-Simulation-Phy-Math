import React from 'react';
import { Play, Pause, RotateCcw, ShieldCheck, Scale, Zap } from 'lucide-react';
import { calculateCollision } from '../utils/physics';

export default function SimulationControls({
  time,
  setTime,
  isPlaying,
  setIsPlaying,
  params,
  setParams,
  triggerSimulationReset
}) {
  const { m1, u1, m2, u2, e } = params;

  // Calculate conservation stats based on current inputs
  const outcome = calculateCollision(m1, u1, m2, u2, e);

  const handleSliderChange = (key, value) => {
    setParams(prev => ({
      ...prev,
      [key]: parseFloat(value)
    }));
    triggerSimulationReset();
  };

  const handleRestitutionPreset = (value) => {
    setParams(prev => ({
      ...prev,
      e: parseFloat(value)
    }));
    triggerSimulationReset();
  };

  return (
    <div className="controls-panel glass-panel">
      <div className="controls-header">
        <div className="controls-title">
          <Scale size={18} />
          <span>Interactive Simulation Workspace</span>
        </div>
        
        {/* Elasticity Preset Tabs */}
        <div className="collision-type-selector">
          <div 
            className={`collision-tab ${e === 1.0 ? 'active' : ''}`}
            onClick={() => handleRestitutionPreset(1.0)}
          >
            Elastic (e = 1.0)
          </div>
          <div 
            className={`collision-tab ${e > 0 && e < 1 ? 'active' : ''}`}
            onClick={() => handleRestitutionPreset(0.5)}
          >
            Inelastic (e = 0.5)
          </div>
          <div 
            className={`collision-tab ${e === 0.0 ? 'active' : ''}`}
            onClick={() => handleRestitutionPreset(0.0)}
          >
            Sticky (e = 0.0)
          </div>
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="sliders-grid">
        {/* Cart A Parameters */}
        <div className="slider-group">
          <div className="slider-info">
            <span className="slider-label" style={{ color: 'var(--primary)' }}>Cart A Mass (m₁)</span>
            <span className="slider-value">{m1.toFixed(1)} kg</span>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min="0.5"
              max="8.0"
              step="0.1"
              value={m1}
              className="custom-range accent-primary"
              onChange={(e) => handleSliderChange('m1', e.target.value)}
            />
          </div>

          <div className="slider-info" style={{ marginTop: '4px' }}>
            <span className="slider-label" style={{ color: 'var(--primary)' }}>Cart A Velocity (u₁)</span>
            <span className="slider-value">{u1.toFixed(1)} m/s</span>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min="-6.0"
              max="6.0"
              step="0.1"
              value={u1}
              className="custom-range accent-primary"
              onChange={(e) => handleSliderChange('u1', e.target.value)}
            />
          </div>
        </div>

        {/* Cart B Parameters */}
        <div className="slider-group">
          <div className="slider-info">
            <span className="slider-label" style={{ color: 'var(--secondary)' }}>Cart B Mass (m₂)</span>
            <span className="slider-value">{m2.toFixed(1)} kg</span>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min="0.5"
              max="8.0"
              step="0.1"
              value={m2}
              className="custom-range"
              onChange={(e) => handleSliderChange('m2', e.target.value)}
            />
          </div>

          <div className="slider-info" style={{ marginTop: '4px' }}>
            <span className="slider-label" style={{ color: 'var(--secondary)' }}>Cart B Velocity (u₂)</span>
            <span className="slider-value">{u2.toFixed(1)} m/s</span>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min="-6.0"
              max="6.0"
              step="0.1"
              value={u2}
              className="custom-range"
              onChange={(e) => handleSliderChange('u2', e.target.value)}
            />
          </div>
        </div>

        {/* Restitution and Timeline scrub */}
        <div className="slider-group">
          <div className="slider-info">
            <span className="slider-label" style={{ color: 'var(--accent-pink)' }}>Restitution Coeff (e)</span>
            <span className="slider-value">{e.toFixed(2)}</span>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={e}
              style={{ accentColor: 'var(--accent-pink)' }}
              className="custom-range"
              onChange={(e) => handleSliderChange('e', e.target.value)}
            />
          </div>

          {/* Timeline scrub slider */}
          <div className="slider-info" style={{ marginTop: '8px' }}>
            <span className="slider-label">Timeline Scrubber (t)</span>
            <span className="slider-value" style={{ color: 'var(--text-primary)' }}>
              {time.toFixed(2)}s / 4.00s
            </span>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min="0.0"
              max="4.0"
              step="0.02"
              value={time}
              style={{ accentColor: '#ffffff' }}
              className="custom-range"
              onChange={(e) => {
                setTime(parseFloat(e.target.value));
                setIsPlaying(false); // Pause while scrubbing
              }}
            />
          </div>
        </div>
      </div>

      {/* Physics Conservation gauges */}
      <div className="gauges-panel">
        <div className="gauge-item">
          <span className="gauge-label">Initial Momentum</span>
          <div className="gauge-value-box">
            {outcome.p_total_init.toFixed(2)}<span style={{ fontSize: '10px' }}> kg·m/s</span>
          </div>
        </div>

        <div className="gauge-item">
          <span className="gauge-label">Final Momentum</span>
          <div className="gauge-value-box success" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={16} />
            <span>{outcome.p_total_final.toFixed(2)}<span style={{ fontSize: '10px' }}> kg·m/s</span></span>
          </div>
        </div>

        <div className="gauge-item">
          <span className="gauge-label">Kinetic Energy Lost</span>
          <div className={`gauge-value-box ${Math.abs(outcome.ke_lost) < 0.01 ? 'success' : 'warn'}`}>
            {Math.max(0, outcome.ke_lost).toFixed(2)} <span style={{ fontSize: '10px' }}>J</span>
          </div>
        </div>
      </div>
    </div>
  );
}
