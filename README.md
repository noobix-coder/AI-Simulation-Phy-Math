# Physics AI Chatbot - Run Guide (AG_version_1)
This guide provides step-by-step instructions to set up and run this interactive 3D physics application on a **fresh laptop** from scratch.
---
## 📋 Prerequisites: Setting Up a Fresh Laptop
Before you can run the code, your computer needs **Node.js** installed, which provides the JavaScript runtime environment.
### Step 1: Install Node.js
1. Go to the official website: [https://nodejs.org/](https://nodejs.org/)
2. Download the **LTS (Recommended For Most Users)** installer.
3. Run the installer and click "Next" through all prompts (make sure the checkbox for "Add to PATH" is checked).
4. Restart your computer if prompted.
### Step 2: Verify Installation
Open your **Command Prompt** (press `Win + R`, type `cmd`, and press `Enter`) and run:
```cmd
node -v
npm -v
```
If you see version numbers (e.g. `v20.x.x` and `10.x.x`), Node.js is successfully installed!
---
## 🚀 Running the Code: Step-by-Step
Follow these steps in your **Command Prompt**:
### Step 1: Navigate to the project folder
Use the `cd` (Change Directory) command to go into the `AI_Simulation_Phy&Math` folder. If the folder is on your D: drive, use the `/d` flag to switch drives:
```cmd
cd /d "D:\AI_Simulation_Phy&Math"
```
### Step 2: Install dependencies
Since this is a fresh setup, the package folder does not contain the downloaded libraries (to keep file sizes small). You must download them by running:
```cmd
npm install
```
* **What it does:** Reads the `package.json` file inside the folder and automatically downloads all required React, Three.js, KaTeX, and layout packages into a newly created `node_modules` folder.
### Step 3: Run the application
```cmd
npm run dev
```
### Step 4: Access the app in your browser
Once the command is running, it will display a local address in the terminal:
```text
  ➜  Local:   http://localhost:5173/
```
Open your web browser (Chrome, Edge, Firefox, etc.) and type **`http://localhost:5173/`** into the address bar to view and play with the simulation!
