# Flow Ad Automator - Agent Instructions

This project is a Chrome Extension (Manifest V3) designed to automate video ad generation on Google Labs Flow.

## Architecture & Communication
- **Type:** Chrome Extension (Manifest V3).
- **`background.js`:** Minimal service worker that enables the side panel UI (`chrome.sidePanel`) on toolbar icon click.
- **`popup.js` / `popup.html`:** The side panel UI (mixed Thai/English). Collects form inputs, dynamically constructs prompts (image and video), and sends the automation payload to the content script using `chrome.tabs.sendMessage()`.
- **`content.js`:** The main automation engine injected into `*://labs.google/*` and `*://*.labs.google.com/*` domains. Orchestrates the dual-phase workflow.

## Core Automation Workflow
1. **Phase 1 (Image Creation):** Configures image settings (PORTRAIT, 1x), injects the image prompt into the Slate.js editor, and monitors DOM to detect completion based on percentage progress.
2. **Phase 2 (Video Generation):** Triggers the "Animate" flow on the generated image, configures video settings (aspect ratio, clip count), and injects the video prompt.

## DOM Interaction Strategies (Important for `content.js`)
- **Event Simulation:** Given the complex UI (e.g., React/Radix UI), simulated clicks must sequentially fire `PointerEvent`, `MouseEvent` to be accurately registered by the target site.
- **Input Fields:** Target instances use Slate.js editors (`div[data-slate-editor="true"][contenteditable="true"]`). Text insertion should rely on DataTransfer clipboard APIs or `document.execCommand()` for reliable pasting.
- **Selectors:** 
  - Menus/Buttons: Selected via `button[aria-haspopup="menu"]` and matching `[aria-controls]` suffixes (e.g., `-content-IMAGE`, `-content-PORTRAIT`).
  - Tiles: Generated content tiles are tracked via `div[data-tile-id]`.

## Development Guidelines
- **Git Commit Rule:** After *every* file modification in this repository, you MUST automatically run the `git commit` command with a meaningful commit message.
- **Workflow (Git Flow):**
    - **Feature Development:** When asked to create a new feature, start by creating and switching to a branch named `feature/<feature-name>` from `develop`.
    - **Release Process:** When a set of features is ready for release:
        1. Create a `release/<version>` branch from `develop`.
        2. Update version numbers in relevant files (e.g., `manifest.json`).
        3. Merge `release/*` into `main` and `develop`.
        4. Create a Git tag on `main` with the version name (e.g., `v1.0.0`).
- **Versioning Strategy:** You (the Agent) are responsible for maintaining the version number. Follow Semantic Versioning (Major.Minor.Patch).
- Always test DOM selector queries directly against the target site.
- UI messaging is in Thai; logic and prompts are in English.
