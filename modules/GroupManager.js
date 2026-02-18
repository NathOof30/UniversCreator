// ── GroupManager ─────────────────────────────────────────────
// CRUD for groups, member management.

export class GroupManager {
    constructor(dataManager) {
        this.data = dataManager;
    }

    getAll() {
        return this.data.universe?.groups || [];
    }

    add(groupData) {
        const u = this.data.universe;
        if (!u) return null;

        const group = {
            id: 'grp_' + this.data.uuidv4(),
            ...groupData,
            members: groupData.members || [],
            createdAt: new Date().toISOString()
        };

        u.groups.push(group);

        this.data.logActivity({
            entityType: 'group',
            action: 'create',
            entityId: group.id,
            after: this.data.clone(group)
        });
        this.data.save();
        return group;
    }

    update(id, updatedData) {
        const u = this.data.universe;
        if (!u) return null;
        const index = u.groups.findIndex(g => g.id === id);
        if (index === -1) return null;

        const before = this.data.clone(u.groups[index]);
        u.groups[index] = { ...u.groups[index], ...updatedData };

        const after = this.data.clone(u.groups[index]);
        this.data.logActivity({ entityType: 'group', action: 'update', entityId: id, before, after });
        this.data.save();
        return u.groups[index];
    }

    delete(id) {
        const u = this.data.universe;
        if (!u) return false;
        const index = u.groups.findIndex(g => g.id === id);
        if (index === -1) return false;

        const removed = this.data.clone(u.groups[index]);
        u.groups.splice(index, 1);

        // Clean character relationships pointing to this group
        u.characters.forEach(c => {
            if (c.relationships) {
                c.relationships = c.relationships.filter(r => r.target !== id);
            }
        });

        this.data.logActivity({ entityType: 'group', action: 'delete', entityId: id, before: removed });
        this.data.save();
        return true;
    }

    getById(id) {
        return this.data.universe?.groups.find(g => g.id === id) || null;
    }

    getMemberNames(group) {
        const chars = this.data.universe?.characters || [];
        return (group.members || []).map(mid => {
            const c = chars.find(ch => ch.id === mid);
            return c ? c.name : 'Unknown';
        });
    }
}
