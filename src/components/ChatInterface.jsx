import React, { useState, useRef, useEffect } from 'react';
import katex from 'katex';
import { Send, Sparkles, BookOpen, Settings } from 'lucide-react';
import { validateAndClampParams, COLLISION_EQUATIONS } from '../utils/physics';
import { propagate } from '../utils/solver';
import { generateExplanation } from '../utils/templates';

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
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Auto scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSend = async (textToSend) => {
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

    // Check if API key is provided
    if (!apiKey.trim()) {
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          sender: 'assistant',
          text: "⚠️ **API Key Required**: Please configure your OpenRouter API key to use the hybrid AI chatbot.\n\nClick the gear icon (⚙️ Settings) in the chat header above and paste your OpenRouter API key.",
          timestamp: new Date()
        }]);
      }, 400);
      return;
    }

    setIsLoading(true);

    try {
      const systemPrompt = `You are a parameter extraction engine for a 1D two-body collision physics simulator.
You do NOT solve physics problems. You do NOT do algebra. Your only job is to read a student's question and output the facts it states, in the exact JSON schema provided.

Rules:
1. Extract every numeric value the question gives you into the 'known' object. Leave anything not stated as null. Do not guess or default values.
2. If all five of m1, u1, m2, u2, e are given, set solve_type = "forward_outcome" and unknown_param = null — even if the question also asks for something like "what is the final velocity" or "how much energy was lost". The simulator will compute that from the five knowns.
3. If exactly one of m1, u1, m2, u2, e is missing, AND at least one of v1 or v2 is given, set solve_type = "backward_param" and unknown_param to the missing base parameter's name.
4. If more than one base parameter is missing and there isn't enough given information (e.g. two unknowns but the question only provides one final velocity), set is_solvable = false, solve_type = "invalid", and write a short clarification_needed question asking the student for the missing value.
5. If the question does not describe a 1D two-object collision at all, set is_solvable = false and explain briefly in clarification_needed.
6. Units: assume kg for mass, m/s for velocity unless stated otherwise. If a unit conversion is stated (e.g. "500 g"), convert it yourself before extraction (e.g. 0.5) — this is unit conversion, not physics-solving, so it's fine to do here.
7. A "stationary" or "at rest" object has velocity 0. A collision where the objects "stick together" or is "completely inelastic" has coefficient of restitution e = 0. Treat these as stated facts, not guesses.
8. Sign hints: Use context clues to infer velocity signs (e.g. "moving to the right" -> 1, "moving to the left" -> -1, "rebound" -> negative relative to initial, etc.).
9. Output ONLY the JSON object. No prose, no markdown fences.
10. The 'targets' array must ONLY contain standard variable names from the allowed list: ["m1", "u1", "m2", "u2", "e", "v1", "v2", "ke_lost", "impulse"]. Never use custom names like "v_final_common", "velocity", "energy_loss", etc.


JSON Schema Output Format:
{
  "is_solvable": boolean,
  "solve_type": "forward_outcome" | "backward_param" | "invalid",
  "unknown_param": "m1" | "u1" | "m2" | "u2" | "e" | null,
  "clarification_needed": string | null,
  "known": {
    "m1": number | null,            // mass of Block A (kg)
    "u1": number | null,            // initial velocity of Block A (m/s)
    "m2": number | null,            // mass of Block B (kg)
    "u2": number | null,            // initial velocity of Block B (m/s)
    "e": number | null,             // coefficient of restitution (0 to 1)
    "v1": number | null,            // final velocity of Block A (m/s)
    "v2": number | null,            // final velocity of Block B (m/s)
    "p1_init": number | null,       // initial momentum of Block A (kg*m/s)
    "p2_init": number | null,       // initial momentum of Block B (kg*m/s)
    "p_total_init": number | null,  // total initial momentum (kg*m/s)
    "p1_final": number | null,      // final momentum of Block A (kg*m/s)
    "p2_final": number | null,      // final momentum of Block B (kg*m/s)
    "p_total_final": number | null, // total final momentum (kg*m/s)
    "ke1_init": number | null,      // initial kinetic energy of Block A (J)
    "ke2_init": number | null,      // initial kinetic energy of Block B (J)
    "ke_total_init": number | null, // total initial kinetic energy (J)
    "ke1_final": number | null,     // final kinetic energy of Block A (J)
    "ke2_final": number | null,     // final kinetic energy of Block B (J)
    "ke_total_final": number | null,// total final kinetic energy (J)
    "ke_lost": number | null,       // kinetic energy lost (J)
    "impulse": number | null        // impulse on Block B (Ns)
  },
  "sign_hints": {
    "u1": 1 | -1 | null,
    "u2": 1 | -1 | null,
    "v1": 1 | -1 | null,
    "v2": 1 | -1 | null
  },
  "targets": string[] // list of variables requested to be solved. Must only use keys from this list: ["m1", "u1", "m2", "u2", "e", "v1", "v2", "ke_lost", "impulse"]. If a common velocity is requested, use ["v1", "v2"].
}`;

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey.trim()}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: textToSend }
          ],
          response_format: { type: "json_object" },
          temperature: 0,
		  max_tokens: 500
        })
      });

      if (!response.ok) {
        throw new Error(JSON.stringify(await response.json(), null, 2));
      }

      const responseData = await response.json();
      const textResult = responseData.choices[0]?.message?.content;
      if (!textResult) {
        throw new Error("No content received from OpenRouter API.");
      }

      const parsedJSON = JSON.parse(textResult);

      // Normalize target names to our physics graph variables
      const rawTargets = parsedJSON.targets || [];
      const normalizedTargets = [];
      rawTargets.forEach(t => {
        const lower = String(t).toLowerCase().trim();
        if (
          lower.includes('v_common') || 
          lower.includes('v_final_common') || 
          lower.includes('v_final') || 
          lower.includes('vf') || 
          lower.includes('common_velocity') ||
          lower.includes('speed after collision') ||
          lower.includes('velocity after collision') ||
          lower.includes('final velocity') ||
          lower.includes('final speed') ||
          lower.includes('speed')
        ) {
          // If they stick together, v1 and v2 are the same common final velocity, so we target v1 and v2
          if (!normalizedTargets.includes('v1')) normalizedTargets.push('v1');
          if (!normalizedTargets.includes('v2')) normalizedTargets.push('v2');
        } else if (
          lower.includes('energy_lost') || 
          lower.includes('lost_ke') || 
          lower.includes('ke_loss') ||
          lower.includes('lost in kinetic energy') ||
          lower.includes('kinetic energy loss') ||
          lower.includes('energy loss') ||
          lower.includes('ke_lost')
        ) {
          if (!normalizedTargets.includes('ke_lost')) normalizedTargets.push('ke_lost');
        } else {
          // General mapping
          let clean = lower
            .replace('_final', '')
            .replace('_init', '')
            .replace('_', '');
          if (clean === 'v1' || clean === 'v2' || clean === 'u1' || clean === 'u2' || clean === 'm1' || clean === 'm2' || clean === 'e' || clean === 'impulse' || clean === 'kelost') {
            if (clean === 'kelost') clean = 'ke_lost';
            if (!normalizedTargets.includes(clean)) normalizedTargets.push(clean);
          } else {
            // Keep it if it matches one of our known keys
            if (!normalizedTargets.includes(lower)) normalizedTargets.push(lower);
          }
        }
      });

      let finalResponseText = "";
      if (parsedJSON.is_solvable) {
        // Propagate equations to find missing parameters
        const propagation = propagate(
          COLLISION_EQUATIONS,
          parsedJSON.known,
          parsedJSON.sign_hints || {},
          normalizedTargets
        );

        if (propagation.unresolved.length > 0) {
          finalResponseText = `I extracted some parameters from your question, but could not solve for the requested target variable(s): ${propagation.unresolved.join(', ')}.\n\nHere is what was resolved: ${propagation.resolved.join(', ')}. Please provide more details.`;
        } else {
          // Update simulation visualizer variables using the validated/clamped base 5 parameters
          const simParams = validateAndClampParams({
            m1: propagation.known.m1,
            u1: propagation.known.u1,
            m2: propagation.known.m2,
            u2: propagation.known.u2,
            e: propagation.known.e
          });
          setParams(simParams);
          triggerSimulationReset();

          // Generate LaTeX explanation response using templates.js
          finalResponseText = generateExplanation(
            parsedJSON.known,
            propagation.known,
            normalizedTargets
          );
        }
      } else {
        // Output clarification statement if unsolvable/invalid
        finalResponseText = parsedJSON.clarification_needed || "I can only simulate 1D linear momentum and collision scenarios in this version. Other physics simulations will be supported in future versions.";
      }

      setMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "assistant",
          text: finalResponseText,
          timestamp: new Date()
        }
      ]);

    } catch (error) {
      console.error(error);
      setMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "assistant",
          text: `❌ API Call Failed\n\n${error.message}`,
          timestamp: new Date()
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleSend(inputValue);
  };

  return (
    <div className="chat-pane glass-panel">
      <div className="chat-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Sparkles className="icon-primary" size={20} style={{ color: 'var(--primary)' }} />
          <h1>Physics AI Tutor</h1>
          <div className="badge">Linear Momentum</div>
        </div>
        <button 
          className="btn-icon" 
          onClick={() => setShowSettings(!showSettings)} 
          title="AI Settings"
          style={{ width: '30px', height: '30px' }}
        >
          <Settings size={16} style={{ color: showSettings ? 'var(--primary)' : 'var(--text-secondary)' }} />
        </button>
      </div>

      {showSettings && (
        <div className="api-settings-panel" style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-glass)', background: 'rgba(15, 23, 42, 0.4)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-secondary)', fontWeight: 600 }}>OpenRouter API Key</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="password"
              className="chat-input"
              style={{ flex: 1, padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-glass)', background: 'rgba(15, 23, 42, 0.6)', color: 'var(--text-primary)', fontSize: '13px' }}
              placeholder="OpenRouter API key (sk-or-v1-...)"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                localStorage.setItem('gemini_api_key', e.target.value);
              }}
            />
            <button 
              className="preset-chip"
              style={{ margin: 0, padding: '0 14px', borderRadius: '8px', height: '36px', justifyContent: 'center' }}
              onClick={() => setShowSettings(false)}
            >
              Done
            </button>
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Enter your OpenRouter API key. Key is saved only in your local browser storage.
          </span>
        </div>
      )}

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
        {isLoading && (
          <div className="chat-bubble assistant">
            <div className="bubble-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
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
              disabled={isLoading}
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
            disabled={isLoading}
          />
          <button type="submit" className="chat-send-btn" disabled={isLoading}>
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
