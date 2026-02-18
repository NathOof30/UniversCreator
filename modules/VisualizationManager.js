// ── VisualizationManager ─────────────────────────────────────
// D3.js force-directed graph with distinct shapes, legend, link labels, arrows.

export class VisualizationManager {
    constructor(dataManager) {
        this.data = dataManager;
        this._svg = null;
        this._zoom = null;
        this._currentScale = 1;
        this._simulation = null;
    }

    initialize() {
        // placeholder — visualization is created on demand
    }

    update() {
        const u = this.data.universe;
        if (!u) return;

        const vizType = document.getElementById('vizType')?.value || 'all';
        const graphEl = document.getElementById('graph');
        if (!graphEl) return;

        // Clear
        graphEl.innerHTML = '';
        document.getElementById('vizLegend')?.remove();

        const { nodes, links } = this._buildGraphData(u, vizType);
        if (nodes.length === 0) {
            graphEl.innerHTML = '<p style="color:var(--text-secondary);text-align:center;padding:40px;">No data to visualize. Add some entities first.</p>';
            return;
        }
        this._createVisualization(graphEl, nodes, links);
        this._createLegend(graphEl.parentElement, nodes);
    }

    // ── Build nodes & links ──────────────────────────────────
    _buildGraphData(universe, vizType) {
        let nodes = [];
        let links = [];
        const nodeSet = new Set();

        const addNode = (node) => {
            if (!nodeSet.has(node.id)) {
                nodeSet.add(node.id);
                nodes.push(node);
            }
        };

        const includeChars = vizType === 'characters' || vizType === 'all' || vizType === 'groups';
        const includeCharRels = vizType === 'characters' || vizType === 'all';

        if (includeChars) {
            universe.characters.forEach(c => {
                addNode({ id: c.id, name: c.name, type: 'character' });
            });
        }

        if (includeCharRels) {
            universe.characters.forEach(character => {
                (character.relationships || []).forEach(rel => {
                    if (rel.type === 'member_of' || rel.targetType === 'group') {
                        const group = universe.groups.find(g => g.id === rel.target);
                        if (group) {
                            addNode({ id: group.id, name: group.name, type: 'group' });
                            links.push({ source: character.id, target: group.id, type: 'member_of' });
                        }
                    } else if (universe.characters.find(c => c.id === rel.target)) {
                        links.push({ source: character.id, target: rel.target, type: rel.type });
                    }
                });
            });
        }

        if (vizType === 'locations' || vizType === 'all') {
            universe.locations.forEach(l => {
                addNode({ id: l.id, name: l.name, type: 'location' });
            });

            // Homeworld links
            if (vizType === 'all') {
                universe.characters.forEach(c => {
                    if (c.homeworldId && universe.locations.find(l => l.id === c.homeworldId)) {
                        addNode({ id: c.id, name: c.name, type: 'character' });
                        links.push({ source: c.id, target: c.homeworldId, type: 'homeworld' });
                    }
                });
            }

            universe.locations.forEach(l => {
                (l.relationships || []).forEach(rel => {
                    if (universe.locations.find(loc => loc.id === rel.target)) {
                        links.push({ source: l.id, target: rel.target, type: rel.type });
                    }
                });
            });
        }

        if (vizType === 'groups' || vizType === 'all') {
            universe.groups.forEach(group => {
                addNode({ id: group.id, name: group.name, type: 'group' });
                (group.members || []).forEach(mid => {
                    const c = universe.characters.find(ch => ch.id === mid);
                    if (c) {
                        addNode({ id: mid, name: c.name, type: 'character' });
                        links.push({ source: group.id, target: mid, type: 'member' });
                    }
                });
            });
        }

        // Filter orphan links
        const validIds = new Set(nodes.map(n => n.id));
        links = links.filter(l => {
            const s = typeof l.source === 'object' ? l.source.id : l.source;
            const t = typeof l.target === 'object' ? l.target.id : l.target;
            return validIds.has(s) && validIds.has(t);
        });

        // Deduplicate links
        const linkSet = new Set();
        links = links.filter(l => {
            const s = typeof l.source === 'object' ? l.source.id : l.source;
            const t = typeof l.target === 'object' ? l.target.id : l.target;
            const key = [s, t, l.type].sort().join('|');
            if (linkSet.has(key)) return false;
            linkSet.add(key);
            return true;
        });

        return { nodes, links };
    }

    // ── Color scheme ─────────────────────────────────────────
    _nodeColor(type) {
        const colors = {
            'character': '#3b82f6',
            'location': '#10b981',
            'group': '#8b5cf6',
        };
        return colors[type] || '#6b7280';
    }

    _linkColor(type) {
        const colors = {
            'ally': '#10b981',
            'enemy': '#ef4444',
            'family': '#8b5cf6',
            'mentor': '#3b82f6',
            'student': '#f59e0b',
            'rival': '#f97316',
            'lover': '#ec4899',
            'homeworld': '#fbbf24',
            'located_in': '#06b6d4',
            'part_of': '#14b8a6',
            'near': '#a78bfa',
            'connected_to': '#6366f1',
            'member_of': '#f97316',
            'member': '#a78bfa',
        };
        return colors[type] || '#6b7280';
    }

    _linkLabel(type) {
        const labels = {
            'ally': 'Allié',
            'enemy': 'Ennemi',
            'family': 'Famille',
            'mentor': 'Mentor',
            'student': 'Élève',
            'rival': 'Rival',
            'lover': 'Amour',
            'homeworld': 'Lieu',
            'located_in': 'Situé dans',
            'part_of': 'Partie de',
            'near': 'Proche de',
            'connected_to': 'Connecté à',
            'member_of': 'Membre de',
            'member': 'Membre',
        };
        return labels[type] || type;
    }

    // ── Node shapes ──────────────────────────────────────────
    _drawNode(selection) {
        selection.each(function (d) {
            const g = d3.select(this);
            const r = d.type === 'group' ? 22 : 18;

            if (d.type === 'character') {
                // Circle
                g.append('circle')
                    .attr('r', r)
                    .attr('fill', '#3b82f6')
                    .attr('stroke', '#1e3a5f')
                    .attr('stroke-width', 2)
                    .style('filter', 'drop-shadow(0 2px 4px rgba(59,130,246,0.4))');
                // Icon
                g.append('text')
                    .text('\uf007')
                    .attr('font-family', 'Font Awesome 6 Free')
                    .attr('font-weight', 900)
                    .attr('font-size', '12px')
                    .attr('fill', '#fff')
                    .attr('text-anchor', 'middle')
                    .attr('dominant-baseline', 'central');
            } else if (d.type === 'location') {
                // Rounded rectangle
                g.append('rect')
                    .attr('x', -r)
                    .attr('y', -r)
                    .attr('width', r * 2)
                    .attr('height', r * 2)
                    .attr('rx', 6)
                    .attr('fill', '#10b981')
                    .attr('stroke', '#065f46')
                    .attr('stroke-width', 2)
                    .style('filter', 'drop-shadow(0 2px 4px rgba(16,185,129,0.4))');
                g.append('text')
                    .text('\uf3c5')
                    .attr('font-family', 'Font Awesome 6 Free')
                    .attr('font-weight', 900)
                    .attr('font-size', '12px')
                    .attr('fill', '#fff')
                    .attr('text-anchor', 'middle')
                    .attr('dominant-baseline', 'central');
            } else if (d.type === 'group') {
                // Hexagon
                const hex = this._hexPoints || (function () {
                    const points = [];
                    for (let i = 0; i < 6; i++) {
                        const angle = (Math.PI / 3) * i - Math.PI / 6;
                        points.push([r * Math.cos(angle), r * Math.sin(angle)]);
                    }
                    return points.map(p => p.join(',')).join(' ');
                })();
                g.append('polygon')
                    .attr('points', hex)
                    .attr('fill', '#8b5cf6')
                    .attr('stroke', '#4c1d95')
                    .attr('stroke-width', 2)
                    .style('filter', 'drop-shadow(0 2px 4px rgba(139,92,246,0.4))');
                g.append('text')
                    .text('\uf0c0')
                    .attr('font-family', 'Font Awesome 6 Free')
                    .attr('font-weight', 900)
                    .attr('font-size', '12px')
                    .attr('fill', '#fff')
                    .attr('text-anchor', 'middle')
                    .attr('dominant-baseline', 'central');
            }
        });
    }

    // ── Main D3 visualization ────────────────────────────────
    _createVisualization(container, nodes, links) {
        const width = container.clientWidth || 800;
        const height = container.clientHeight || 600;

        const svg = d3.select(container)
            .append('svg')
            .attr('width', width)
            .attr('height', height)
            .style('background', 'transparent');

        this._svg = svg;

        const g = svg.append('g');

        // Zoom
        const zoomBehavior = d3.zoom()
            .scaleExtent([0.1, 8])
            .on('zoom', (event) => {
                g.attr('transform', event.transform);
                this._currentScale = event.transform.k;
            });
        svg.call(zoomBehavior);
        this._zoom = zoomBehavior;

        // Arrow markers
        const markerTypes = [...new Set(links.map(l => l.type))];
        svg.append('defs').selectAll('marker')
            .data(markerTypes)
            .enter().append('marker')
            .attr('id', d => `arrow-${d}`)
            .attr('viewBox', '0 -5 10 10')
            .attr('refX', 28)
            .attr('refY', 0)
            .attr('markerWidth', 6)
            .attr('markerHeight', 6)
            .attr('orient', 'auto')
            .append('path')
            .attr('d', 'M0,-5L10,0L0,5')
            .attr('fill', d => this._linkColor(d));

        // Force simulation — stabilized
        const simulation = d3.forceSimulation(nodes)
            .force('link', d3.forceLink(links).id(d => d.id).distance(140))
            .force('charge', d3.forceManyBody().strength(-400).distanceMax(500))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collision', d3.forceCollide().radius(40))
            .force('x', d3.forceX(width / 2).strength(0.05))
            .force('y', d3.forceY(height / 2).strength(0.05))
            .alphaDecay(0.03)
            .velocityDecay(0.4);

        this._simulation = simulation;

        // Links
        const link = g.append('g')
            .selectAll('line')
            .data(links)
            .enter().append('line')
            .attr('stroke', d => this._linkColor(d.type))
            .attr('stroke-width', 2)
            .attr('stroke-opacity', 0.7)
            .attr('marker-end', d => `url(#arrow-${d.type})`);

        // Link labels
        const linkLabel = g.append('g')
            .selectAll('text')
            .data(links)
            .enter().append('text')
            .text(d => this._linkLabel(d.type))
            .attr('font-size', '9px')
            .attr('fill', '#94a3b8')
            .attr('text-anchor', 'middle')
            .attr('dy', -4)
            .style('pointer-events', 'none')
            .style('opacity', 0.8);

        // Nodes
        const self = this;
        const node = g.append('g')
            .selectAll('.node')
            .data(nodes)
            .enter().append('g')
            .attr('class', 'node')
            .style('cursor', 'grab')
            .call(d3.drag()
                .on('start', (event, d) => {
                    if (!event.active) simulation.alphaTarget(0.2).restart();
                    d.fx = d.x; d.fy = d.y;
                })
                .on('drag', (event, d) => {
                    d.fx = event.x; d.fy = event.y;
                })
                .on('end', (event, d) => {
                    if (!event.active) simulation.alphaTarget(0);
                    d.fx = null; d.fy = null;
                }));

        // Draw shapes
        node.each(function (d) {
            const el = d3.select(this);
            const r = d.type === 'group' ? 22 : 18;

            if (d.type === 'character') {
                el.append('circle')
                    .attr('r', r)
                    .attr('fill', '#3b82f6')
                    .attr('stroke', '#1e3a5f')
                    .attr('stroke-width', 2)
                    .style('filter', 'drop-shadow(0 2px 4px rgba(59,130,246,0.3))');
                el.append('text')
                    .text('\uf007')
                    .attr('font-family', '"Font Awesome 6 Free"')
                    .attr('font-weight', 900)
                    .attr('font-size', '11px')
                    .attr('fill', '#fff')
                    .attr('text-anchor', 'middle')
                    .attr('dominant-baseline', 'central');
            } else if (d.type === 'location') {
                el.append('rect')
                    .attr('x', -r).attr('y', -r)
                    .attr('width', r * 2).attr('height', r * 2)
                    .attr('rx', 6)
                    .attr('fill', '#10b981')
                    .attr('stroke', '#065f46')
                    .attr('stroke-width', 2)
                    .style('filter', 'drop-shadow(0 2px 4px rgba(16,185,129,0.3))');
                el.append('text')
                    .text('\uf3c5')
                    .attr('font-family', '"Font Awesome 6 Free"')
                    .attr('font-weight', 900)
                    .attr('font-size', '11px')
                    .attr('fill', '#fff')
                    .attr('text-anchor', 'middle')
                    .attr('dominant-baseline', 'central');
            } else if (d.type === 'group') {
                const pts = [];
                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI / 3) * i - Math.PI / 6;
                    pts.push(`${r * Math.cos(angle)},${r * Math.sin(angle)}`);
                }
                el.append('polygon')
                    .attr('points', pts.join(' '))
                    .attr('fill', '#8b5cf6')
                    .attr('stroke', '#4c1d95')
                    .attr('stroke-width', 2)
                    .style('filter', 'drop-shadow(0 2px 4px rgba(139,92,246,0.3))');
                el.append('text')
                    .text('\uf0c0')
                    .attr('font-family', '"Font Awesome 6 Free"')
                    .attr('font-weight', 900)
                    .attr('font-size', '11px')
                    .attr('fill', '#fff')
                    .attr('text-anchor', 'middle')
                    .attr('dominant-baseline', 'central');
            }
        });

        // Name labels
        node.append('text')
            .text(d => d.name)
            .attr('y', d => (d.type === 'group' ? 34 : 30))
            .attr('text-anchor', 'middle')
            .attr('fill', '#e2e8f0')
            .attr('font-size', '11px')
            .attr('font-weight', '500')
            .style('pointer-events', 'none')
            .style('text-shadow', '0 1px 3px rgba(0,0,0,0.8)');

        // Hover tooltip
        node.append('title')
            .text(d => `${d.name} (${d.type})`);

        // Hover effects
        node.on('mouseover', function () {
            d3.select(this).select('circle, rect, polygon')
                .transition().duration(150)
                .attr('stroke-width', 3);
        }).on('mouseout', function () {
            d3.select(this).select('circle, rect, polygon')
                .transition().duration(150)
                .attr('stroke-width', 2);
        });

        // Tick
        simulation.on('tick', () => {
            // Constrain to bounds
            nodes.forEach(d => {
                d.x = Math.max(30, Math.min(width - 30, d.x));
                d.y = Math.max(30, Math.min(height - 30, d.y));
            });

            link
                .attr('x1', d => d.source.x)
                .attr('y1', d => d.source.y)
                .attr('x2', d => d.target.x)
                .attr('y2', d => d.target.y);

            linkLabel
                .attr('x', d => (d.source.x + d.target.x) / 2)
                .attr('y', d => (d.source.y + d.target.y) / 2);

            node.attr('transform', d => `translate(${d.x},${d.y})`);
        });

        // Auto-fit after stabilization
        simulation.on('end', () => {
            this._fitToView(svg, g, zoomBehavior, nodes, width, height);
        });
    }

    _fitToView(svg, g, zoomBehavior, nodes, width, height) {
        if (nodes.length === 0) return;
        const xs = nodes.map(n => n.x);
        const ys = nodes.map(n => n.y);
        const minX = Math.min(...xs) - 50;
        const maxX = Math.max(...xs) + 50;
        const minY = Math.min(...ys) - 50;
        const maxY = Math.max(...ys) + 50;
        const dw = maxX - minX;
        const dh = maxY - minY;
        const scale = Math.min(width / dw, height / dh, 1.5) * 0.9;
        const tx = width / 2 - (minX + dw / 2) * scale;
        const ty = height / 2 - (minY + dh / 2) * scale;
        svg.transition().duration(500).call(
            zoomBehavior.transform,
            d3.zoomIdentity.translate(tx, ty).scale(scale)
        );
    }

    // ── Legend ────────────────────────────────────────────────
    _createLegend(parent, nodes) {
        const types = [...new Set(nodes.map(n => n.type))];
        if (types.length === 0) return;

        const legend = document.createElement('div');
        legend.id = 'vizLegend';
        legend.className = 'viz-legend';

        const items = [
            { type: 'character', label: 'Personnage', color: '#3b82f6', shape: '●' },
            { type: 'location', label: 'Lieu', color: '#10b981', shape: '■' },
            { type: 'group', label: 'Groupe', color: '#8b5cf6', shape: '⬡' },
        ].filter(item => types.includes(item.type));

        items.forEach(item => {
            const el = document.createElement('span');
            el.className = 'viz-legend-item';
            el.innerHTML = `<span style="color:${item.color};font-size:16px;margin-right:4px;">${item.shape}</span>${item.label}`;
            legend.appendChild(el);
        });

        parent.appendChild(legend);
    }

    // ── Zoom controls ────────────────────────────────────────
    zoomIn() {
        if (!this._zoom || !this._svg) return;
        const s = (this._currentScale || 1) * 1.3;
        this._svg.transition().duration(300).call(this._zoom.scaleTo, s);
    }

    zoomOut() {
        if (!this._zoom || !this._svg) return;
        const s = (this._currentScale || 1) / 1.3;
        this._svg.transition().duration(300).call(this._zoom.scaleTo, s);
    }

    resetZoom() {
        if (!this._zoom || !this._svg) return;
        this._svg.transition().duration(300).call(this._zoom.transform, d3.zoomIdentity);
    }
}
