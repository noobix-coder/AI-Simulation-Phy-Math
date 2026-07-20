/**
 * solver.js — generic equation propagation engine.
 *
 * Knows NOTHING about physics. Takes a list of equation descriptors and a set
 * of known values, and repeatedly solves whatever it can until nothing more
 * changes. Three tiers, tried in order each pass:
 *
 *   Tier A — "safe" solves: any equation with exactly one missing variable,
 *            where that variable has an unambiguous (non-quadratic) inverse.
 *   Tier B — "quadratic" solves: same, but the inverse has a +/- sign
 *            ambiguity (e.g. deriving velocity from kinetic energy). Only
 *            attempted if Tier A made no progress this pass, and only if a
 *            sign hint was supplied for that variable.
 *   Tier C — coupled pairs: when no single-unknown equation is left, look for
 *            two equations that together involve exactly the same two
 *            missing variables, and solve them as a simultaneous system —
 *            but ONLY if they are genuinely linear (affine) in those two
 *            variables. This is verified numerically before trusting the
 *            result; a bilinear/nonlinear pair (e.g. containing a product of
 *            the two unknowns) is explicitly rejected rather than silently
 *            mis-solved.
 *
 * Equation shape:
 *   {
 *     name: string,
 *     vars: string[],                    // every variable this equation touches
 *     residual: (allVars) => number,      // must equal 0 when the equation holds
 *     solve: { [varName]: (allVars, signHints) => number },  // optional per-var inverse
 *     quadratic: { [varName]: true }      // optional: marks ambiguous-sign inverses
 *   }
 */

const SAMPLE_EPS = 1e-6;

function isMissing(known, varName) {
  return known[varName] === undefined || known[varName] === null;
}

function missingVars(known, eq) {
  return eq.vars.filter((v) => isMissing(known, v));
}

/** Tier A + B: try every equation's single-variable analytic inverse. */
function trySingleVarSolves(equations, known, signHints, allowQuadratic) {
  let progress = false;
  for (const eq of equations) {
    if (!eq.solve) continue;
    const missing = missingVars(known, eq);
    if (missing.length !== 1) continue;
    const varName = missing[0];
    if (!(varName in eq.solve)) continue;

    const isQuadratic = eq.quadratic && eq.quadratic[varName];
    if (isQuadratic && !allowQuadratic) continue;
    if (isQuadratic && !(signHints && signHints[varName])) continue; // need a hint to proceed

    try {
      const value = eq.solve[varName](known, signHints);
      if (typeof value === 'number' && Number.isFinite(value)) {
        known[varName] = value;
        progress = true;
      }
    } catch (err) {
      // Division by zero / degenerate case for this equation — leave unresolved,
      // another equation may still be able to solve it.
    }
  }
  return progress;
}

/**
 * Numerically fits residual(x, y) as an affine function a*x + b*y + c using
 * three sample points, then verifies the fit at a 4th point. Returns null if
 * the equation is not actually affine in (x, y) — e.g. it contains an x*y
 * product term — rather than returning a silently wrong linear fit.
 */
function fitAffine(residualFn, baseKnown, xName, yName) {
  const at = (x, y) => residualFn({ ...baseKnown, [xName]: x, [yName]: y });

  const r00 = at(0, 0);
  const r10 = at(1, 0);
  const r01 = at(0, 1);
  const a = r10 - r00;
  const b = r01 - r00;
  const c = r00;

  const r11 = at(1, 1);
  const predicted = r00 + (r10 - r00) + (r01 - r00);
  if (Math.abs(r11 - predicted) > SAMPLE_EPS) {
    return null; // not affine — has a cross term or higher-order behavior
  }
  return { a, b, c };
}

/** Tier C: find a pair of equations that share exactly two missing variables and solve simultaneously. */
function tryCoupledPairs(equations, known) {
  const stillMissing = new Set();
  for (const eq of equations) {
    for (const v of missingVars(known, eq)) stillMissing.add(v);
  }
  const candidates = equations.filter((eq) => eq.residual && missingVars(known, eq).length === 2);

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const eq1 = candidates[i];
      const eq2 = candidates[j];
      const m1 = missingVars(known, eq1);
      const m2 = missingVars(known, eq2);
      if (m1.length !== 2 || m2.length !== 2) continue;
      if (!(m1.every((v) => m2.includes(v)))) continue; // must be the exact same pair

      const [xName, yName] = m1;
      const fit1 = fitAffine(eq1.residual, known, xName, yName);
      const fit2 = fitAffine(eq2.residual, known, xName, yName);
      if (!fit1 || !fit2) continue; // at least one equation is nonlinear in this pair — skip

      const det = fit1.a * fit2.b - fit2.a * fit1.b;
      if (Math.abs(det) < 1e-9) continue; // singular / dependent equations — skip

      const d1 = -fit1.c;
      const d2 = -fit2.c;
      const x = (d1 * fit2.b - d2 * fit1.b) / det;
      const y = (fit1.a * d2 - fit2.a * d1) / det;

      known[xName] = x;
      known[yName] = y;
      return true;
    }
  }
  return false;
}

/**
 * Main entry point.
 * @param {object[]} equations - the topic's equation list (see shape above)
 * @param {object} knownValues - whatever the extraction step found
 * @param {object} [signHints] - optional { varName: 1 | -1 } for quadratic disambiguation
 * @param {string[]} [targets] - variables the caller actually needs solved (for reporting only)
 * @returns {{ known: object, resolved: string[], unresolved: string[] }}
 */
export function propagate(equations, knownValues, signHints = {}, targets = []) {
  const known = { ...knownValues };

  let progress = true;
  while (progress) {
    progress = false;
    if (trySingleVarSolves(equations, known, signHints, false)) { progress = true; continue; }
    if (trySingleVarSolves(equations, known, signHints, true)) { progress = true; continue; }
    if (tryCoupledPairs(equations, known)) { progress = true; continue; }
  }

  const allVars = new Set();
  equations.forEach((eq) => eq.vars.forEach((v) => allVars.add(v)));
  const resolved = [...allVars].filter((v) => !isMissing(known, v));
  const unresolved = targets.filter((v) => isMissing(known, v));

  return { known, resolved, unresolved };
}