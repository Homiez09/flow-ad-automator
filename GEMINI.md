# Google Labs Flow Ad Automator

## Project Overview
This project is a Chrome Extension (Manifest V3) designed to automate and streamline the creation of high-quality video advertisements on the **Google Labs Flow** platform. It orchestrates a complex, multi-phase workflow that handles both image and video generation.

### Main Technologies
- **JavaScript (Vanilla):** Core extension logic and DOM manipulation.
- **Chrome Extension API (MV3):** `sidePanel`, `scripting`, `runtime.sendMessage`.
- **Radix UI Interaction:** Specialized event simulation for modern web components.
- **Slate.js Integration:** Reliable text injection into rich-text editors.

### Architecture
- **`manifest.json`:** Defines permissions (`activeTab`, `scripting`, `sidePanel`) and host permissions for `labs.google`.
- **`side_panel` (`popup.html/js/css`):** The primary user interface. Collects user preferences in Thai and generates detailed English prompts.
- **`content.js`:** The automation engine. Injected into the target page to perform clicks, text injection, and progress monitoring.
- **`background.js`:** Service worker to initialize the side panel on extension icon click.

## Building and Running
To install and run the extension:
1. Open Google Chrome and go to `chrome://extensions/`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `flow-ad-automator` directory.
4. Pin the extension and click the icon to open the **Side Panel**.
5. Navigate to a project page on `labs.google`.

## Core Automation Workflow
The extension executes a coordinated two-phase process:
1.  **Phase 1: Image Generation**
    *   Opens the settings menu and selects the **Image** tab.
    *   Configures aspect ratio and clip count (1x).
    *   Injects a generated English prompt into the chat editor.
    *   Simulates an `Enter` key press to trigger generation.
2.  **Phase 2: Polling & Animation**
    *   Monitors the DOM every 1 second for the new image tile.
    *   Parses inner text for real-time percentage progress (e.g., "53%").
    *   Sends live status updates back to the side panel.
    *   Once 100% complete, it hovers over the tile to reveal the menu.
    *   Clicks the 3-dot menu and selects **"ทำให้เป็นภาพเคลื่อนไหว"** (Animate).
3.  **Phase 3: Video Setup**
    *   Switches the settings menu to the **Video** tab.
    *   Applies user-selected aspect ratio and clip count (1-4).
    *   Injects the final video prompt and waits for the user to manually trigger (to save credits).

## Development Conventions
- **Prompt Synchronization:** The file `prompt_mappings.csv` serves as the source of truth for UI labels (Thai) and their corresponding English prompt mappings.
    - Whenever a prompt or UI label is updated in `popup.html` or `popup.js`, the `prompt_mappings.csv` MUST be updated accordingly.
    - If the user modifies `prompt_mappings.csv`, the agent must read the file and update the extension code to reflect the new mappings.
- **Git Requirement:** Every single file modification MUST be followed by a `git commit` with a concise, descriptive message.
- **Robust Selectors:** Prefer ARIA attributes (like `aria-controls` suffixes) over unstable CSS classes or IDs.
- **Event Simulation:** Use `PointerEvent` (`pointerdown`/`pointerup`) in conjunction with `MouseEvent` to ensure clicks are registered by React/Radix UI.
- **Language Policy:** User-facing UI and status messages are in **Thai**. Logic, comments, and AI prompts are in **English**.
- **Dynamic Injection:** The `popup.js` includes logic to auto-inject `content.js` if the connection is lost, reducing the need for manual page refreshes during development.

## Versioning & Workflow
- **Version Control:** This project follows Semantic Versioning (SemVer). The current baseline is **1.0.0**.
- **Git Flow:**
    - **`main`:** Stable production-ready code. Only updated via release branches.
    - **`develop`:** Integration branch for features.
    - **`feature/*`:** New features are developed in dedicated branches off `develop`.
    - **`release/*`:** Used to prepare for a new production release. Version numbers are incremented here.
- **Automated Tagging:** Every release is accompanied by a Git tag (e.g., `v1.0.0`). The AI Agent is responsible for determining the next version number and creating the tag.
