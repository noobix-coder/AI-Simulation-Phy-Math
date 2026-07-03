import React, { useState, useRef, useEffect } from 'react';
import katex from 'katex';
import { Send, Sparkles, BookOpen, RefreshCw } from 'lucide-react';
import { parseUserQuery, calculateCollision } from '../utils/physics';

// Helper to render LaTeX math strings using KaTeX
export function renderMathText(text) {
  if (!text) return null;
  // Split by $$...$$ (block math) and $...$ (inline math)
  const parts = text.split(/(\$\$[\s\S]*?\$\$|\$[\s\S]*?\$)/g);
  return parts.map((part, i) => {
    if (part.startsWith('$$') && part.endsWith('$$')) {
      const tex = part.slice(2, -2);
      try {
        const html = katex.renderToString(tex, { displayMode: true, throwOnError: false });
        return <div key={i} className="katex-display-container" dangerouslySetInnerHTML={{ __html: html }} />;
      } catch (err) {
        return <pre key={i} className="error-tex">{part}</pre>;
      }
    } else if (part.startsWith('$') && part.endsWith('$')) {
      const tex = part.slice(1, -1);
      try {
        const html = katex.renderToString(tex, { displayMode: false, throwOnError: false });
        return <span key={i} className="katex-inline-container" dangerouslySetInnerHTML={{ __html: html }} />;
      } catch (err) {
        return <code key={i} className="error-tex">{part}</code>;
      }
    }
    return <span key={i} style={{ whiteSpace: 'pre-wrap' }}>{part}</span>;
  });
}

// Preset configurations for user selection
const PRESETS = [
  {
    label: "Elastic Collision: Equal Masses",
    text: "Block A (2 kg, 4 m/s) hits block B (2 kg, stationary) in a fully elastic collision.",
    query: "2kg moving at 4m/s hits a stationary 2kg block. Fully elastic."
  },
  {
    label: "Perfect Inelastic Collision (Stick Together)",
    text: "A 3 kg block moving at 5 m/s crashes into a stationary 2 kg block and they stick together.",
    query: "A 3kg cart moving at 5m/s hits a 2kg stationary cart and they stick together."
  },
  {
    label: "Opposing Directions Collision",
    text: "A 2 kg block A (4 m/s) and 3 kg block B (-2 m/s) crash in a partially elastic collision (e = 0.5).",
    query: "Block A (2kg, 4 m/s) and Block B (3kg, -2 m/s) collide with coefficient of restitution e = 0.5."
  },
  {
    label: "Heavy projectile hitting light target",
    text: "A heavy 6 kg cart (5 m/s) hits a light 1 kg stationary cart elastically.",
    query: "6kg cart moving at 5m/s hits a stationary 1kg cart elastically."
  }
];

export default function ChatInterface({ params, setParams, triggerSimulationReset }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'assistant',
      text: "Welcome! I am your physics helper. Let's explore **Impulses & Linear Momentum Conservation** in 1D collisions.\n\nYou can ask me questions about two carts colliding (e.g. *\"A 3kg block at 4m/s collides with a stationary 2kg block. What happens if e = 0.7?\"*) or click any of the preset simulation scenarios below to begin.",
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef(null);

  // Auto scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Generate automated tutoring response based on simulation parameters
  const generateTutoringResponse = (m1, u1, m2, u2, e) => {
    const outcome = calculateCollision(m1, u1, m2, u2, e);
    const colType = e === 1 ? "perfectly elastic" : e === 0 ? "completely inelastic" : `partially inelastic (coefficient of restitution $e = ${e}$)`;

    let responseText = `I have loaded your question parameters into the 3D simulation canvas:
* **Block A (Blue):** $m_1 = ${m1}\\text{ kg}$, initial velocity $u_1 = ${u1}\\text{ m/s}$
* **Block B (Green):** $m_2 = ${m2}\\text{ kg}$, initial velocity $u_2 = ${u2}\\text{ m/s}$
* **Collision Type:** ${colType}

### 1. Initial State Calculations:
* Momentum of Block A: 
$$p_{1i} = m_1 \\cdot u_1 = ${m1} \\cdot ${u1} = ${outcome.p1_init.toFixed(2)}\\text{ kg}\\cdot\\text{m/s}$$
* Momentum of Block B: 
$$p_{2i} = m_2 \\cdot u_2 = ${m2} \\cdot ${u2} = ${outcome.p2_init.toFixed(2)}\\text{ kg}\\cdot\\text{m/s}$$
* Total Initial Momentum: 
$$P_{total, i} = p_{1i} + p_{2i} = ${outcome.p_total_init.toFixed(2)}\\text{ kg}\\cdot\\text{m/s}$$

* Initial Kinetic Energy ($KE_i$):
$$KE_i = \\frac{1}{2}m_1 u_1^2 + \\frac{1}{2}m_2 u_2^2 = \\frac{1}{2}(${m1})(${u1})^2 + \\frac{1}{2}(${m2})(${u2})^2 = ${outcome.ke_total_init.toFixed(2)}\\text{ J}$$

---

### 2. Solving for Final Velocities:
Using the Conservation of Linear Momentum:
$$m_1 u_1 + m_2 u_2 = m_1 v_1 + m_2 v_2$$

`;

    if (e === 0) {
      responseText += `Since they stick together ($e = 0$), they share a common final velocity $v_f$:
$$v_f = \\frac{m_1 u_1 + m_2 u_2}{m_1 + m_2} = \\frac{${outcome.p_total_init.toFixed(2)}}{${m1} + ${m2}} = ${outcome.v1.toFixed(2)}\\text{ m/s}$$

Therefore, both blocks travel together at $v_1 = v_2 = ${outcome.v1.toFixed(2)}\\text{ m/s}$.`;
    } else {
      responseText += `Using the coefficient of restitution definition:
$$e = \\frac{v_2 - v_1}{u_1 - u_2} \\implies v_2 - v_1 = ${e}(${u1} - (${u2})) = ${(e * (u1 - u2)).toFixed(2)}$$

Solving this system of linear equations yields the final velocities:
* **Final Velocity of Block A ($v_1$):**
$$v_1 = ${outcome.v1.toFixed(2)}\\text{ m/s}$$
* **Final Velocity of Block B ($v_2$):**
$$v_2 = ${outcome.v2.toFixed(2)}\\text{ m/s}$$`;
    }

    responseText += `

---

### 3. Post-Collision Proof & Conservation:
* Final Total Momentum:
$$P_{total, f} = m_1 v_1 + m_2 v_2 = (${m1})(${outcome.v1.toFixed(2)}) + (${m2})(${outcome.v2.toFixed(2)}) = ${outcome.p_total_final.toFixed(2)}\\text{ kg}\\cdot\\text{m/s}$$
Notice that $P_{total, i} = P_{total, f} = ${outcome.p_total_init.toFixed(2)}\\text{ kg}\\cdot\\text{m/s}$ is conserved!

* Final Kinetic Energy ($KE_f$):
$$KE_f = \\frac{1}{2}(${m1})(${outcome.v1.toFixed(2)})^2 + \\frac{1}{2}(${m2})(${outcome.v2.toFixed(2)})^2 = ${outcome.ke_total_final.toFixed(2)}\\text{ J}$$
* Kinetic Energy Lost:
$$\\Delta KE = KE_i - KE_f = ${outcome.ke_lost.toFixed(2)}\\text{ J}$$

---

### 4. Impulse Calculations (The Collision Event):
Impulse $\\vec{J}$ is the change in momentum:
* Impulse on Block A ($J_A$):
$$J_A = \\Delta p_1 = m_1(v_1 - u_1) = ${m1}(${outcome.v1.toFixed(2)} - ${u1}) = ${outcome.impulseA.toFixed(2)}\\text{ N}\\cdot\\text{s}$$
* Impulse on Block B ($J_B$):
$$J_B = \\Delta p_2 = m_2(v_2 - u_2) = ${m2}(${outcome.v2.toFixed(2)} - ${u2}) = ${outcome.impulseB.toFixed(2)}\\text{ N}\\cdot\\text{s}$$

Notice that $J_A = -J_B$. This is a direct consequence of **Newton's Third Law (Action & Reaction)**! During impact, Block A exerts a force on Block B, and Block B exerts an equal and opposite force on Block A for the exact same duration $\\Delta t$.

*Feel free to press the **Play** button in the viewport to watch the collision, or adjust variables directly on the bottom controls.*`;

    return responseText;
  };

  const handleSend = (textToSend) => {
    if (!textToSend.trim()) return;

    // Add user message
    const newUserMessage = {
      id: Date.now(),
      sender: 'user',
      text: textToSend,
      timestamp: new Date()
    };
    
    setMessages(prev => [...prev, newUserMessage]);
    setInputValue('');

    // Parse the query
    const parsed = parseUserQuery(textToSend);
    setParams(parsed);
    triggerSimulationReset();

    // Generate response after a small delay to simulate thinking
    setTimeout(() => {
      const tutorText = generateTutoringResponse(parsed.m1, parsed.u1, parsed.m2, parsed.u2, parsed.e);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        sender: 'assistant',
        text: tutorText,
        timestamp: new Date()
      }]);
    }, 400);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleSend(inputValue);
  };

  return (
    <div className="chat-pane glass-panel">
      <div className="chat-header">
        <Sparkles className="icon-primary" size={20} style={{ color: 'var(--primary)' }} />
        <h1>Physics AI Tutor</h1>
        <div className="badge">Linear Momentum</div>
      </div>

      <div className="chat-history">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-bubble ${msg.sender}`}>
            <div className="bubble-content">
              {renderMathText(msg.text)}
            </div>
            <span className="timestamp">
              {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="presets-container">
        <span className="presets-label">Quick-Start Scenarios</span>
        <div className="presets-grid">
          {PRESETS.map((preset, index) => (
            <button
              key={index}
              className="preset-chip"
              onClick={() => handleSend(preset.query)}
            >
              <BookOpen size={14} />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="chat-input-area">
        <form onSubmit={handleFormSubmit} className="chat-input-form">
          <input
            type="text"
            className="chat-input"
            placeholder="Ask a question (e.g. A 2kg cart hits a 5kg cart at rest)..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
          />
          <button type="submit" className="chat-send-btn">
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
