// ── CharacterManager ────────────────────────────────────────
// CRUD for characters, relationship management with bidirectional support.

export class CharacterManager {
    constructor(dataManager) {
        this.data = dataManager;
    }

    getAll() {
        return this.data.universe?.characters || [];
    }

    add(characterData) {
        const u = this.data.universe;
        if (!u) return null;

        const character = {
            id: 'char_' + this.data.uuidv4(),
            ...characterData,
            createdAt: new Date().toISOString()
        };

        u.characters.push(character);

        // Bidirectional relationships
        this._addReverseRelationships(character);

        // Track custom relationship types
        if (character.relationships) {
            character.relationships.forEach(r => {
                if (r.type) this.data.addCustomType('relationshipTypes', r.type);
            });
        }

        this.data.logActivity({
            entityType: 'character',
            action: 'create',
            entityId: character.id,
            after: this.data.clone(character)
        });
        this.data.save();
        return character;
    }

    update(id, updatedData) {
        const u = this.data.universe;
        if (!u) return null;
        const index = u.characters.findIndex(c => c.id === id);
        if (index === -1) return null;

        const before = this.data.clone(u.characters[index]);

        // Remove old reverse relationships before updating
        this._removeReverseRelationships(u.characters[index]);

        u.characters[index] = { ...u.characters[index], ...updatedData };

        // Add new reverse relationships
        this._addReverseRelationships(u.characters[index]);

        // Track custom types
        if (updatedData.relationships) {
            updatedData.relationships.forEach(r => {
                if (r.type) this.data.addCustomType('relationshipTypes', r.type);
            });
        }

        const after = this.data.clone(u.characters[index]);
        this.data.logActivity({ entityType: 'character', action: 'update', entityId: id, before, after });
        this.data.save();
        return u.characters[index];
    }

    delete(id) {
        const u = this.data.universe;
        if (!u) return false;
        const index = u.characters.findIndex(c => c.id === id);
        if (index === -1) return false;

        const removed = this.data.clone(u.characters[index]);
        const groupMemberships = (u.groups || [])
            .filter(g => (g.members || []).includes(id))
            .map(g => g.id);

        // Remove reverse relationships
        this._removeReverseRelationships(u.characters[index]);

        u.characters.splice(index, 1);

        // Remove from groups
        u.groups.forEach(g => {
            g.members = (g.members || []).filter(mid => mid !== id);
        });

        // Remove any relationship targeting this character
        u.characters.forEach(c => {
            if (c.relationships) {
                c.relationships = c.relationships.filter(r => r.target !== id);
            }
        });

        this.data.logActivity({
            entityType: 'character',
            action: 'delete',
            entityId: id,
            before: removed,
            meta: { groupMemberships }
        });
        this.data.save();
        return true;
    }

    getById(id) {
        return this.data.universe?.characters.find(c => c.id === id) || null;
    }

    // ── Bidirectional relationship helpers ────────────────────
    _getReversetype(type) {
        const mirrorMap = {
            'mentor': 'student',
            'student': 'mentor',
        };
        return mirrorMap[type] || type; // ally↔ally, enemy↔enemy, family↔family, etc.
    }

    _addReverseRelationships(character) {
        const u = this.data.universe;
        if (!u || !character.relationships) return;

        character.relationships.forEach(rel => {
            if (rel.targetType === 'group' || rel.type === 'member_of') return; // skip group relations

            const targetChar = u.characters.find(c => c.id === rel.target);
            if (!targetChar) return;
            if (!targetChar.relationships) targetChar.relationships = [];

            const reverseType = this._getReversetype(rel.type);
            const alreadyExists = targetChar.relationships.some(
                r => r.target === character.id && r.type === reverseType
            );
            if (!alreadyExists) {
                targetChar.relationships.push({
                    type: reverseType,
                    target: character.id,
                    targetType: 'character'
                });
            }
        });
    }

    _removeReverseRelationships(character) {
        const u = this.data.universe;
        if (!u || !character.relationships) return;

        character.relationships.forEach(rel => {
            if (rel.targetType === 'group' || rel.type === 'member_of') return;

            const targetChar = u.characters.find(c => c.id === rel.target);
            if (!targetChar || !targetChar.relationships) return;

            const reverseType = this._getReversetype(rel.type);
            targetChar.relationships = targetChar.relationships.filter(
                r => !(r.target === character.id && r.type === reverseType)
            );
        });
    }
}
