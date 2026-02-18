// ── UIManager ────────────────────────────────────────────────
// All DOM interactions: navigation, forms, tables, modals, toasts, search.

export class UIManager {
    constructor(app) {
        this.app = app; // reference to main App for accessing managers
    }

    // ── Initialization ───────────────────────────────────────
    init() {
        this.setupNavigation();
        this.setupUniverseActions();
        this.setupCharacterForm();
        this.setupLocationForm();
        this.setupGroupForm();
        this.setupEventForm();
        this.setupVisualizationControls();
        this.setupImportExport();
        this.setupSearch();
        this.setupDelegatedTableActions();
        this.setupModalHandlers();
        this.setupActivityUndo();
    }

    // ── Refresh everything ───────────────────────────────────
    refresh() {
        const dm = this.app.data;
        const u = dm.universe;
        if (!u) {
            this.clearAll();
            return;
        }

        this.loadUniverseSelector();
        this.renderCharactersTable();
        this.renderLocationsTable();
        this.renderGroupsTable();
        this.renderEventsTable();
        this.updateDashboard();
        this.refreshDropdowns();
    }

    clearAll() {
        ['charactersTableBody', 'locationsTableBody', 'groupsTableBody', 'eventsTableBody'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = '';
        });
        ['characterCount', 'locationCount', 'groupCount', 'eventCount'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = '0';
        });
        document.getElementById('recentActivity').innerHTML = '<p class="empty-state">No recent activity.</p>';
    }

    // ── Navigation ───────────────────────────────────────────
    setupNavigation() {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const page = item.dataset.page;
                this.switchPage(page);
                document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
                item.classList.add('active');
            });
        });

        document.getElementById('sidebarToggle')?.addEventListener('click', () => {
            const sidebar = document.getElementById('sidebar');
            const main = document.getElementById('mainContent');
            const icon = document.querySelector('#sidebarToggle i');
            sidebar.classList.toggle('collapsed');
            main.classList.toggle('expanded');
            icon.className = sidebar.classList.contains('collapsed')
                ? 'fas fa-chevron-right' : 'fas fa-chevron-left';
        });
    }

    switchPage(pageId) {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const target = document.getElementById(pageId);
        if (target) target.classList.add('active');
        if (pageId === 'visualization') {
            setTimeout(() => this.app.viz.update(), 100);
        }
    }

    // ── Universe management ─────────────────────────────────
    setupUniverseActions() {
        const dm = this.app.data;

        // Selector
        document.getElementById('universeSelect')?.addEventListener('change', (e) => {
            if (e.target.value) {
                dm.selectUniverse(e.target.value);
                this.refresh();
            }
        });

        // New universe modal
        document.getElementById('newUniverseBtn')?.addEventListener('click', () => {
            document.getElementById('newUniverseModal').classList.add('active');
        });
        document.getElementById('closeNewUniverseModal')?.addEventListener('click', () => {
            document.getElementById('newUniverseModal').classList.remove('active');
        });
        document.getElementById('cancelNewUniverse')?.addEventListener('click', () => {
            document.getElementById('newUniverseModal').classList.remove('active');
        });
        document.getElementById('createUniverseBtn')?.addEventListener('click', () => {
            const name = document.getElementById('universeName').value;
            const desc = document.getElementById('universeDescription').value;
            const type = document.getElementById('universeType').value;
            if (name) {
                dm.createUniverse(name, desc, type);
                document.getElementById('newUniverseModal').classList.remove('active');
                document.getElementById('newUniverseForm')?.reset();
                this.refresh();
                this.showToast(`Univers "${name}" créé avec succès !`);
            } else {
                this.showToast('Veuillez entrer un nom !', 'error');
            }
        });

        // Manage universes
        const manageModal = document.getElementById('manageUniversesModal');
        document.getElementById('manageUniversesBtn')?.addEventListener('click', () => {
            this.renderUniversesTable();
            manageModal?.classList.add('active');
        });
        document.getElementById('closeManageUniversesModal')?.addEventListener('click', () => manageModal?.classList.remove('active'));
        document.getElementById('closeManageUniverses')?.addEventListener('click', () => manageModal?.classList.remove('active'));

        document.getElementById('universesTableBody')?.addEventListener('click', (e) => {
            const selectBtn = e.target.closest('.select-universe');
            const deleteBtn = e.target.closest('.delete-universe');
            if (selectBtn) {
                dm.selectUniverse(selectBtn.dataset.id);
                manageModal?.classList.remove('active');
                this.refresh();
            } else if (deleteBtn) {
                if (confirm('Supprimer cet univers ?')) {
                    dm.deleteUniverse(deleteBtn.dataset.id);
                    this.loadUniverseSelector();
                    this.renderUniversesTable();
                    this.refresh();
                    this.showToast('Univers supprimé.', 'success');
                }
            }
        });
    }

    loadUniverseSelector() {
        const selector = document.getElementById('universeSelect');
        if (!selector) return;
        selector.innerHTML = '<option value="">Sélectionner un univers</option>';
        Object.values(this.app.data.universes).forEach(u => {
            const opt = document.createElement('option');
            opt.value = u.id;
            opt.textContent = u.name;
            if (u.id === this.app.data.currentUniverse) opt.selected = true;
            selector.appendChild(opt);
        });
    }

    renderUniversesTable() {
        const tbody = document.getElementById('universesTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        Object.values(this.app.data.universes).forEach(u => {
            const total = (u.characters?.length || 0) + (u.locations?.length || 0) + (u.groups?.length || 0) + (u.events?.length || 0);
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${this.app.data.escapeHtml(u.name)}</td>
                <td>${u.type || '-'}</td>
                <td>${total}</td>
                <td>${new Date(u.createdAt).toLocaleDateString('fr-FR')}</td>
                <td>
                    <div class="table-actions">
                        <button class="action-btn edit-btn select-universe" data-id="${u.id}" title="Sélectionner"><i class="fas fa-sign-in-alt"></i></button>
                        <button class="action-btn delete-btn delete-universe" data-id="${u.id}" title="Supprimer"><i class="fas fa-trash"></i></button>
                    </div>
                </td>`;
            tbody.appendChild(row);
        });
    }

    // ── Datalist helper for custom types ──────────────────────
    _populateDatalist(datalistId, category) {
        const dl = document.getElementById(datalistId);
        if (!dl) return;
        dl.innerHTML = '';
        const types = this.app.data.getCustomTypes(category);
        types.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.charAt(0).toUpperCase() + t.slice(1);
            dl.appendChild(opt);
        });
    }

    // ── Character form & table ───────────────────────────────
    setupCharacterForm() {
        document.getElementById('characterForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const data = {
                name: document.getElementById('characterName').value,
                title: document.getElementById('characterTitle').value,
                species: document.getElementById('characterSpecies').value,
                homeworldId: document.getElementById('characterHomeworld').value || null,
                description: document.getElementById('characterDescription').value,
                relationships: this._collectRelationships('relationshipsContainer')
            };
            const result = this.app.characters.add(data);
            if (result) {
                document.getElementById('characterForm').reset();
                this.refresh();
                this.showToast('Personnage ajouté !');
            }
        });

        document.getElementById('clearCharacterForm')?.addEventListener('click', () => {
            document.getElementById('characterForm')?.reset();
        });

        // Add relationship button (create form)
        document.getElementById('addRelationshipBtn')?.addEventListener('click', () => {
            this._addRelationshipRow('relationshipsContainer');
        });

        // Initialize first row
        setTimeout(() => {
            const firstRow = document.querySelector('#relationshipsContainer .form-row');
            if (firstRow) this._initRelationshipRow(firstRow);
        }, 100);
    }

    renderCharactersTable() {
        const tbody = document.getElementById('charactersTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        this.app.characters.getAll().forEach(c => {
            const loc = c.homeworldId ? this.app.locations.getById(c.homeworldId) : null;
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${this.app.data.escapeHtml(c.name)}</td>
                <td>${this.app.data.escapeHtml(c.title || '-')}</td>
                <td>${this.app.data.escapeHtml(c.species || '-')}</td>
                <td>${loc ? this.app.data.escapeHtml(loc.name) : '-'}</td>
                <td>
                    <div class="table-actions">
                        <button class="action-btn edit-btn" data-id="${c.id}"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" data-id="${c.id}"><i class="fas fa-trash"></i></button>
                    </div>
                </td>`;
            tbody.appendChild(row);
        });
    }

    // ── Location form & table ────────────────────────────────
    setupLocationForm() {
        document.getElementById('locationForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const relationships = [];
            document.querySelectorAll('#locationRelationshipsContainer .form-row').forEach(row => {
                const type = row.querySelector('.location-relationship-type')?.value;
                const target = row.querySelector('.location-relationship-target')?.value;
                if (type && target) relationships.push({ type, target });
            });

            const data = {
                name: document.getElementById('locationName').value,
                type: document.getElementById('locationType').value,
                climate: document.getElementById('locationClimate').value,
                terrain: document.getElementById('locationTerrain').value,
                description: document.getElementById('locationDescription').value,
                relationships
            };
            const result = this.app.locations.add(data);
            if (result) {
                document.getElementById('locationForm').reset();
                this.refresh();
                this.showToast('Lieu ajouté !');
            }
        });

        document.getElementById('clearLocationForm')?.addEventListener('click', () => {
            document.getElementById('locationForm')?.reset();
        });

        document.getElementById('addLocationRelationshipBtn')?.addEventListener('click', () => {
            this._addLocationRelRow('locationRelationshipsContainer');
        });
    }

    renderLocationsTable() {
        const tbody = document.getElementById('locationsTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        this.app.locations.getAll().forEach(l => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${this.app.data.escapeHtml(l.name)}</td>
                <td>${this.app.data.escapeHtml(l.type || '-')}</td>
                <td>${this.app.data.escapeHtml(l.climate || '-')}</td>
                <td>${this.app.data.escapeHtml(l.terrain || '-')}</td>
                <td>
                    <div class="table-actions">
                        <button class="action-btn edit-btn" data-id="${l.id}"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" data-id="${l.id}"><i class="fas fa-trash"></i></button>
                    </div>
                </td>`;
            tbody.appendChild(row);
        });
    }

    // ── Group form & table ───────────────────────────────────
    setupGroupForm() {
        document.getElementById('groupForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const data = {
                name: document.getElementById('groupName').value,
                type: document.getElementById('groupType').value,
                goals: document.getElementById('groupGoals').value,
                description: document.getElementById('groupDescription').value,
                members: Array.from(document.getElementById('groupMembers').selectedOptions).map(o => o.value)
            };
            const result = this.app.groups.add(data);
            if (result) {
                document.getElementById('groupForm').reset();
                this.refresh();
                this.showToast('Groupe ajouté !');
            }
        });

        document.getElementById('clearGroupForm')?.addEventListener('click', () => {
            document.getElementById('groupForm')?.reset();
            this._populateGroupMembers('groupMembers');
        });
    }

    renderGroupsTable() {
        const tbody = document.getElementById('groupsTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        this.app.groups.getAll().forEach(g => {
            const names = this.app.groups.getMemberNames(g);
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${this.app.data.escapeHtml(g.name)}</td>
                <td>${this.app.data.escapeHtml(g.type || '-')}</td>
                <td>${names.length > 0 ? names.map(n => this.app.data.escapeHtml(n)).join(', ') : '-'}</td>
                <td>${this.app.data.escapeHtml(g.goals || '-')}</td>
                <td>
                    <div class="table-actions">
                        <button class="action-btn edit-btn" data-id="${g.id}"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" data-id="${g.id}"><i class="fas fa-trash"></i></button>
                    </div>
                </td>`;
            tbody.appendChild(row);
        });
    }

    // ── Event form & table ───────────────────────────────────
    setupEventForm() {
        document.getElementById('eventForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const data = {
                title: document.getElementById('eventTitle').value,
                date: document.getElementById('eventDate').value,
                description: document.getElementById('eventDescription').value,
                impact: document.getElementById('eventImpact').value,
                participants: Array.from(document.getElementById('eventParticipants')?.selectedOptions || []).map(o => o.value),
                linkedLocations: Array.from(document.getElementById('eventLocations')?.selectedOptions || []).map(o => o.value),
            };
            const result = this.app.events.add(data);
            if (result) {
                document.getElementById('eventForm').reset();
                this.refresh();
                this.showToast('Événement ajouté !');
            }
        });

        document.getElementById('clearEventForm')?.addEventListener('click', () => {
            document.getElementById('eventForm')?.reset();
        });
    }

    renderEventsTable() {
        const tbody = document.getElementById('eventsTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        this.app.events.getSorted().forEach(evt => {
            const row = document.createElement('tr');
            const participantNames = (evt.participants || []).map(id => {
                const c = this.app.characters.getById(id);
                return c ? this.app.data.escapeHtml(c.name) : '';
            }).filter(Boolean).join(', ');

            row.innerHTML = `
                <td>${this.app.data.escapeHtml(evt.date || '-')}</td>
                <td>${this.app.data.escapeHtml(evt.title)}</td>
                <td>${this.app.data.escapeHtml(evt.impact || '-')}</td>
                <td>${participantNames || '-'}</td>
                <td>
                    <div class="table-actions">
                        <button class="action-btn edit-btn" data-id="${evt.id}"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" data-id="${evt.id}"><i class="fas fa-trash"></i></button>
                    </div>
                </td>`;
            tbody.appendChild(row);
        });
    }

    // ── Dashboard ────────────────────────────────────────────
    updateDashboard() {
        const u = this.app.data.universe;
        if (!u) return;

        document.getElementById('characterCount').textContent = u.characters.length;
        document.getElementById('locationCount').textContent = u.locations.length;
        document.getElementById('groupCount').textContent = u.groups.length;
        document.getElementById('eventCount').textContent = u.events.length;

        // Activity log
        const actDiv = document.getElementById('recentActivity');
        if (!actDiv) return;

        const log = (u.activityLog || []).slice().reverse().slice(0, 10);
        if (log.length === 0) {
            actDiv.innerHTML = '<p class="empty-state">Aucune activité récente.</p>';
            return;
        }

        actDiv.innerHTML = log.map(entry => {
            const icon = this._activityIcon(entry.entityType);
            const label = this._activityLabel(entry);
            return `<div class="activity-row">
                <div class="activity-info">
                    <i class="fas ${icon}"></i>
                    <span class="activity-message">${label}</span>
                </div>
                <button class="btn btn-sm undo-activity" data-id="${entry.id}" title="Annuler">
                    <i class="fas fa-undo"></i>
                </button>
            </div>`;
        }).join('');
    }

    _activityIcon(type) {
        const map = { character: 'fa-user', location: 'fa-map-marker-alt', group: 'fa-users', event: 'fa-calendar' };
        return map[type] || 'fa-circle';
    }

    _activityLabel(entry) {
        const typeLabels = { character: 'Personnage', location: 'Lieu', group: 'Groupe', event: 'Événement' };
        const actionLabels = { create: 'créé', update: 'modifié', delete: 'supprimé' };
        const name = entry.after?.name || entry.after?.title || entry.before?.name || entry.before?.title || '?';
        return `${typeLabels[entry.entityType] || 'Élément'} "${this.app.data.escapeHtml(name)}" ${actionLabels[entry.action] || entry.action}`;
    }

    // ── Undo ─────────────────────────────────────────────────
    setupActivityUndo() {
        document.getElementById('recentActivity')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.undo-activity');
            if (!btn) return;
            const activityId = btn.dataset.id;
            this._undoActivity(activityId);
        });
    }

    _undoActivity(activityId) {
        const u = this.app.data.universe;
        if (!u) return;
        const entry = u.activityLog.find(a => a.id === activityId);
        if (!entry) return;

        this.app.data.isUndoing = true;
        try {
            const collection = u[entry.entityType + 's']; // characters, locations, etc.
            if (!collection) return;

            if (entry.action === 'create') {
                const idx = collection.findIndex(e => e.id === entry.entityId);
                if (idx !== -1) collection.splice(idx, 1);
            } else if (entry.action === 'delete' && entry.before) {
                collection.push(this.app.data.clone(entry.before));
            } else if (entry.action === 'update' && entry.before) {
                const idx = collection.findIndex(e => e.id === entry.entityId);
                if (idx !== -1) collection[idx] = this.app.data.clone(entry.before);
            }

            // Remove the activity entry
            u.activityLog = u.activityLog.filter(a => a.id !== activityId);
            this.app.data.save();
            this.refresh();
            this.showToast('Action annulée.', 'success');
        } finally {
            this.app.data.isUndoing = false;
        }
    }

    // ── Visualization controls ───────────────────────────────
    setupVisualizationControls() {
        document.getElementById('updateVisualization')?.addEventListener('click', () => this.app.viz.update());
        document.getElementById('zoomInBtn')?.addEventListener('click', () => this.app.viz.zoomIn());
        document.getElementById('zoomOutBtn')?.addEventListener('click', () => this.app.viz.zoomOut());
        document.getElementById('resetZoomBtn')?.addEventListener('click', () => this.app.viz.resetZoom());
    }

    // ── Import / Export ──────────────────────────────────────
    setupImportExport() {
        document.getElementById('exportBtn')?.addEventListener('click', () => {
            if (this.app.data.exportUniverse()) {
                this.showToast('Univers exporté !');
            }
        });

        document.getElementById('importBtn')?.addEventListener('click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json';
            input.onchange = async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                    await this.app.data.importUniverse(file);
                    this.refresh();
                    this.showToast('Univers importé avec succès !');
                } catch (err) {
                    this.showToast(err, 'error');
                }
            };
            input.click();
        });
    }

    // ── Search ───────────────────────────────────────────────
    setupSearch() {
        const debounce = (fn, delay = 200) => {
            let t;
            return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
        };

        const bind = (searchId, tableId) => {
            document.getElementById(searchId)?.addEventListener('input', debounce((e) => {
                this._filterTable(tableId, e.target.value);
            }));
        };

        bind('characterSearch', 'charactersTableBody');
        bind('locationSearch', 'locationsTableBody');
        bind('groupSearch', 'groupsTableBody');
        bind('eventSearch', 'eventsTableBody');
    }

    _filterTable(tableId, term) {
        const tbody = document.getElementById(tableId);
        if (!tbody) return;
        tbody.querySelectorAll('tr').forEach(row => {
            row.style.display = row.textContent.toLowerCase().includes(term.toLowerCase()) ? '' : 'none';
        });
    }

    // ── Delegated table actions ──────────────────────────────
    setupDelegatedTableActions() {
        this._delegate('charactersTableBody',
            id => this._openEditCharacter(id),
            id => { if (confirm('Supprimer ce personnage ?')) { this.app.characters.delete(id); this.refresh(); this.showToast('Personnage supprimé.'); } });
        this._delegate('locationsTableBody',
            id => this._openEditLocation(id),
            id => { if (confirm('Supprimer ce lieu ?')) { this.app.locations.delete(id); this.refresh(); this.showToast('Lieu supprimé.'); } });
        this._delegate('groupsTableBody',
            id => this._openEditGroup(id),
            id => { if (confirm('Supprimer ce groupe ?')) { this.app.groups.delete(id); this.refresh(); this.showToast('Groupe supprimé.'); } });
        this._delegate('eventsTableBody',
            id => this._openEditEvent(id),
            id => { if (confirm('Supprimer cet événement ?')) { this.app.events.delete(id); this.refresh(); this.showToast('Événement supprimé.'); } });
    }

    _delegate(containerId, onEdit, onDelete) {
        document.getElementById(containerId)?.addEventListener('click', (e) => {
            const edit = e.target.closest('.edit-btn');
            const del = e.target.closest('.delete-btn');
            if (edit) onEdit(edit.dataset.id);
            else if (del) onDelete(del.dataset.id);
        });
    }

    // ── Modal handlers ───────────────────────────────────────
    setupModalHandlers() {
        // Character edit
        this._closeModalOn('closeEditCharacterModal', 'editCharacterModal');
        this._closeModalOn('cancelEditCharacter', 'editCharacterModal');
        document.getElementById('addEditRelationshipBtn')?.addEventListener('click', () => {
            this._addRelationshipRow('editRelationshipsContainer');
        });
        document.getElementById('saveEditCharacter')?.addEventListener('click', () => {
            const id = document.getElementById('editCharacterId').value;
            const data = {
                name: document.getElementById('editCharacterName').value,
                title: document.getElementById('editCharacterTitle').value,
                species: document.getElementById('editCharacterSpecies').value,
                homeworldId: document.getElementById('editCharacterHomeworld').value || null,
                description: document.getElementById('editCharacterDescription').value,
                relationships: this._collectRelationships('editRelationshipsContainer')
            };
            this.app.characters.update(id, data);
            document.getElementById('editCharacterModal').classList.remove('active');
            this.refresh();
            this.showToast('Personnage mis à jour !');
        });

        // Location edit
        this._closeModalOn('closeEditLocationModal', 'editLocationModal');
        this._closeModalOn('cancelEditLocation', 'editLocationModal');
        document.getElementById('addEditLocationRelationshipBtn')?.addEventListener('click', () => {
            this._addLocationRelRow('editLocationRelationshipsContainer');
        });
        document.getElementById('saveEditLocation')?.addEventListener('click', () => {
            const id = document.getElementById('editLocationId').value;
            const relationships = [];
            document.querySelectorAll('#editLocationRelationshipsContainer .form-row').forEach(row => {
                const type = row.querySelector('.location-relationship-type')?.value;
                const target = row.querySelector('.location-relationship-target')?.value;
                if (type && target) relationships.push({ type, target });
            });
            const data = {
                name: document.getElementById('editLocationName').value,
                type: document.getElementById('editLocationType').value,
                climate: document.getElementById('editLocationClimate').value,
                terrain: document.getElementById('editLocationTerrain').value,
                description: document.getElementById('editLocationDescription').value,
                relationships
            };
            this.app.locations.update(id, data);
            document.getElementById('editLocationModal').classList.remove('active');
            this.refresh();
            this.showToast('Lieu mis à jour !');
        });

        // Group edit
        this._closeModalOn('closeEditGroupModal', 'editGroupModal');
        this._closeModalOn('cancelEditGroup', 'editGroupModal');
        document.getElementById('saveEditGroup')?.addEventListener('click', () => {
            const id = document.getElementById('editGroupId').value;
            if (!id) return;
            const data = {
                name: document.getElementById('editGroupName').value,
                type: document.getElementById('editGroupType').value,
                goals: document.getElementById('editGroupGoals').value,
                description: document.getElementById('editGroupDescription').value,
                members: Array.from(document.getElementById('editGroupMembers').selectedOptions).map(o => o.value)
            };
            this.app.groups.update(id, data);
            document.getElementById('editGroupModal').classList.remove('active');
            this.refresh();
            this.showToast('Groupe mis à jour !');
        });

        // Event edit
        this._closeModalOn('closeEditEventModal', 'editEventModal');
        this._closeModalOn('cancelEditEvent', 'editEventModal');
        document.getElementById('saveEditEvent')?.addEventListener('click', () => {
            const id = document.getElementById('editEventId').value;
            if (!id) return;
            const data = {
                title: document.getElementById('editEventTitle').value,
                date: document.getElementById('editEventDate').value,
                description: document.getElementById('editEventDescription').value,
                impact: document.getElementById('editEventImpact').value,
                participants: Array.from(document.getElementById('editEventParticipants')?.selectedOptions || []).map(o => o.value),
                linkedLocations: Array.from(document.getElementById('editEventLocations')?.selectedOptions || []).map(o => o.value),
            };
            this.app.events.update(id, data);
            document.getElementById('editEventModal').classList.remove('active');
            this.refresh();
            this.showToast('Événement mis à jour !');
        });
    }

    _closeModalOn(btnId, modalId) {
        document.getElementById(btnId)?.addEventListener('click', () => {
            document.getElementById(modalId)?.classList.remove('active');
        });
    }

    // ── Open edit modals ─────────────────────────────────────
    _openEditCharacter(id) {
        const c = this.app.characters.getById(id);
        if (!c) return;

        document.getElementById('editCharacterId').value = c.id;
        document.getElementById('editCharacterName').value = c.name;
        document.getElementById('editCharacterTitle').value = c.title || '';
        document.getElementById('editCharacterSpecies').value = c.species || '';
        document.getElementById('editCharacterDescription').value = c.description || '';

        // Homeworld dropdown
        const hw = document.getElementById('editCharacterHomeworld');
        hw.innerHTML = '<option value="">Sélectionner un lieu</option>';
        this.app.locations.getAll().forEach(l => {
            const opt = document.createElement('option');
            opt.value = l.id;
            opt.textContent = l.name;
            if (l.id === c.homeworldId) opt.selected = true;
            hw.appendChild(opt);
        });

        // Relationships
        const container = document.getElementById('editRelationshipsContainer');
        container.innerHTML = '';
        const rels = c.relationships || [];
        if (rels.length === 0) {
            this._addRelationshipRow('editRelationshipsContainer');
        } else {
            rels.forEach(r => this._addRelationshipRow('editRelationshipsContainer', r));
        }

        // Populate datalist
        this._populateDatalist('relationshipTypeSuggestions', 'relationshipTypes');

        document.getElementById('editCharacterModal').classList.add('active');
    }

    _openEditLocation(id) {
        const l = this.app.locations.getById(id);
        if (!l) return;

        document.getElementById('editLocationId').value = l.id;
        document.getElementById('editLocationName').value = l.name;
        document.getElementById('editLocationType').value = l.type || '';
        document.getElementById('editLocationClimate').value = l.climate || '';
        document.getElementById('editLocationTerrain').value = l.terrain || '';
        document.getElementById('editLocationDescription').value = l.description || '';

        // Populate location type datalist
        this._populateDatalist('locationTypeSuggestions', 'locationTypes');

        const container = document.getElementById('editLocationRelationshipsContainer');
        container.innerHTML = '';
        const rels = l.relationships || [];
        if (rels.length === 0) {
            this._addLocationRelRow('editLocationRelationshipsContainer');
        } else {
            rels.forEach(r => this._addLocationRelRow('editLocationRelationshipsContainer', r));
        }

        document.getElementById('editLocationModal').classList.add('active');
    }

    _openEditGroup(id) {
        const g = this.app.groups.getById(id);
        if (!g) return;

        document.getElementById('editGroupId').value = g.id;
        document.getElementById('editGroupName').value = g.name;
        document.getElementById('editGroupType').value = g.type || '';
        document.getElementById('editGroupGoals').value = g.goals || '';
        document.getElementById('editGroupDescription').value = g.description || '';

        this._populateGroupMembers('editGroupMembers', new Set(g.members || []));

        document.getElementById('editGroupModal').classList.add('active');
    }

    _openEditEvent(id) {
        const evt = this.app.events.getById(id);
        if (!evt) return;

        document.getElementById('editEventId').value = evt.id;
        document.getElementById('editEventTitle').value = evt.title;
        document.getElementById('editEventDate').value = evt.date || '';
        document.getElementById('editEventDescription').value = evt.description || '';
        document.getElementById('editEventImpact').value = evt.impact || '';

        // Participants
        this._populateMultiSelect('editEventParticipants', this.app.characters.getAll(), new Set(evt.participants || []));
        this._populateMultiSelect('editEventLocations', this.app.locations.getAll(), new Set(evt.linkedLocations || []));

        document.getElementById('editEventModal').classList.add('active');
    }

    // ── Relationship row helpers (FIXED: container-specific) ─
    _collectRelationships(containerId) {
        const relationships = [];
        document.querySelectorAll(`#${containerId} .form-row`).forEach(row => {
            const type = row.querySelector('.relationship-type')?.value;
            const target = row.querySelector('.relationship-target')?.value;
            const targetType = row.querySelector('.relationship-target-type')?.value || 'character';
            if (type && target) {
                relationships.push({ type, target, targetType: targetType === 'group' ? 'group' : 'character' });
            }
        });
        return relationships;
    }

    _addRelationshipRow(containerId, rel = {}) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const row = document.createElement('div');
        row.className = 'form-row relationship-row';

        // Get relationship type suggestions
        const types = this.app.data.getCustomTypes('relationshipTypes');
        const datalistOptions = types.map(t => `<option value="${t.charAt(0).toUpperCase() + t.slice(1)}">`).join('');

        row.innerHTML = `
            <div class="form-group">
                <input type="text" class="form-control relationship-type" list="relTypeDL_${containerId}" placeholder="Type de relation" value="${rel.type || ''}">
                <datalist id="relTypeDL_${containerId}">${datalistOptions}</datalist>
            </div>
            <div class="form-group">
                <select class="form-control relationship-target-type">
                    <option value="character" ${(!rel.targetType || rel.targetType === 'character') ? 'selected' : ''}>Personnage</option>
                    <option value="group" ${rel.targetType === 'group' || rel.type === 'member_of' ? 'selected' : ''}>Groupe</option>
                </select>
            </div>
            <div class="form-group">
                <select class="form-control relationship-target">
                    <option value="">Sélectionner</option>
                </select>
            </div>
            <div class="form-group">
                <button type="button" class="btn btn-danger remove-relationship"><i class="fas fa-minus"></i></button>
            </div>`;

        container.appendChild(row);
        this._initRelationshipRow(row, rel);
    }

    _initRelationshipRow(row, rel = {}) {
        const targetTypeSelect = row.querySelector('.relationship-target-type');
        const targetSelect = row.querySelector('.relationship-target');
        const typeInput = row.querySelector('.relationship-type');

        const refreshTargets = () => {
            const tt = targetTypeSelect.value;
            const current = targetSelect.value;
            targetSelect.innerHTML = '<option value="">Sélectionner</option>';

            if (tt === 'group') {
                this.app.groups.getAll().forEach(g => {
                    const opt = document.createElement('option');
                    opt.value = g.id; opt.textContent = g.name;
                    if (g.id === current) opt.selected = true;
                    targetSelect.appendChild(opt);
                });
            } else {
                this.app.characters.getAll().forEach(c => {
                    const opt = document.createElement('option');
                    opt.value = c.id; opt.textContent = c.name;
                    if (c.id === current) opt.selected = true;
                    targetSelect.appendChild(opt);
                });
            }
        };

        refreshTargets();
        if (rel.target) targetSelect.value = rel.target;

        targetTypeSelect.addEventListener('change', refreshTargets);
        if (typeInput) {
            typeInput.addEventListener('change', () => {
                if (typeInput.value.toLowerCase() === 'member_of') {
                    targetTypeSelect.value = 'group';
                    refreshTargets();
                }
            });
        }

        row.querySelector('.remove-relationship')?.addEventListener('click', () => row.remove());
    }

    _addLocationRelRow(containerId, rel = {}) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const types = this.app.data.getCustomTypes('locationRelationshipTypes');
        const datalistOpts = types.map(t => `<option value="${t.charAt(0).toUpperCase() + t.slice(1)}">`).join('');

        const row = document.createElement('div');
        row.className = 'form-row';
        row.innerHTML = `
            <div class="form-group">
                <input type="text" class="form-control location-relationship-type" list="locRelDL_${containerId}" placeholder="Type de relation" value="${rel.type || ''}">
                <datalist id="locRelDL_${containerId}">${datalistOpts}</datalist>
            </div>
            <div class="form-group">
                <select class="form-control location-relationship-target">
                    <option value="">Sélectionner un lieu</option>
                </select>
            </div>
            <div class="form-group">
                <button type="button" class="btn btn-danger remove-location-relationship"><i class="fas fa-minus"></i></button>
            </div>`;

        const targetSelect = row.querySelector('.location-relationship-target');
        this.app.locations.getAll().forEach(l => {
            const opt = document.createElement('option');
            opt.value = l.id; opt.textContent = l.name;
            if (rel.target === l.id) opt.selected = true;
            targetSelect.appendChild(opt);
        });

        row.querySelector('.remove-location-relationship')?.addEventListener('click', () => row.remove());
        container.appendChild(row);
    }

    // ── Dropdown refresh ─────────────────────────────────────
    refreshDropdowns() {
        // Homeworld selects
        ['characterHomeworld', 'editCharacterHomeworld'].forEach(id => {
            const sel = document.getElementById(id);
            if (!sel) return;
            const curr = sel.value;
            sel.innerHTML = '<option value="">Sélectionner un lieu</option>';
            this.app.locations.getAll().forEach(l => {
                const opt = document.createElement('option');
                opt.value = l.id; opt.textContent = l.name;
                if (l.id === curr) opt.selected = true;
                sel.appendChild(opt);
            });
        });

        // Group members
        this._populateGroupMembers('groupMembers');

        // Location relationship targets
        document.querySelectorAll('.location-relationship-target').forEach(sel => {
            const curr = sel.value;
            sel.innerHTML = '<option value="">Sélectionner un lieu</option>';
            this.app.locations.getAll().forEach(l => {
                const opt = document.createElement('option');
                opt.value = l.id; opt.textContent = l.name;
                if (l.id === curr) opt.selected = true;
                sel.appendChild(opt);
            });
        });

        // Datalists
        this._populateDatalist('locationTypeSuggestions', 'locationTypes');
        this._populateDatalist('relationshipTypeSuggestions', 'relationshipTypes');
        this._populateDatalist('locationRelTypeSuggestions', 'locationRelationshipTypes');

        // Event participant/location selects
        this._populateMultiSelect('eventParticipants', this.app.characters.getAll());
        this._populateMultiSelect('eventLocations', this.app.locations.getAll());
    }

    _populateGroupMembers(selectId, selection) {
        const sel = document.getElementById(selectId);
        if (!sel) return;
        const existing = selection || new Set(Array.from(sel.selectedOptions).map(o => o.value));
        sel.innerHTML = '';
        this.app.characters.getAll().forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id; opt.textContent = c.name;
            if (existing.has(c.id)) opt.selected = true;
            sel.appendChild(opt);
        });
    }

    _populateMultiSelect(selectId, items, selection) {
        const sel = document.getElementById(selectId);
        if (!sel) return;
        const existing = selection || new Set(Array.from(sel.selectedOptions || []).map(o => o.value));
        sel.innerHTML = '';
        items.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.textContent = item.name || item.title || item.id;
            if (existing.has(item.id)) opt.selected = true;
            sel.appendChild(opt);
        });
    }

    // ── Toast ────────────────────────────────────────────────
    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        const msgEl = document.getElementById('toastMessage');
        if (!toast || !msgEl) return;

        const icon = toast.querySelector('i');
        if (icon) {
            icon.className = type === 'success' ? 'fas fa-check-circle' :
                type === 'error' ? 'fas fa-exclamation-circle' : 'fas fa-info-circle';
        }

        msgEl.textContent = message;
        toast.className = `toast ${type} show`;
        setTimeout(() => toast.classList.remove('show'), 3000);
    }
}
