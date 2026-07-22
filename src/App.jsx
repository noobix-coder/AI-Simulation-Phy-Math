import React, { useState, useEffect, useRef } from 'react';
import ChatInterface from './components/ChatInterface';
import SimulationCanvas from './components/SimulationCanvas';
import SimulationControls from './components/SimulationControls';
import { getSimulationStateAtTime, calculateCollision } from './utils/physics';
import { Play, Pause, RotateCcw, HelpCircle, Activity } from 'lucide-react';

export default function App() {
  // Shared simulation parameters state
  const [params, setParams] = useState({
    m1: 2.0, // Mass Block A
    u1: 4.0, // Initial velocity Block A
    m2: 2.0, // Mass Block B
    u2: 0.0, // Initial velocity Block B
    e: 1.0   // Restitution coefficient (elastic)
  });

  const [time, setTime] = useState(0.0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showImpulseFlash, setShowImpulseFlash] = useState(false);
  const [hideImpulseFlash, setHideImpulseFlash] = useState(false);

  const prevHasCollided = useRef(false);

  // Animation playback loop using high-performance requestAnimationFrame
  useEffect(() => {
    let frameId;
    let lastTime = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1); // Clamp delta time to avoid large jumps
      lastTime = now;

      if (isPlaying) {
        setTime((prev) => {
          const nextTime = prev + dt;
          if (nextTime >= 15.0) {
            setIsPlaying(false);
            return 15.0;
          }
          return nextTime;
        });
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isPlaying]);

  // Reset the animation state back to t = 0
  const triggerSimulationReset = () => {
    setTime(0.0);
    prevHasCollided.current = false;
    setShowImpulseFlash(false);
  };

  // Triggered at the exact moment of physical contact between the carts
  const handleCollisionInstant = () => {
	  setHideImpulseFlash(false);
      setShowImpulseFlash(true);
  };

  // Solve physics parameters at the current timestamp t
  const simState = getSimulationStateAtTime(
    time,
    params.m1,
    params.u1,
    params.m2,
    params.u2,
    params.e
  );

  const outcome = calculateCollision(
    params.m1,
    params.u1,
    params.m2,
    params.u2,
    params.e
  );

  const handlePlayPause = () => {
	  setIsPlaying((prev) => !prev);
	};

  const handleDismissImpulse = () => {
	  if (!showImpulseFlash || hideImpulseFlash) return;

	  setHideImpulseFlash(true);

	  setTimeout(() => {
		setShowImpulseFlash(false);
		setHideImpulseFlash(false);
	  }, 800); // Match your CSS animation duration
	};

  return (
    <div className="app-container">
      {/* Left panel: Physics AI Tutor Chatbot */}
      <ChatInterface
        params={params}
        setParams={setParams}
        triggerSimulationReset={triggerSimulationReset}
      />

      {/* Right panel: Dynamic 3D Simulation Workspace */}
      <div className="viewport-pane">
        
        {/* The 3D Canvas Viewport */}
        <div style={{ position: 'relative', width: '100%', height: '100%' }} onClick={handleDismissImpulse}
		>
          <SimulationCanvas
            time={time}
            simState={simState}
            params={params}
            onCollisionInstant={handleCollisionInstant}
            prevHasCollided={prevHasCollided}
			isPlaying={isPlaying}
			showImpulseFlash={showImpulseFlash}
          />

          {/* Floating HUD overlay on the 3D Canvas */}
          <div className="canvas-overlay-ui">
            <div className="canvas-hud-panel">
              <div className="hud-title">Collision Telemetry</div>
              <div className="hud-data-row">
                <span>Total Momentum:</span>
                <span className="hud-value">
                  {outcome.p_total_init.toFixed(4)} kg·m/s
                </span>
              </div>
              <div className="hud-data-row">
                <span>Energy Change:</span>
                <span className="hud-value" style={{ color: Math.abs(outcome.ke_lost) > 0.01 ? 'var(--accent-orange)' : 'var(--secondary)' }}>
                  -{outcome.ke_lost.toFixed(4)} J
                </span>
              </div>
              <div className="hud-data-row">
                <span>Restitution (e):</span>
                <span className="hud-value">{params.e.toFixed(4)}</span>
              </div>
            </div>
          </div>

          {/* Floating Impulse Flash Alert on collision */}
          {showImpulseFlash && simState.didCollide && (
            <div className={`impulse-flash ${hideImpulseFlash ? "fade-out" : ""}`}>
              💥 IMPULSE: J = {outcome.impulseB.toFixed(4)} Ns
            </div>
          )}

          {/* Floating Viewport play controls */}
          <div className="canvas-bottom-controls">
            <button className={`btn-icon ${isPlaying ? 'active' : ''}`}
			  onClick={(e) => {
				e.stopPropagation();
				handlePlayPause();
			  }}
			  title={isPlaying ? "Pause Simulation" : "Play Simulation"}
			>
              {isPlaying ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button className="btn-icon"
			  onClick={(e) => {
				e.stopPropagation();
				triggerSimulationReset();
			  }}
			  title="Reset Simulation"
			>
              <RotateCcw size={18} />
            </button>
            <div style={{ borderLeft: '1px solid rgba(255, 255, 255, 0.1)', height: '20px', margin: '0 4px' }} />
            <span style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', paddingRight: '8px', color: 'var(--text-secondary)' }}>
              {time.toFixed(4)}s / 15.0000s
            </span>
          </div>
        </div>

        {/* Dynamic Sliders and gauges controls */}
        <SimulationControls
          time={time}
          setTime={setTime}
          isPlaying={isPlaying}
          setIsPlaying={setIsPlaying}
          params={params}
          setParams={setParams}
          triggerSimulationReset={triggerSimulationReset}
        />
      </div>
    </div>
  );
}
