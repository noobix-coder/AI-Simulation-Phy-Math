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

  let didCollide = false;
  if (relativeVelocity > 0) {
    didCollide = true;
  }

  // Visual velocity scaling: Cap visual velocity to 8.0 units/s to fit on track
  const maxSpeed = Math.max(Math.abs(u1), Math.abs(u2), Math.abs(outcome.v1), Math.abs(outcome.v2));
  const visualScale = maxSpeed > 8.0 ? 8.0 / maxSpeed : 1.0;

  const u1_vis = u1 * visualScale;
  const u2_vis = u2 * visualScale;
  const v1_vis = outcome.v1 * visualScale;
  const v2_vis = outcome.v2 * visualScale;

  let t_collision = 4.0; // Target collision at t = 4.0s for the 15s timeline
  let x1_start = -6.0;
  let x2_start = 6.0;

  if (didCollide) {
    x1_start = -u1_vis * t_collision;
    x2_start = -u2_vis * t_collision;

    // Cap starting positions within track bounds [-10, 10]
    const maxBound = 10.0;
    const currentMax = Math.max(Math.abs(x1_start), Math.abs(x2_start));
    if (currentMax > maxBound) {
      t_collision = maxBound / Math.max(Math.abs(u1_vis), Math.abs(u2_vis));
      x1_start = -u1_vis * t_collision;
      x2_start = -u2_vis * t_collision;
    }
  } else {
    // If they do not collide (u1 <= u2), place them at standard start positions
    // where Cart A is on the left (-4.0) and Cart B is on the right (4.0).
    // This mathematically guarantees they will never overlap since u2 >= u1.
    x1_start = -4.0;
    x2_start = 4.0;
  }

  const x_collision = 0; // collision happens at center x = 0

  if (didCollide && t >= t_collision) {
    const dt = t - t_collision;
    return {
      x1: x_collision + v1_vis * dt,
      x2: x_collision + v2_vis * dt,
      v1: outcome.v1,
      v2: outcome.v2,
      t_collision,
      didCollide,
      hasCollidedYet: true,
      collisionX: x_collision,
      x1_start,
      x2_start,
      outcome,
      visualScale
    };
  }

  return {
    x1: x1_start + u1_vis * t,
    x2: x2_start + u2_vis * t,
    v1: u1,
    v2: u2,
    t_collision,
    didCollide,
    hasCollidedYet: false,
    collisionX: null,
    x1_start,
    x2_start,
    outcome,
    visualScale
  };
}


/**
 * Validates and clamps physics parameters to ensure they are physically realistic
 * and render correctly within simulation bounds.
 * 
 * @param {object} rawParams - Parameters extracted by the LLM
 * @returns {object} Validated and clamped parameters
 */
export function validateAndClampParams(rawParams) {
  let m1 = parseFloat(rawParams?.m1 ?? 2.0);
  let u1 = parseFloat(rawParams?.u1 ?? 4.0);
  let m2 = parseFloat(rawParams?.m2 ?? 2.0);
  let u2 = parseFloat(rawParams?.u2 ?? 0.0);
  let e = parseFloat(rawParams?.e ?? 1.0);

  // Validate numbers, fallback to defaults if NaN
  if (isNaN(m1)) m1 = 2.0;
  if (isNaN(u1)) u1 = 4.0;
  if (isNaN(m2)) m2 = 2.0;
  if (isNaN(u2)) u2 = 0.0;
  if (isNaN(e)) e = 1.0;

  // Mass constraints: strictly positive (0.0001kg to 5000.0kg)
  m1 = Math.max(0.0001, Math.min(m1, 5000.0));
  m2 = Math.max(0.0001, Math.min(m2, 5000.0));

  // Velocity constraints: clamp to keep within limits (-5000 m/s to 5000 m/s)
  u1 = Math.max(-5000.0, Math.min(u1, 5000.0));
  u2 = Math.max(-5000.0, Math.min(u2, 5000.0));

  // Restitution coefficient: clamp between 0.0 (inelastic) and 1.0 (elastic)
  e = Math.max(0.0, Math.min(e, 1.0));

  return { m1, u1, m2, u2, e };
}

/**
 * Detailed physics equations model for 1D momentum and energy relationships.
 * These are used by solver.js to propagate known variables algebraically
 * and to solve linear simultaneous systems (Tier C).
 */
export const COLLISION_EQUATIONS = [
  // 1. Initial Momentum of Cart 1
  {
    name: 'p1_init',
    vars: ['m1', 'u1', 'p1_init'],
    residual: (v) => v.m1 * v.u1 - v.p1_init,
    solve: {
      p1_init: (v) => v.m1 * v.u1,
      m1: (v) => v.p1_init / v.u1,
      u1: (v) => v.p1_init / v.m1
    }
  },
  // 2. Initial Momentum of Cart 2
  {
    name: 'p2_init',
    vars: ['m2', 'u2', 'p2_init'],
    residual: (v) => v.m2 * v.u2 - v.p2_init,
    solve: {
      p2_init: (v) => v.m2 * v.u2,
      m2: (v) => v.p2_init / v.u2,
      u2: (v) => v.p2_init / v.m2
    }
  },
  // 3. Initial Total Momentum
  {
    name: 'p_total_init',
    vars: ['p1_init', 'p2_init', 'p_total_init'],
    residual: (v) => v.p1_init + v.p2_init - v.p_total_init,
    solve: {
      p_total_init: (v) => v.p1_init + v.p2_init,
      p1_init: (v) => v.p_total_init - v.p2_init,
      p2_init: (v) => v.p_total_init - v.p1_init
    }
  },
  // 4. Final Momentum of Cart 1
  {
    name: 'p1_final',
    vars: ['m1', 'v1', 'p1_final'],
    residual: (v) => v.m1 * v.v1 - v.p1_final,
    solve: {
      p1_final: (v) => v.m1 * v.v1,
      m1: (v) => v.p1_final / v.v1,
      v1: (v) => v.p1_final / v.m1
    }
  },
  // 5. Final Momentum of Cart 2
  {
    name: 'p2_final',
    vars: ['m2', 'v2', 'p2_final'],
    residual: (v) => v.m2 * v.v2 - v.p2_final,
    solve: {
      p2_final: (v) => v.m2 * v.v2,
      m2: (v) => v.p2_final / v.v2,
      v2: (v) => v.p2_final / v.m2
    }
  },
  // 6. Final Total Momentum
  {
    name: 'p_total_final',
    vars: ['p1_final', 'p2_final', 'p_total_final'],
    residual: (v) => v.p1_final + v.p2_final - v.p_total_final,
    solve: {
      p_total_final: (v) => v.p1_final + v.p2_final,
      p1_final: (v) => v.p_total_final - v.p2_final,
      p2_final: (v) => v.p_total_final - v.p1_final
    }
  },
  // 7. Momentum Conservation (Total init = Total final)
  {
    name: 'momentum_conservation',
    vars: ['p_total_init', 'p_total_final'],
    residual: (v) => v.p_total_init - v.p_total_final,
    solve: {
      p_total_init: (v) => v.p_total_final,
      p_total_final: (v) => v.p_total_init
    }
  },
  // 8. Direct Momentum Equation (allows Tier C coupled solution of v1 and v2)
  {
    name: 'momentum_conservation_direct',
    vars: ['m1', 'u1', 'm2', 'u2', 'v1', 'v2'],
    residual: (v) => (v.m1 * v.u1 + v.m2 * v.u2) - (v.m1 * v.v1 + v.m2 * v.v2),
    solve: {
      v1: (v) => (v.m1 * v.u1 + v.m2 * v.u2 - v.m2 * v.v2) / v.m1,
      v2: (v) => (v.m1 * v.u1 + v.m2 * v.u2 - v.m1 * v.v1) / v.m2,
      u1: (v) => (v.m1 * v.v1 + v.m2 * v.v2 - v.m2 * v.u2) / v.m1,
      u2: (v) => (v.m1 * v.v1 + v.m2 * v.v2 - v.m1 * v.u1) / v.m2,
      m1: (v) => (v.m2 * (v.v2 - v.u2)) / (v.u1 - v.v1),
      m2: (v) => (v.m1 * (v.v1 - v.u1)) / (v.u2 - v.v2)
    }
  },
  // 9. Initial Kinetic Energy of Cart 1
  {
    name: 'ke1_init',
    vars: ['m1', 'u1', 'ke1_init'],
    residual: (v) => 0.5 * v.m1 * Math.pow(v.u1, 2) - v.ke1_init,
    solve: {
      ke1_init: (v) => 0.5 * v.m1 * Math.pow(v.u1, 2),
      m1: (v) => 2 * v.ke1_init / Math.pow(v.u1, 2),
      u1: (v, hints) => {
        const val = Math.sqrt(2 * v.ke1_init / v.m1);
        return hints?.u1 ? val * hints.u1 : val;
      }
    },
    quadratic: { u1: true }
  },
  // 10. Initial Kinetic Energy of Cart 2
  {
    name: 'ke2_init',
    vars: ['m2', 'u2', 'ke2_init'],
    residual: (v) => 0.5 * v.m2 * Math.pow(v.u2, 2) - v.ke2_init,
    solve: {
      ke2_init: (v) => 0.5 * v.m2 * Math.pow(v.u2, 2),
      m2: (v) => 2 * v.ke2_init / Math.pow(v.u2, 2),
      u2: (v, hints) => {
        const val = Math.sqrt(2 * v.ke2_init / v.m2);
        return hints?.u2 ? val * hints.u2 : val;
      }
    },
    quadratic: { u2: true }
  },
  // 11. Initial Total Kinetic Energy
  {
    name: 'ke_total_init',
    vars: ['ke1_init', 'ke2_init', 'ke_total_init'],
    residual: (v) => v.ke1_init + v.ke2_init - v.ke_total_init,
    solve: {
      ke_total_init: (v) => v.ke1_init + v.ke2_init,
      ke1_init: (v) => v.ke_total_init - v.ke2_init,
      ke2_init: (v) => v.ke_total_init - v.ke1_init
    }
  },
  // 12. Final Kinetic Energy of Cart 1
  {
    name: 'ke1_final',
    vars: ['m1', 'v1', 'ke1_final'],
    residual: (v) => 0.5 * v.m1 * Math.pow(v.v1, 2) - v.ke1_final,
    solve: {
      ke1_final: (v) => 0.5 * v.m1 * Math.pow(v.v1, 2),
      m1: (v) => 2 * v.ke1_final / Math.pow(v.v1, 2),
      v1: (v, hints) => {
        const val = Math.sqrt(2 * v.ke1_final / v.m1);
        return hints?.v1 ? val * hints.v1 : val;
      }
    },
    quadratic: { v1: true }
  },
  // 13. Final Kinetic Energy of Cart 2
  {
    name: 'ke2_final',
    vars: ['m2', 'v2', 'ke2_final'],
    residual: (v) => 0.5 * v.m2 * Math.pow(v.v2, 2) - v.ke2_final,
    solve: {
      ke2_final: (v) => 0.5 * v.m2 * Math.pow(v.v2, 2),
      m2: (v) => 2 * v.ke2_final / Math.pow(v.v2, 2),
      v2: (v, hints) => {
        const val = Math.sqrt(2 * v.ke2_final / v.m2);
        return hints?.v2 ? val * hints.v2 : val;
      }
    },
    quadratic: { v2: true }
  },
  // 14. Final Total Kinetic Energy
  {
    name: 'ke_total_final',
    vars: ['ke1_final', 'ke2_final', 'ke_total_final'],
    residual: (v) => v.ke1_final + v.ke2_final - v.ke_total_final,
    solve: {
      ke_total_final: (v) => v.ke1_final + v.ke2_final,
      ke1_final: (v) => v.ke_total_final - v.ke2_final,
      ke2_final: (v) => v.ke_total_final - v.ke1_final
    }
  },
  // 15. Kinetic Energy Lost
  {
    name: 'ke_lost',
    vars: ['ke_total_init', 'ke_total_final', 'ke_lost'],
    residual: (v) => v.ke_total_init - v.ke_total_final - v.ke_lost,
    solve: {
      ke_lost: (v) => v.ke_total_init - v.ke_total_final,
      ke_total_init: (v) => v.ke_total_final + v.ke_lost,
      ke_total_final: (v) => v.ke_total_init - v.ke_lost
    }
  },
  // 16. Restitution Coefficient
  {
    name: 'restitution',
    vars: ['u1', 'u2', 'v1', 'v2', 'e'],
    residual: (v) => (v.v2 - v.v1) - v.e * (v.u1 - v.u2),
    solve: {
      e: (v) => (v.v2 - v.v1) / (v.u1 - v.u2),
      v2: (v) => v.v1 + v.e * (v.u1 - v.u2),
      v1: (v) => v.v2 - v.e * (v.u1 - v.u2),
      u1: (v) => v.u2 + (v.v2 - v.v1) / v.e,
      u2: (v) => v.u1 - (v.v2 - v.v1) / v.e
    }
  },
  // 17. Impulse on B
  {
    name: 'impulse_b',
    vars: ['m2', 'u2', 'v2', 'impulse'],
    residual: (v) => v.m2 * (v.v2 - v.u2) - v.impulse,
    solve: {
      impulse: (v) => v.m2 * (v.v2 - v.u2),
      m2: (v) => v.impulse / (v.v2 - v.u2),
      v2: (v) => v.u2 + v.impulse / v.m2,
      u2: (v) => v.v2 - v.impulse / v.m2
    }
  },
  // 18. Impulse on A (equal and opposite by Newton's Third Law)
  {
    name: 'impulse_a',
    vars: ['m1', 'u1', 'v1', 'impulse'],
    residual: (v) => v.m1 * (v.v1 - v.u1) + v.impulse,
    solve: {
      impulse: (v) => -v.m1 * (v.v1 - v.u1),
      m1: (v) => -v.impulse / (v.v1 - v.u1),
      v1: (v) => v.u1 - v.impulse / v.m1,
      u1: (v) => v.v1 + v.impulse / v.m1
    }
  },
  // 19. Kinetic Energy loss calculated directly from Restitution & Masses
  {
    name: 'ke_loss_from_restitution',
    vars: ['m1', 'm2', 'u1', 'u2', 'e', 'ke_lost'],
    residual: (v) => {
      const mu = (v.m1 * v.m2) / (v.m1 + v.m2);
      return 0.5 * mu * Math.pow(v.u1 - v.u2, 2) * (1 - Math.pow(v.e, 2)) - v.ke_lost;
    },
    solve: {
      ke_lost: (v) => {
        const mu = (v.m1 * v.m2) / (v.m1 + v.m2);
        return 0.5 * mu * Math.pow(v.u1 - v.u2, 2) * (1 - Math.pow(v.e, 2));
      },
      e: (v) => {
        const mu = (v.m1 * v.m2) / (v.m1 + v.m2);
        const ratio = v.ke_lost / (0.5 * mu * Math.pow(v.u1 - v.u2, 2));
        return Math.sqrt(Math.max(0, 1 - ratio));
      }
    }
  }
];


