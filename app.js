// ── Universe Creator – App Entry Point ───────────────────────
// ES Module architecture – imports all managers and initializes the app.

import { DataManager } from './modules/DataManager.js';
import { CharacterManager } from './modules/CharacterManager.js';
import { LocationManager } from './modules/LocationManager.js';
import { GroupManager } from './modules/GroupManager.js';
import { EventManager } from './modules/EventManager.js';
import { VisualizationManager } from './modules/VisualizationManager.js';
import { UIManager } from './modules/UIManager.js';

class App {
    constructor() {
        // Core data layer
        this.data = new DataManager();
        this.data.load();

        // Entity managers
        this.characters = new CharacterManager(this.data);
        this.locations = new LocationManager(this.data);
        this.groups = new GroupManager(this.data);
        this.events = new EventManager(this.data);

        // Visualization
        this.viz = new VisualizationManager(this.data);

        // UI (needs access to all managers via app reference)
        this.ui = new UIManager(this);
        this.ui.init();
        this.ui.refresh();
    }
}

// Boot
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});
