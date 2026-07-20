/**
 * Physics utilities for 1D momentum and impulse simulation.
 * All computations use exact analytical equations.
 */

/**
 * Calculates collision outcomes for two blocks in 1D.
 * 
 * @param {number} m1 - Mass of Block A (kg)
 * @param {number} u1 - Initial velocity of Block A (m/s)
 * @param {number} m2 - Mass of Block B (kg)
 * @param {number} u2 - Initial velocity of Block B (m/s)
 * @param {number} e - Coefficient of restitution (0 = inelastic, 1 = elastic)
 * @returns {object} Calculated collision parameters
 */
export function calculateCollision(m1, u1, m2, u2, e) {
  // Final velocities using momentum conservation & coefficient of restitution
  const v1 = ((m1 - e * m2) * u1 + m2 * (1 + e) * u2) / (m1 + m2);
  const v2 = v1 + e * (u1 - u2);

  // Momentum
  const p1_init = m1 * u1;
  const p2_init = m2 * u2;
  const p_total_init = p1_init + p2_init;

  const p1_final = m1 * v1;
  const p2_final = m2 * v2;
  const p_total_final = p1_final + p2_final;

  // Kinetic energies
  const ke1_init = 0.5 * m1 * Math.pow(u1, 2);
  const ke2_init = 0.5 * m2 * Math.pow(u2, 2);
  const ke_total_init = ke1_init + ke2_init;

  const ke1_final = 0.5 * m1 * Math.pow(v1, 2);
  const ke2_final = 0.5 * m2 * Math.pow(v2, 2);
  const ke_total_final = ke1_final + ke2_final;

  const ke_lost = ke_total_init - ke_total_final;

  // Impulse J = delta p
  const impulseB = m2 * (v2 - u2);
  const impulseA = m1 * (v1 - u1); // By Newton's 3rd law, impulseA = -impulseB

  return {
    v1,
    v2,
    p1_init,
    p2_init,
    p_total_init,
    p1_final,
    p2_final,
    p_total_final,
    ke1_init,
    ke2_init,
    ke_total_init,
    ke1_final,
    ke2_final,
    ke_total_final,
    ke_lost,
    impulseA,
    impulseB
  };
}

/**
 * Computes block positions and velocities at a specific time t.
 * Initial positions are set dynamically so that the collision occurs at the center of the track (x = 0)
 * at exactly t_collision, or default to static starting points if they don't collide.
 * 
 * @param {number} t - Time since simulation start (seconds)
 * @param {number} m1 - Mass of Block A (kg)
 * @param {number} u1 - Initial velocity of Block A (m/s)
 * @param {number} m2 - Mass of Block B (kg)
 * @param {number} u2 - Initial velocity of Block B (m/s)
 * @param {number} e - Coefficient of restitution
 * @returns {object} Positions, velocities, and details
 */
export function getSimulationStateAtTime(t, m1, u1, m2, u2, e) {
  const relativeVelocity = u1 - u2;
  const outcome = calculateCollision(m1, u1, m2, u2, e);

  let t_collision = 2.0; // We target collision at t = 2.0s
  let didCollide = false;

  if (relativeVelocity > 0) {
    didCollide = true;
  }

  // Calculate starting positions
  // We want x1(t_collision) = 0 and x2(t_collision) = 0
  // So x1_start = -u1 * t_collision, x2_start = -u2 * t_collision
  let x1_start = -6;
  let x2_start = 6;
  
  if (didCollide) {
    x1_start = -u1 * t_collision;
    x2_start = -u2 * t_collision;

    // Capping positions so they don't start off-screen
    // If they start too far, we scale down the collision time
    const maxBound = 7;
    const currentMax = Math.max(Math.abs(x1_start), Math.abs(x2_start));
    if (currentMax > maxBound) {
      t_collision = maxBound / Math.max(Math.abs(u1), Math.abs(u2));
      x1_start = -u1 * t_collision;
      x2_start = -u2 * t_collision;
    }
  }

  const x_collision = 0; // collision happens at center x = 0

  if (didCollide && t >= t_collision) {
    const dt = t - t_collision;
    return {
      x1: x_collision + outcome.v1 * dt,
      x2: x_collision + outcome.v2 * dt,
      v1: outcome.v1,
      v2: outcome.v2,
      t_collision,
      didCollide,
      hasCollidedYet: true,
      collisionX: x_collision,
      x1_start,
      x2_start,
      outcome
    };
  }

  return {
    x1: x1_start + u1 * t,
    x2: x2_start + u2 * t,
    v1: u1,
    v2: u2,
    t_collision,
    didCollide,
    hasCollidedYet: false,
    collisionX: null,
    x1_start,
    x2_start,
    outcome
  };
}


/**
 * Textual parser using RegExp to extract parameters from user queries.
 * Handles patterns like "mass of A is 3kg", "speed of B is -2 m/s", "elastic collision" etc.
 */
export function parseUserQuery(query) {
  const q = query.toLowerCase();
  
  // Default values
  let m1 = 2;
  let u1 = 4;
  let m2 = 2;
  let u2 = 0;
  let e = 1.0; // Default fully elastic

  // Mass of A/1
  const m1Regexes = [
    /mass(?: of)?(?: block| cart)? a(?:\s+is|\s*=)?\s*(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*kg(?:\s+block|\s+cart)? a/i,
    /a\s*=\s*(\d+(?:\.\d+)?)\s*kg/i,
    /(\d+(?:\.\d+)?)\s*kg\s+(?:moving|hits)/i // fallback first mass mentioned
  ];
  for (const regex of m1Regexes) {
    const match = q.match(regex);
    if (match) {
      m1 = parseFloat(match[1]);
      break;
    }
  }

  // Mass of B/2
  const m2Regexes = [
    /mass(?: of)?(?: block| cart)? b(?:\s+is|\s*=)?\s*(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*kg(?:\s+block|\s+cart)? b/i,
    /b\s*=\s*(\d+(?:\.\d+)?)\s*kg/i,
    /hits\s+a\s+(\d+(?:\.\d+)?)\s*kg/i // match block B mass when written as "hits a 3 kg block"
  ];
  for (const regex of m2Regexes) {
    const match = q.match(regex);
    if (match) {
      m2 = parseFloat(match[1]);
      break;
    }
  }
  
  // If the fourth m1 regex matched, check if there is a second mass in the text
  // Example: "A 2kg block hits a 3kg block"
  const massMatches = [...q.matchAll(/(\d+(?:\.\d+)?)\s*kg/g)];
  if (massMatches.length >= 2) {
    m1 = parseFloat(massMatches[0][1]);
    m2 = parseFloat(massMatches[1][1]);
  }

  // Velocity of A
  const u1Regexes = [
    /velocity(?: of)?(?: block| cart)? a(?:\s+is|\s*=)?\s*(-?\d+(?:\.\d+)?)/i,
    /a\s+(?:moving|traveling)(?:\s+at)?\s*(-?\d+(?:\.\d+)?)/i,
    /speed(?: of)?(?: block| cart)? a(?:\s+is|\s*=)?\s*(-?\d+(?:\.\d+)?)/i,
    /(-?\d+(?:\.\d+)?)\s*m\/s(?:\s+block|\s+cart)? a/i,
	/block\s*a\s*\(\s*\d+(?:\.\d+)?\s*kg\s*,\s*(-?\d+(?:\.\d+)?)\s*m\/s\s*\)/i
  ];
  for (const regex of u1Regexes) {
    const match = q.match(regex);
    if (match) {
      u1 = parseFloat(match[1]);
      break;
    }
  }

  // Velocity of B
  const u2Regexes = [
    /velocity(?: of)?(?: block| cart)? b(?:\s+is|\s*=)?\s*(-?\d+(?:\.\d+)?)/i,
    /b\s+(?:moving|traveling)(?:\s+at)?\s*(-?\d+(?:\.\d+)?)/i,
    /speed(?: of)?(?: block| cart)? b(?:\s+is|\s*=)?\s*(-?\d+(?:\.\d+)?)/i,
    /(-?\d+(?:\.\d+)?)\s*m\/s(?:\s+block|\s+cart)? b/i,
	/block\s*b\s*\(\s*\d+(?:\.\d+)?\s*kg\s*,\s*(-?\d+(?:\.\d+)?)\s*m\/s\s*\)/i
  ];
  for (const regex of u2Regexes) {
    const match = q.match(regex);
    if (match) {
      u2 = parseFloat(match[1]);
      break;
    }
  }

  // Check if cart B is stationary / at rest
  if (q.includes("stationary") || q.includes("at rest") || q.includes("still") || q.includes("velocity of b is 0")) {
    u2 = 0;
  }

  // Match general speed pairs, e.g., "moving at 4 m/s and 2 m/s"
  const speedMatches = [...q.matchAll(/(-?\d+(?:\.\d+)?)\s*m\/s/g)];
  if (speedMatches.length >= 2 && q.indexOf(speedMatches[0][0]) < q.indexOf("hits")) {
    u1 = parseFloat(speedMatches[0][1]);
    // check if second velocity is before B or belongs to B
    u2 = parseFloat(speedMatches[1][1]);
  }

  // Elasticity / Coefficient of restitution e
  if (q.includes("perfectly inelastic") || q.includes("completely inelastic") || q.includes("stick together")) {
    e = 0.0;
  } else if (q.includes("partially inelastic") || q.includes("inelastic")) {
    // Check if coefficient of restitution is specified e.g. "restitution is 0.5" or "e = 0.6"
    const eMatch = q.match(/(?:restitution|e)\s*(?:is|=)?\s*(0\.\d+)/i);
    e = eMatch ? parseFloat(eMatch[1]) : 0.0; // default to inelastic stick or moderate inelastic if not specified
  } else if (q.includes("elastic")) {
    const eMatch = q.match(/(?:restitution|e)\s*(?:is|=)?\s*(0\.\d+|1(?:\.0)?)/i);
    e = eMatch ? parseFloat(eMatch[1]) : 1.0; // default to fully elastic
  }

  // Sanity checks to ensure masses are positive
  if (m1 <= 0) m1 = 1;
  if (m2 <= 0) m2 = 1;

  return { m1, u1, m2, u2, e };
}
