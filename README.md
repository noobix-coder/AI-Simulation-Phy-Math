# Physics AI Simulation Sandbox (Me_version_1)

This is a clean, fully configured React + Three.js sandbox environment to build the Math/Physics AI Chatbot.

---

## 🚀 Commands Run to Scaffold the Sandbox

Here are the exact commands executed sequentially to configure this directory:

### 1. Initialize Vite React Project
```bash
npx -y create-vite@latest ./ --template react --no-interactive --overwrite
```
* **Explanation:** Downloads the latest Vite scaffolding tool and initializes a clean React project (JavaScript) directly in the current directory (`./`). The `--no-interactive` flag skips all prompts, and `--overwrite` clears out any existing conflicting files.

### 2. Install Core Dependencies
```bash
npm install
```
* **Explanation:** Reads the newly scaffolded `package.json` file and downloads the default dependencies (React, React-DOM, and standard dev build dependencies) into a local `node_modules` folder.

### 3. Downgrade Vite to Version 5 (Compatibility Fix)
```bash
npm install vite@5.4.11 @vitejs/plugin-react@5.1.1 --save-dev
```
* **Explanation:** Downgrades Vite and the React compiler plugin to Version 5. This is required because your system is running Node.js **v20.16.0**. Vite 6+ requires Node **v20.19.0+** or **v22.12+**, and will throw native binding engine errors (specifically with the `rolldown` bundler) on older Node releases. Downgrading to Vite 5 ensures total compatibility.

### 4. Install 3D Physics and Math Libraries
```bash
npm install three @react-three/fiber @react-three/drei katex lucide-react
```
* **Explanation:** Installs the specialized libraries required for our project:
  * `three`: Core 3D engine (Three.js).
  * `@react-three/fiber`: React wrapper for Three.js.
  * `@react-three/drei`: Useful 3D elements (Orbit controls, billboard text, grids).
  * `katex`: Renders LaTeX math equations.
  * `lucide-react`: Dynamic icon set.

---

## 💻 How to Run the App Locally

To start the development server, run one of the following commands in your command prompt:

### Standard Command:
```bash
npm run dev
```

### Path Ampersand Workaround Command:
If Windows throws a `'Math\node_modules\.bin\' is not recognized` error because of the ampersand (`&`) in the folder name `AI_Simulation_Phy&Math`, run Vite directly with Node to bypass the shell parser:
```bash
node node_modules/vite/bin/vite.js
```
