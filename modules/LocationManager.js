// ── LocationManager ─────────────────────────────────────────
// CRUD for locations, relationship management.

export class LocationManager {
    constructor(dataManager) {
        this.data = dataManager;
    }

    getAll() {
        return this.data.universe?.locations || [];
    }

    add(locationData) {
        const u = this.data.universe;
        if (!u) return null;

        const location = {
            id: 'loc_' + this.data.uuidv4(),
            ...locationData,
            createdAt: new Date().toISOString()
        };

        u.locations.push(location);

        // Track custom types
        if (location.type) this.data.addCustomType('locationTypes', location.type);
        if (location.relationships) {
            location.relationships.forEach(r => {
                if (r.type) this.data.addCustomType('locationRelationshipTypes', r.type);
            });
        }

        this.data.logActivity({
            entityType: 'location',
            action: 'create',
            entityId: location.id,
            after: this.data.clone(location)
        });
        this.data.save();
        return location;
    }

    update(id, updatedData) {
        const u = this.data.universe;
        if (!u) return null;
        const index = u.locations.findIndex(l => l.id === id);
        if (index === -1) return null;

        const before = this.data.clone(u.locations[index]);
        u.locations[index] = { ...u.locations[index], ...updatedData };

        // Track custom types
        if (updatedData.type) this.data.addCustomType('locationTypes', updatedData.type);
        if (updatedData.relationships) {
            updatedData.relationships.forEach(r => {
                if (r.type) this.data.addCustomType('locationRelationshipTypes', r.type);
            });
        }

        const after = this.data.clone(u.locations[index]);
        this.data.logActivity({ entityType: 'location', action: 'update', entityId: id, before, after });
        this.data.save();
        return u.locations[index];
    }

    delete(id) {
        const u = this.data.universe;
        if (!u) return false;
        const index = u.locations.findIndex(l => l.id === id);
        if (index === -1) return false;

        const removed = this.data.clone(u.locations[index]);
        u.locations.splice(index, 1);

        // Clean references: character homeworlds
        u.characters.forEach(c => {
            if (c.homeworldId === id) c.homeworldId = null;
        });

        // Clean location relationships pointing to this
        u.locations.forEach(l => {
            if (l.relationships) {
                l.relationships = l.relationships.filter(r => r.target !== id);
            }
        });

        this.data.logActivity({ entityType: 'location', action: 'delete', entityId: id, before: removed });
        this.data.save();
        return true;
    }

    getById(id) {
        return this.data.universe?.locations.find(l => l.id === id) || null;
    }
}
