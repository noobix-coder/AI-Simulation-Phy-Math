import React, { useState, useEffect } from 'react';
import { ShieldCheck, Scale } from 'lucide-react';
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

  // Local Unit States
  const [massUnitA, setMassUnitA] = useState('kg');
  const [velUnitA, setVelUnitA] = useState('m/s');
  const [massUnitB, setMassUnitB] = useState('kg');
  const [velUnitB, setVelUnitB] = useState('m/s');

  // Local input string states for smooth typing
  const [inputs, setInputs] = useState({
    m1: '',
    u1: '',
    m2: '',
    u2: '',
    e: '',
    time: ''
  });

  // Config tables for units
  const MASS_CONFIGS = {
    kg: { scale: 1.0, min: 0.0001, max: 5000.0, step: 0.0001, label: 'kg' },
    g: { scale: 1000.0, min: 0.1, max: 5000000.0, step: 0.1, label: 'g' }
  };

  const VEL_CONFIGS = {
    'm/s': { scale: 1.0, min: -5000.0, max: 5000.0, step: 0.0001, label: 'm/s' },
    'cm/s': { scale: 100.0, min: -500000.0, max: 500000.0, step: 0.01, label: 'cm/s' },
    'km/h': { scale: 3.6, min: -18000.0, max: 18000.0, step: 0.001, label: 'km/h' },
    'km/s': { scale: 0.001, min: -5.0, max: 5.0, step: 0.0000001, label: 'km/s' },
    'm/min': { scale: 60.0, min: -300000.0, max: 300000.0, step: 0.01, label: 'm/min' }
  };

  const RESTITUTION_CONFIG = { min: 0.0, max: 1.0, step: 0.0001 };
  const TIME_CONFIG = { min: 0.0, max: 15.0, step: 0.0001 };

  const getParamConfig = (key) => {
    if (key === 'm1') return MASS_CONFIGS[massUnitA];
    if (key === 'm2') return MASS_CONFIGS[massUnitB];
    if (key === 'u1') return VEL_CONFIGS[velUnitA];
    if (key === 'u2') return VEL_CONFIGS[velUnitB];
    if (key === 'e') return RESTITUTION_CONFIG;
    if (key === 'time') return TIME_CONFIG;
    return { scale: 1.0, min: 0.0, max: 100.0, step: 1.0 };
  };

  const toDisplayValue = (key, siVal) => {
    if (key === 'e' || key === 'time') return siVal;
    const config = getParamConfig(key);
    return siVal * config.scale;
  };

  const toSiValue = (key, displayVal) => {
    if (key === 'e' || key === 'time') return displayVal;
    const config = getParamConfig(key);
    return displayVal / config.scale;
  };

  const formatClean = (val) => {
    return Number(val).toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1');
  };

  // Sync inputs from props on parameter changes (only when not focused)
  useEffect(() => {
    setInputs(prev => {
      const next = { ...prev };
      if (document.activeElement?.id !== 'input-m1') {
        next.m1 = formatClean(toDisplayValue('m1', params.m1));
      }
      if (document.activeElement?.id !== 'input-u1') {
        next.u1 = formatClean(toDisplayValue('u1', params.u1));
      }
      if (document.activeElement?.id !== 'input-m2') {
        next.m2 = formatClean(toDisplayValue('m2', params.m2));
      }
      if (document.activeElement?.id !== 'input-u2') {
        next.u2 = formatClean(toDisplayValue('u2', params.u2));
      }
      if (document.activeElement?.id !== 'input-e') {
        next.e = formatClean(params.e);
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, massUnitA, velUnitA, massUnitB, velUnitB]);

  // Sync timeline time input
  useEffect(() => {
    if (document.activeElement?.id !== 'input-time') {
      setInputs(prev => ({
        ...prev,
        time: formatClean(time)
      }));
    }
  }, [time]);

  const handleInputChange = (key, text) => {
    setInputs(prev => ({ ...prev, [key]: text }));

    const val = parseFloat(text);
    if (!isNaN(val)) {
      const config = getParamConfig(key);
      const clampedDisplay = Math.max(config.min, Math.min(val, config.max));
      const siVal = toSiValue(key, clampedDisplay);

      if (key === 'time') {
        setTime(siVal);
      } else {
        setParams(prev => ({ ...prev, [key]: siVal }));
        triggerSimulationReset();
      }
    }
  };

  const handleInputBlur = (key) => {
    let raw = inputs[key];
    let val = parseFloat(raw);
    if (isNaN(val)) {
      const currentSi = key === 'time' ? time : params[key];
      val = toDisplayValue(key, currentSi);
    }

    const config = getParamConfig(key);
    const clampedDisplay = Math.max(config.min, Math.min(val, config.max));
    const siVal = toSiValue(key, clampedDisplay);

    setInputs(prev => ({
      ...prev,
      [key]: formatClean(clampedDisplay)
    }));

    if (key === 'time') {
      setTime(siVal);
    } else {
      setParams(prev => ({ ...prev, [key]: siVal }));
      triggerSimulationReset();
    }
  };

  const handleSliderChange = (key, displayValStr) => {
    const val = parseFloat(displayValStr);
    const siVal = toSiValue(key, val);

    setInputs(prev => ({
      ...prev,
      [key]: formatClean(val)
    }));

    if (key === 'time') {
      setTime(siVal);
      setIsPlaying(false);
    } else {
      setParams(prev => ({ ...prev, [key]: siVal }));
      triggerSimulationReset();
    }
  };

  const handleUnitChange = (key, newUnit) => {
    let currentSi = params[key];
    let newScale = 1.0;

    if (key === 'm1') {
      setMassUnitA(newUnit);
      newScale = MASS_CONFIGS[newUnit].scale;
    } else if (key === 'm2') {
      setMassUnitB(newUnit);
      newScale = MASS_CONFIGS[newUnit].scale;
    } else if (key === 'u1') {
      setVelUnitA(newUnit);
      newScale = VEL_CONFIGS[newUnit].scale;
    } else if (key === 'u2') {
      setVelUnitB(newUnit);
      newScale = VEL_CONFIGS[newUnit].scale;
    }

    const newDisplayVal = currentSi * newScale;
    setInputs(prev => ({
      ...prev,
      [key]: formatClean(newDisplayVal)
    }));
  };

  const handleRestitutionPreset = (presetVal) => {
    setParams(prev => ({
      ...prev,
      e: parseFloat(presetVal)
    }));
    triggerSimulationReset();
  };

  // Get dynamic slider values
  const m1SliderVal = toDisplayValue('m1', m1);
  const u1SliderVal = toDisplayValue('u1', u1);
  const m2SliderVal = toDisplayValue('m2', m2);
  const u2SliderVal = toDisplayValue('u2', u2);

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
            <div className="param-input-container">
              <input
                id="input-m1"
                type="text"
                value={inputs.m1}
                onChange={(e) => handleInputChange('m1', e.target.value)}
                onBlur={() => handleInputBlur('m1')}
                className="param-num-input"
              />
              <select
                value={massUnitA}
                onChange={(e) => handleUnitChange('m1', e.target.value)}
                className="param-unit-select"
              >
                <option value="kg">kg</option>
                <option value="g">g</option>
              </select>
            </div>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min={MASS_CONFIGS[massUnitA].min}
              max={MASS_CONFIGS[massUnitA].max}
              step={MASS_CONFIGS[massUnitA].step}
              value={m1SliderVal}
              className="custom-range accent-primary"
              onChange={(e) => handleSliderChange('m1', e.target.value)}
            />
          </div>

          <div className="slider-info" style={{ marginTop: '4px' }}>
            <span className="slider-label" style={{ color: 'var(--primary)' }}>Cart A Velocity (u₁)</span>
            <div className="param-input-container">
              <input
                id="input-u1"
                type="text"
                value={inputs.u1}
                onChange={(e) => handleInputChange('u1', e.target.value)}
                onBlur={() => handleInputBlur('u1')}
                className="param-num-input"
              />
              <select
                value={velUnitA}
                onChange={(e) => handleUnitChange('u1', e.target.value)}
                className="param-unit-select"
              >
                <option value="m/s">m/s</option>
                <option value="cm/s">cm/s</option>
                <option value="km/h">km/h</option>
                <option value="km/s">km/s</option>
                <option value="m/min">m/min</option>
              </select>
            </div>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min={VEL_CONFIGS[velUnitA].min}
              max={VEL_CONFIGS[velUnitA].max}
              step={VEL_CONFIGS[velUnitA].step}
              value={u1SliderVal}
              className="custom-range accent-primary"
              onChange={(e) => handleSliderChange('u1', e.target.value)}
            />
          </div>
        </div>

        {/* Cart B Parameters */}
        <div className="slider-group">
          <div className="slider-info">
            <span className="slider-label" style={{ color: 'var(--secondary)' }}>Cart B Mass (m₂)</span>
            <div className="param-input-container">
              <input
                id="input-m2"
                type="text"
                value={inputs.m2}
                onChange={(e) => handleInputChange('m2', e.target.value)}
                onBlur={() => handleInputBlur('m2')}
                className="param-num-input"
              />
              <select
                value={massUnitB}
                onChange={(e) => handleUnitChange('m2', e.target.value)}
                className="param-unit-select"
              >
                <option value="kg">kg</option>
                <option value="g">g</option>
              </select>
            </div>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min={MASS_CONFIGS[massUnitB].min}
              max={MASS_CONFIGS[massUnitB].max}
              step={MASS_CONFIGS[massUnitB].step}
              value={m2SliderVal}
              className="custom-range"
              onChange={(e) => handleSliderChange('m2', e.target.value)}
            />
          </div>

          <div className="slider-info" style={{ marginTop: '4px' }}>
            <span className="slider-label" style={{ color: 'var(--secondary)' }}>Cart B Velocity (u₂)</span>
            <div className="param-input-container">
              <input
                id="input-u2"
                type="text"
                value={inputs.u2}
                onChange={(e) => handleInputChange('u2', e.target.value)}
                onBlur={() => handleInputBlur('u2')}
                className="param-num-input"
              />
              <select
                value={velUnitB}
                onChange={(e) => handleUnitChange('u2', e.target.value)}
                className="param-unit-select"
              >
                <option value="m/s">m/s</option>
                <option value="cm/s">cm/s</option>
                <option value="km/h">km/h</option>
                <option value="km/s">km/s</option>
                <option value="m/min">m/min</option>
              </select>
            </div>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min={VEL_CONFIGS[velUnitB].min}
              max={VEL_CONFIGS[velUnitB].max}
              step={VEL_CONFIGS[velUnitB].step}
              value={u2SliderVal}
              className="custom-range"
              onChange={(e) => handleSliderChange('u2', e.target.value)}
            />
          </div>
        </div>

        {/* Restitution and Timeline scrub */}
        <div className="slider-group">
          <div className="slider-info">
            <span className="slider-label" style={{ color: 'var(--accent-pink)' }}>Restitution Coeff (e)</span>
            <div className="param-input-container">
              <input
                id="input-e"
                type="text"
                value={inputs.e}
                onChange={(e) => handleInputChange('e', e.target.value)}
                onBlur={() => handleInputBlur('e')}
                className="param-num-input"
                style={{ width: '80px' }}
              />
            </div>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min={RESTITUTION_CONFIG.min}
              max={RESTITUTION_CONFIG.max}
              step={RESTITUTION_CONFIG.step}
              value={e}
              style={{ accentColor: 'var(--accent-pink)' }}
              className="custom-range"
              onChange={(e) => handleSliderChange('e', e.target.value)}
            />
          </div>

          {/* Timeline scrub slider */}
          <div className="slider-info" style={{ marginTop: '8px' }}>
            <span className="slider-label">Timeline Scrubber (t)</span>
            <div className="param-input-container">
              <input
                id="input-time"
                type="text"
                value={inputs.time}
                onChange={(e) => handleInputChange('time', e.target.value)}
                onBlur={() => handleInputBlur('time')}
                className="param-num-input"
                style={{ width: '80px' }}
              />
              <span className="unit-label">s</span>
            </div>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min={TIME_CONFIG.min}
              max={TIME_CONFIG.max}
              step={TIME_CONFIG.step}
              value={time}
              style={{ accentColor: '#ffffff' }}
              className="custom-range"
              onChange={(e) => handleSliderChange('time', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Physics Conservation gauges */}
      <div className="gauges-panel">
        <div className="gauge-item">
          <span className="gauge-label">Initial Momentum</span>
          <div className="gauge-value-box">
            {outcome.p_total_init.toFixed(4)}<span style={{ fontSize: '10px' }}> kg·m/s</span>
          </div>
        </div>

        <div className="gauge-item">
          <span className="gauge-label">Final Momentum</span>
          <div className="gauge-value-box success" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={16} />
            <span>{outcome.p_total_final.toFixed(4)}<span style={{ fontSize: '10px' }}> kg·m/s</span></span>
          </div>
        </div>

        <div className="gauge-item">
          <span className="gauge-label">Kinetic Energy Lost</span>
          <div className={`gauge-value-box ${Math.abs(outcome.ke_lost) < 0.01 ? 'success' : 'warn'}`}>
            {Math.max(0, outcome.ke_lost).toFixed(4)} <span style={{ fontSize: '10px' }}>J</span>
          </div>
        </div>
      </div>
    </div>
  );
}
