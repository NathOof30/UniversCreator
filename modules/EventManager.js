// ── EventManager ─────────────────────────────────────────────
// CRUD for timeline events with participant links.

export class EventManager {
    constructor(dataManager) {
        this.data = dataManager;
    }

    getAll() {
        return this.data.universe?.events || [];
    }

    add(eventData) {
        const u = this.data.universe;
        if (!u) return null;

        const event = {
            id: 'evt_' + this.data.uuidv4(),
            ...eventData,
            participants: eventData.participants || [],
            linkedLocations: eventData.linkedLocations || [],
            createdAt: new Date().toISOString()
        };

        u.events.push(event);
        this.data.logActivity({
            entityType: 'event',
            action: 'create',
            entityId: event.id,
            after: this.data.clone(event)
        });
        this.data.save();
        return event;
    }

    update(id, updatedData) {
        const u = this.data.universe;
        if (!u) return null;
        const index = u.events.findIndex(e => e.id === id);
        if (index === -1) return null;

        const before = this.data.clone(u.events[index]);
        u.events[index] = { ...u.events[index], ...updatedData };

        const after = this.data.clone(u.events[index]);
        this.data.logActivity({ entityType: 'event', action: 'update', entityId: id, before, after });
        this.data.save();
        return u.events[index];
    }

    delete(id) {
        const u = this.data.universe;
        if (!u) return false;
        const index = u.events.findIndex(e => e.id === id);
        if (index === -1) return false;

        const removed = this.data.clone(u.events[index]);
        u.events.splice(index, 1);
        this.data.logActivity({ entityType: 'event', action: 'delete', entityId: id, before: removed });
        this.data.save();
        return true;
    }

    getById(id) {
        return this.data.universe?.events.find(e => e.id === id) || null;
    }

    getSorted() {
        const events = this.getAll();
        return [...events].sort((a, b) => {
            return this.data.parseTimelineDate(a.date) - this.data.parseTimelineDate(b.date);
        });
    }
}
