/**
 * templates.js
 * Generates dynamic step-by-step physics explanations with LaTeX formulas
 * by substituting the computed parameter values from the solver.
 */

import { calculateCollision } from './physics';

/**
 * Generates a comprehensive step-by-step tutorial explanation of the collision.
 * 
 * @param {object} initialKnown - The raw inputs extracted by the LLM
 * @param {object} solved - The fully resolved parameter map from solver.js
 * @param {string[]} targets - The variables the user wants to solve for
 * @returns {string} LaTeX-formatted markdown response
 */
export function generateExplanation(initialKnown, solved, targets = []) {
  // Format numbers nicely to up to 4 decimal places
  const f = (val) => {
    if (val === null || val === undefined) return '?';
    return Number(val).toFixed(4).replace(/(\.\d*?[1-9])0+$|\.0000$/, '$1');
  };

  let text = `### 1. Extracted Facts from Query\n`;
  
  // List knowns
  const knownEntries = [];
  if (initialKnown.m1 !== null) knownEntries.push(`Mass of A ($m_1$): $${f(initialKnown.m1)}\\text{ kg}$`);
  if (initialKnown.u1 !== null) knownEntries.push(`Initial velocity of A ($u_1$): $${f(initialKnown.u1)}\\text{ m/s}$`);
  if (initialKnown.m2 !== null) knownEntries.push(`Mass of B ($m_2$): $${f(initialKnown.m2)}\\text{ kg}$`);
  if (initialKnown.u2 !== null) knownEntries.push(`Initial velocity of B ($u_2$): $${f(initialKnown.u2)}\\text{ m/s}$`);
  if (initialKnown.e !== null) knownEntries.push(`Restitution coefficient ($e$): $${f(initialKnown.e)}$`);
  if (initialKnown.v1 !== null) knownEntries.push(`Final velocity of A ($v_1$): $${f(initialKnown.v1)}\\text{ m/s}$`);
  if (initialKnown.v2 !== null) knownEntries.push(`Final velocity of B ($v_2$): $${f(initialKnown.v2)}\\text{ m/s}$`);
  if (initialKnown.ke_lost !== null) knownEntries.push(`Kinetic energy lost ($\\Delta KE$): $${f(initialKnown.ke_lost)}\\text{ J}$`);
  if (initialKnown.impulse !== null) knownEntries.push(`Impulse on B ($J$): $${f(initialKnown.impulse)}\\text{ Ns}$`);

  text += knownEntries.map(e => `* ${e}`).join('\n') + '\n\n';

  text += `### 2. Step-by-Step Physics Solving\n\n`;

  // Step A: Initial Momentum Calculations
  text += `#### **Step A: Momentum of Carts**\n`;
  text += `Momentum is defined as $p = m \\cdot u$.\n`;
  if (solved.m1 !== undefined && solved.u1 !== undefined) {
    text += `* **Block A initial momentum**:  
$$p_{1i} = m_1 \\cdot u_1 = ${f(solved.m1)} \\cdot ${f(solved.u1)} = ${f(solved.p1_init)}\\text{ kg}\\cdot\\text{m/s}$$\n`;
  }
  if (solved.m2 !== undefined && solved.u2 !== undefined) {
    text += `* **Block B initial momentum**:  
$$p_{2i} = m_2 \\cdot u_2 = ${f(solved.m2)} \\cdot ${f(solved.u2)} = ${f(solved.p2_init)}\\text{ kg}\\cdot\\text{m/s}$$\n`;
  }
  if (solved.p_total_init !== undefined) {
    text += `* **Total initial momentum**:  
$$P_{total, i} = p_{1i} + p_{2i} = ${f(solved.p1_init)} + ${f(solved.p2_init)} = ${f(solved.p_total_init)}\\text{ kg}\\cdot\\text{m/s}$$\n`;
  }

  // Step B: Momentum Conservation Equation
  text += `\n#### **Step B: Conservation of Linear Momentum**\n`;
  text += `According to the law of conservation of momentum, total momentum before collision equals total momentum after collision ($P_{total, i} = P_{total, f}$):\n`;
  text += `$$m_1 u_1 + m_2 u_2 = m_1 v_1 + m_2 v_2$$\n`;

  // If we solved a backward parameter or simultaneous equation
  text += `Substituting our known values:\n`;
  const m1Str = solved.m1 !== undefined ? f(solved.m1) : 'm_1';
  const u1Str = solved.u1 !== undefined ? f(solved.u1) : 'u_1';
  const m2Str = solved.m2 !== undefined ? f(solved.m2) : 'm_2';
  const u2Str = solved.u2 !== undefined ? f(solved.u2) : 'u_2';
  const v1Str = solved.v1 !== undefined ? f(solved.v1) : 'v_1';
  const v2Str = solved.v2 !== undefined ? f(solved.v2) : 'v_2';

  text += `$$(${m1Str})(${u1Str}) + (${m2Str})(${u2Str}) = (${m1Str})(${v1Str}) + (${m2Str})(${v2Str})$$\n`;
  text += `$$${f(solved.p_total_init)} = (${m1Str})(${v1Str}) + (${m2Str})(${v2Str})$$\n`;

  // Step C: Coefficient of Restitution
  text += `\n#### **Step C: Restitution & Elasticity Relations**\n`;
  text += `The coefficient of restitution $e$ relates the relative velocities of separation and approach:\n`;
  text += `$$e = \\frac{v_2 - v_1}{u_1 - u_2} \\implies v_2 - v_1 = e(u_1 - u_2)$$\n`;

  const eStr = solved.e !== undefined ? f(solved.e) : 'e';
  text += `Substituting known values:\n`;
  text += `$$(${v2Str}) - (${v1Str}) = (${eStr})(${u1Str} - (${u2Str}))$$\n`;
  if (solved.e !== undefined && solved.u1 !== undefined && solved.u2 !== undefined) {
    if (solved.e === 0) {
      text += `Since $e = 0$ (completely inelastic), the two objects stick together and share a common final velocity ($v_1 = v_2$).\n`;
    } else {
      const sepVel = solved.e * (solved.u1 - solved.u2);
      text += `$$v_2 - v_1 = ${f(sepVel)}\\text{ m/s}$$\n`;
    }
  }

  // Step D: Simultaneous Solution Details
  text += `\n#### **Step D: Solving the System**\n`;
  text += `By solving the simultaneous system of linear momentum and restitution, we find the remaining parameters:\n`;
  if (solved.m1 !== undefined) text += `* **Mass of Block A ($m_1$)**: $${f(solved.m1)}\\text{ kg}$\n`;
  if (solved.u1 !== undefined) text += `* **Initial Velocity of A ($u_1$)**: $${f(solved.u1)}\\text{ m/s}$\n`;
  if (solved.m2 !== undefined) text += `* **Mass of Block B ($m_2$)**: $${f(solved.m2)}\\text{ kg}$\n`;
  if (solved.u2 !== undefined) text += `* **Initial Velocity of B ($u_2$)**: $${f(solved.u2)}\\text{ m/s}$\n`;
  if (solved.e !== undefined) text += `* **Restitution ($e$)**: $${f(solved.e)}$\n`;
  if (solved.v1 !== undefined) text += `* **Final Velocity of A ($v_1$)**: $${f(solved.v1)}\\text{ m/s}$\n`;
  if (solved.v2 !== undefined) text += `* **Final Velocity of B ($v_2$)**: $${f(solved.v2)}\\text{ m/s}$\n`;

  // Step E: Energy & Impulse Analysis
  text += `\n#### **Step E: Kinetic Energy & Impulse Analysis**\n`;
  if (solved.ke_total_init !== undefined) {
    text += `* **Total Initial Kinetic Energy**:  
$$KE_i = \\frac{1}{2}m_1 u_1^2 + \\frac{1}{2}m_2 u_2^2 = \\frac{1}{2}(${f(solved.m1)})(${f(solved.u1)})^2 + \\frac{1}{2}(${f(solved.m2)})(${f(solved.u2)})^2 = ${f(solved.ke_total_init)}\\text{ J}$$\n`;
  }
  if (solved.ke_total_final !== undefined) {
    text += `* **Total Final Kinetic Energy**:  
$$KE_f = \\frac{1}{2}m_1 v_1^2 + \\frac{1}{2}m_2 v_2^2 = \\frac{1}{2}(${f(solved.m1)})(${f(solved.v1)})^2 + \\frac{1}{2}(${f(solved.m2)})(${f(solved.v2)})^2 = ${f(solved.ke_total_final)}\\text{ J}$$\n`;
  }
  if (solved.ke_lost !== undefined) {
    text += `* **Kinetic Energy Lost**:  
$$\\Delta KE = KE_i - KE_f = ${f(solved.ke_lost)}\\text{ J}$$\n`;
  }
  if (solved.impulse !== undefined) {
    text += `* **Impulse Exchanged**:  
$$J = \\Delta p_2 = m_2(v_2 - u_2) = ${f(solved.m2)}(${f(solved.v2)} - ${f(solved.u2)}) = ${f(solved.impulse)}\\text{ N}\\cdot\\text{s}$$\n`;
    text += `By Newton's Third Law, Block A experiences an equal and opposite impulse:  
$$J_A = -J_B = -${f(solved.impulse)}\\text{ N}\\cdot\\text{s}$$\n`;
  }

  text += `\n*The 3D simulator has been updated with these exact parameters. Press **Play** in the viewport to run the simulation.*`;

  return text;
}
