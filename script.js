// Universe Creator Application
class UniverseCreator {
    constructor() {
        this.currentUniverse = null;
        this.maxActivityLog = 50;
        this.isUndoing = false;
        this.universes = this.loadUniverses();
        this._currentScale = 1;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadUniverseSelector();
        this.checkForActiveUniverse();
        this.initializeVisualization();
        this.renderUniversesTable();
    }

    // Data Management
    loadUniverses() {
        const saved = localStorage.getItem('universes');
        const data = saved ? JSON.parse(saved) : {};
        // Run lightweight migration to ensure consistency (IDs everywhere)
        this.migrateUniverses(data);
        return data;
    }

    saveUniverses() {
        localStorage.setItem('universes', JSON.stringify(this.universes));
    }

    // Ensure schema consistency across saved data without breaking existing universes
    migrateUniverses(data) {
        Object.values(data).forEach(universe => {
            // Ensure entities have IDs
            universe.characters = (universe.characters || []).map(c => ({
                id: c.id || this.uuidv4(),
                ...c
            }));
            universe.locations = (universe.locations || []).map(l => ({
                id: l.id || this.uuidv4(),
                ...l
            }));

            const rawGroups = universe.groups || universe.organizations || [];
            universe.groups = rawGroups.map(g => {
                const groupId = g.id || this.uuidv4();
                const members = Array.isArray(g.members) ? g.members.slice() : [];
                return {
                    ...g,
                    id: groupId,
                    members
                };
            });
            delete universe.organizations;

            universe.events = (universe.events || []).map(e => ({
                id: e.id || this.uuidv4(),
                ...e
            }));

            // Build quick index for locations by name for backward compatibility
            const locByName = new Map();
            universe.locations.forEach(l => {
                if (l.name) locByName.set(l.name, l.id);
            });

            // Migrate character.homeworld (name) -> character.homeworldId (id), keep name only for fallback display
            universe.characters.forEach(c => {
                if (!c.homeworldId && c.homeworld && locByName.has(c.homeworld)) {
                    c.homeworldId = locByName.get(c.homeworld);
                }
            });

            // Normalize relationships to have {type, target} where target is an ID
            const charIds = new Set(universe.characters.map(c => c.id));
            universe.characters.forEach(c => {
                if (Array.isArray(c.relationships)) {
                    c.relationships = c.relationships.filter(r => r && r.type && r.target);
                    // If old data stored names, try to resolve to IDs (best-effort)
                    c.relationships.forEach(r => {
                        // nothing to do if already an ID present in set
                        if (!charIds.has(r.target)) {
                            const match = universe.characters.find(x => x.name === r.target);
                            if (match) r.target = match.id;
                        }
                    });
                }
            });

            // Normalize group membership to use character IDs
            universe.groups.forEach(group => {
                if (!Array.isArray(group.members)) {
                    group.members = [];
                    return;
                }
                group.members = group.members.map(memberId => {
                    if (charIds.has(memberId)) return memberId;
                    const match = universe.characters.find(x => x.name === memberId);
                    return match ? match.id : null;
                }).filter(Boolean);
            });

            universe.activityLog = (universe.activityLog || []).filter(entry => entry && entry.entityType && entry.action).map(entry => ({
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

            // Ensure location relationships use IDs (already expected)
            universe.locations.forEach(l => {
                if (Array.isArray(l.relationships)) {
                    l.relationships = l.relationships.filter(r => r && r.type && r.target);
                }
            });
        });
        // Persist after migration
        localStorage.setItem('universes', JSON.stringify(data));
    }

    uuidv4() {
        // Simple uuid v4 generator
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    createUniverse(name, description, type) {
        const id = 'universe_' + this.uuidv4();
        this.universes[id] = {
            id,
            name,
            description,
            type,
            createdAt: new Date().toISOString(),
            characters: [],
            locations: [],
            groups: [],
            events: [],
            activityLog: []
        };
        this.saveUniverses();
        this.loadUniverseSelector();
        this.selectUniverse(id);
        this.renderUniversesTable();
        this.showToast(`Universe "${name}" created successfully!`, 'success');
        return id;
    }

    selectUniverse(id) {
        if (!this.universes[id]) {
            this.showToast('Universe not found!', 'error');
            return;
        }
        this.currentUniverse = id;
        localStorage.setItem('currentUniverse', id);
        document.getElementById('universeSelect').value = id;
        this.loadUniverseData();
        this.updateDashboard();
    }

    checkForActiveUniverse() {
        const saved = localStorage.getItem('currentUniverse');
        if (saved && this.universes[saved]) {
            this.selectUniverse(saved);
        } else if (Object.keys(this.universes).length > 0) {
            this.selectUniverse(Object.keys(this.universes)[0]);
        } else {
            this.clearUniverseData();
        }
    }

    loadUniverseSelector() {
        const selector = document.getElementById('universeSelect');
        selector.innerHTML = '<option value="">Select Universe</option>';

        Object.values(this.universes).forEach(universe => {
            const option = document.createElement('option');
            option.value = universe.id;
            option.textContent = universe.name;
            selector.appendChild(option);
        });

        this.renderUniversesTable();
    }

    loadUniverseData() {
        if (!this.currentUniverse) return;

        const universe = this.universes[this.currentUniverse];

        // Load characters
        this.loadCharacters(universe.characters);

        // Load locations
        this.loadLocations(universe.locations);

        // Load groups
        this.loadGroups(universe.groups);

        // Load events
        this.loadEvents(universe.events);

        // Update dropdowns
        this.updateCharacterDropdowns(universe.characters);
        this.updateLocationDropdowns(universe.locations);
        this.updateGroupMemberOptions(universe.characters);
        
        // Initialize relationship dropdowns
        setTimeout(() => {
            document.querySelectorAll('#relationshipsContainer .form-row, #editRelationshipsContainer .form-row').forEach(row => {
                const targetSelect = row.querySelector('.relationship-target');
                if (targetSelect) {
                    this.updateRelationshipTargetDropdown(targetSelect);
                }
            });
        }, 100);
    }

    // Character Management
    loadCharacters(characters) {
        const tbody = document.getElementById('charactersTableBody');
        tbody.innerHTML = '';

        characters.forEach(character => {
            const universe = this.universes[this.currentUniverse];
            const homeworldName = character.homeworldId
                ? (universe.locations.find(l => l.id === character.homeworldId)?.name || '-')
                : (character.homeworld || '-');
            const row = document.createElement('tr');
            row.innerHTML = `
                        <td>${character.name}</td>
                        <td>${character.title || '-'}</td>
                        <td>${character.species || '-'}</td>
                        <td>${homeworldName}</td>
                        <td>
                            <div class="table-actions">
                                <button class="action-btn edit-btn" data-id="${character.id}">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="action-btn delete-btn" data-id="${character.id}">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    `;
            tbody.appendChild(row);
        });
    }

    addCharacter(characterData) {
        if (!this.currentUniverse) {
            this.showToast('Please select a universe first!', 'error');
            return;
        }

        const character = {
            id: 'char_' + this.uuidv4(),
            ...characterData,
            createdAt: new Date().toISOString()
        };

        this.universes[this.currentUniverse].characters.push(character);
        this.logActivity({
            entityType: 'character',
            action: 'create',
            entityId: character.id,
            after: this.clone(character)
        });
        this.saveUniverses();
        this.loadCharacters(this.universes[this.currentUniverse].characters);
        this.updateDashboard();
        this.updateCharacterDropdowns(this.universes[this.currentUniverse].characters);
        this.updateGroupMemberOptions(this.universes[this.currentUniverse].characters);
        this.showToast('Character added successfully!', 'success');
    }

    editCharacter(id) {
        const character = this.universes[this.currentUniverse].characters.find(c => c.id === id);
        if (!character) return;

        document.getElementById('editCharacterId').value = character.id;
        document.getElementById('editCharacterName').value = character.name;
        document.getElementById('editCharacterTitle').value = character.title || '';
        document.getElementById('editCharacterSpecies').value = character.species || '';
        document.getElementById('editCharacterDescription').value = character.description || '';

        // Update homeworld dropdown
        const homeworldSelect = document.getElementById('editCharacterHomeworld');
        homeworldSelect.innerHTML = '<option value="">Select Location</option>';
        this.universes[this.currentUniverse].locations.forEach(location => {
            const option = document.createElement('option');
            option.value = location.id;
            option.textContent = location.name;
            if (location.id === character.homeworldId || location.name === character.homeworld) {
                option.selected = true;
            }
            homeworldSelect.appendChild(option);
        });

        // Populate relationships in edit modal
        const container = document.getElementById('editRelationshipsContainer');
        container.innerHTML = ''; // clear
        const otherCharacters = this.universes[this.currentUniverse].characters.filter(c => c.id !== character.id);

        const makeRelRow = (rel = {}) => {
            const relationshipRow = document.createElement('div');
            relationshipRow.className = 'form-row';
            const isGroupRelation = rel.type === 'member_of' || (rel.target && this.universes[this.currentUniverse].groups.find(g => g.id === rel.target));
            relationshipRow.innerHTML = `
                <div class="form-group">
                    <select class="form-control relationship-type">
                        <option value="">Select Type</option>
                        <option value="ally">Ally</option>
                        <option value="enemy">Enemy</option>
                        <option value="family">Family</option>
                        <option value="mentor">Mentor</option>
                        <option value="student">Student</option>
                        <option value="member_of">Member of (Group)</option>
                    </select>
                </div>
                <div class="form-group">
                    <select class="form-control relationship-target-type">
                        <option value="character">Character</option>
                        <option value="group">Group</option>
                    </select>
                </div>
                <div class="form-group">
                    <select class="form-control relationship-target">
                        <option value="">Select Target</option>
                    </select>
                </div>
                <div class="form-group">
                    <button type="button" class="btn btn-danger remove-relationship">
                        <i class="fas fa-minus"></i>
                    </button>
                </div>
            `;
            
            const targetTypeSelect = relationshipRow.querySelector('.relationship-target-type');
            const targetSelect = relationshipRow.querySelector('.relationship-target');
            const typeSelect = relationshipRow.querySelector('.relationship-type');
            
            // Set target type based on relationship
            if (isGroupRelation) {
                targetTypeSelect.value = 'group';
            }
            
            // Set relationship type
            if (rel.type) {
                typeSelect.value = rel.type;
                if (rel.type === 'member_of') {
                    targetTypeSelect.value = 'group';
                }
            }
            
            // Populate target dropdown
            this.updateRelationshipTargetDropdown(targetSelect);
            if (rel.target) {
                targetSelect.value = rel.target;
            }
            
            // Add event listeners
            typeSelect.addEventListener('change', () => {
                if (typeSelect.value === 'member_of') {
                    targetTypeSelect.value = 'group';
                }
                this.updateRelationshipTargetDropdown(targetSelect);
            });
            
            targetTypeSelect.addEventListener('change', () => {
                this.updateRelationshipTargetDropdown(targetSelect);
            });
            
            relationshipRow.querySelector('.remove-relationship').addEventListener('click', () => relationshipRow.remove());

            return relationshipRow;
        };

        // existing relationships or show an empty row
        (character.relationships || []).forEach(r => container.appendChild(makeRelRow(r)));
        if ((character.relationships || []).length === 0) {
            container.appendChild(makeRelRow());
        }

        document.getElementById('editCharacterModal').classList.add('active');
    }

    updateCharacter(id, updatedData) {
        const index = this.universes[this.currentUniverse].characters.findIndex(c => c.id === id);
        if (index === -1) return;

        const before = this.clone(this.universes[this.currentUniverse].characters[index]);

        this.universes[this.currentUniverse].characters[index] = {
            ...this.universes[this.currentUniverse].characters[index],
            ...updatedData
        };

        const updatedCharacter = this.clone(this.universes[this.currentUniverse].characters[index]);
        this.logActivity({
            entityType: 'character',
            action: 'update',
            entityId: id,
            before,
            after: updatedCharacter
        });

        this.saveUniverses();
        this.loadCharacters(this.universes[this.currentUniverse].characters);
        this.updateDashboard();
        this.updateCharacterDropdowns(this.universes[this.currentUniverse].characters);
        this.loadGroups(this.universes[this.currentUniverse].groups);
        this.updateGroupMemberOptions(this.universes[this.currentUniverse].characters);
        this.showToast('Character updated successfully!', 'success');
    }

    deleteCharacter(id) {
        if (!confirm('Are you sure you want to delete this character?')) return;

        const universe = this.universes[this.currentUniverse];
        const index = universe.characters.findIndex(c => c.id === id);
        if (index === -1) return;

        const removedCharacter = this.clone(universe.characters[index]);
        const groupMemberships = (universe.groups || []).filter(group => (group.members || []).includes(id)).map(group => group.id);

        universe.characters.splice(index, 1);
        // Remove from any group memberships
        universe.groups.forEach(group => {
            group.members = (group.members || []).filter(memberId => memberId !== id);
        });
        this.logActivity({
            entityType: 'character',
            action: 'delete',
            entityId: id,
            before: removedCharacter,
            meta: { groupMemberships }
        });
        this.saveUniverses();
        this.loadCharacters(universe.characters);
        this.loadGroups(universe.groups);
        this.updateDashboard();
        this.updateCharacterDropdowns(universe.characters);
        this.updateGroupMemberOptions(universe.characters);
        this.showToast('Character deleted successfully!', 'success');
    }

    updateCharacterDropdowns(characters) {
        const dropdowns = document.querySelectorAll('.relationship-target');
        dropdowns.forEach(dropdown => {
            const targetTypeSelect = dropdown.closest('.form-row')?.querySelector('.relationship-target-type');
            const targetType = targetTypeSelect?.value || 'character';
            const currentValue = dropdown.value;
            
            dropdown.innerHTML = '<option value="">Select Target</option>';
            
            if (targetType === 'group') {
                const groups = this.universes[this.currentUniverse]?.groups || [];
                groups.forEach(group => {
                    const option = document.createElement('option');
                    option.value = group.id;
                    option.textContent = group.name;
                    if (group.id === currentValue) option.selected = true;
                    dropdown.appendChild(option);
                });
            } else {
                characters.forEach(character => {
                    const option = document.createElement('option');
                    option.value = character.id;
                    option.textContent = character.name;
                    if (character.id === currentValue) option.selected = true;
                    dropdown.appendChild(option);
                });
            }
        });
    }

    updateRelationshipTargetDropdown(dropdown) {
        const row = dropdown.closest('.form-row');
        if (!row) return;
        
        const targetTypeSelect = row.querySelector('.relationship-target-type');
        const relationshipTypeSelect = row.querySelector('.relationship-type');
        const targetType = targetTypeSelect?.value || 'character';
        const relationshipType = relationshipTypeSelect?.value || '';
        const currentValue = dropdown.value;
        
        dropdown.innerHTML = '<option value="">Select Target</option>';
        
        // Auto-switch to group if "member_of" is selected
        if (relationshipType === 'member_of') {
            if (targetTypeSelect) targetTypeSelect.value = 'group';
            const groups = this.universes[this.currentUniverse]?.groups || [];
            groups.forEach(group => {
                const option = document.createElement('option');
                option.value = group.id;
                option.textContent = group.name;
                if (group.id === currentValue) option.selected = true;
                dropdown.appendChild(option);
            });
        } else if (targetType === 'group') {
            const groups = this.universes[this.currentUniverse]?.groups || [];
            groups.forEach(group => {
                const option = document.createElement('option');
                option.value = group.id;
                option.textContent = group.name;
                if (group.id === currentValue) option.selected = true;
                dropdown.appendChild(option);
            });
        } else {
            const characters = this.universes[this.currentUniverse]?.characters || [];
            characters.forEach(character => {
                const option = document.createElement('option');
                option.value = character.id;
                option.textContent = character.name;
                if (character.id === currentValue) option.selected = true;
                dropdown.appendChild(option);
            });
        }
    }

    // Location Management
    loadLocations(locations) {
        const tbody = document.getElementById('locationsTableBody');
        tbody.innerHTML = '';

        locations.forEach(location => {
            const row = document.createElement('tr');
            row.innerHTML = `
                        <td>${location.name}</td>
                        <td>${location.type}</td>
                        <td>${location.climate || '-'}</td>
                        <td>${location.terrain || '-'}</td>
                        <td>
                            <div class="table-actions">
                                <button class="action-btn edit-btn" data-id="${location.id}">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="action-btn delete-btn" data-id="${location.id}">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    `;
            tbody.appendChild(row);
        });
    }

    addLocation(locationData) {
        if (!this.currentUniverse) {
            this.showToast('Please select a universe first!', 'error');
            return;
        }

        // collect location relationships from UI
        const relationships = [];
        document.querySelectorAll('#locationRelationshipsContainer .form-row').forEach(row => {
            const type = row.querySelector('.location-relationship-type')?.value;
            const target = row.querySelector('.location-relationship-target')?.value;
            if (type && target) relationships.push({ type, target });
        });

        const location = {
            id: 'loc_' + this.uuidv4(),
            ...locationData,
            relationships,
            createdAt: new Date().toISOString()
        };

        this.universes[this.currentUniverse].locations.push(location);
        this.logActivity({
            entityType: 'location',
            action: 'create',
            entityId: location.id,
            after: this.clone(location)
        });
        this.saveUniverses();
        this.loadLocations(this.universes[this.currentUniverse].locations);
        this.updateDashboard();
        this.updateLocationDropdowns(this.universes[this.currentUniverse].locations);
        this.showToast('Location added successfully!', 'success');
    }

    editLocation(id) {
        const location = this.universes[this.currentUniverse].locations.find(l => l.id === id);
        if (!location) return;

        document.getElementById('editLocationId').value = location.id;
        document.getElementById('editLocationName').value = location.name;
        document.getElementById('editLocationType').value = location.type || 'planet';
        document.getElementById('editLocationClimate').value = location.climate || '';
        document.getElementById('editLocationTerrain').value = location.terrain || '';
        document.getElementById('editLocationDescription').value = location.description || '';

        // Populate relationships in edit modal
        const container = document.getElementById('editLocationRelationshipsContainer');
        container.innerHTML = '';
        const otherLocations = this.universes[this.currentUniverse].locations.filter(l => l.id !== location.id);

        const makeRelRow = (rel = {}) => {
            const relationshipRow = document.createElement('div');
            relationshipRow.className = 'form-row';
            relationshipRow.innerHTML = `
                <div class="form-group">
                    <select class="form-control location-relationship-type">
                        <option value="">Select Relationship</option>
                        <option value="region_of">Region of</option>
                        <option value="moon_of">Moon of</option>
                        <option value="located_in">Located in</option>
                    </select>
                </div>
                <div class="form-group">
                    <select class="form-control location-relationship-target">
                        <option value="">Select Target Location</option>
                    </select>
                </div>
                <div class="form-group">
                    <button type="button" class="btn btn-danger remove-location-relationship">
                        <i class="fas fa-minus"></i>
                    </button>
                </div>
            `;
            const targetSelect = relationshipRow.querySelector('.location-relationship-target');
            otherLocations.forEach(l => {
                const opt = document.createElement('option');
                opt.value = l.id;
                opt.textContent = l.name;
                if (rel.target === l.id) opt.selected = true;
                targetSelect.appendChild(opt);
            });
            if (rel.type) relationshipRow.querySelector('.location-relationship-type').value = rel.type;
            relationshipRow.querySelector('.remove-location-relationship').addEventListener('click', () => relationshipRow.remove());
            return relationshipRow;
        };

        (location.relationships || []).forEach(r => container.appendChild(makeRelRow(r)));
        if ((location.relationships || []).length === 0) {
            container.appendChild(makeRelRow());
        }

        document.getElementById('editLocationModal').classList.add('active');
    }

    updateLocation(id, updatedData) {
        const index = this.universes[this.currentUniverse].locations.findIndex(l => l.id === id);
        if (index === -1) return;

        const before = this.clone(this.universes[this.currentUniverse].locations[index]);

        this.universes[this.currentUniverse].locations[index] = {
            ...this.universes[this.currentUniverse].locations[index],
            ...updatedData
        };

        const updatedLocation = this.clone(this.universes[this.currentUniverse].locations[index]);
        this.logActivity({
            entityType: 'location',
            action: 'update',
            entityId: id,
            before,
            after: updatedLocation
        });

        this.saveUniverses();
        this.loadLocations(this.universes[this.currentUniverse].locations);
        this.updateDashboard();
        this.updateLocationDropdowns(this.universes[this.currentUniverse].locations);
        this.showToast('Location updated successfully!', 'success');
    }

    deleteLocation(id) {
        if (!confirm('Are you sure you want to delete this location?')) return;

        const universe = this.universes[this.currentUniverse];
        const index = universe.locations.findIndex(l => l.id === id);
        if (index === -1) return;

        const removedLocation = this.clone(universe.locations[index]);
        universe.locations.splice(index, 1);
        this.logActivity({
            entityType: 'location',
            action: 'delete',
            entityId: id,
            before: removedLocation
        });
        this.saveUniverses();
        this.loadLocations(universe.locations);
        this.updateDashboard();
        this.updateLocationDropdowns(universe.locations);
        this.showToast('Location deleted successfully!', 'success');
    }

    updateLocationDropdowns(locations) {
        const dropdowns = document.querySelectorAll('#characterHomeworld, #editCharacterHomeworld');
        dropdowns.forEach(dropdown => {
            const currentValue = dropdown.value;
            dropdown.innerHTML = '<option value="">Select Location</option>';
            locations.forEach(location => {
                const option = document.createElement('option');
                option.value = location.id;
                option.textContent = location.name;
                if (location.id === currentValue) {
                    option.selected = true;
                }
                dropdown.appendChild(option);
            });
        });

        // Also update any location-relationship-target selects with id values
        document.querySelectorAll('.location-relationship-target, #locationRelationshipTarget').forEach(dropdown => {
            const currentValue = dropdown.value;
            dropdown.innerHTML = '<option value="">Select Target Location</option>';
            locations.forEach(location => {
                const option = document.createElement('option');
                option.value = location.id;
                option.textContent = location.name;
                if (location.id === currentValue) option.selected = true;
                dropdown.appendChild(option);
            });
        });
    }

    updateGroupMemberOptions(characters) {
        this.populateGroupMembersSelect('groupMembers', characters || []);
    }

    populateGroupMembersSelect(elementId, characters, explicitSelection) {
        const select = document.getElementById(elementId);
        if (!select) return;
        const selection = explicitSelection instanceof Set
            ? explicitSelection
            : new Set(Array.from(select.selectedOptions || []).map(opt => opt.value));

        select.innerHTML = '';
        characters.forEach(character => {
            const option = document.createElement('option');
            option.value = character.id;
            option.textContent = character.name;
            if (selection.has(character.id)) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    }

    clone(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    escapeHtml(value) {
        if (typeof value !== 'string') return value;
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return value.replace(/[&<>"']/g, (m) => map[m]);
    }

    logActivity(entry) {
        if (this.isUndoing || !this.currentUniverse) return;
        const universe = this.universes[this.currentUniverse];
        if (!universe.activityLog) universe.activityLog = [];
        const activity = {
            id: 'act_' + this.uuidv4(),
            timestamp: new Date().toISOString(),
            ...entry
        };
        universe.activityLog.push(activity);
        if (universe.activityLog.length > this.maxActivityLog) {
            universe.activityLog = universe.activityLog.slice(-this.maxActivityLog);
        }
    }

    getEntityLabel(entityType) {
        switch (entityType) {
            case 'character': return 'character';
            case 'location': return 'location';
            case 'group': return 'group';
            case 'event': return 'event';
            default: return 'item';
        }
    }

    getActivityIcon(entityType) {
        switch (entityType) {
            case 'character': return 'fa-user';
            case 'location': return 'fa-map-marker-alt';
            case 'group': return 'fa-people-group';
            case 'event': return 'fa-calendar';
            default: return 'fa-circle';
        }
    }

    getActivityName(entry) {
        const data = entry.after || entry.before || {};
        if (entry.entityType === 'event') {
            return data.title || 'Untitled event';
        }
        return data.name || 'Unnamed';
    }

    formatActivityEntry(entry) {
        const icon = this.getActivityIcon(entry.entityType);
        const label = this.getEntityLabel(entry.entityType);
        const actionLabel = entry.action === 'create' ? 'Created' :
            entry.action === 'update' ? 'Updated' :
                entry.action === 'delete' ? 'Deleted' : 'Changed';
        const name = this.escapeHtml(this.getActivityName(entry));
        const timestamp = entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '';
        return `
            <div class="activity-row">
                <div class="activity-info">
                    <i class="fas ${icon}" style="color: var(--primary-color);"></i>
                    <div>
                        <div class="activity-message">${actionLabel} ${label} "<strong>${name}</strong>"</div>
                        <small class="activity-time" style="color:#636e72;">${timestamp}</small>
                    </div>
                </div>
                <button class="btn btn-secondary undo-activity" data-id="${entry.id}">
                    <i class="fas fa-undo"></i>
                    Undo
                </button>
            </div>
        `;
    }

    undoActivity(activityId) {
        if (!this.currentUniverse) {
            this.showToast('No universe selected.', 'error');
            return;
        }
        const universe = this.universes[this.currentUniverse];
        if (!Array.isArray(universe.activityLog)) {
            this.showToast('Nothing to undo.', 'info');
            return;
        }
        const index = universe.activityLog.findIndex(act => act.id === activityId);
        if (index === -1) {
            this.showToast('Action introuvable.', 'error');
            return;
        }
        const entry = universe.activityLog[index];
        this.isUndoing = true;
        try {
            const type = entry.entityType;
            const action = entry.action;
            const id = entry.entityId;
            const before = entry.before ? this.clone(entry.before) : null;
            const after = entry.after ? this.clone(entry.after) : null;
            const meta = entry.meta || {};

            const applyCharacterRemove = (characterId) => {
                universe.characters = universe.characters.filter(c => c.id !== characterId);
                universe.groups.forEach(group => {
                    group.members = (group.members || []).filter(memberId => memberId !== characterId);
                });
            };
            const applyCharacterAdd = (characterData, memberships = []) => {
                universe.characters.push(characterData);
                memberships.forEach(groupId => {
                    const group = universe.groups.find(g => g.id === groupId);
                    if (group && !group.members.includes(characterData.id)) {
                        group.members.push(characterData.id);
                    }
                });
            };

            switch (type) {
                case 'character':
                    if (action === 'create' && after) {
                        applyCharacterRemove(after.id);
                    } else if (action === 'delete' && before) {
                        applyCharacterAdd(before, meta.groupMemberships || []);
                    } else if (action === 'update' && before) {
                        const idx = universe.characters.findIndex(c => c.id === id);
                        if (idx !== -1) {
                            universe.characters[idx] = before;
                        }
                    }
                    break;
                case 'location':
                    if (action === 'create' && after) {
                        universe.locations = universe.locations.filter(l => l.id !== after.id);
                    } else if (action === 'delete' && before) {
                        universe.locations.push(before);
                    } else if (action === 'update' && before) {
                        const idx = universe.locations.findIndex(l => l.id === id);
                        if (idx !== -1) {
                            universe.locations[idx] = before;
                        }
                    }
                    break;
                case 'group':
                    if (action === 'create' && after) {
                        universe.groups = universe.groups.filter(g => g.id !== after.id);
                    } else if (action === 'delete' && before) {
                        universe.groups.push(before);
                    } else if (action === 'update' && before) {
                        const idx = universe.groups.findIndex(g => g.id === id);
                        if (idx !== -1) {
                            universe.groups[idx] = before;
                        }
                    }
                    break;
                case 'event':
                    if (action === 'create' && after) {
                        universe.events = universe.events.filter(ev => ev.id !== after.id);
                    } else if (action === 'delete' && before) {
                        universe.events.push(before);
                    } else if (action === 'update' && before) {
                        const idx = universe.events.findIndex(ev => ev.id === id);
                        if (idx !== -1) {
                            universe.events[idx] = before;
                        }
                    }
                    break;
                default:
                    break;
            }

            universe.activityLog.splice(index, 1);
            this.saveUniverses();
            this.loadUniverseData();
            this.updateDashboard();
            this.showToast('Action annulée.', 'success');
        } catch (error) {
            console.error('Undo error', error);
            this.showToast('Impossible d\'annuler cette action.', 'error');
        } finally {
            this.isUndoing = false;
        }
    }

    // Group Management
    loadGroups(groups) {
        const tbody = document.getElementById('groupsTableBody');
        tbody.innerHTML = '';

        const charactersMap = new Map(
            (this.universes[this.currentUniverse]?.characters || []).map(c => [c.id, c.name])
        );

        groups.forEach(group => {
            const memberNames = (group.members || [])
                .map(id => charactersMap.get(id))
                .filter(Boolean);
            let membersDisplay = 'None';
            if (memberNames.length > 0) {
                if (memberNames.length <= 3) {
                    membersDisplay = memberNames.join(', ');
                } else {
                    membersDisplay = `${memberNames.slice(0, 3).join(', ')} (+${memberNames.length - 3})`;
                }
            }

            const row = document.createElement('tr');
            row.innerHTML = `
                        <td>${group.name}</td>
                        <td>${group.type || '-'}</td>
                        <td>${membersDisplay}</td>
                        <td>${group.goals ? group.goals.substring(0, 50) + '...' : '-'}</td>
                        <td>
                            <div class="table-actions">
                                <button class="action-btn edit-btn" data-id="${group.id}">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="action-btn delete-btn" data-id="${group.id}">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    `;
            tbody.appendChild(row);
        });
    }

    addGroup(groupData) {
        if (!this.currentUniverse) {
            this.showToast('Please select a universe first!', 'error');
            return;
        }

        const group = {
            id: 'grp_' + this.uuidv4(),
            ...groupData,
            members: groupData.members || [],
            createdAt: new Date().toISOString()
        };

        this.universes[this.currentUniverse].groups.push(group);
        this.logActivity({
            entityType: 'group',
            action: 'create',
            entityId: group.id,
            after: this.clone(group)
        });
        this.saveUniverses();
        this.loadGroups(this.universes[this.currentUniverse].groups);
        this.updateDashboard();
        this.showToast('Group added successfully!', 'success');
    }

    editGroup(id) {
        const universe = this.universes[this.currentUniverse];
        const group = universe.groups.find(g => g.id === id);
        if (!group) return;

        document.getElementById('editGroupId').value = group.id;
        document.getElementById('editGroupName').value = group.name || '';
        document.getElementById('editGroupType').value = group.type || '';
        document.getElementById('editGroupGoals').value = group.goals || '';
        document.getElementById('editGroupDescription').value = group.description || '';

        this.populateGroupMembersSelect('editGroupMembers', universe.characters, new Set(group.members));

        document.getElementById('editGroupModal').classList.add('active');
    }

    updateGroup(id, updatedData) {
        const universe = this.universes[this.currentUniverse];
        const index = universe.groups.findIndex(g => g.id === id);
        if (index === -1) return;

        const before = this.clone(universe.groups[index]);

        universe.groups[index] = {
            ...universe.groups[index],
            ...updatedData,
            members: updatedData.members || []
        };

        const updatedGroup = this.clone(universe.groups[index]);
        this.logActivity({
            entityType: 'group',
            action: 'update',
            entityId: id,
            before,
            after: updatedGroup
        });

        this.saveUniverses();
        this.loadGroups(universe.groups);
        this.updateDashboard();
        this.showToast('Group updated successfully!', 'success');
    }

    deleteGroup(id) {
        if (!confirm('Are you sure you want to delete this group?')) return;

        const universe = this.universes[this.currentUniverse];
        const index = universe.groups.findIndex(g => g.id === id);
        if (index === -1) return;

        const removedGroup = this.clone(universe.groups[index]);
        universe.groups.splice(index, 1);
        this.logActivity({
            entityType: 'group',
            action: 'delete',
            entityId: id,
            before: removedGroup
        });
        this.saveUniverses();
        this.loadGroups(universe.groups);
        this.updateDashboard();
        this.showToast('Group deleted successfully!', 'success');
    }

    // Event Management
    loadEvents(events) {
        const tbody = document.getElementById('eventsTableBody');
        tbody.innerHTML = '';

        // Sort events by date
        events.sort((a, b) => this.parseTimelineDate(a.date) - this.parseTimelineDate(b.date));

        events.forEach(event => {
            const row = document.createElement('tr');
            row.innerHTML = `
                        <td>${event.date}</td>
                        <td>${event.title}</td>
                        <td>${event.impact ? event.impact.substring(0, 50) + '...' : '-'}</td>
                        <td>
                            <div class="table-actions">
                                <button class="action-btn edit-btn" data-id="${event.id}">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="action-btn delete-btn" data-id="${event.id}">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    `;
            tbody.appendChild(row);
        });
    }

    addEvent(eventData) {
        if (!this.currentUniverse) {
            this.showToast('Please select a universe first!', 'error');
            return;
        }

        const event = {
            id: 'event_' + this.uuidv4(),
            ...eventData,
            createdAt: new Date().toISOString()
        };

        this.universes[this.currentUniverse].events.push(event);
        this.logActivity({
            entityType: 'event',
            action: 'create',
            entityId: event.id,
            after: this.clone(event)
        });
        this.saveUniverses();
        this.loadEvents(this.universes[this.currentUniverse].events);
        this.updateDashboard();
        this.showToast('Event added successfully!', 'success');
    }

    editEvent(id) {
        const event = this.universes[this.currentUniverse].events.find(e => e.id === id);
        if (!event) return;

        document.getElementById('editEventId').value = event.id;
        document.getElementById('editEventTitle').value = event.title || '';
        document.getElementById('editEventDate').value = event.date || '';
        document.getElementById('editEventDescription').value = event.description || '';
        document.getElementById('editEventImpact').value = event.impact || '';

        document.getElementById('editEventModal').classList.add('active');
    }

    updateEvent(id, updatedData) {
        const universe = this.universes[this.currentUniverse];
        const index = universe.events.findIndex(e => e.id === id);
        if (index === -1) return;

        const before = this.clone(universe.events[index]);
        universe.events[index] = {
            ...universe.events[index],
            ...updatedData
        };
        const updatedEvent = this.clone(universe.events[index]);
        this.logActivity({
            entityType: 'event',
            action: 'update',
            entityId: id,
            before,
            after: updatedEvent
        });
        this.saveUniverses();
        this.loadEvents(universe.events);
        this.updateDashboard();
        this.showToast('Event updated successfully!', 'success');
    }

    deleteEvent(id) {
        if (!confirm('Are you sure you want to delete this event?')) return;

        const universe = this.universes[this.currentUniverse];
        const index = universe.events.findIndex(e => e.id === id);
        if (index === -1) return;

        const removedEvent = this.clone(universe.events[index]);
        universe.events.splice(index, 1);
        this.logActivity({
            entityType: 'event',
            action: 'delete',
            entityId: id,
            before: removedEvent
        });
        this.saveUniverses();
        this.loadEvents(universe.events);
        this.updateDashboard();
        this.showToast('Event deleted successfully!', 'success');
    }

    // Dashboard
    updateDashboard() {
        if (!this.currentUniverse) return;

        const universe = this.universes[this.currentUniverse];

        document.getElementById('characterCount').textContent = universe.characters.length;
        document.getElementById('locationCount').textContent = universe.locations.length;
        document.getElementById('groupCount').textContent = universe.groups.length;
        document.getElementById('eventCount').textContent = universe.events.length;

        // Update recent activity
        const recentActivity = document.getElementById('recentActivity');
        const log = (universe.activityLog || []).slice(-5).reverse();

        if (log.length > 0) {
            recentActivity.innerHTML = log.map(entry => this.formatActivityEntry(entry)).join('');
        } else {
            recentActivity.innerHTML = '<p>No recent activity to display.</p>';
        }
    }

    // Visualization
    initializeVisualization() {
        // This will be called when the visualization page is loaded
        // We'll implement the D3.js visualization here
    }

    updateVisualization() {
        if (!this.currentUniverse) return;

        const vizType = document.getElementById('vizType').value;
        const universe = this.universes[this.currentUniverse];

        // Clear previous visualization
        d3.select("#graph").selectAll("*").remove();

        // Prepare data based on visualization type
        let nodes = [];
        let links = [];
        const nodeSet = new Set();
        const addNode = (node) => {
            if (!nodeSet.has(node.id)) {
                nodeSet.add(node.id);
                nodes.push(node);
            }
        };

        const includeCharacterNodes = vizType === 'characters' || vizType === 'all' || vizType === 'groups';
        const includeCharacterRelationships = vizType === 'characters' || vizType === 'all';

        if (includeCharacterNodes) {
            universe.characters.forEach(character => {
                addNode({
                    id: character.id,
                    name: character.name,
                    type: 'character',
                    group: 1
                });
            });
        }

        if (includeCharacterRelationships) {
            universe.characters.forEach(character => {
                if (character.relationships) {
                    character.relationships.forEach(rel => {
                        // Handle character-to-character relationships
                        if (rel.targetType !== 'group' && universe.characters.find(c => c.id === rel.target)) {
                            links.push({
                                source: character.id,
                                target: rel.target,
                                type: rel.type
                            });
                        }
                        // Handle character-to-group relationships
                        else if (rel.targetType === 'group' || rel.type === 'member_of') {
                            const group = universe.groups.find(g => g.id === rel.target);
                            if (group) {
                                // Ensure group node exists
                                addNode({
                                    id: group.id,
                                    name: group.name,
                                    type: 'group',
                                    group: 3
                                });
                                links.push({
                                    source: character.id,
                                    target: group.id,
                                    type: 'member_of'
                                });
                            }
                        }
                    });
                }
            });
        }

        if (vizType === 'locations' || vizType === 'all') {
            // Add location nodes
            universe.locations.forEach(location => {
                addNode({
                    id: location.id,
                    name: location.name,
                    type: 'location',
                    group: 2
                });
            });

            // Add character-location connections (homeworld)
            universe.characters.forEach(character => {
                const homeworldId = character.homeworldId;
                if (homeworldId) {
                    const location = universe.locations.find(l => l.id === homeworldId);
                    if (location) {
                        links.push({
                            source: character.id,
                            target: homeworldId,
                            type: 'homeworld'
                        });
                    }
                }
            });

            // Add location-to-location relationships
            universe.locations.forEach(location => {
                if (location.relationships) {
                    location.relationships.forEach(rel => {
                        // target is location id
                        const targetLoc = universe.locations.find(l => l.id === rel.target);
                        if (targetLoc) {
                            links.push({
                                source: location.id,
                                target: rel.target,
                                type: rel.type
                            });
                        }
                    });
                }
            });
            
            // remove any links that reference nodes not present in `nodes`
            const filteredNodeIds = new Set(nodes.map(n => n.id));
            links = links.filter(l => {
                const src = (typeof l.source === 'object' ? l.source.id : l.source);
                const tgt = (typeof l.target === 'object' ? l.target.id : l.target);
                return filteredNodeIds.has(src) && filteredNodeIds.has(tgt);
            });
        }

        if (vizType === 'groups' || vizType === 'all') {
            universe.groups.forEach(group => {
                addNode({
                    id: group.id,
                    name: group.name,
                    type: 'group',
                    group: 3
                });
                (group.members || []).forEach(memberId => {
                    if (nodeSet.has(memberId) || universe.characters.find(c => c.id === memberId)) {
                        addNode({
                            id: memberId,
                            name: (universe.characters.find(c => c.id === memberId) || {}).name || 'Unknown',
                            type: 'character',
                            group: 1
                        });
                        links.push({
                            source: group.id,
                            target: memberId,
                            type: 'group_member'
                        });
                    }
                });
            });
        }

        // Create the visualization
        this.createD3Visualization(nodes, links);
    }

    createD3Visualization(nodes, links) {
        const self = this;
        const width = document.getElementById('graph').clientWidth;
        const height = document.getElementById('graph').clientHeight;

        const svg = d3.select("#graph")
            .append("svg")
            .attr("width", width)
            .attr("height", height);

        // store svg for zoom controls
        this._svg = svg;

        // Add zoom functionality
        const g = svg.append("g");

        const zoomBehavior = d3.zoom()
            .scaleExtent([0.1, 10])
            .on("zoom", (event) => {
                g.attr("transform", event.transform);
                self._currentScale = event.transform.k;
            });

        svg.call(zoomBehavior);
        this._zoom = zoomBehavior;

        // Create force simulation
        const simulation = d3.forceSimulation(nodes)
            .force("link", d3.forceLink(links).id(d => d.id).distance(d => d.type === 'group_member' ? 70 : 100))
            .force("charge", d3.forceManyBody().strength(-300))
            .force("center", d3.forceCenter(width / 2, height / 2))
            .force("collision", d3.forceCollide().radius(30));

        // Create links
        const link = g.append("g")
            .selectAll("line")
            .data(links)
            .enter().append("line")
            .attr("class", "link")
            .attr("stroke", d => {
                // color per relationship type
                if (d.type === 'ally') return '#00b894';
                if (d.type === 'enemy') return '#d63031';
                if (d.type === 'family') return '#6c5ce7';
                if (d.type === 'mentor') return '#0984e3';
                if (d.type === 'student') return '#fd79a8';
                if (d.type === 'homeworld') return '#fdcb6e';
                if (d.type === 'region_of') return '#74b9ff';
                if (d.type === 'moon_of') return '#a29bfe';
                if (d.type === 'located_in') return '#00cec9';
                if (d.type === 'member_of') return '#e17055';
                if (d.type === 'group_member') return '#6c5ce7';
                return '#999';
            })
            .attr("stroke-width", d => {
                if (d.type === 'enemy') return 3.5;
                if (d.type === 'ally') return 2.5;
                if (d.type === 'family') return 3;
                return 2;
            })
            .attr("stroke-dasharray", d => {
                if (d.type === 'mentor' || d.type === 'student') return "4 2";
                if (d.type === 'located_in' || d.type === 'homeworld') return "2 2";
                if (d.type === 'member_of' || d.type === 'group_member') return "5 3";
                return "0";
            });

        // Create nodes
        const node = g.append("g")
            .selectAll(".node")
            .data(nodes)
            .enter().append("g")
            .attr("class", "node")
            .call(d3.drag()
                .on("start", dragstarted)
                .on("drag", dragged)
                .on("end", dragended));

        // Add circles to nodes with different radii for types
        node.append("circle")
            .attr("r", d => d.type === 'group' ? 24 : (d.type === 'location' ? 20 : 18))
            .attr("fill", d => {
                if (d.type === 'character') return '#4a6fa5';
                if (d.type === 'location') return '#00b894';
                if (d.type === 'group') return '#6c5ce7';
                return '#999';
            })
            .attr("stroke", "#fff");

        // Add labels to nodes
        node.append("text")
            .text(d => d.name)
            .attr("x", 0)
            .attr("y", d => d.type === 'group' ? 36 : 30)
            .attr("text-anchor", "middle")
            .style("font-size", "12px");

        // Add tooltips
        node.append("title")
            .text(d => `${d.name} (${d.type})`);

        // Update positions on tick
        simulation.on("tick", () => {
            link
                .attr("x1", d => d.source.x)
                .attr("y1", d => d.source.y)
                .attr("x2", d => d.target.x)
                .attr("y2", d => d.target.y);

            node
                .attr("transform", d => `translate(${d.x},${d.y})`);
        });

        // Drag functions
        function dragstarted(event, d) {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
        }

        function dragged(event, d) {
            d.fx = event.x;
            d.fy = event.y;
        }

        function dragended(event, d) {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
        }
    }

    // Import/Export
    exportUniverse() {
        if (!this.currentUniverse) {
            this.showToast('Please select a universe first!', 'error');
            return;
        }

        const universe = this.universes[this.currentUniverse];
        const dataStr = JSON.stringify(universe, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);

        const exportFileDefaultName = `${universe.name.replace(/\s+/g, '_')}.json`;

        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();

        this.showToast('Universe exported successfully!', 'success');
    }

    importUniverse(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const universe = JSON.parse(e.target.result);

                // Generate a new ID to avoid conflicts
                universe.id = 'universe_' + Date.now();

                // Add to universes
                this.universes[universe.id] = universe;
                this.saveUniverses();
                this.loadUniverseSelector();
                this.selectUniverse(universe.id);
                this.renderUniversesTable();

                this.showToast('Universe imported successfully!', 'success');
            } catch (error) {
                this.showToast('Failed to import universe. Invalid file format.', 'error');
            }
        };
        reader.readAsText(file);
    }

    deleteUniverse(id) {
        if (!this.universes[id]) return;
        const universe = this.universes[id];
        if (!confirm(`Delete universe "${universe.name}"? This cannot be undone.`)) {
            return;
        }

        delete this.universes[id];
        this.saveUniverses();

        if (this.currentUniverse === id) {
            this.currentUniverse = null;
            localStorage.removeItem('currentUniverse');
            if (Object.keys(this.universes).length > 0) {
                this.selectUniverse(Object.keys(this.universes)[0]);
            } else {
                this.clearUniverseData();
            }
        }

        this.loadUniverseSelector();
        this.renderUniversesTable();
        this.showToast(`Universe "${universe.name}" deleted.`, 'success');
    }

    renderUniversesTable() {
        const tbody = document.getElementById('universesTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        const universes = Object.values(this.universes);
        if (universes.length === 0) {
            const row = document.createElement('tr');
            row.innerHTML = `<td colspan="5" style="text-align:center; color:#636e72;">No universes yet. Create one to get started.</td>`;
            tbody.appendChild(row);
            return;
        }

        universes
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach(universe => {
                const created = new Date(universe.createdAt).toLocaleDateString();
                const counts = `${(universe.characters || []).length} chars / ${(universe.locations || []).length} locations / ${(universe.groups || []).length} groups / ${(universe.events || []).length} events`;
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${universe.name}</td>
                    <td>${universe.type || '-'}</td>
                    <td>${counts}</td>
                    <td>${created}</td>
                    <td>
                        <div class="btn-group">
                            <button class="btn btn-secondary select-universe" data-id="${universe.id}">
                                <i class="fas fa-check"></i>
                                Select
                            </button>
                            <button class="btn btn-danger delete-universe" data-id="${universe.id}">
                                <i class="fas fa-trash"></i>
                                Delete
                            </button>
                        </div>
                    </td>
                `;
                tbody.appendChild(row);
            });
    }

    clearUniverseData() {
        document.getElementById('characterCount').textContent = '0';
        document.getElementById('locationCount').textContent = '0';
        document.getElementById('groupCount').textContent = '0';
        document.getElementById('eventCount').textContent = '0';

        document.getElementById('charactersTableBody').innerHTML = '';
        document.getElementById('locationsTableBody').innerHTML = '';
        document.getElementById('groupsTableBody').innerHTML = '';
        document.getElementById('eventsTableBody').innerHTML = '';

        document.getElementById('recentActivity').innerHTML = '<p>No recent activity to display.</p>';
        document.querySelectorAll('.relationship-target').forEach(el => el.innerHTML = '<option value="">Select Character</option>');
        const homeworldCreate = document.getElementById('characterHomeworld');
        const homeworldEdit = document.getElementById('editCharacterHomeworld');
        if (homeworldCreate) homeworldCreate.innerHTML = '<option value="">Select Location</option>';
        if (homeworldEdit) homeworldEdit.innerHTML = '<option value="">Select Location</option>';
        this.populateGroupMembersSelect('groupMembers', []);
        this.populateGroupMembersSelect('editGroupMembers', []);

        d3.select("#graph").selectAll("*").remove();
    }

    // UI Helpers
    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        const toastMessage = document.getElementById('toastMessage');

        toast.className = 'toast ' + type;
        toastMessage.textContent = message;

        // Update icon based on type
        const icon = toast.querySelector('i');
        icon.className = type === 'success' ? 'fas fa-check-circle' :
            type === 'error' ? 'fas fa-exclamation-circle' :
                'fas fa-info-circle';

        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    // Event Listeners
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const page = item.dataset.page;
                this.switchPage(page);

                // Update active nav item
                document.querySelectorAll('.nav-item').forEach(nav => {
                    nav.classList.remove('active');
                });
                item.classList.add('active');
            });
        });

        // Sidebar toggle
        document.getElementById('sidebarToggle').addEventListener('click', () => {
            const sidebar = document.getElementById('sidebar');
            const mainContent = document.getElementById('mainContent');
            const icon = document.querySelector('#sidebarToggle i');

            sidebar.classList.toggle('collapsed');
            mainContent.classList.toggle('expanded');

            if (sidebar.classList.contains('collapsed')) {
                icon.className = 'fas fa-chevron-right';
            } else {
                icon.className = 'fas fa-chevron-left';
            }
        });

        // Universe selector
        document.getElementById('universeSelect').addEventListener('change', (e) => {
            if (e.target.value) {
                this.selectUniverse(e.target.value);
            }
        });

        // New universe
        document.getElementById('newUniverseBtn').addEventListener('click', () => {
            document.getElementById('newUniverseModal').classList.add('active');
        });

        document.getElementById('closeNewUniverseModal').addEventListener('click', () => {
            document.getElementById('newUniverseModal').classList.remove('active');
        });

        document.getElementById('cancelNewUniverse').addEventListener('click', () => {
            document.getElementById('newUniverseModal').classList.remove('active');
        });

        document.getElementById('createUniverseBtn').addEventListener('click', () => {
            const name = document.getElementById('universeName').value;
            const description = document.getElementById('universeDescription').value;
            const type = document.getElementById('universeType').value;

            if (name) {
                this.createUniverse(name, description, type);
                document.getElementById('newUniverseModal').classList.remove('active');
                document.getElementById('newUniverseForm').reset();
            } else {
                this.showToast('Please enter a universe name!', 'error');
            }
        });

        // Manage universes modal
        const manageModal = document.getElementById('manageUniversesModal');
        const openManageModal = () => {
            this.renderUniversesTable();
            manageModal.classList.add('active');
        };
        const closeManageModal = () => manageModal.classList.remove('active');
        document.getElementById('manageUniversesBtn').addEventListener('click', openManageModal);
        document.getElementById('closeManageUniversesModal').addEventListener('click', closeManageModal);
        document.getElementById('closeManageUniverses').addEventListener('click', closeManageModal);
        document.getElementById('universesTableBody').addEventListener('click', (e) => {
            const selectBtn = e.target.closest('.select-universe');
            const deleteBtn = e.target.closest('.delete-universe');
            if (selectBtn) {
                const id = selectBtn.dataset.id;
                if (id) {
                    this.selectUniverse(id);
                    closeManageModal();
                }
            } else if (deleteBtn) {
                const id = deleteBtn.dataset.id;
                if (id) {
                    this.deleteUniverse(id);
                }
            }
        });

        // Character form
        document.getElementById('characterForm').addEventListener('submit', (e) => {
            e.preventDefault();

            const characterData = {
                name: document.getElementById('characterName').value,
                title: document.getElementById('characterTitle').value,
                species: document.getElementById('characterSpecies').value,
                homeworldId: document.getElementById('characterHomeworld').value || null,
                description: document.getElementById('characterDescription').value,
                relationships: this.collectRelationships()
            };

            this.addCharacter(characterData);
            document.getElementById('characterForm').reset();
        });

        document.getElementById('clearCharacterForm').addEventListener('click', () => {
            document.getElementById('characterForm').reset();
        });

        // Initialize first relationship row event listeners
        const initFirstRelationshipRow = () => {
            const firstRow = document.querySelector('#relationshipsContainer .form-row');
            if (firstRow) {
                const targetTypeSelect = firstRow.querySelector('.relationship-target-type');
                const targetSelect = firstRow.querySelector('.relationship-target');
                const typeSelect = firstRow.querySelector('.relationship-type');
                
                if (targetTypeSelect && targetSelect && typeSelect) {
                    // Populate initial dropdown
                    this.updateRelationshipTargetDropdown(targetSelect);
                    
                    // Add event listeners
                    typeSelect.addEventListener('change', () => {
                        if (typeSelect.value === 'member_of') {
                            targetTypeSelect.value = 'group';
                        }
                        this.updateRelationshipTargetDropdown(targetSelect);
                    });
                    
                    targetTypeSelect.addEventListener('change', () => {
                        this.updateRelationshipTargetDropdown(targetSelect);
                    });
                }
            }
        };
        
        // Initialize on page load and after universe selection
        setTimeout(initFirstRelationshipRow, 100);

        // Add relationship button
        document.getElementById('addRelationshipBtn').addEventListener('click', () => {
            const container = document.getElementById('relationshipsContainer');
            const relationshipRow = document.createElement('div');
            relationshipRow.className = 'form-row';
            relationshipRow.innerHTML = `
                        <div class="form-group">
                            <select class="form-control relationship-type">
                                <option value="">Select Type</option>
                                <option value="ally">Ally</option>
                                <option value="enemy">Enemy</option>
                                <option value="family">Family</option>
                                <option value="mentor">Mentor</option>
                                <option value="student">Student</option>
                                <option value="member_of">Member of (Group)</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <select class="form-control relationship-target-type">
                                <option value="character">Character</option>
                                <option value="group">Group</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <select class="form-control relationship-target">
                                <option value="">Select Target</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <button type="button" class="btn btn-danger remove-relationship">
                                <i class="fas fa-minus"></i>
                            </button>
                        </div>
                    `;
            container.appendChild(relationshipRow);

            const targetTypeSelect = relationshipRow.querySelector('.relationship-target-type');
            const targetSelect = relationshipRow.querySelector('.relationship-target');
            const typeSelect = relationshipRow.querySelector('.relationship-type');
            
            // Populate initial dropdown
            this.updateRelationshipTargetDropdown(targetSelect);
            
            // Add event listeners
            typeSelect.addEventListener('change', () => {
                if (typeSelect.value === 'member_of') {
                    targetTypeSelect.value = 'group';
                }
                this.updateRelationshipTargetDropdown(targetSelect);
            });
            
            targetTypeSelect.addEventListener('change', () => {
                this.updateRelationshipTargetDropdown(targetSelect);
            });

            // Add remove event listener
            relationshipRow.querySelector('.remove-relationship').addEventListener('click', () => {
                relationshipRow.remove();
            });
        });

        // Edit character modal
        document.getElementById('closeEditCharacterModal').addEventListener('click', () => {
            document.getElementById('editCharacterModal').classList.remove('active');
        });

        document.getElementById('cancelEditCharacter').addEventListener('click', () => {
            document.getElementById('editCharacterModal').classList.remove('active');
        });

        // Add relationship button in edit modal
        document.getElementById('addEditRelationshipBtn').addEventListener('click', () => {
            const container = document.getElementById('editRelationshipsContainer');
            const currentId = document.getElementById('editCharacterId').value;

            const relationshipRow = document.createElement('div');
            relationshipRow.className = 'form-row';
            relationshipRow.innerHTML = `
                <div class="form-group">
                    <select class="form-control relationship-type">
                        <option value="">Select Type</option>
                        <option value="ally">Ally</option>
                        <option value="enemy">Enemy</option>
                        <option value="family">Family</option>
                        <option value="mentor">Mentor</option>
                        <option value="student">Student</option>
                        <option value="member_of">Member of (Group)</option>
                    </select>
                </div>
                <div class="form-group">
                    <select class="form-control relationship-target-type">
                        <option value="character">Character</option>
                        <option value="group">Group</option>
                    </select>
                </div>
                <div class="form-group">
                    <select class="form-control relationship-target">
                        <option value="">Select Target</option>
                    </select>
                </div>
                <div class="form-group">
                    <button type="button" class="btn btn-danger remove-relationship">
                        <i class="fas fa-minus"></i>
                    </button>
                </div>
            `;
            
            const targetTypeSelect = relationshipRow.querySelector('.relationship-target-type');
            const targetSelect = relationshipRow.querySelector('.relationship-target');
            const typeSelect = relationshipRow.querySelector('.relationship-type');
            
            // Populate initial dropdown
            this.updateRelationshipTargetDropdown(targetSelect);
            
            // Add event listeners
            typeSelect.addEventListener('change', () => {
                if (typeSelect.value === 'member_of') {
                    targetTypeSelect.value = 'group';
                }
                this.updateRelationshipTargetDropdown(targetSelect);
            });
            
            targetTypeSelect.addEventListener('change', () => {
                this.updateRelationshipTargetDropdown(targetSelect);
            });
            
            relationshipRow.querySelector('.remove-relationship').addEventListener('click', () => relationshipRow.remove());
            container.appendChild(relationshipRow);
        });

        // Save edit character (collect relationships from edit modal)
        document.getElementById('saveEditCharacter').addEventListener('click', () => {
            const id = document.getElementById('editCharacterId').value;
            const homeworldSelect = document.getElementById('editCharacterHomeworld');
            const updatedData = {
                name: document.getElementById('editCharacterName').value,
                title: document.getElementById('editCharacterTitle').value,
                species: document.getElementById('editCharacterSpecies').value,
                homeworldId: homeworldSelect.value || null,
                description: document.getElementById('editCharacterDescription').value,
                relationships: this.collectRelationships()
            };

            this.updateCharacter(id, updatedData);
            document.getElementById('editCharacterModal').classList.remove('active');
        });

        // Location form
        document.getElementById('locationForm').addEventListener('submit', (e) => {
            e.preventDefault();

            const locationData = {
                name: document.getElementById('locationName').value,
                type: document.getElementById('locationType').value,
                climate: document.getElementById('locationClimate').value,
                terrain: document.getElementById('locationTerrain').value,
                description: document.getElementById('locationDescription').value
            };

            this.addLocation(locationData);
            document.getElementById('locationForm').reset();
        });

        document.getElementById('clearLocationForm').addEventListener('click', () => {
            document.getElementById('locationForm').reset();
        });

        // Group form
        document.getElementById('groupForm').addEventListener('submit', (e) => {
            e.preventDefault();

            const groupData = {
                name: document.getElementById('groupName').value,
                type: document.getElementById('groupType').value,
                goals: document.getElementById('groupGoals').value,
                description: document.getElementById('groupDescription').value,
                members: Array.from(document.getElementById('groupMembers').selectedOptions).map(opt => opt.value)
            };

            this.addGroup(groupData);
            document.getElementById('groupForm').reset();
            this.updateGroupMemberOptions(this.universes[this.currentUniverse]?.characters || []);
        });

        document.getElementById('clearGroupForm').addEventListener('click', () => {
            document.getElementById('groupForm').reset();
            this.updateGroupMemberOptions(this.universes[this.currentUniverse]?.characters || []);
        });

        // Event form
        document.getElementById('eventForm').addEventListener('submit', (e) => {
            e.preventDefault();

            const eventData = {
                title: document.getElementById('eventTitle').value,
                date: document.getElementById('eventDate').value,
                description: document.getElementById('eventDescription').value,
                impact: document.getElementById('eventImpact').value
            };

            this.addEvent(eventData);
            document.getElementById('eventForm').reset();
        });

        document.getElementById('clearEventForm').addEventListener('click', () => {
            document.getElementById('eventForm').reset();
        });

        // Visualization
        document.getElementById('updateVisualization').addEventListener('click', () => {
            this.updateVisualization();
        });

        // Import/Export
        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportUniverse();
        });

        document.getElementById('importBtn').addEventListener('click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json';
            input.onchange = (e) => {
                const file = e.target.files[0];
                if (file) {
                    this.importUniverse(file);
                }
            };
            input.click();
        });

        // Search functionality
        const debounce = (fn, delay = 200) => {
            let t;
            return (...args) => {
                clearTimeout(t);
                t = setTimeout(() => fn(...args), delay);
            };
        };
        document.getElementById('characterSearch').addEventListener('input', debounce((e) => {
            this.filterTable('charactersTableBody', e.target.value);
        }));
        document.getElementById('locationSearch').addEventListener('input', debounce((e) => {
            this.filterTable('locationsTableBody', e.target.value);
        }));
        document.getElementById('groupSearch').addEventListener('input', debounce((e) => {
            this.filterTable('groupsTableBody', e.target.value);
        }));
        document.getElementById('eventSearch').addEventListener('input', debounce((e) => {
            this.filterTable('eventsTableBody', e.target.value);
        }));

        // Recent activity undo handler
        document.getElementById('recentActivity').addEventListener('click', (e) => {
            const undoBtn = e.target.closest('.undo-activity');
            if (undoBtn) {
                const activityId = undoBtn.dataset.id;
                if (activityId) {
                    this.undoActivity(activityId);
                }
            }
        });

        // Zoom controls for visualization
        document.getElementById('zoomInBtn').addEventListener('click', () => {
            if (!this._zoom) return;
            const newScale = (this._currentScale || 1) * 1.2;
            this._svg.transition().duration(300).call(this._zoom.scaleTo, newScale);
        });

        document.getElementById('zoomOutBtn').addEventListener('click', () => {
            if (!this._zoom) return;
            const newScale = (this._currentScale || 1) / 1.2;
            this._svg.transition().duration(300).call(this._zoom.scaleTo, newScale);
        });

        document.getElementById('resetZoomBtn').addEventListener('click', () => {
            if (!this._zoom) return;
            this._svg.transition().duration(300).call(this._zoom.transform, d3.zoomIdentity);
        });

        // Add relationship button in edit modal (locations)
        document.getElementById('addEditLocationRelationshipBtn').addEventListener('click', () => {
            const container = document.getElementById('editLocationRelationshipsContainer');
            const currentId = document.getElementById('editLocationId').value;
            const otherLocations = this.universes[this.currentUniverse].locations.filter(l => l.id !== currentId);

            const relationshipRow = document.createElement('div');
            relationshipRow.className = 'form-row';
            relationshipRow.innerHTML = `
                <div class="form-group">
                    <select class="form-control location-relationship-type">
                        <option value="">Select Relationship</option>
                        <option value="region_of">Region of</option>
                        <option value="moon_of">Moon of</option>
                        <option value="located_in">Located in</option>
                    </select>
                </div>
                <div class="form-group">
                    <select class="form-control location-relationship-target">
                        <option value="">Select Target Location</option>
                    </select>
                </div>
                <div class="form-group">
                    <button type="button" class="btn btn-danger remove-location-relationship">
                        <i class="fas fa-minus"></i>
                    </button>
                </div>
            `;
            const targetSelect = relationshipRow.querySelector('.location-relationship-target');
            otherLocations.forEach(l => {
                const option = document.createElement('option');
                option.value = l.id;
                option.textContent = l.name;
                targetSelect.appendChild(option);
            });
            relationshipRow.querySelector('.remove-location-relationship').addEventListener('click', () => relationshipRow.remove());
            container.appendChild(relationshipRow);
        });

        // Close / cancel edit location modal
        document.getElementById('closeEditLocationModal').addEventListener('click', () => {
            document.getElementById('editLocationModal').classList.remove('active');
        });
        document.getElementById('cancelEditLocation').addEventListener('click', () => {
            document.getElementById('editLocationModal').classList.remove('active');
        });

        // Save edit location
        document.getElementById('saveEditLocation').addEventListener('click', () => {
            const id = document.getElementById('editLocationId').value;
            const updatedData = {
                name: document.getElementById('editLocationName').value,
                type: document.getElementById('editLocationType').value,
                climate: document.getElementById('editLocationClimate').value,
                terrain: document.getElementById('editLocationTerrain').value,
                description: document.getElementById('editLocationDescription').value
            };

            // collect relationships from edit modal
            const relationships = [];
            document.querySelectorAll('#editLocationRelationshipsContainer .form-row').forEach(row => {
                const type = row.querySelector('.location-relationship-type').value;
                const target = row.querySelector('.location-relationship-target').value;
                if (type && target) relationships.push({ type, target });
            });
            updatedData.relationships = relationships;

            this.updateLocation(id, updatedData);
            document.getElementById('editLocationModal').classList.remove('active');
        });

        // Delegated events for table actions (edit/delete) to avoid re-binding on each render
        const delegate = (containerId, onEdit, onDelete) => {
            const container = document.getElementById(containerId);
            container.addEventListener('click', (e) => {
                const editBtn = e.target.closest('.edit-btn');
                const deleteBtn = e.target.closest('.delete-btn');
                if (editBtn && container.contains(editBtn)) {
                    const id = editBtn.dataset.id;
                    onEdit(id);
                } else if (deleteBtn && container.contains(deleteBtn)) {
                    const id = deleteBtn.dataset.id;
                    onDelete(id);
                }
            });
        };

        delegate('charactersTableBody', (id) => this.editCharacter(id), (id) => this.deleteCharacter(id));
        delegate('locationsTableBody', (id) => this.editLocation(id), (id) => this.deleteLocation(id));
        delegate('groupsTableBody', (id) => this.editGroup(id), (id) => this.deleteGroup(id));
        delegate('eventsTableBody', (id) => this.editEvent(id), (id) => this.deleteEvent(id));

        // Group edit modal handlers
        document.getElementById('closeEditGroupModal').addEventListener('click', () => {
            document.getElementById('editGroupModal').classList.remove('active');
        });
        document.getElementById('cancelEditGroup').addEventListener('click', () => {
            document.getElementById('editGroupModal').classList.remove('active');
        });
        document.getElementById('saveEditGroup').addEventListener('click', () => {
            const id = document.getElementById('editGroupId').value;
            if (!id) return;
            const updated = {
                name: document.getElementById('editGroupName').value,
                type: document.getElementById('editGroupType').value,
                goals: document.getElementById('editGroupGoals').value,
                description: document.getElementById('editGroupDescription').value,
                members: Array.from(document.getElementById('editGroupMembers').selectedOptions).map(opt => opt.value)
            };
            this.updateGroup(id, updated);
            document.getElementById('editGroupModal').classList.remove('active');
        });

        // Event edit modal handlers
        document.getElementById('closeEditEventModal').addEventListener('click', () => {
            document.getElementById('editEventModal').classList.remove('active');
        });
        document.getElementById('cancelEditEvent').addEventListener('click', () => {
            document.getElementById('editEventModal').classList.remove('active');
        });
        document.getElementById('saveEditEvent').addEventListener('click', () => {
            const id = document.getElementById('editEventId').value;
            if (!id) return;
            const updated = {
                title: document.getElementById('editEventTitle').value,
                date: document.getElementById('editEventDate').value,
                description: document.getElementById('editEventDescription').value,
                impact: document.getElementById('editEventImpact').value
            };
            this.updateEvent(id, updated);
            document.getElementById('editEventModal').classList.remove('active');
        });

        // Ensure location relationship target selects in creation form are refreshed when locations change
        // (we already call updateLocationDropdowns after adds/updates/deletes)
    }

    // Helper Functions
    switchPage(pageId) {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(pageId).classList.add('active');

        // Update visualization when switching to that page
        if (pageId === 'visualization') {
            setTimeout(() => this.updateVisualization(), 100);
        }
    }

    collectRelationships() {
        const relationships = [];
        const relationshipRows = document.querySelectorAll('#relationshipsContainer .form-row, #editRelationshipsContainer .form-row');

        relationshipRows.forEach(row => {
            const type = row.querySelector('.relationship-type')?.value;
            const target = row.querySelector('.relationship-target')?.value;
            const targetType = row.querySelector('.relationship-target-type')?.value || 'character';

            if (type && target) {
                relationships.push({ 
                    type, 
                    target,
                    targetType: targetType === 'group' ? 'group' : 'character'
                });
            }
        });

        return relationships;
    }

    filterTable(tableId, searchTerm) {
        const table = document.getElementById(tableId);
        const rows = table.querySelectorAll('tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(searchTerm.toLowerCase()) ? '' : 'none';
        });
    }

    // Robust parse for timeline-like dates: supports "1000", "1000 CE", "500 BCE", "Year 100"
    parseTimelineDate(str) {
        if (!str) return 0;
        const s = String(str).trim().toLowerCase();
        // Detect BCE
        if (s.includes('bce') || s.includes('bc')) {
            const n = parseInt(s.replace(/[^0-9\-]/g, ''), 10);
            return isNaN(n) ? -1 : -n; // BCE as negative
        }
        // Extract number for generic formats
        const m = s.match(/-?\d+/);
        if (m) return parseInt(m[0], 10);
        return 0;
    }
}

// Initialize the application
const app = new UniverseCreator();