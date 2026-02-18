// ── DataManager ─────────────────────────────────────────────
// Handles localStorage persistence, migration, import/export, activity log, UUID.

export class DataManager {
    constructor() {
        this.maxActivityLog = 50;
        this.currentUniverse = null;
        this.universes = {};
        this.isUndoing = false;
    }

    // ── UUID ────────────────────────────────────────────────
    uuidv4() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }

    // ── Persistence ─────────────────────────────────────────
    load() {
        const saved = localStorage.getItem('universes');
        this.universes = saved ? JSON.parse(saved) : {};
        this.migrate(this.universes);
        const savedCurrent = localStorage.getItem('currentUniverse');
        if (savedCurrent && this.universes[savedCurrent]) {
            this.currentUniverse = savedCurrent;
        } else {
            const keys = Object.keys(this.universes);
            this.currentUniverse = keys.length > 0 ? keys[0] : null;
        }
        return this.universes;
    }

    save() {
        localStorage.setItem('universes', JSON.stringify(this.universes));
        if (this.currentUniverse) {
            localStorage.setItem('currentUniverse', this.currentUniverse);
        }
    }

    // ── Current universe helpers ─────────────────────────────
    get universe() {
        return this.universes[this.currentUniverse] || null;
    }

    selectUniverse(id) {
        if (!this.universes[id]) return false;
        this.currentUniverse = id;
        localStorage.setItem('currentUniverse', id);
        return true;
    }

    createUniverse(name, description, type) {
        const id = 'universe_' + this.uuidv4();
        this.universes[id] = {
            id, name, description, type,
            createdAt: new Date().toISOString(),
            characters: [],
            locations: [],
            groups: [],
            events: [],
            activityLog: [],
            customTypes: {
                relationshipTypes: ['ally', 'enemy', 'family', 'mentor', 'student', 'rival', 'lover', 'member_of'],
                locationTypes: ['planet', 'continent', 'country', 'region', 'city', 'village', 'building', 'dungeon', 'forest', 'mountain'],
                locationRelationshipTypes: ['located_in', 'part_of', 'near', 'connected_to'],
            }
        };
        this.save();
        this.selectUniverse(id);
        return id;
    }

    deleteUniverse(id) {
        if (!this.universes[id]) return false;
        delete this.universes[id];
        if (this.currentUniverse === id) {
            const keys = Object.keys(this.universes);
            this.currentUniverse = keys.length > 0 ? keys[0] : null;
        }
        this.save();
        return true;
    }

    // ── Custom types management ─────────────────────────────
    getCustomTypes(category) {
        const u = this.universe;
        if (!u || !u.customTypes) return [];
        return u.customTypes[category] || [];
    }

    addCustomType(category, value) {
        const u = this.universe;
        if (!u) return;
        if (!u.customTypes) u.customTypes = {};
        if (!u.customTypes[category]) u.customTypes[category] = [];
        const normalized = value.trim().toLowerCase();
        if (normalized && !u.customTypes[category].includes(normalized)) {
            u.customTypes[category].push(normalized);
            this.save();
        }
    }

    // ── Activity log ─────────────────────────────────────────
    logActivity(entry) {
        if (this.isUndoing || !this.currentUniverse) return;
        const u = this.universe;
        if (!u.activityLog) u.activityLog = [];
        const activity = {
            id: 'act_' + this.uuidv4(),
            timestamp: new Date().toISOString(),
            ...entry
        };
        u.activityLog.push(activity);
        if (u.activityLog.length > this.maxActivityLog) {
            u.activityLog = u.activityLog.slice(-this.maxActivityLog);
        }
    }

    // ── Migration ────────────────────────────────────────────
    migrate(data) {
        Object.values(data).forEach(universe => {
            // Ensure arrays
            universe.characters = (universe.characters || []).map(c => ({ id: c.id || this.uuidv4(), ...c }));
            universe.locations = (universe.locations || []).map(l => ({ id: l.id || this.uuidv4(), ...l }));

            const rawGroups = universe.groups || universe.organizations || [];
            universe.groups = rawGroups.map(g => ({
                ...g,
                id: g.id || this.uuidv4(),
                members: Array.isArray(g.members) ? g.members.slice() : []
            }));
            delete universe.organizations;

            universe.events = (universe.events || []).map(e => ({ id: e.id || this.uuidv4(), ...e }));

            // Custom types
            if (!universe.customTypes) {
                universe.customTypes = {
                    relationshipTypes: ['ally', 'enemy', 'family', 'mentor', 'student', 'rival', 'lover', 'member_of'],
                    locationTypes: ['planet', 'continent', 'country', 'region', 'city', 'village', 'building', 'dungeon', 'forest', 'mountain'],
                    locationRelationshipTypes: ['located_in', 'part_of', 'near', 'connected_to'],
                };
            }

            // Resolve names → IDs (backward compat)
            const locByName = new Map();
            universe.locations.forEach(l => { if (l.name) locByName.set(l.name, l.id); });

            universe.characters.forEach(c => {
                if (!c.homeworldId && c.homeworld && locByName.has(c.homeworld)) {
                    c.homeworldId = locByName.get(c.homeworld);
                }
            });

            const charIds = new Set(universe.characters.map(c => c.id));
            universe.characters.forEach(c => {
                if (Array.isArray(c.relationships)) {
                    c.relationships = c.relationships.filter(r => r && r.type && r.target);
                    c.relationships.forEach(r => {
                        if (!charIds.has(r.target)) {
                            const match = universe.characters.find(x => x.name === r.target);
                            if (match) r.target = match.id;
                        }
                    });
                }
            });

            universe.groups.forEach(group => {
                if (!Array.isArray(group.members)) { group.members = []; return; }
                group.members = group.members.map(memberId => {
                    if (charIds.has(memberId)) return memberId;
                    const match = universe.characters.find(x => x.name === memberId);
                    return match ? match.id : null;
                }).filter(Boolean);
            });

            universe.activityLog = (universe.activityLog || [])
                .filter(entry => entry && entry.entityType && entry.action)
                .map(entry => ({
                    id: entry.id || 'act_' + this.uuidv4(),
                    entityType: entry.entityType,
                    action: entry.action,
                    entityId: entry.entityId,
                    before: entry.before || null,
                    after: entry.after || null,
                    timestamp: entry.timestamp || new Date().toISOString()
                }));
            if (universe.activityLog.length > this.maxActivityLog) {
                universe.activityLog = universe.activityLog.slice(-this.maxActivityLog);
            }

            universe.locations.forEach(l => {
                if (Array.isArray(l.relationships)) {
                    l.relationships = l.relationships.filter(r => r && r.type && r.target);
                }
            });
        });
        localStorage.setItem('universes', JSON.stringify(data));
    }

    // ── Import / Export ──────────────────────────────────────
    exportUniverse() {
        if (!this.currentUniverse) return null;
        const u = this.universe;
        const blob = new Blob([JSON.stringify(u, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${u.name.replace(/\s+/g, '_')}_universe.json`;
        a.click();
        URL.revokeObjectURL(url);
        return true;
    }

    importUniverse(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target.result);
                    if (!data.name) { reject('Invalid universe file'); return; }
                    const id = data.id || 'universe_' + this.uuidv4();
                    data.id = id;
                    this.universes[id] = data;
                    this.migrate({ [id]: data });
                    this.save();
                    this.selectUniverse(id);
                    resolve(id);
                } catch (err) {
                    reject('Failed to parse universe file: ' + err.message);
                }
            };
            reader.readAsText(file);
        });
    }

    // ── Utilities ─────────────────────────────────────────────
    clone(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    escapeHtml(value) {
        if (typeof value !== 'string') return value;
        const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
        return value.replace(/[&<>"']/g, m => map[m]);
    }

    parseTimelineDate(str) {
        if (!str) return 0;
        const s = String(str).trim().toLowerCase();
        if (s.includes('bce') || s.includes('bc')) {
            const n = parseInt(s.replace(/[^0-9\-]/g, ''), 10);
            return isNaN(n) ? -1 : -n;
        }
        const m = s.match(/-?\d+/);
        if (m) return parseInt(m[0], 10);
        return 0;
    }
}
