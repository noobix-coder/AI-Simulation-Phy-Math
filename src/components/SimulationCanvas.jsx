import React, { useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Stage } from '@react-three/drei';
import * as THREE from 'three';

// 3D Arrow helper component for vectors
function VectorArrow({ position, value, color }) {
  // Render velocity vector arrow. Scale arrow length with velocity value
  const mag = Math.abs(value);
  if (mag < 0.0001) return null;

  // Logarithmic scaling for arrow length so high speeds (up to 5000 m/s) fit in view
  const arrowLength = Math.max(0.5, Math.min(Math.log10(mag + 1) * 0.8 + 0.2, 3.5));
  const dir = value >= 0 ? 1 : -1;
  const cylinderLength = arrowLength * 0.7;
  const coneLength = arrowLength * 0.3;
  const cylinderRadius = 0.04;
  const coneRadius = 0.12;

  const cylinderX = (cylinderLength / 2) * dir;
  const coneX = (cylinderLength + coneLength / 2) * dir;

  return (
    <group position={position}>
      {/* Shaft */}
      <mesh renderOrder={10} position={[cylinderX, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[cylinderRadius, cylinderRadius, cylinderLength, 8]} />
        <meshBasicMaterial color={color} transparent={false}/>
      </mesh>
      {/* Tip */}
      <mesh renderOrder={10} position={[coneX, 0, 0]} rotation={[0, 0, -Math.PI / 2 * dir]}>
        <coneGeometry args={[coneRadius, coneLength, 12]} />
        <meshBasicMaterial color={color} transparent={false}/>
      </mesh>
    </group>
  );
}

// 3D Scene elements including track, blocks, lighting, and collision flash
function SimulationScene({
  time,
  simState,
  params,
  onCollisionInstant,
  flashRef,
  ringRef,
  prevHasCollided,
  isPlaying
}) {
  const blockARef = useRef();
  const blockBRef = useRef();

  // Proportional logarithmic scaling for block width to handle mass from 0.0001kg to 5000kg
  const getVisualWidth = (m) => Math.max(0.4, Math.min(0.5 + Math.log10(m * 1000) * 0.25, 2.5));
  const w1 = getVisualWidth(params.m1);
  const w2 = getVisualWidth(params.m2);

  // Position offset to place blocks exactly on track surface (y = 0.1)
  const blockHeight = 0.8;
  const yPos = 0.1 + blockHeight / 2;

  useEffect(() => {
    if (
        simState.hasCollidedYet &&
        !prevHasCollided.current
    ) {
        prevHasCollided.current = true;

        flashRef.current = {
            size: 0.1,
            opacity: 1,
            active: true
        };

        onCollisionInstant();
    }
  }, [simState.hasCollidedYet]);

  useFrame(() => {
    // Dynamically update block meshes position X based on physics solver
    if (blockARef.current) blockARef.current.position.x = simState.x1;
    if (blockBRef.current) blockBRef.current.position.x = simState.x2;

    // Detect moment of collision to trigger flash
    //if (simState.hasCollidedYet && !prevHasCollided.current) {
    //  prevHasCollided.current = true;
    //  flashRef.current = { size: 0.1, opacity: 1.0, active: true };
    //  onCollisionInstant();
    //}

    // Animate the neon expansion collision ring
    if (flashRef.current.active ) {
      flashRef.current.size += 0.25;
      flashRef.current.opacity -= 0.04;
      
      if (ringRef.current) {
        ringRef.current.scale.setScalar(flashRef.current.size);
        if (ringRef.current.material) {
          ringRef.current.material.opacity = Math.max(0, flashRef.current.opacity);
        }
      }
      
      if (flashRef.current.opacity <= 0) {
        flashRef.current.active = false;
      }
    } else if (ringRef.current && ringRef.current.material) {
      ringRef.current.material.opacity = 0;
    }

  });

    // Calculate live momentum values for individual cart HUDs
	const p1 = params.m1 * simState.v1;
	const p2 = params.m2 * simState.v2;

	// Sticky collision state
	const showCombinedHUD =
	  params.e === 0 && simState.hasCollidedYet;

	// Combined object properties (shown only after sticky collision)
	const combinedMass = params.m1 + params.m2;
	const combinedVelocity = simState.v1; // v1 == v2 after sticky collision
	const combinedMomentum = combinedMass * combinedVelocity;
	
	const combinedX = (simState.x1 + simState.x2) / 2;
  
  return (
    <>
      {/* Lights */}
      <ambientLight intensity={0.5} />
      <directionalLight 
        position={[5, 10, 5]} 
        intensity={1.2} 
        castShadow 
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[-10, 5, -5]} intensity={0.5} />

      {/* Grid Floor */}
      <gridHelper args={[30, 30, '#4f46e5', '#1f2937']} position={[0, 0, 0]} />

      {/* Linear Physics Track */}
      <group position={[0, 0.05, 0]}>
        {/* Main Track Rail */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[24, 0.1, 0.8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.2} />
        </mesh>
        
        {/* Support brackets */}
        <mesh position={[-11, -0.2, 0]}>
          <boxGeometry args={[0.3, 0.4, 1.2]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[11, -0.2, 0]}>
          <boxGeometry args={[0.3, 0.4, 1.2]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[0, -0.2, 0]}>
          <boxGeometry args={[0.3, 0.4, 1.2]} />
          <meshStandardMaterial color="#334155" />
        </mesh>

        {/* Dynamic Track scale ticks */}
        {[-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10].map((tick) => {
          const visualScale = simState.visualScale || 1.0;
          const physicalTickVal = tick / visualScale;
          const tickLabel = Math.abs(physicalTickVal) >= 1000
            ? (physicalTickVal / 1000).toFixed(2).replace(/(\.\d*?[1-9])0+$|\.00$/, '$1') + 'km'
            : physicalTickVal.toFixed(2).replace(/(\.\d*?[1-9])0+$|\.00$/, '$1') + 'm';

          return (
            <group key={tick} position={[tick, 0.06, 0.45]}>
              {/* Tick Mark */}
              <mesh>
                <boxGeometry args={[0.04, 0.02, 0.15]} />
                <meshBasicMaterial color="#64748b" />
              </mesh>
              {/* Text label */}
              <Html center distanceFactor={10} position={[0, -0.2, 0.15]}>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {tickLabel}
                </span>
              </Html>
            </group>
          );
        })}
      </group>

      {/* Collision expanding shockwave ring */}
      <mesh 
        ref={ringRef} 
        position={[0, yPos, 0]} 
        rotation={[0, 0, 0]}
      >
        <sphereGeometry args={[1, 32, 16]} />
        <meshBasicMaterial 
          color="#d946ef" 
          transparent 
          opacity={0} 
          wireframe
        />
      </mesh>

      {/* Block A (Blue/Indigo) */}
      <group ref={blockARef} position={[simState.x1, yPos, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w1, blockHeight, 0.8]} />
          <meshStandardMaterial 
            color="#6366f1" 
            metalness={0.2} 
            roughness={0.3} 
            emissive="#6366f1"
            emissiveIntensity={0.05}
          />
        </mesh>
        {/* Visual wheels */}
        <mesh position={[-w1/3, -blockHeight/2, 0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[w1/3, -blockHeight/2, 0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[-w1/3, -blockHeight/2, -0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[w1/3, -blockHeight/2, -0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* Velocity vector arrow for A */}
        <VectorArrow 
          position={[0, 0, 0]} 
          value={simState.v1} 
          color="#06b6d4" 
        />

        {/* HUD Overlay Label */}
		{!showCombinedHUD && (
			<Html center distanceFactor={8} position={[0, blockHeight/2 + 0.4, 0]}>
			  <div className="html-label" style={{ borderLeft: '3px solid var(--primary)' }}>
				<strong style={{ color: 'var(--primary)' }}>Cart A</strong>
				<span>m = {params.m1.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} kg</span>
				<span>v = {simState.v1.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} m/s</span>
				<span>p = {p1.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} kg·m/s</span>
				<div className="html-label-arrow" />
			  </div>
			</Html>
		)}
      </group>

      {/* Block B (Green/Teal) */}
      <group ref={blockBRef} position={[simState.x2, yPos, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w2, blockHeight, 0.8]} />
          <meshStandardMaterial 
            color="#10b981" 
            metalness={0.2} 
            roughness={0.3} 
            emissive="#10b981"
            emissiveIntensity={0.05}
          />
        </mesh>
        {/* Visual wheels */}
        <mesh position={[-w2/3, -blockHeight/2, 0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[w2/3, -blockHeight/2, 0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[-w2/3, -blockHeight/2, -0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[w2/3, -blockHeight/2, -0.4]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.1, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* Velocity vector arrow for B */}
        <VectorArrow 
          position={[0, 0, 0]} 
          value={simState.v2} 
          color="#d946ef" 
        />

        {/* HUD Overlay Label */}
		{!showCombinedHUD && (
			<Html center distanceFactor={8} position={[0, blockHeight/2 + 0.4, 0]}>
			  <div className="html-label" style={{ borderLeft: '3px solid var(--secondary)' }}>
				<strong style={{ color: 'var(--secondary)' }}>Cart B</strong>
				<span>m = {params.m2.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} kg</span>
				<span>v = {simState.v2.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} m/s</span>
				<span>p = {p2.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} kg·m/s</span>
				<div className="html-label-arrow" />
			  </div>
			</Html>
		)}
      </group>
	    {showCombinedHUD && (
		  <Html center distanceFactor={8} position={[combinedX, blockHeight + 0.7, 0]}>
			<div className="html-label" style={{borderLeft: '3px solid #f59e0b'}}>
				<strong style={{ color: '#f59e0b' }}>Combined Cart</strong>
				<span>m = {combinedMass.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} kg</span>
				<span>v = {combinedVelocity.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} m/s</span>
				<span>p = {combinedMomentum.toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1')} kg·m/s</span>
			    <div className="html-label-arrow" />
			</div>
		  </Html>
		)}
    </>
  );
}

export default function SimulationCanvas({
  time,
  simState,
  params,
  onCollisionInstant,
  prevHasCollided
}) {
  const flashRef = useRef({ size: 0, opacity: 0, active: false });
  const ringRef = useRef();

  // Reset the collision trigger when time is reset to 0
  useEffect(() => {
    if (time === 0) {
      prevHasCollided.current = false;
      flashRef.current = { size: 0, opacity: 0, active: false };
    }
  }, [time, prevHasCollided]);

  return (
    <div className="canvas-container">
      <Canvas 
        shadows
        camera={{ position: [0, 4, 10], fov: 45 }}
      >
        <color attach="background" args={['#070913']} />
        
        {/* Fog for cinematic laboratory depth */}
        <fog attach="fog" args={['#070913', 10, 25]} />
        
        <SimulationScene
          time={time}
          simState={simState}
          params={params}
          onCollisionInstant={onCollisionInstant}
          flashRef={flashRef}
          ringRef={ringRef}
          prevHasCollided={prevHasCollided}
        />
        
        <OrbitControls 
          enablePan={true}
          enableZoom={true}
          minDistance={3}
          maxDistance={18}
          maxPolarAngle={Math.PI / 2 - 0.05} // prevent going underground
        />
      </Canvas>
    </div>
  );
}
