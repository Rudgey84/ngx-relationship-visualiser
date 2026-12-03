import { Injectable } from '@angular/core';
import * as d3 from 'd3';
import { Subject, ReplaySubject } from 'rxjs';
import * as i0 from "@angular/core";
import * as i1 from "../../db/graphDatabase";
function endpointId(endpoint) {
    return typeof endpoint === 'string' ? endpoint : endpoint.id;
}
function linkKey(link) {
    return `${endpointId(link.source)}_${endpointId(link.target)}_${link.labelIndex ?? ''}`;
}
function edgeKey(link) {
    return `${endpointId(link.source)}_${endpointId(link.target)}`;
}
export class VisualiserGraphService {
    dexieService;
    constructor(dexieService) {
        this.dexieService = dexieService;
    }
    links = [];
    nodes = [];
    gBrush = null;
    brushMode = false;
    brushing = false;
    shiftKey = false;
    extent = null;
    zoom = false;
    zoomToFit = false;
    resetSearch = false;
    /** RxJS subject to listen for updates of the selection */
    selectedNodesArray = new Subject();
    dblClickNodePayload = new Subject();
    dblClickLinkPayload = new Subject();
    selectedLinkArray = new Subject();
    saveGraphData = new ReplaySubject(1);
    update(data, element, zoom, zoomToFit) {
        const svg = d3.select(element);
        this.zoom = zoom;
        this.zoomToFit = zoomToFit;
        return this._update(d3, svg, data);
    }
    ticked(link, node, edgepaths) {
        link.each(function (d, i, n) {
            if (typeof d.source === 'string' ||
                typeof d.target === 'string' ||
                d.source.x === undefined ||
                d.source.y === undefined ||
                d.target.x === undefined ||
                d.target.y === undefined) {
                return;
            }
            // Total difference in x and y from source to target
            const diffX = d.target.x - d.source.x;
            const diffY = d.target.y - d.source.y;
            // Length of path from center of source node to center of target node
            const pathLength = Math.sqrt(diffX * diffX + diffY * diffY);
            // x and y distances from center to outside edge of target node
            const offsetX = (diffX * 40) / pathLength;
            const offsetY = (diffY * 40) / pathLength;
            d3.select(n[i])
                .attr('x1', d.source.x + offsetX)
                .attr('y1', d.source.y + offsetY)
                .attr('x2', d.target.x - offsetX)
                .attr('y2', d.target.y - offsetY);
        });
        node.attr('transform', function (d) {
            return `translate(${d.x ?? 0}, ${(d.y ?? 0) + 50})`;
        });
        // Sets a boundry for the nodes
        // node.attr('cx', function (d) {
        //   return (d.x = Math.max(40, Math.min(900 - 15, d.x)));
        // });
        // node.attr('cy', function (d) {
        //   return (d.y = Math.max(50, Math.min(600 - 40, d.y)));
        // });
        edgepaths.attr('d', function (d) {
            if (typeof d.source === 'string' ||
                typeof d.target === 'string' ||
                d.source.x === undefined ||
                d.source.y === undefined ||
                d.target.x === undefined ||
                d.target.y === undefined) {
                return '';
            }
            return `M ${d.source.x} ${d.source.y} L ${d.target.x} ${d.target.y}`;
        });
        edgepaths.attr('transform', function (d) {
            if (typeof d.source === 'string' ||
                typeof d.target === 'string' ||
                d.source.x === undefined ||
                d.target.x === undefined) {
                return null;
            }
            if (d.target.x < d.source.x) {
                const bbox = this.getBBox();
                const rx = bbox.x + bbox.width / 2;
                const ry = bbox.y + bbox.height / 2;
                return `rotate(180 ${rx} ${ry})`;
            }
            else {
                return 'rotate(0)';
            }
        });
    }
    initDefinitions(svg) {
        const defs = svg.append('defs');
        function createMarker(id, refX, path) {
            defs
                .append('marker')
                .attr('id', id)
                .attr('viewBox', '-0 -5 10 10')
                .attr('refX', refX)
                .attr('refY', 0)
                .attr('orient', 'auto')
                .attr('markerWidth', 8)
                .attr('markerHeight', 8)
                .attr('xoverflow', 'visible')
                .append('svg:path')
                .attr('d', path)
                .attr('fill', '#b4b4b4')
                .style('stroke', 'none');
        }
        createMarker('arrowheadSource', 0, 'M 0,-5 L 10 ,0 L 0,5');
        createMarker('arrowheadTarget', 2, 'M 10 -5 L 0 0 L 10 5');
        return svg;
    }
    forceSimulation(_d3, { width, height }) {
        const linkForce = _d3
            .forceLink()
            .id((d) => d.id)
            .distance(500)
            .strength(1);
        const simulation = _d3
            .forceSimulation()
            .velocityDecay(0.1)
            .force('link', linkForce)
            .force('charge', _d3.forceManyBody().strength(0.1))
            .force('center', _d3.forceCenter(width / 2, height / 2))
            .force('collision', _d3.forceCollide().radius(15));
        return { simulation, linkForce };
    }
    compareAndMarkNodesNew(nodes, old_nodes) {
        // Create a map of ids to node objects for the old_nodes array
        const oldMap = new Map(old_nodes.map((node) => [node.id, node]));
        // Check each node in the nodes array to see if it's new or not
        nodes.forEach((node) => {
            if (!oldMap.has(node.id)) {
                // Node is new, mark it with the newItem property
                node.newItem = true;
                // Remove the dagre coordinates from new nodes so we can set a random one in view
                node.fx = null;
                node.fy = null;
            }
        });
        return nodes;
    }
    removeNewItem(nodes) {
        for (const node of nodes) {
            if (Object.prototype.hasOwnProperty.call(node, 'newItem')) {
                delete node.newItem;
            }
        }
        return nodes;
    }
    randomiseNodePositions(nodeData, width, height) {
        let minDistance = 100;
        const availableSpace = width * height;
        let adjustedRequiredSpace = nodeData.length * minDistance * minDistance;
        if (adjustedRequiredSpace > availableSpace) {
            while (adjustedRequiredSpace > availableSpace && minDistance > 0) {
                minDistance -= 10;
                adjustedRequiredSpace = nodeData.length * minDistance * minDistance;
            }
            if (adjustedRequiredSpace > availableSpace) {
                throw new Error('Not enough space to accommodate all nodes without a fixed position.');
            }
        }
        nodeData.forEach((node) => {
            if (node.fx === null && node.fy === null) {
                let currentMinDistance = minDistance;
                let canPlaceNode = false;
                while (!canPlaceNode && currentMinDistance > 0) {
                    node.fx = crypto.getRandomValues(new Uint32Array(1))[0] % width;
                    node.fy = crypto.getRandomValues(new Uint32Array(1))[0] % height;
                    canPlaceNode = !nodeData.some((otherNode) => {
                        if (otherNode.fx === null ||
                            otherNode.fx === undefined ||
                            otherNode.fy === null ||
                            otherNode.fy === undefined ||
                            node.fx === null ||
                            node.fy === null ||
                            otherNode === node) {
                            return false;
                        }
                        const dx = otherNode.fx - node.fx;
                        const dy = otherNode.fy - node.fy;
                        return Math.sqrt(dx * dx + dy * dy) < currentMinDistance;
                    });
                    if (!canPlaceNode) {
                        currentMinDistance--;
                    }
                }
                if (!canPlaceNode) {
                    throw new Error('Not enough space to accommodate all nodes without a fixed position.');
                }
            }
        });
        return nodeData;
    }
    async _update(_d3, svg, data) {
        const isShiftKeyPressed = () => this.shiftKey;
        const { nodes, links } = data;
        this.nodes = nodes || [];
        this.links = links || [];
        // Disable the reset btn
        const resetBtn = document.getElementById('reset_graph');
        const saveBtn = document.getElementById('save_graph');
        if (resetBtn && saveBtn) {
            resetBtn.setAttribute('disabled', 'true');
            saveBtn.setAttribute('disabled', 'true');
        }
        // Width/Height of canvas
        const svgElement = svg.node();
        if (!svgElement) {
            throw new Error('The graph SVG element is unavailable.');
        }
        const parentElement = svgElement.parentElement;
        if (!parentElement) {
            throw new Error('The graph SVG element has no parent element.');
        }
        const parentWidth = parentElement.clientWidth;
        const parentHeight = parentElement.clientHeight;
        // Check to see if nodes are in Dexie
        const oldData = await this.dexieService.getGraphData('nodes');
        const oldNodes = oldData ? oldData.nodes : [];
        if (Array.isArray(oldNodes)) {
            // Compare and set property for new nodes
            this.nodes = this.compareAndMarkNodesNew(nodes, oldNodes);
            // Remove old nodes from Dexie
            await this.dexieService.deleteGraphData('nodes');
            // Add new nodes to Dexie
            await this.dexieService.saveGraphData({ dataId: 'nodes', nodes: data.nodes, links: data.links });
        }
        else {
            // Add first set of nodes to Dexie
            await this.dexieService.saveGraphData({ dataId: 'nodes', nodes: data.nodes, links: data.links });
        }
        // If nodes don't have a fx/fy coordinate we generate a random one - dagre nodes without links and new nodes added to canvas have null coordinates by design
        this.nodes = this.randomiseNodePositions(this.nodes, parentWidth, parentHeight);
        // Getting parents lineStyle and adding it to child objects
        const relationshipsArray = this.links.map(({ lineStyle, targetArrow, sourceArrow, relationships }) => (relationships ?? []).map((r) => ({
            parentLineStyle: lineStyle,
            parentSourceArrow: sourceArrow,
            parentTargetArrow: targetArrow,
            ...r,
        })));
        // Adding dy value based on link number and position in parent
        relationshipsArray.map((linkRelationship) => {
            linkRelationship.map((linkObject, i) => {
                // dy increments of 15px
                linkObject['dy'] = 20 + i * 15;
            });
        });
        // IE11 does not like .flat
        this.links = relationshipsArray.reduce((acc, val) => acc.concat(val), []);
        d3.select('svg').append('g');
        // Zoom Start
        const zoomContainer = _d3.select('svg g');
        let currentZoom = d3.zoomTransform(svgElement);
        const updateZoomLevel = () => {
            const currentScale = currentZoom.k;
            const maxScale = zoom.scaleExtent()[1];
            const zoomPercentage = ((currentScale - 0.5) / (maxScale - 0.5)) * 200;
            const zoomLevelDisplay = document.getElementById('zoom_level');
            const zoomLevelText = `Zoom: ${zoomPercentage.toFixed(0)}%`;
            const zoomInBtn = document.getElementById('zoom_in');
            const zoomOutBtn = document.getElementById('zoom_out');
            const zoomResetBtn = document.getElementById('zoom_reset');
            // It might not exist depending on the this.zoom boolean
            if (zoomResetBtn) {
                zoomResetBtn.setAttribute('disabled', 'true');
            }
            // Check if the zoom level has changed before updating the display / allows for panning without showing the zoom percentage
            if (zoomLevelDisplay && zoomLevelDisplay.innerHTML !== zoomLevelText) {
                zoomLevelDisplay.innerHTML = zoomLevelText;
                zoomLevelDisplay.style.opacity = '1';
                setTimeout(() => {
                    if (zoomLevelDisplay) {
                        zoomLevelDisplay.style.opacity = '0';
                    }
                }, 2000);
            }
            // Disable the zoomInBtn if the zoom level is at 200%
            if (zoomInBtn) {
                if (zoomPercentage === 200) {
                    zoomInBtn.setAttribute('disabled', 'true');
                }
                else {
                    zoomInBtn.removeAttribute('disabled');
                }
            }
            // Disable the zoomOutBtn if the zoom level is at 0%
            if (zoomOutBtn) {
                if (zoomPercentage === 0) {
                    zoomOutBtn.setAttribute('disabled', 'true');
                }
                else {
                    zoomOutBtn.removeAttribute('disabled');
                }
            }
            // Disable the zoomResetBtn if the zoom level is at 100%
            if (zoomResetBtn) {
                if (zoomPercentage === 100) {
                    zoomResetBtn.setAttribute('disabled', 'true');
                }
                else {
                    zoomResetBtn.removeAttribute('disabled');
                }
            }
        };
        let zoomedInit = false;
        const zoomed = () => {
            const transform = d3.event.transform;
            zoomContainer.attr('transform', `translate(${transform.x}, ${transform.y}) scale(${transform.k})`);
            currentZoom = transform;
            zoomedInit = true;
            updateZoomLevel();
        };
        const zoom = d3
            .zoom()
            .scaleExtent([0.5, 1.5])
            .on('start', function () {
            d3.select(this).style('cursor', 'grabbing');
        })
            .on('end', function () {
            d3.select(this).style('cursor', 'grab');
        });
        if (this.zoom) {
            zoom.on('zoom', zoomed);
        }
        svg
            .call(zoom)
            .style('cursor', 'grab')
            .on('dblclick.zoom', null);
        if (!this.zoom) {
            svg.on('wheel.zoom', null);
        }
        zoom.filter(() => !d3.event.shiftKey);
        // Zoom button controls
        d3.select('#zoom_in').on('click', function () {
            zoom.scaleBy(svg.transition().duration(750), 1.2);
            updateZoomLevel();
        });
        d3.select('#zoom_out').on('click', function () {
            zoom.scaleBy(svg.transition().duration(750), 0.8);
            updateZoomLevel();
        });
        d3.select('#zoom_reset').on('click', function () {
            zoom.scaleTo(svg.transition().duration(750), 1);
            updateZoomLevel();
        });
        // Zoom to fit function and Button
        const handleZoomToFit = () => {
            const zoomContainerElement = zoomContainer.node();
            if (!zoomContainerElement) {
                return;
            }
            const nodeBBox = zoomContainerElement.getBBox();
            // Calculate scale and translate values to fit all nodes
            const padding = 30;
            const scaleX = (parentWidth - padding * 2) / nodeBBox.width;
            const scaleY = (parentHeight - padding * 2) / nodeBBox.height;
            const scale = Math.min(scaleX, scaleY, 1.0); // Restrict scale to a maximum of 1.0
            const translateX = -nodeBBox.x * scale + (parentWidth - nodeBBox.width * scale) / 2;
            const translateY = -nodeBBox.y * scale + (parentHeight - nodeBBox.height * scale) / 2;
            // Get the bounding box of all nodes
            const allNodes = zoomContainer.selectAll('.node-wrapper');
            const allNodesBBox = allNodes.nodes().reduce((acc, node) => {
                const nodeBBox = node.getBBox();
                acc.x = Math.min(acc.x, nodeBBox.x);
                acc.y = Math.min(acc.y, nodeBBox.y);
                acc.width = Math.max(acc.width, nodeBBox.x + nodeBBox.width);
                acc.height = Math.max(acc.height, nodeBBox.y + nodeBBox.height);
                return acc;
            }, { x: Infinity, y: Infinity, width: -Infinity, height: -Infinity });
            // Check if all nodes are within the viewable container
            if (allNodesBBox.x * scale >= 0 &&
                allNodesBBox.y * scale >= 0 &&
                allNodesBBox.width * scale <= parentWidth &&
                allNodesBBox.height * scale <= parentHeight) {
                // All nodes are within the viewable container, no need to apply zoom transform
                return;
            }
            // Manually reset the zoom transform
            zoomContainer
                .transition()
                .duration(750)
                .attr('transform', 'translate(0, 0) scale(1)');
            // Apply zoom transform to zoomContainer
            zoomContainer
                .transition()
                .duration(750)
                .attr('transform', `translate(${translateX}, ${translateY}) scale(${scale})`);
            // Update the currentZoom variable with the new transform
            // zoomedInit - created because if zoomToFit is called before anything else it screws up the base transform - e.g. showCurrentMatch
            if (zoomedInit) {
                currentZoom = d3.zoomIdentity.translate(translateX, translateY).scale(scale);
            }
            updateZoomLevel();
        };
        d3.select('#zoom_to_fit').on('click', handleZoomToFit);
        // Check if zoom level is at 0% or 100% before allowing mousewheel zoom - this stabilises the canvas when the limit is reached
        svg.on('wheel', () => {
            const currentScale = currentZoom.k;
            const maxScale = zoom.scaleExtent()[1];
            const minScale = zoom.scaleExtent()[0];
            if (currentScale === maxScale || currentScale === minScale) {
                d3.event.preventDefault();
            }
        });
        // Zoom End
        // Selection buttons
        const selectAllNodes = document.getElementById('select_all');
        const handleSelectAllNodes = () => {
            const totalSize = nodeEnter.size();
            const nonSelectedNodes = d3.selectAll('.node-wrapper:not(.selected)');
            const count = nonSelectedNodes.size();
            const notSelectedSize = totalSize - count;
            if (notSelectedSize !== totalSize) {
                if (selectAllNodes) {
                    selectAllNodes.innerHTML = '<i class="bi bi-grid"></i>';
                    selectAllNodes.style.opacity = '0.65';
                }
                _d3.selectAll('.node-wrapper').classed('selected', function (p) {
                    p.previouslySelected = p.selected;
                    return (p.selected = true);
                });
                d3.selectAll('.nodeText')
                    .style('fill', (d) => (d.selected ? 'blue' : '#999'))
                    .style('font-weight', (d) => (d.selected ? 700 : 400));
            }
            else {
                if (selectAllNodes) {
                    selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
                    selectAllNodes.style.opacity = '1';
                }
                _d3.selectAll('.node-wrapper').classed('selected', false);
                _d3.selectAll('.node-wrapper').classed('selected', function (p) {
                    return (p.selected = p.previouslySelected = false);
                });
                _d3
                    .selectAll('.nodeText')
                    .style('font-weight', 400)
                    .style('fill', '#212529');
            }
            // reset link style
            _d3
                .selectAll('.edgelabel')
                .style('font-weight', 400)
                .style('fill', '#212529');
        };
        d3.select('#select_all').on('click', handleSelectAllNodes);
        const handleToggleSelection = () => {
            const totalSize = nodeEnter.size();
            const selectedNodes = d3.selectAll('.node-wrapper.selected');
            const nonSelectedNodes = d3.selectAll('.node-wrapper:not(.selected)');
            const selectedCount = selectedNodes.size();
            const nonSelectedCount = nonSelectedNodes.size();
            if (selectedCount > 0) {
                // Deselect selected nodes and select non-selected nodes
                selectedNodes.classed('selected', function (p) {
                    p.previouslySelected = p.selected;
                    return (p.selected = false);
                });
                nonSelectedNodes.classed('selected', function (p) {
                    p.previouslySelected = p.selected;
                    return (p.selected = true);
                });
                // If there are only two nodes selected we need to update the subject selectedNodesArray so we can create a new link with the correct nodes attached.
                const selectedSize = svg.selectAll('.selected').size();
                if (selectedSize <= 2) {
                    // get data from node
                    const localselectedNodesArray = _d3.selectAll('.selected').data();
                    const filterId = localselectedNodesArray.filter((x) => x);
                    this.selectedNodesArray.next(filterId);
                }
                // Update styles of node elements
                _d3
                    .selectAll('.nodeText')
                    .style('fill', (d) => (d.selected ? 'blue' : '#212529'))
                    .style('font-weight', (d) => (d.selected ? 700 : 400));
            }
            else if (nonSelectedCount > 0) {
                // Select all nodes if none are selected
                _d3.selectAll('.node-wrapper').classed('selected', function (p) {
                    p.previouslySelected = p.selected;
                    return (p.selected = true);
                });
                // Update styles of node elements
                _d3
                    .selectAll('.nodeText')
                    .style('font-weight', 700)
                    .style('fill', 'blue');
            }
            // Update the state of another button based on the current selection
            const updatedSelectedCount = selectedCount > 0 ? totalSize - selectedCount : totalSize;
            if (updatedSelectedCount === totalSize) {
                // Update the state of another button if all nodes are selected
                if (selectAllNodes) {
                    selectAllNodes.innerHTML = '<i class="bi bi-grid"></i>';
                    selectAllNodes.style.opacity = '0.65';
                }
            }
            else {
                // Update the state of another button if not all nodes are selected
                if (selectAllNodes) {
                    selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
                    selectAllNodes.style.opacity = '1';
                }
            }
            // reset link style
            _d3
                .selectAll('.edgelabel')
                .style('font-weight', 400)
                .style('fill', '#212529');
        };
        d3.select('#toggle_selection').on('click', handleToggleSelection);
        // search
        const searchBtn = document.getElementById('searchButton');
        // Check to see if exists - control bool
        if (searchBtn) {
            const searchInputElement = document.getElementById('searchInput');
            const clearButtonElement = document.getElementById('clearButton');
            const prevButton = document.getElementById('prevButton');
            const nextButton = document.getElementById('nextButton');
            if (!(searchInputElement instanceof HTMLInputElement) ||
                !(clearButtonElement instanceof HTMLButtonElement) ||
                !(prevButton instanceof HTMLButtonElement) ||
                !(nextButton instanceof HTMLButtonElement)) {
                throw new Error('Search controls are unavailable.');
            }
            const searchInput = searchInputElement;
            const clearButton = clearButtonElement;
            const handleSearch = (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    performSearch();
                }
            };
            let matchingNodes = [];
            let currentMatchIndex = -1;
            const showCurrentMatch = () => {
                // Remove any previously added background circle
                d3.selectAll('circle.highlight-background').remove();
                const matchingNode = matchingNodes[currentMatchIndex];
                // Highlight the matching node
                const nodeWrapper = d3.selectAll('.node-wrapper').filter(function () {
                    return d3.select(this).attr('id') === matchingNode.id;
                });
                // Add a new background circle to the entire <g> node
                const nodeWrapperElement = nodeWrapper.node();
                if (!nodeWrapperElement) {
                    return;
                }
                const bbox = nodeWrapperElement.getBBox();
                const centerX = bbox.x + bbox.width / 2;
                const centerY = bbox.y + bbox.height / 2;
                const radius = Math.max(bbox.width + 30, bbox.height) / 2;
                const backgroundCircle = nodeWrapper
                    .insert('circle', ':first-child')
                    .attr('class', 'highlight-background')
                    .attr('fill', 'yellow')
                    .attr('opacity', '0.3')
                    .attr('cx', centerX)
                    .attr('cy', centerY);
                // Animate the background circle
                backgroundCircle
                    .transition()
                    .duration(1000)
                    .attr('r', radius)
                    .transition()
                    .duration(1000)
                    .attr('r', radius / 4)
                    .attr('opacity', '0.5')
                    .transition()
                    .duration(1000)
                    .attr('r', radius)
                    .attr('opacity', '0.3');
                // Zoom to the matching node
                const zoomTransform = d3.zoomTransform(svgElement);
                const { k } = zoomTransform;
                const { fx, fy } = matchingNode;
                if (fx === null || fy === null) {
                    return;
                }
                const newZoomTransform = d3.zoomIdentity
                    .translate(-fx * k + parentWidth / 2, -fy * k + parentHeight / 2)
                    .scale(k);
                svg
                    .transition()
                    .duration(750)
                    .call(zoom.transform, newZoomTransform);
                // Disable/Enable navigation buttons
                if (prevButton) {
                    prevButton.disabled = currentMatchIndex === 0;
                }
                if (nextButton) {
                    nextButton.disabled = currentMatchIndex === matchingNodes.length - 1;
                }
            };
            const performSearch = () => {
                // Remove any previously added background circle
                d3.selectAll('circle.highlight-background').remove();
                const searchTerm = searchInput.value.toLowerCase().trim();
                if (searchTerm.length >= 3) {
                    // Perform the search
                    matchingNodes = this.nodes.filter((node) => {
                        const label = node.label.map((item) => item.toLowerCase());
                        return (label.some((labelItem) => labelItem.includes(searchTerm)) ||
                            node.label.some((obj) => Object.values(obj).some((value) => String(value).toLowerCase().includes(searchTerm))));
                    });
                    if (matchingNodes.length > 0) {
                        currentMatchIndex = 0;
                        showCurrentMatch();
                    }
                    else {
                        currentMatchIndex = -1;
                        showNoMatches();
                    }
                }
                else {
                    // Clear search
                    matchingNodes = [];
                    currentMatchIndex = -1;
                    showNoMatches();
                }
                updateClearButton();
            };
            const showNoMatches = () => {
                // Reset zoom level
                const newZoomTransform = d3.zoomIdentity.translate(0, 0).scale(1);
                svg
                    .transition()
                    .duration(750)
                    .call(zoom.transform, newZoomTransform);
                updateZoomLevel();
                // Disable navigation buttons
                if (prevButton) {
                    prevButton.disabled = true;
                }
                if (nextButton) {
                    nextButton.disabled = true;
                }
                // Show "no matches found" text with fade-in transition
                const noMatchesText = document.getElementById('noMatchesText');
                if (noMatchesText && searchInput.value !== '') {
                    noMatchesText.classList.add('show');
                    // Fade away after a few seconds
                    setTimeout(() => {
                        // Hide "no matches found" text with fade-out transition
                        noMatchesText.classList.remove('show');
                    }, 3000);
                }
            };
            const navigateNext = () => {
                if (currentMatchIndex < matchingNodes.length - 1) {
                    currentMatchIndex++;
                    showCurrentMatch();
                }
            };
            const navigatePrevious = () => {
                if (currentMatchIndex > 0) {
                    currentMatchIndex--;
                    showCurrentMatch();
                }
            };
            const clearSearchInput = () => {
                searchInput.value = '';
                searchInput.focus();
                updateClearButton();
                matchingNodes = [];
                currentMatchIndex = -1;
                // Remove any previously added background circle
                d3.selectAll('circle.highlight-background').remove();
                // Disable the nextButton & prevButton
                const nextButton = document.getElementById('nextButton');
                nextButton.disabled = true;
                const prevButton = document.getElementById('prevButton');
                prevButton.disabled = true;
            };
            const updateClearButton = () => {
                clearButton.disabled = searchInput.value.trim().length === 0;
            };
            // We reset the search when we reset the data
            if (this.resetSearch) {
                clearSearchInput();
                this.resetSearch = false;
            }
            searchInput.addEventListener('input', updateClearButton);
            searchBtn.addEventListener('click', performSearch);
            clearButton.addEventListener('click', clearSearchInput);
            searchInput.addEventListener('keydown', handleSearch);
            nextButton.addEventListener('click', navigateNext);
            prevButton.addEventListener('click', navigatePrevious);
        }
        // For arrows
        this.initDefinitions(svg);
        const { simulation, linkForce } = this.forceSimulation(_d3, {
            width: +svg.attr('width'),
            height: +svg.attr('height'),
        });
        // Brush Start
        const gBrushHolder = svg.append('g');
        const brush = d3
            .brush()
            .on('start', () => {
            this.brushing = true;
            nodeEnter.each((d) => {
                d.previouslySelected = Boolean(this.shiftKey && d.selected);
            });
            _d3
                .selectAll('.edgelabel')
                .style('font-weight', 400)
                .style('fill', '#212529');
            // Apply styling for the rect.selection
            d3.selectAll('rect.selection')
                .style('stroke', 'none')
                .style('fill', 'steelblue')
                .style('fill-opacity', 0.4);
        })
            .on('brush', () => {
            const selection = d3.event.selection;
            this.extent = selection;
            if (!d3.event.sourceEvent || !selection || !this.brushMode)
                return;
            if (!currentZoom)
                return;
            nodeEnter
                .classed('selected', (d) => {
                if (d.x === undefined || d.y === undefined) {
                    return false;
                }
                const isInSelection = selection[0][0] <= d.x * currentZoom.k + currentZoom.x &&
                    d.x * currentZoom.k + currentZoom.x < selection[1][0] &&
                    selection[0][1] <= d.y * currentZoom.k + currentZoom.y &&
                    d.y * currentZoom.k + currentZoom.y < selection[1][1];
                return (d.selected = Boolean(d.previouslySelected) !== isInSelection);
            })
                .select('.nodeText')
                .classed('selected', (d) => Boolean(d.selected))
                .style('fill', (d) => (d.selected ? 'blue' : '#999'))
                .style('font-weight', (d) => (d.selected ? 700 : 400));
            this.extent = d3.event.selection;
        })
            .on('end', () => {
            if (!d3.event.sourceEvent || !this.extent || !this.gBrush)
                return;
            this.gBrush.call(brush.move, null);
            if (!this.brushMode) {
                // the shift key has been release before we ended our brushing
                this.gBrush.remove();
                this.gBrush = null;
            }
            this.brushing = false;
            nodeEnter
                .select('.nodeText')
                .filter(function () {
                return !this.parentElement?.classList.contains('selected');
            })
                .style('fill', '#212529')
                .style('font-weight', 400);
            const totalSize = nodeEnter.size();
            const nonSelectedNodes = d3.selectAll('.node-wrapper:not(.selected)');
            const count = nonSelectedNodes.size();
            const notSelectedSize = totalSize - count;
            if (notSelectedSize === totalSize) {
                if (selectAllNodes) {
                    selectAllNodes.innerHTML = '<i class="bi bi-grid"></i>';
                    selectAllNodes.style.opacity = '0.65';
                }
            }
            else {
                if (selectAllNodes) {
                    selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
                    selectAllNodes.style.opacity = '1';
                }
            }
            // counts number of selected classes to not exceed 2
            const selectedSize = nodeEnter.selectAll('.selected').size();
            if (selectedSize <= 2) {
                // get data from node
                const localselectedNodesArray = nodeEnter
                    .selectAll('.selected')
                    .data();
                const filterId = localselectedNodesArray.filter((x) => x);
                this.selectedNodesArray.next(filterId);
                return filterId;
            }
            else {
                this.selectedNodesArray.next([]);
            }
        });
        const keyup = () => {
            this.shiftKey = false;
            this.brushMode = false;
            if (this.gBrush && !this.brushing) {
                // only remove the brush if we're not actively brushing
                // otherwise it'll be removed when the brushing ends
                this.gBrush.remove();
                this.gBrush = null;
            }
        };
        const keydown = () => {
            // Allows us to turn off default listeners for keyModifiers(shift)
            brush.filter(() => d3.event.shiftKey);
            brush.keyModifiers(false);
            // holding shift key
            if (d3.event.keyCode === 16) {
                this.shiftKey = true;
                if (!this.gBrush) {
                    this.brushMode = true;
                    const brushSelection = gBrushHolder.append('g').attr('class', 'brush');
                    this.gBrush = brushSelection;
                    brushSelection.call(brush);
                }
            }
        };
        d3.select('body').on('keydown', keydown).on('keyup', keyup);
        // Brush End
        const filteredLine = this.links.filter(({ source, target }, index, linksArray) => {
            // Filter out any objects that have matching source and target property values
            // To display only one line (parentLineStyle) - removes html bloat and a darkened line
            return (index ===
                linksArray.findIndex((obj) => obj.source === source && obj.target === target));
        });
        const link = zoomContainer
            .selectAll('line')
            .data(filteredLine, edgeKey);
        const linkEnter = link
            .join('line')
            .style('stroke', function (d) {
            if (d.parentLineStyle === 'Solid') {
                return '#777';
            }
            else {
                return '#b4b4b4';
            }
        })
            .style('stroke-opacity', '.6')
            .style('stroke-dasharray', function (d) {
            if (d.parentLineStyle === 'Dotted') {
                return '8,5';
            }
            return null;
        })
            .style('stroke-width', '2px')
            .attr('class', 'link')
            .attr('id', function (d) {
            const suffix = '_line';
            const source = d.source ? d.source : '';
            const target = d.target ? d.target : '';
            return `${source}_${target}${suffix}`;
        })
            .attr('marker-end', function (d) {
            if (d.parentSourceArrow === true) {
                return 'url(#arrowheadSource)';
            }
            return null;
        })
            .attr('marker-start', function (d) {
            if (d.parentTargetArrow === true) {
                return 'url(#arrowheadTarget)';
            }
            return null;
        });
        link
            .selectAll('title')
            .data((d) => [d])
            .join('title')
            .text((d) => Array.isArray(d.label) ? d.label.join(', ') : d.label ?? '');
        const edgepaths = zoomContainer
            .selectAll('path.edgepath')
            .data(this.links, linkKey);
        const edgepathsEnter = edgepaths
            .join('svg:path')
            .attr('class', 'edgepath')
            .attr('fill-opacity', 0)
            .attr('stroke-opacity', 0)
            .attr('id', (d) => `edgepath_${linkKey(d)}`);
        const edgelabels = zoomContainer
            .selectAll('text.edgelabel')
            .data(this.links, linkKey);
        const edgelabelsEnter = edgelabels
            .enter()
            .append('text')
            .attr('class', 'edgelabel');
        const edgelabelsMerged = edgelabelsEnter.merge(edgelabels)
            .attr('class', 'edgelabel')
            .attr('id', (d) => `${linkKey(d)}_text`)
            .style('text-anchor', 'middle')
            .attr('font-size', 14)
            .attr('dy', function (d) {
            return d.dy ?? 0;
        });
        svg.selectAll('.edgelabel').on('dblclick', () => {
            const dblClick = d3.select(_d3.event.currentTarget).data();
            this.dblClickLinkPayload.next(dblClick);
        });
        const textPaths = edgelabelsMerged
            .selectAll('textPath')
            .data((d) => [d])
            .join('textPath')
            .attr('xlink:href', (d) => `#edgepath_${linkKey(d)}`)
            .style('cursor', 'pointer')
            .attr('dominant-baseline', 'bottom')
            .attr('startOffset', '50%')
            .text((d) => Array.isArray(d.label) ? d.label.join(', ') : d.label ?? '');
        textPaths
            .selectAll('tspan.fa')
            .data((d) => d.linkIcon ? [d] : [])
            .join('tspan')
            .style('fill', '#856404')
            .style('font-weight', '700')
            .attr('class', 'fa')
            .text(' \uf0c1');
        // on normal label link click - highlight labels
        svg.selectAll('.edgelabel').on('click', () => {
            _d3.event.stopPropagation();
            nodeEnter.each(function (d) {
                d.selected = false;
                d.previouslySelected = false;
            });
            node.classed('selected', false);
            if (selectAllNodes) {
                selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
                selectAllNodes.style.opacity = '1';
            }
            _d3
                .selectAll('.nodeText')
                .style('fill', '#212529')
                .style('font-weight', 400);
            _d3
                .selectAll('.edgelabel')
                .style('font-weight', 400)
                .style('fill', '#212529');
            _d3.select(_d3.event.currentTarget).style('fill', 'blue').style('font-weight', 700);
            this.selectedNodesArray.next([]);
        });
        // on right label link click - hightlight labels and package data for context menu
        svg.selectAll('.edgelabel').on('contextmenu', () => {
            this.selectedNodesArray.next([]);
            _d3
                .selectAll('.nodeText')
                .style('fill', '#212529')
                .style('font-weight', 400);
            _d3
                .selectAll('.edgelabel')
                .style('font-weight', 400)
                .style('fill', '#212529');
            _d3.select(_d3.event.currentTarget).style('fill', 'blue').style('font-weight', 700);
            const localSelectedLinkArray = d3.select(_d3.event.currentTarget).data();
            this.selectedLinkArray.next(localSelectedLinkArray);
        });
        const node = zoomContainer.selectAll('g.node-wrapper').data(this.nodes, function (d) {
            return d.id;
        });
        zoomContainer.selectAll('g.node-wrapper').data(this.nodes).exit().remove();
        const nodeEnter = node
            .join('g')
            .call(_d3
            .drag()
            .on('start', function dragstarted(d) {
            // Enable the save & reset btn
            if (resetBtn && saveBtn) {
                resetBtn.removeAttribute('disabled');
                saveBtn.removeAttribute('disabled');
            }
            if (!_d3.event.active)
                simulation.alphaTarget(0.9).restart();
            if (!d.selected && !isShiftKeyPressed()) {
                // if this node isn't selected, then we have to unselect every other node
                nodeEnter.classed('selected', function (p) {
                    return (p.selected = p.previouslySelected = false);
                });
                // remove the selected styling on other nodes and labels when we drag a non-selected node
                _d3
                    .selectAll('.edgelabel')
                    .style('fill', '#212529')
                    .style('font-weight', 400);
                _d3
                    .selectAll('.nodeText')
                    .style('font-weight', 400)
                    .style('fill', '#212529');
            }
            _d3.select(this).classed('selected', function () {
                d.previouslySelected = d.selected;
                return (d.selected = true);
            });
            nodeEnter
                .filter(function (d) {
                return Boolean(d.selected);
            })
                .each(function (d) {
                d.fx = d.x ?? null;
                d.fy = d.y ?? null;
            });
        })
            .on('drag', function dragged() {
            nodeEnter
                .filter(function (d) {
                return Boolean(d.selected);
            })
                .each(function (d) {
                d.fx = (d.fx ?? d.x ?? 0) + _d3.event.dx;
                d.fy = (d.fy ?? d.y ?? 0) + _d3.event.dy;
            });
        })
            .on('end', (d) => {
            if (!_d3.event.active) {
                simulation.alphaTarget(0.3).restart();
            }
            d.fx = d.x ?? null;
            d.fy = d.y ?? null;
            // Subscribes to updated graph positions for save
            this.saveGraphData.next(data);
        }))
            .attr('class', 'node-wrapper')
            .attr('id', function (d) {
            return d.id;
        });
        svg.selectAll('.node-wrapper').on('dblclick', () => {
            const dblClick = d3.select(_d3.event.currentTarget).data();
            this.dblClickNodePayload.next(dblClick);
        });
        // node click and ctrl + click
        svg.selectAll('.node-wrapper').on('click', (d) => {
            // so we don't activate the canvas .click event
            _d3.event.stopPropagation();
            // setting the select attribute to the object on single select so we can drag them
            d.selected = true;
            if (selectAllNodes) {
                selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
                selectAllNodes.style.opacity = '1';
            }
            // If ctrl key is held on click
            if (_d3.event.ctrlKey) {
                // toggle the class on and off when ctrl click is active
                const clickedNode = d3.select(_d3.event.currentTarget);
                const isSelected = clickedNode.classed('selected');
                clickedNode.classed('selected', !isSelected);
                d.selected = !isSelected;
                d.previouslySelected = !isSelected;
                const totalSize = nodeEnter.size();
                const nonSelectedNodes = d3.selectAll('.node-wrapper:not(.selected)');
                const count = nonSelectedNodes.size();
                const notSelectedSize = totalSize - count;
                if (notSelectedSize === totalSize) {
                    if (selectAllNodes) {
                        selectAllNodes.innerHTML = '<i class="bi bi-grid"></i>';
                        selectAllNodes.style.opacity = '0.65';
                    }
                }
                // remove the single click styling on other nodes and labels
                _d3
                    .selectAll('.edgelabel')
                    .style('fill', '#212529')
                    .style('font-weight', 400);
                _d3
                    .selectAll('.nodeText')
                    .style('font-weight', 400)
                    .style('fill', '#212529');
                svg
                    .selectAll('.selected')
                    .selectAll('.nodeText')
                    .style('fill', 'blue')
                    .style('font-weight', 700);
                // counts number of selected classes to not exceed 2
                const selectedSize = svg.selectAll('.selected').size();
                if (selectedSize <= 2) {
                    // As we allow for single click without a ctrl+click to select two nodes, we have to apply d.selected to it
                    _d3
                        .selectAll('.selected')
                        .attr('selected', true)
                        .each(function (d) {
                        if (d) {
                            d.selected = true;
                        }
                    });
                    // get data from node
                    const localselectedNodesArray = _d3.selectAll('.selected').data();
                    const filterId = localselectedNodesArray.filter((x) => x);
                    this.selectedNodesArray.next(filterId);
                    return filterId;
                }
                return null;
            }
            else {
                svg.selectAll('.node-wrapper').classed('selected', false);
                d3.select(_d3.event.currentTarget).classed('selected', true);
                nodeEnter.each(function (d) {
                    d.selected = false;
                    d.previouslySelected = false;
                });
            }
            // remove style from selected node before the class is removed
            _d3
                .selectAll('.selected')
                .selectAll('.nodeText')
                .style('fill', '#212529');
            // Remove styles from all other nodes and labels on single left click
            _d3.selectAll('.edgelabel').style('fill', '#212529');
            _d3
                .selectAll('.nodeText')
                .style('fill', '#212529')
                .style('font-weight', 400);
            // Add style on single left click
            _d3
                .select(_d3.event.currentTarget)
                .select('.nodeText')
                .style('fill', 'blue')
                .style('font-weight', 700);
            this.selectedNodesArray.next([]);
            return null;
        });
        // Right click on a node highlights for context menu
        svg.selectAll('.node-wrapper').on('contextmenu', () => {
            const target = _d3.event.currentTarget;
            const selectedNodes = svg
                .selectAll('.node-wrapper.selected')
                .data();
            const targetIsSelected = selectedNodes.some((selectedNode) => selectedNode.id === target.id);
            if (selectedNodes.length === 2 && targetIsSelected) {
                this.selectedNodesArray.next(selectedNodes);
            }
            else {
                // Clear any previous selection before showing the single-node context menu.
                svg.selectAll('.node-wrapper.selected')
                    .classed('selected', false)
                    .each((selectedNode) => {
                    selectedNode.selected = false;
                    selectedNode.previouslySelected = false;
                });
                this.selectedNodesArray.next([]);
                _d3
                    .selectAll('.edgelabel')
                    .style('fill', '#212529')
                    .style('font-weight', 400);
                _d3
                    .selectAll('.nodeText')
                    .style('fill', '#212529')
                    .style('font-weight', 400);
                // Add style on single right click
                _d3
                    .select(_d3.event.currentTarget)
                    .select('.nodeText')
                    .style('fill', 'blue')
                    .style('font-weight', 700);
            }
        });
        //click on canvas to remove selected nodes
        svg.on('click', () => {
            nodeEnter.each(function (d) {
                d.selected = false;
                d.previouslySelected = false;
            });
            node.classed('selected', false);
            _d3
                .selectAll('.selected')
                .selectAll('.nodeText')
                .style('fill', '#212529')
                .style('font-weight', 400);
            _d3.selectAll('.selected').classed('selected', false);
            _d3
                .selectAll('.edgelabel')
                .style('fill', '#212529')
                .style('font-weight', 400);
            this.selectedNodesArray.next([]);
            if (selectAllNodes) {
                selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
                selectAllNodes.style.opacity = '1';
            }
        });
        nodeEnter
            .filter(function (d) {
            if (!d.imageUrl || d.imageUrl === '') {
                return false;
            }
            return true;
        })
            .append('image')
            .attr('xlink:href', function (d) {
            return d.imageUrl;
        })
            .attr('x', -15)
            .attr('y', -60)
            .attr('class', function (d) {
            const suffix = 'image';
            const id = d.id ? d.id : '';
            return `${id}_${suffix}`;
        })
            .attr('id', function (d) {
            const id = d.id ? d.id : '';
            return `${id}`;
        })
            .attr('width', 32)
            .attr('height', 32)
            .attr('class', 'image')
            .style('cursor', 'pointer');
        nodeEnter
            .filter(function (d) {
            if (!d.icon || d.icon === '') {
                return false;
            }
            return true;
        })
            .append('text')
            .text(function (d) {
            return d.icon;
        })
            .attr('x', -18)
            .attr('y', -30)
            .attr('class', function (d) {
            const suffix = 'icon';
            const id = d.id ? d.id : '';
            return `${id}_${suffix} fa`;
        })
            .attr('id', function (d) {
            const id = d.id ? d.id : '';
            return `${id}`;
        })
            .style('font-size', '35px')
            .style('cursor', 'pointer');
        const nodeText = nodeEnter
            .selectAll('text.nodeText')
            .data((d) => [d], (d) => d.id)
            .join('text')
            .attr('id', 'nodeText')
            .attr('class', 'nodeText')
            .style('text-anchor', 'middle')
            .style('cursor', 'pointer')
            .attr('dy', -3)
            .attr('y', -25)
            .attr('testhook', function (d) {
            const suffix = 'text';
            const id = d.id ? d.id : '';
            return `${id}_${suffix}`;
        });
        nodeText
            .selectAll('tspan.nodeTextTspan')
            .data((d) => d.label)
            .join('tspan')
            .attr('class', 'nodeTextTspan')
            .text((d) => d)
            .style('font-size', '14px')
            .attr('x', -10)
            .attr('dx', 10)
            .attr('dy', 15);
        nodeEnter
            .filter(function (d) {
            if (!d.additionalIcon) {
                return false;
            }
            return true;
        })
            .append('text')
            .attr('id', function (d) {
            const suffix = 'additionalIcon';
            const id = d.id ? d.id : '';
            return `${id}_${suffix}`;
        })
            .attr('width', 100)
            .attr('height', 25)
            .attr('x', 30)
            .attr('y', -50)
            .attr('class', 'fa')
            .style('fill', '#856404')
            .text(function (d) {
            return d.additionalIcon;
        });
        // transition effects for new pulsating nodes
        nodeEnter
            .filter(function (d) {
            if (!d.newItem) {
                return false;
            }
            return true;
        })
            .select('text')
            .transition()
            .duration(1000)
            .attr('fill', 'blue')
            .attr('font-weight', 700)
            .attr('fill-opacity', 1)
            .transition()
            .duration(1000)
            .attr('fill', 'blue')
            .attr('font-weight', 700)
            .attr('fill-opacity', 0.1)
            .transition()
            .duration(1000)
            .attr('fill', 'blue')
            .attr('font-weight', 700)
            .attr('fill-opacity', 1)
            .transition()
            .duration(1000)
            .attr('fill', 'blue')
            .attr('font-weight', 700)
            .attr('fill-opacity', 0.1)
            .transition()
            .duration(1000)
            .attr('fill', 'blue')
            .attr('font-weight', 700)
            .attr('fill-opacity', 1)
            .transition()
            .duration(1000)
            .attr('fill', '#212529')
            .attr('font-weight', 400)
            .attr('fill-opacity', 1);
        nodeEnter
            .filter(function (d) {
            if (!d.newItem) {
                return false;
            }
            return true;
        })
            .select('image')
            .transition()
            .duration(1000)
            .attr('width', 45)
            .attr('height', 45)
            .transition()
            .duration(1000)
            .attr('width', 32)
            .attr('height', 32)
            .transition()
            .duration(1000)
            .attr('width', 45)
            .attr('height', 45)
            .transition()
            .duration(1000)
            .attr('width', 32)
            .attr('height', 32)
            .transition()
            .duration(1000)
            .attr('width', 45)
            .attr('height', 45)
            .transition()
            .duration(1000)
            .attr('width', 32)
            .attr('height', 32);
        // Remove the newClass so they don't animate next time
        this.nodes = this.removeNewItem(this.nodes);
        nodeEnter
            .selectAll('title')
            .data((d) => [d])
            .join('title')
            .text((d) => d.label.join(', '));
        const maxTicks = 30;
        let tickCount = 0;
        let zoomToFitCalled = false;
        simulation.nodes(this.nodes).on('tick', () => {
            if (this.zoomToFit && tickCount >= maxTicks && !zoomToFitCalled) {
                simulation.stop();
                handleZoomToFit();
                zoomToFitCalled = true;
            }
            else {
                this.ticked(linkEnter, nodeEnter, edgepathsEnter);
                tickCount++;
            }
        });
        linkForce.links(this.links);
        this.saveGraphData.next(data);
    }
    resetGraph(initialData, element, zoom, zoomToFit) {
        // To reset the search when we reset the data
        this.resetSearch = true;
        // Reset the data to its initial state
        this.nodes = [];
        this.links = [];
        // Call the update method again to re-simulate the graph with the new data
        this.update(initialData, element, zoom, zoomToFit);
    }
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: VisualiserGraphService, deps: [{ token: i1.DexieService }], target: i0.ɵɵFactoryTarget.Injectable });
    static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: VisualiserGraphService, providedIn: 'root' });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: VisualiserGraphService, decorators: [{
            type: Injectable,
            args: [{
                    providedIn: 'root',
                }]
        }], ctorParameters: () => [{ type: i1.DexieService }] });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5zZXJ2aWNlLmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vcHJvamVjdHMvbmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLWxpYi9saWIvdmlzdWFsaXNlci9zZXJ2aWNlcy92aXN1YWxpc2VyLWdyYXBoLnNlcnZpY2UudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFVBQVUsRUFBRSxNQUFNLGVBQWUsQ0FBQztBQUMzQyxPQUFPLEtBQUssRUFBRSxNQUFNLElBQUksQ0FBQztBQUN6QixPQUFPLEVBQUUsT0FBTyxFQUFFLGFBQWEsRUFBRSxNQUFNLE1BQU0sQ0FBQzs7O0FBa0M5QyxTQUFTLFVBQVUsQ0FBQyxRQUFpQztJQUNuRCxPQUFPLE9BQU8sUUFBUSxLQUFLLFFBQVEsQ0FBQyxDQUFDLENBQUMsUUFBUSxDQUFDLENBQUMsQ0FBQyxRQUFRLENBQUMsRUFBRSxDQUFDO0FBQy9ELENBQUM7QUFFRCxTQUFTLE9BQU8sQ0FBQyxJQUFvQjtJQUNuQyxPQUFPLEdBQUcsVUFBVSxDQUFDLElBQUksQ0FBQyxNQUFNLENBQUMsSUFBSSxVQUFVLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxJQUFJLElBQUksQ0FBQyxVQUFVLElBQUksRUFBRSxFQUFFLENBQUM7QUFDMUYsQ0FBQztBQUVELFNBQVMsT0FBTyxDQUFDLElBQW9CO0lBQ25DLE9BQU8sR0FBRyxVQUFVLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxJQUFJLFVBQVUsQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDLEVBQUUsQ0FBQztBQUNqRSxDQUFDO0FBS0QsTUFBTSxPQUFPLHNCQUFzQjtJQUNiO0lBQXBCLFlBQW9CLFlBQTBCO1FBQTFCLGlCQUFZLEdBQVosWUFBWSxDQUFjO0lBQUksQ0FBQztJQUM1QyxLQUFLLEdBQXFCLEVBQUUsQ0FBQztJQUM3QixLQUFLLEdBQXFCLEVBQUUsQ0FBQztJQUM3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RSxTQUFTLEVBQUUsY0FBYyxDQUFDLENBQUM7Z0JBQ2xELFNBQVMsRUFBRSxDQUFDO1lBQ2QsQ0FBQztRQUNILENBQUMsQ0FBQyxDQUFDO1FBRUgsU0FBUyxDQUFDLEtBQUssQ0FBQyxJQUFJLENBQUMsS0FBSyxDQUFDLENBQUM7UUFDNUIsSUFBSSxDQUFDLGFBQWEsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUM7SUFDaEMsQ0FBQztJQUVNLFVBQVUsQ0FBQyxXQUFpQixFQUFFLE9BQXNCLEVBQUUsSUFBYSxFQUFFLFNBQWtCO1FBQzVGLDZDQUE2QztRQUM3QyxJQUFJLENBQUMsV0FBVyxHQUFHLElBQUksQ0FBQztRQUN4QixzQ0FBc0M7UUFDdEMsSUFBSSxDQUFDLEtBQUssR0FBRyxFQUFFLENBQUM7UUFDaEIsSUFBSSxDQUFDLEtBQUssR0FBRyxFQUFFLENBQUM7UUFDaEIsMEVBQTBFO1FBQzFFLElBQUksQ0FBQyxNQUFNLENBQUMsV0FBVyxFQUFFLE9BQU8sRUFBRSxJQUFJLEVBQUUsU0FBUyxDQUFDLENBQUM7SUFDckQsQ0FBQzt3R0EvZ0RVLHNCQUFzQjs0R0FBdEIsc0JBQXNCLGNBRnJCLE1BQU07OzRGQUVQLHNCQUFzQjtrQkFIbEMsVUFBVTttQkFBQztvQkFDVixVQUFVLEVBQUUsTUFBTTtpQkFDbkIiLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgeyBJbmplY3RhYmxlIH0gZnJvbSAnQGFuZ3VsYXIvY29yZSc7XG5pbXBvcnQgKiBhcyBkMyBmcm9tICdkMyc7XG5pbXBvcnQgeyBTdWJqZWN0LCBSZXBsYXlTdWJqZWN0IH0gZnJvbSAncnhqcyc7XG5pbXBvcnQgeyBEZXhpZVNlcnZpY2UgfSBmcm9tICcuLi8uLi9kYi9ncmFwaERhdGFiYXNlJztcbmltcG9ydCB7IERhdGEsIE5vZGUsIFJlbGF0aW9uc2hpcCB9IGZyb20gJy4uLy4uL21vZGVscy9kYXRhLmludGVyZmFjZSc7XG5cbmludGVyZmFjZSBTZWxlY3RhYmxlTm9kZSBleHRlbmRzIE5vZGUge1xuICB4PzogbnVtYmVyO1xuICB5PzogbnVtYmVyO1xuICBzZWxlY3RlZD86IGJvb2xlYW47XG4gIHByZXZpb3VzbHlTZWxlY3RlZD86IGJvb2xlYW47XG4gIG5ld0l0ZW0/OiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgVmlzdWFsaXNlckxpbmsge1xuICBzb3VyY2U6IHN0cmluZyB8IFNlbGVjdGFibGVOb2RlO1xuICB0YXJnZXQ6IHN0cmluZyB8IFNlbGVjdGFibGVOb2RlO1xuICBsYWJlbD86IHN0cmluZyB8IHN0cmluZ1tdO1xuICBsaW5rSWQ/OiBzdHJpbmc7XG4gIGlkPzogc3RyaW5nO1xuICBsaW5lU3R5bGU/OiBzdHJpbmc7XG4gIHNvdXJjZUFycm93PzogYm9vbGVhbjtcbiAgdGFyZ2V0QXJyb3c/OiBib29sZWFuO1xuICByZWxhdGlvbnNoaXBzPzogUmVsYXRpb25zaGlwW107XG4gIGxhYmVsSW5kZXg/OiBudW1iZXI7XG4gIHBhcmVudExpbmVTdHlsZT86IHN0cmluZztcbiAgcGFyZW50U291cmNlQXJyb3c/OiBib29sZWFuO1xuICBwYXJlbnRUYXJnZXRBcnJvdz86IGJvb2xlYW47XG4gIGxpbmtJY29uPzogYm9vbGVhbjtcbiAgZHk/OiBudW1iZXI7XG59XG5cbnR5cGUgTGluZVNlbGVjdGlvbiA9IGQzLlNlbGVjdGlvbjxTVkdMaW5lRWxlbWVudCwgVmlzdWFsaXNlckxpbmssIFNWR0dFbGVtZW50LCB1bmtub3duPjtcbnR5cGUgTm9kZVNlbGVjdGlvbiA9IGQzLlNlbGVjdGlvbjxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGUsIFNWR0dFbGVtZW50LCB1bmtub3duPjtcbnR5cGUgRWRnZVBhdGhTZWxlY3Rpb24gPSBkMy5TZWxlY3Rpb248U1ZHUGF0aEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rLCBTVkdHRWxlbWVudCwgdW5rbm93bj47XG5cbmZ1bmN0aW9uIGVuZHBvaW50SWQoZW5kcG9pbnQ6IHN0cmluZyB8IFNlbGVjdGFibGVOb2RlKTogc3RyaW5nIHtcbiAgcmV0dXJuIHR5cGVvZiBlbmRwb2ludCA9PT0gJ3N0cmluZycgPyBlbmRwb2ludCA6IGVuZHBvaW50LmlkO1xufVxuXG5mdW5jdGlvbiBsaW5rS2V5KGxpbms6IFZpc3VhbGlzZXJMaW5rKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAke2VuZHBvaW50SWQobGluay5zb3VyY2UpfV8ke2VuZHBvaW50SWQobGluay50YXJnZXQpfV8ke2xpbmsubGFiZWxJbmRleCA/PyAnJ31gO1xufVxuXG5mdW5jdGlvbiBlZGdlS2V5KGxpbms6IFZpc3VhbGlzZXJMaW5rKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAke2VuZHBvaW50SWQobGluay5zb3VyY2UpfV8ke2VuZHBvaW50SWQobGluay50YXJnZXQpfWA7XG59XG5cbkBJbmplY3RhYmxlKHtcbiAgcHJvdmlkZWRJbjogJ3Jvb3QnLFxufSlcbmV4cG9ydCBjbGFzcyBWaXN1YWxpc2VyR3JhcGhTZXJ2aWNlIHtcbiAgY29uc3RydWN0b3IocHJpdmF0ZSBkZXhpZVNlcnZpY2U6IERleGllU2VydmljZSkgeyB9XG4gIHB1YmxpYyBsaW5rczogVmlzdWFsaXNlckxpbmtbXSA9IFtdO1xuICBwdWJsaWMgbm9kZXM6IFNlbGVjdGFibGVOb2RlW10gPSBbXTtcbiAgcHVibGljIGdCcnVzaDogZDMuU2VsZWN0aW9uPFNWR0dFbGVtZW50LCB1bmtub3duLCBudWxsLCB1bmRlZmluZWQ+IHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyBicnVzaE1vZGUgPSBmYWxzZTtcbiAgcHVibGljIGJydXNoaW5nID0gZmFsc2U7XG4gIHB1YmxpYyBzaGlmdEtleSA9IGZhbHNlO1xuICBwdWJsaWMgZXh0ZW50OiBbW251bWJlciwgbnVtYmVyXSwgW251bWJlciwgbnVtYmVyXV0gfCBudWxsID0gbnVsbDtcbiAgcHVibGljIHpvb20gPSBmYWxzZTtcbiAgcHVibGljIHpvb21Ub0ZpdCA9IGZhbHNlO1xuICBwdWJsaWMgcmVzZXRTZWFyY2ggPSBmYWxzZTtcbiAgLyoqIFJ4SlMgc3ViamVjdCB0byBsaXN0ZW4gZm9yIHVwZGF0ZXMgb2YgdGhlIHNlbGVjdGlvbiAqL1xuICBwdWJsaWMgc2VsZWN0ZWROb2Rlc0FycmF5ID0gbmV3IFN1YmplY3Q8U2VsZWN0YWJsZU5vZGVbXT4oKTtcbiAgcHVibGljIGRibENsaWNrTm9kZVBheWxvYWQgPSBuZXcgU3ViamVjdDxTZWxlY3RhYmxlTm9kZVtdPigpO1xuICBwdWJsaWMgZGJsQ2xpY2tMaW5rUGF5bG9hZCA9IG5ldyBTdWJqZWN0PFZpc3VhbGlzZXJMaW5rW10+KCk7XG4gIHB1YmxpYyBzZWxlY3RlZExpbmtBcnJheSA9IG5ldyBTdWJqZWN0PFZpc3VhbGlzZXJMaW5rW10+KCk7XG4gIHB1YmxpYyBzYXZlR3JhcGhEYXRhID0gbmV3IFJlcGxheVN1YmplY3Q8RGF0YT4oMSk7XG5cbiAgcHVibGljIHVwZGF0ZShkYXRhOiBEYXRhLCBlbGVtZW50OiBTVkdTVkdFbGVtZW50LCB6b29tOiBib29sZWFuLCB6b29tVG9GaXQ6IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdmcgPSBkMy5zZWxlY3QoZWxlbWVudCk7XG4gICAgdGhpcy56b29tID0gem9vbTtcbiAgICB0aGlzLnpvb21Ub0ZpdCA9IHpvb21Ub0ZpdDtcbiAgICByZXR1cm4gdGhpcy5fdXBkYXRlKGQzLCBzdmcsIGRhdGEpO1xuICB9XG5cbiAgcHJpdmF0ZSB0aWNrZWQobGluazogTGluZVNlbGVjdGlvbiwgbm9kZTogTm9kZVNlbGVjdGlvbiwgZWRnZXBhdGhzOiBFZGdlUGF0aFNlbGVjdGlvbik6IHZvaWQge1xuICAgIGxpbmsuZWFjaChmdW5jdGlvbiAoZCwgaSwgbikge1xuICAgICAgaWYgKFxuICAgICAgICB0eXBlb2YgZC5zb3VyY2UgPT09ICdzdHJpbmcnIHx8XG4gICAgICAgIHR5cGVvZiBkLnRhcmdldCA9PT0gJ3N0cmluZycgfHxcbiAgICAgICAgZC5zb3VyY2UueCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgIGQuc291cmNlLnkgPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICBkLnRhcmdldC54ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueSA9PT0gdW5kZWZpbmVkXG4gICAgICApIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgLy8gVG90YWwgZGlmZmVyZW5jZSBpbiB4IGFuZCB5IGZyb20gc291cmNlIHRvIHRhcmdldFxuICAgICAgY29uc3QgZGlmZlggPSBkLnRhcmdldC54IC0gZC5zb3VyY2UueDtcbiAgICAgIGNvbnN0IGRpZmZZID0gZC50YXJnZXQueSAtIGQuc291cmNlLnk7XG5cbiAgICAgIC8vIExlbmd0aCBvZiBwYXRoIGZyb20gY2VudGVyIG9mIHNvdXJjZSBub2RlIHRvIGNlbnRlciBvZiB0YXJnZXQgbm9kZVxuICAgICAgY29uc3QgcGF0aExlbmd0aCA9IE1hdGguc3FydChkaWZmWCAqIGRpZmZYICsgZGlmZlkgKiBkaWZmWSk7XG5cbiAgICAgIC8vIHggYW5kIHkgZGlzdGFuY2VzIGZyb20gY2VudGVyIHRvIG91dHNpZGUgZWRnZSBvZiB0YXJnZXQgbm9kZVxuICAgICAgY29uc3Qgb2Zmc2V0WCA9IChkaWZmWCAqIDQwKSAvIHBhdGhMZW5ndGg7XG4gICAgICBjb25zdCBvZmZzZXRZID0gKGRpZmZZICogNDApIC8gcGF0aExlbmd0aDtcblxuICAgICAgZDMuc2VsZWN0KG5baV0pXG4gICAgICAgIC5hdHRyKCd4MScsIGQuc291cmNlLnggKyBvZmZzZXRYKVxuICAgICAgICAuYXR0cigneTEnLCBkLnNvdXJjZS55ICsgb2Zmc2V0WSlcbiAgICAgICAgLmF0dHIoJ3gyJywgZC50YXJnZXQueCAtIG9mZnNldFgpXG4gICAgICAgIC5hdHRyKCd5MicsIGQudGFyZ2V0LnkgLSBvZmZzZXRZKTtcbiAgICB9KTtcblxuICAgIG5vZGUuYXR0cigndHJhbnNmb3JtJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgIHJldHVybiBgdHJhbnNsYXRlKCR7ZC54ID8/IDB9LCAkeyhkLnkgPz8gMCkgKyA1MH0pYDtcbiAgICB9KTtcblxuICAgIC8vIFNldHMgYSBib3VuZHJ5IGZvciB0aGUgbm9kZXNcbiAgICAvLyBub2RlLmF0dHIoJ2N4JywgZnVuY3Rpb24gKGQpIHtcbiAgICAvLyAgIHJldHVybiAoZC54ID0gTWF0aC5tYXgoNDAsIE1hdGgubWluKDkwMCAtIDE1LCBkLngpKSk7XG4gICAgLy8gfSk7XG4gICAgLy8gbm9kZS5hdHRyKCdjeScsIGZ1bmN0aW9uIChkKSB7XG4gICAgLy8gICByZXR1cm4gKGQueSA9IE1hdGgubWF4KDUwLCBNYXRoLm1pbig2MDAgLSA0MCwgZC55KSkpO1xuICAgIC8vIH0pO1xuXG4gICAgZWRnZXBhdGhzLmF0dHIoJ2QnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgaWYgKFxuICAgICAgICB0eXBlb2YgZC5zb3VyY2UgPT09ICdzdHJpbmcnIHx8XG4gICAgICAgIHR5cGVvZiBkLnRhcmdldCA9PT0gJ3N0cmluZycgfHxcbiAgICAgICAgZC5zb3VyY2UueCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgIGQuc291cmNlLnkgPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICBkLnRhcmdldC54ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueSA9PT0gdW5kZWZpbmVkXG4gICAgICApIHtcbiAgICAgICAgcmV0dXJuICcnO1xuICAgICAgfVxuICAgICAgcmV0dXJuIGBNICR7ZC5zb3VyY2UueH0gJHtkLnNvdXJjZS55fSBMICR7ZC50YXJnZXQueH0gJHtkLnRhcmdldC55fWA7XG4gICAgfSk7XG5cbiAgICBlZGdlcGF0aHMuYXR0cigndHJhbnNmb3JtJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgIGlmIChcbiAgICAgICAgdHlwZW9mIGQuc291cmNlID09PSAnc3RyaW5nJyB8fFxuICAgICAgICB0eXBlb2YgZC50YXJnZXQgPT09ICdzdHJpbmcnIHx8XG4gICAgICAgIGQuc291cmNlLnggPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICBkLnRhcmdldC54ID09PSB1bmRlZmluZWRcbiAgICAgICkge1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkLnRhcmdldC54IDwgZC5zb3VyY2UueCkge1xuICAgICAgICBjb25zdCBiYm94ID0gdGhpcy5nZXRCQm94KCk7XG4gICAgICAgIGNvbnN0IHJ4ID0gYmJveC54ICsgYmJveC53aWR0aCAvIDI7XG4gICAgICAgIGNvbnN0IHJ5ID0gYmJveC55ICsgYmJveC5oZWlnaHQgLyAyO1xuICAgICAgICByZXR1cm4gYHJvdGF0ZSgxODAgJHtyeH0gJHtyeX0pYDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHJldHVybiAncm90YXRlKDApJztcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgaW5pdERlZmluaXRpb25zKHN2ZzogZDMuU2VsZWN0aW9uPFNWR1NWR0VsZW1lbnQsIHVua25vd24sIG51bGwsIHVuZGVmaW5lZD4pOiBkMy5TZWxlY3Rpb248U1ZHU1ZHRWxlbWVudCwgdW5rbm93biwgbnVsbCwgdW5kZWZpbmVkPiB7XG4gICAgY29uc3QgZGVmcyA9IHN2Zy5hcHBlbmQoJ2RlZnMnKTtcblxuICAgIGZ1bmN0aW9uIGNyZWF0ZU1hcmtlcihpZDogc3RyaW5nLCByZWZYOiBudW1iZXIsIHBhdGg6IHN0cmluZyk6IHZvaWQge1xuICAgICAgZGVmc1xuICAgICAgICAuYXBwZW5kKCdtYXJrZXInKVxuICAgICAgICAuYXR0cignaWQnLCBpZClcbiAgICAgICAgLmF0dHIoJ3ZpZXdCb3gnLCAnLTAgLTUgMTAgMTAnKVxuICAgICAgICAuYXR0cigncmVmWCcsIHJlZlgpXG4gICAgICAgIC5hdHRyKCdyZWZZJywgMClcbiAgICAgICAgLmF0dHIoJ29yaWVudCcsICdhdXRvJylcbiAgICAgICAgLmF0dHIoJ21hcmtlcldpZHRoJywgOClcbiAgICAgICAgLmF0dHIoJ21hcmtlckhlaWdodCcsIDgpXG4gICAgICAgIC5hdHRyKCd4b3ZlcmZsb3cnLCAndmlzaWJsZScpXG4gICAgICAgIC5hcHBlbmQoJ3N2ZzpwYXRoJylcbiAgICAgICAgLmF0dHIoJ2QnLCBwYXRoKVxuICAgICAgICAuYXR0cignZmlsbCcsICcjYjRiNGI0JylcbiAgICAgICAgLnN0eWxlKCdzdHJva2UnLCAnbm9uZScpO1xuICAgIH1cblxuICAgIGNyZWF0ZU1hcmtlcignYXJyb3doZWFkU291cmNlJywgMCwgJ00gMCwtNSBMIDEwICwwIEwgMCw1Jyk7XG4gICAgY3JlYXRlTWFya2VyKCdhcnJvd2hlYWRUYXJnZXQnLCAyLCAnTSAxMCAtNSBMIDAgMCBMIDEwIDUnKTtcblxuICAgIHJldHVybiBzdmc7XG4gIH1cblxuICBwcml2YXRlIGZvcmNlU2ltdWxhdGlvbihcbiAgICBfZDM6IHR5cGVvZiBkMyxcbiAgICB7IHdpZHRoLCBoZWlnaHQgfTogeyB3aWR0aDogbnVtYmVyOyBoZWlnaHQ6IG51bWJlciB9XG4gICk6IHsgc2ltdWxhdGlvbjogZDMuU2ltdWxhdGlvbjxTZWxlY3RhYmxlTm9kZSwgVmlzdWFsaXNlckxpbms+OyBsaW5rRm9yY2U6IGQzLkZvcmNlTGluazxTZWxlY3RhYmxlTm9kZSwgVmlzdWFsaXNlckxpbms+IH0ge1xuICAgIGNvbnN0IGxpbmtGb3JjZSA9IF9kM1xuICAgICAgLmZvcmNlTGluazxTZWxlY3RhYmxlTm9kZSwgVmlzdWFsaXNlckxpbms+KClcbiAgICAgIC5pZCgoZCkgPT4gZC5pZClcbiAgICAgIC5kaXN0YW5jZSg1MDApXG4gICAgICAuc3RyZW5ndGgoMSk7XG4gICAgY29uc3Qgc2ltdWxhdGlvbiA9IF9kM1xuICAgICAgLmZvcmNlU2ltdWxhdGlvbjxTZWxlY3RhYmxlTm9kZSwgVmlzdWFsaXNlckxpbms+KClcbiAgICAgIC52ZWxvY2l0eURlY2F5KDAuMSlcbiAgICAgIC5mb3JjZSgnbGluaycsIGxpbmtGb3JjZSlcbiAgICAgIC5mb3JjZSgnY2hhcmdlJywgX2QzLmZvcmNlTWFueUJvZHkoKS5zdHJlbmd0aCgwLjEpKVxuICAgICAgLmZvcmNlKCdjZW50ZXInLCBfZDMuZm9yY2VDZW50ZXIod2lkdGggLyAyLCBoZWlnaHQgLyAyKSlcbiAgICAgIC5mb3JjZSgnY29sbGlzaW9uJywgX2QzLmZvcmNlQ29sbGlkZTxTZWxlY3RhYmxlTm9kZT4oKS5yYWRpdXMoMTUpKTtcbiAgICByZXR1cm4geyBzaW11bGF0aW9uLCBsaW5rRm9yY2UgfTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcGFyZUFuZE1hcmtOb2Rlc05ldyhub2RlczogU2VsZWN0YWJsZU5vZGVbXSwgb2xkX25vZGVzOiBOb2RlW10pOiBTZWxlY3RhYmxlTm9kZVtdIHtcbiAgICAvLyBDcmVhdGUgYSBtYXAgb2YgaWRzIHRvIG5vZGUgb2JqZWN0cyBmb3IgdGhlIG9sZF9ub2RlcyBhcnJheVxuICAgIGNvbnN0IG9sZE1hcCA9IG5ldyBNYXAob2xkX25vZGVzLm1hcCgobm9kZSkgPT4gW25vZGUuaWQsIG5vZGVdKSk7XG5cbiAgICAvLyBDaGVjayBlYWNoIG5vZGUgaW4gdGhlIG5vZGVzIGFycmF5IHRvIHNlZSBpZiBpdCdzIG5ldyBvciBub3RcbiAgICBub2Rlcy5mb3JFYWNoKChub2RlKSA9PiB7XG4gICAgICBpZiAoIW9sZE1hcC5oYXMobm9kZS5pZCkpIHtcbiAgICAgICAgLy8gTm9kZSBpcyBuZXcsIG1hcmsgaXQgd2l0aCB0aGUgbmV3SXRlbSBwcm9wZXJ0eVxuICAgICAgICBub2RlLm5ld0l0ZW0gPSB0cnVlO1xuICAgICAgICAvLyBSZW1vdmUgdGhlIGRhZ3JlIGNvb3JkaW5hdGVzIGZyb20gbmV3IG5vZGVzIHNvIHdlIGNhbiBzZXQgYSByYW5kb20gb25lIGluIHZpZXdcbiAgICAgICAgbm9kZS5meCA9IG51bGw7XG4gICAgICAgIG5vZGUuZnkgPSBudWxsO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgcmV0dXJuIG5vZGVzO1xuICB9XG5cbiAgcHJpdmF0ZSByZW1vdmVOZXdJdGVtKG5vZGVzOiBTZWxlY3RhYmxlTm9kZVtdKTogU2VsZWN0YWJsZU5vZGVbXSB7XG4gICAgZm9yIChjb25zdCBub2RlIG9mIG5vZGVzKSB7XG4gICAgICBpZiAoT2JqZWN0LnByb3RvdHlwZS5oYXNPd25Qcm9wZXJ0eS5jYWxsKG5vZGUsICduZXdJdGVtJykpIHtcbiAgICAgICAgZGVsZXRlIG5vZGUubmV3SXRlbTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIG5vZGVzO1xuICB9XG5cbiAgcHJpdmF0ZSByYW5kb21pc2VOb2RlUG9zaXRpb25zKG5vZGVEYXRhOiBTZWxlY3RhYmxlTm9kZVtdLCB3aWR0aDogbnVtYmVyLCBoZWlnaHQ6IG51bWJlcik6IFNlbGVjdGFibGVOb2RlW10ge1xuICAgIGxldCBtaW5EaXN0YW5jZSA9IDEwMDtcbiAgICBjb25zdCBhdmFpbGFibGVTcGFjZSA9IHdpZHRoICogaGVpZ2h0O1xuICAgIGxldCBhZGp1c3RlZFJlcXVpcmVkU3BhY2UgPSBub2RlRGF0YS5sZW5ndGggKiBtaW5EaXN0YW5jZSAqIG1pbkRpc3RhbmNlO1xuXG4gICAgaWYgKGFkanVzdGVkUmVxdWlyZWRTcGFjZSA+IGF2YWlsYWJsZVNwYWNlKSB7XG4gICAgICB3aGlsZSAoYWRqdXN0ZWRSZXF1aXJlZFNwYWNlID4gYXZhaWxhYmxlU3BhY2UgJiYgbWluRGlzdGFuY2UgPiAwKSB7XG4gICAgICAgIG1pbkRpc3RhbmNlIC09IDEwO1xuICAgICAgICBhZGp1c3RlZFJlcXVpcmVkU3BhY2UgPSBub2RlRGF0YS5sZW5ndGggKiBtaW5EaXN0YW5jZSAqIG1pbkRpc3RhbmNlO1xuICAgICAgfVxuXG4gICAgICBpZiAoYWRqdXN0ZWRSZXF1aXJlZFNwYWNlID4gYXZhaWxhYmxlU3BhY2UpIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKFxuICAgICAgICAgICdOb3QgZW5vdWdoIHNwYWNlIHRvIGFjY29tbW9kYXRlIGFsbCBub2RlcyB3aXRob3V0IGEgZml4ZWQgcG9zaXRpb24uJ1xuICAgICAgICApO1xuICAgICAgfVxuICAgIH1cblxuICAgIG5vZGVEYXRhLmZvckVhY2goKG5vZGUpID0+IHtcbiAgICAgIGlmIChub2RlLmZ4ID09PSBudWxsICYmIG5vZGUuZnkgPT09IG51bGwpIHtcbiAgICAgICAgbGV0IGN1cnJlbnRNaW5EaXN0YW5jZSA9IG1pbkRpc3RhbmNlO1xuICAgICAgICBsZXQgY2FuUGxhY2VOb2RlID0gZmFsc2U7XG5cbiAgICAgICAgd2hpbGUgKCFjYW5QbGFjZU5vZGUgJiYgY3VycmVudE1pbkRpc3RhbmNlID4gMCkge1xuICAgICAgICAgIG5vZGUuZnggPSBjcnlwdG8uZ2V0UmFuZG9tVmFsdWVzKG5ldyBVaW50MzJBcnJheSgxKSlbMF0gJSB3aWR0aDtcbiAgICAgICAgICBub2RlLmZ5ID0gY3J5cHRvLmdldFJhbmRvbVZhbHVlcyhuZXcgVWludDMyQXJyYXkoMSkpWzBdICUgaGVpZ2h0O1xuXG4gICAgICAgICAgY2FuUGxhY2VOb2RlID0gIW5vZGVEYXRhLnNvbWUoKG90aGVyTm9kZSkgPT4ge1xuICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICBvdGhlck5vZGUuZnggPT09IG51bGwgfHxcbiAgICAgICAgICAgICAgb3RoZXJOb2RlLmZ4ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgICAgICAgb3RoZXJOb2RlLmZ5ID09PSBudWxsIHx8XG4gICAgICAgICAgICAgIG90aGVyTm9kZS5meSA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgICAgICAgIG5vZGUuZnggPT09IG51bGwgfHxcbiAgICAgICAgICAgICAgbm9kZS5meSA9PT0gbnVsbCB8fFxuICAgICAgICAgICAgICBvdGhlck5vZGUgPT09IG5vZGVcbiAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGNvbnN0IGR4ID0gb3RoZXJOb2RlLmZ4IC0gbm9kZS5meDtcbiAgICAgICAgICAgIGNvbnN0IGR5ID0gb3RoZXJOb2RlLmZ5IC0gbm9kZS5meTtcbiAgICAgICAgICAgIHJldHVybiBNYXRoLnNxcnQoZHggKiBkeCArIGR5ICogZHkpIDwgY3VycmVudE1pbkRpc3RhbmNlO1xuICAgICAgICAgIH0pO1xuXG4gICAgICAgICAgaWYgKCFjYW5QbGFjZU5vZGUpIHtcbiAgICAgICAgICAgIGN1cnJlbnRNaW5EaXN0YW5jZS0tO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGlmICghY2FuUGxhY2VOb2RlKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFxuICAgICAgICAgICAgJ05vdCBlbm91Z2ggc3BhY2UgdG8gYWNjb21tb2RhdGUgYWxsIG5vZGVzIHdpdGhvdXQgYSBmaXhlZCBwb3NpdGlvbi4nXG4gICAgICAgICAgKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuXG4gICAgcmV0dXJuIG5vZGVEYXRhO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIF91cGRhdGUoXG4gICAgX2QzOiB0eXBlb2YgZDMsXG4gICAgc3ZnOiBkMy5TZWxlY3Rpb248U1ZHU1ZHRWxlbWVudCwgdW5rbm93biwgbnVsbCwgdW5kZWZpbmVkPixcbiAgICBkYXRhOiBEYXRhXG4gICk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGlzU2hpZnRLZXlQcmVzc2VkID0gKCkgPT4gdGhpcy5zaGlmdEtleTtcbiAgICBjb25zdCB7IG5vZGVzLCBsaW5rcyB9ID0gZGF0YTtcbiAgICB0aGlzLm5vZGVzID0gbm9kZXMgfHwgW107XG4gICAgdGhpcy5saW5rcyA9IGxpbmtzIHx8IFtdO1xuXG4gICAgLy8gRGlzYWJsZSB0aGUgcmVzZXQgYnRuXG4gICAgY29uc3QgcmVzZXRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzZXRfZ3JhcGgnKTtcbiAgICBjb25zdCBzYXZlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NhdmVfZ3JhcGgnKTtcbiAgICBpZiAocmVzZXRCdG4gJiYgc2F2ZUJ0bikge1xuICAgICAgcmVzZXRCdG4uc2V0QXR0cmlidXRlKCdkaXNhYmxlZCcsICd0cnVlJyk7XG4gICAgICBzYXZlQnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgIH1cbiAgICAvLyBXaWR0aC9IZWlnaHQgb2YgY2FudmFzXG4gICAgY29uc3Qgc3ZnRWxlbWVudCA9IHN2Zy5ub2RlKCk7XG4gICAgaWYgKCFzdmdFbGVtZW50KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBncmFwaCBTVkcgZWxlbWVudCBpcyB1bmF2YWlsYWJsZS4nKTtcbiAgICB9XG4gICAgY29uc3QgcGFyZW50RWxlbWVudCA9IHN2Z0VsZW1lbnQucGFyZW50RWxlbWVudDtcbiAgICBpZiAoIXBhcmVudEVsZW1lbnQpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcignVGhlIGdyYXBoIFNWRyBlbGVtZW50IGhhcyBubyBwYXJlbnQgZWxlbWVudC4nKTtcbiAgICB9XG4gICAgY29uc3QgcGFyZW50V2lkdGggPSBwYXJlbnRFbGVtZW50LmNsaWVudFdpZHRoO1xuICAgIGNvbnN0IHBhcmVudEhlaWdodCA9IHBhcmVudEVsZW1lbnQuY2xpZW50SGVpZ2h0O1xuXG4gICAgLy8gQ2hlY2sgdG8gc2VlIGlmIG5vZGVzIGFyZSBpbiBEZXhpZVxuICAgIGNvbnN0IG9sZERhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEoJ25vZGVzJyk7XG4gICAgY29uc3Qgb2xkTm9kZXMgPSBvbGREYXRhID8gb2xkRGF0YS5ub2RlcyA6IFtdO1xuICAgIGlmIChBcnJheS5pc0FycmF5KG9sZE5vZGVzKSkge1xuICAgICAgLy8gQ29tcGFyZSBhbmQgc2V0IHByb3BlcnR5IGZvciBuZXcgbm9kZXNcbiAgICAgIHRoaXMubm9kZXMgPSB0aGlzLmNvbXBhcmVBbmRNYXJrTm9kZXNOZXcobm9kZXMsIG9sZE5vZGVzKTtcbiAgICAgIC8vIFJlbW92ZSBvbGQgbm9kZXMgZnJvbSBEZXhpZVxuICAgICAgYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZGVsZXRlR3JhcGhEYXRhKCdub2RlcycpO1xuICAgICAgLy8gQWRkIG5ldyBub2RlcyB0byBEZXhpZVxuICAgICAgYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2Uuc2F2ZUdyYXBoRGF0YSh7IGRhdGFJZDogJ25vZGVzJywgbm9kZXM6IGRhdGEubm9kZXMsIGxpbmtzOiBkYXRhLmxpbmtzIH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBBZGQgZmlyc3Qgc2V0IG9mIG5vZGVzIHRvIERleGllXG4gICAgICBhd2FpdCB0aGlzLmRleGllU2VydmljZS5zYXZlR3JhcGhEYXRhKHsgZGF0YUlkOiAnbm9kZXMnLCBub2RlczogZGF0YS5ub2RlcywgbGlua3M6IGRhdGEubGlua3MgfSk7XG4gICAgfVxuXG4gICAgLy8gSWYgbm9kZXMgZG9uJ3QgaGF2ZSBhIGZ4L2Z5IGNvb3JkaW5hdGUgd2UgZ2VuZXJhdGUgYSByYW5kb20gb25lIC0gZGFncmUgbm9kZXMgd2l0aG91dCBsaW5rcyBhbmQgbmV3IG5vZGVzIGFkZGVkIHRvIGNhbnZhcyBoYXZlIG51bGwgY29vcmRpbmF0ZXMgYnkgZGVzaWduXG4gICAgdGhpcy5ub2RlcyA9IHRoaXMucmFuZG9taXNlTm9kZVBvc2l0aW9ucyhcbiAgICAgIHRoaXMubm9kZXMsXG4gICAgICBwYXJlbnRXaWR0aCxcbiAgICAgIHBhcmVudEhlaWdodFxuICAgICk7XG5cbiAgICAvLyBHZXR0aW5nIHBhcmVudHMgbGluZVN0eWxlIGFuZCBhZGRpbmcgaXQgdG8gY2hpbGQgb2JqZWN0c1xuICAgIGNvbnN0IHJlbGF0aW9uc2hpcHNBcnJheTogVmlzdWFsaXNlckxpbmtbXVtdID0gdGhpcy5saW5rcy5tYXAoXG4gICAgICAoeyBsaW5lU3R5bGUsIHRhcmdldEFycm93LCBzb3VyY2VBcnJvdywgcmVsYXRpb25zaGlwcyB9KSA9PlxuICAgICAgICAocmVsYXRpb25zaGlwcyA/PyBbXSkubWFwKChyKSA9PiAoe1xuICAgICAgICAgIHBhcmVudExpbmVTdHlsZTogbGluZVN0eWxlLFxuICAgICAgICAgIHBhcmVudFNvdXJjZUFycm93OiBzb3VyY2VBcnJvdyxcbiAgICAgICAgICBwYXJlbnRUYXJnZXRBcnJvdzogdGFyZ2V0QXJyb3csXG4gICAgICAgICAgLi4ucixcbiAgICAgICAgfSkpXG4gICAgKTtcblxuICAgIC8vIEFkZGluZyBkeSB2YWx1ZSBiYXNlZCBvbiBsaW5rIG51bWJlciBhbmQgcG9zaXRpb24gaW4gcGFyZW50XG4gICAgcmVsYXRpb25zaGlwc0FycmF5Lm1hcCgobGlua1JlbGF0aW9uc2hpcCkgPT4ge1xuICAgICAgbGlua1JlbGF0aW9uc2hpcC5tYXAoKGxpbmtPYmplY3QsIGkpID0+IHtcbiAgICAgICAgLy8gZHkgaW5jcmVtZW50cyBvZiAxNXB4XG4gICAgICAgIGxpbmtPYmplY3RbJ2R5J10gPSAyMCArIGkgKiAxNTtcbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gSUUxMSBkb2VzIG5vdCBsaWtlIC5mbGF0XG4gICAgdGhpcy5saW5rcyA9IHJlbGF0aW9uc2hpcHNBcnJheS5yZWR1Y2U8VmlzdWFsaXNlckxpbmtbXT4oKGFjYywgdmFsKSA9PiBhY2MuY29uY2F0KHZhbCksIFtdKTtcblxuICAgIGQzLnNlbGVjdCgnc3ZnJykuYXBwZW5kKCdnJyk7XG5cbiAgICAvLyBab29tIFN0YXJ0XG4gICAgY29uc3Qgem9vbUNvbnRhaW5lciA9IF9kMy5zZWxlY3Q8U1ZHR0VsZW1lbnQsIHVua25vd24+KCdzdmcgZycpO1xuICAgIGxldCBjdXJyZW50Wm9vbSA9IGQzLnpvb21UcmFuc2Zvcm0oc3ZnRWxlbWVudCk7XG4gICAgY29uc3QgdXBkYXRlWm9vbUxldmVsID0gKCkgPT4ge1xuICAgICAgY29uc3QgY3VycmVudFNjYWxlID0gY3VycmVudFpvb20uaztcbiAgICAgIGNvbnN0IG1heFNjYWxlID0gem9vbS5zY2FsZUV4dGVudCgpWzFdO1xuICAgICAgY29uc3Qgem9vbVBlcmNlbnRhZ2UgPSAoKGN1cnJlbnRTY2FsZSAtIDAuNSkgLyAobWF4U2NhbGUgLSAwLjUpKSAqIDIwMDtcbiAgICAgIGNvbnN0IHpvb21MZXZlbERpc3BsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnem9vbV9sZXZlbCcpO1xuICAgICAgY29uc3Qgem9vbUxldmVsVGV4dCA9IGBab29tOiAke3pvb21QZXJjZW50YWdlLnRvRml4ZWQoMCl9JWA7XG4gICAgICBjb25zdCB6b29tSW5CdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnem9vbV9pbicpO1xuICAgICAgY29uc3Qgem9vbU91dEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd6b29tX291dCcpO1xuICAgICAgY29uc3Qgem9vbVJlc2V0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3pvb21fcmVzZXQnKTtcblxuICAgICAgLy8gSXQgbWlnaHQgbm90IGV4aXN0IGRlcGVuZGluZyBvbiB0aGUgdGhpcy56b29tIGJvb2xlYW5cbiAgICAgIGlmICh6b29tUmVzZXRCdG4pIHtcbiAgICAgICAgem9vbVJlc2V0QnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgICAgfVxuICAgICAgLy8gQ2hlY2sgaWYgdGhlIHpvb20gbGV2ZWwgaGFzIGNoYW5nZWQgYmVmb3JlIHVwZGF0aW5nIHRoZSBkaXNwbGF5IC8gYWxsb3dzIGZvciBwYW5uaW5nIHdpdGhvdXQgc2hvd2luZyB0aGUgem9vbSBwZXJjZW50YWdlXG4gICAgICBpZiAoem9vbUxldmVsRGlzcGxheSAmJiB6b29tTGV2ZWxEaXNwbGF5LmlubmVySFRNTCAhPT0gem9vbUxldmVsVGV4dCkge1xuICAgICAgICB6b29tTGV2ZWxEaXNwbGF5LmlubmVySFRNTCA9IHpvb21MZXZlbFRleHQ7XG4gICAgICAgIHpvb21MZXZlbERpc3BsYXkuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgICAgaWYgKHpvb21MZXZlbERpc3BsYXkpIHtcbiAgICAgICAgICAgIHpvb21MZXZlbERpc3BsYXkuc3R5bGUub3BhY2l0eSA9ICcwJztcbiAgICAgICAgICB9XG4gICAgICAgIH0sIDIwMDApO1xuICAgICAgfVxuICAgICAgLy8gRGlzYWJsZSB0aGUgem9vbUluQnRuIGlmIHRoZSB6b29tIGxldmVsIGlzIGF0IDIwMCVcbiAgICAgIGlmICh6b29tSW5CdG4pIHtcbiAgICAgICAgaWYgKHpvb21QZXJjZW50YWdlID09PSAyMDApIHtcbiAgICAgICAgICB6b29tSW5CdG4uc2V0QXR0cmlidXRlKCdkaXNhYmxlZCcsICd0cnVlJyk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgem9vbUluQnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgLy8gRGlzYWJsZSB0aGUgem9vbU91dEJ0biBpZiB0aGUgem9vbSBsZXZlbCBpcyBhdCAwJVxuICAgICAgaWYgKHpvb21PdXRCdG4pIHtcbiAgICAgICAgaWYgKHpvb21QZXJjZW50YWdlID09PSAwKSB7XG4gICAgICAgICAgem9vbU91dEJ0bi5zZXRBdHRyaWJ1dGUoJ2Rpc2FibGVkJywgJ3RydWUnKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB6b29tT3V0QnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgLy8gRGlzYWJsZSB0aGUgem9vbVJlc2V0QnRuIGlmIHRoZSB6b29tIGxldmVsIGlzIGF0IDEwMCVcbiAgICAgIGlmICh6b29tUmVzZXRCdG4pIHtcbiAgICAgICAgaWYgKHpvb21QZXJjZW50YWdlID09PSAxMDApIHtcbiAgICAgICAgICB6b29tUmVzZXRCdG4uc2V0QXR0cmlidXRlKCdkaXNhYmxlZCcsICd0cnVlJyk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgem9vbVJlc2V0QnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH07XG4gICAgbGV0IHpvb21lZEluaXQgPSBmYWxzZTtcbiAgICBjb25zdCB6b29tZWQgPSAoKSA9PiB7XG4gICAgICBjb25zdCB0cmFuc2Zvcm0gPSBkMy5ldmVudC50cmFuc2Zvcm07XG4gICAgICB6b29tQ29udGFpbmVyLmF0dHIoXG4gICAgICAgICd0cmFuc2Zvcm0nLFxuICAgICAgICBgdHJhbnNsYXRlKCR7dHJhbnNmb3JtLnh9LCAke3RyYW5zZm9ybS55fSkgc2NhbGUoJHt0cmFuc2Zvcm0ua30pYFxuICAgICAgKTtcbiAgICAgIGN1cnJlbnRab29tID0gdHJhbnNmb3JtO1xuICAgICAgem9vbWVkSW5pdCA9IHRydWU7XG4gICAgICB1cGRhdGVab29tTGV2ZWwoKTtcbiAgICB9O1xuXG4gICAgY29uc3Qgem9vbSA9IGQzXG4gICAgICAuem9vbTxTVkdTVkdFbGVtZW50LCB1bmtub3duPigpXG4gICAgICAuc2NhbGVFeHRlbnQoWzAuNSwgMS41XSlcbiAgICAgIC5vbignc3RhcnQnLCBmdW5jdGlvbiAoKSB7XG4gICAgICAgIGQzLnNlbGVjdCh0aGlzKS5zdHlsZSgnY3Vyc29yJywgJ2dyYWJiaW5nJyk7XG4gICAgICB9KVxuICAgICAgLm9uKCdlbmQnLCBmdW5jdGlvbiAoKSB7XG4gICAgICAgIGQzLnNlbGVjdCh0aGlzKS5zdHlsZSgnY3Vyc29yJywgJ2dyYWInKTtcbiAgICAgIH0pO1xuICAgIGlmICh0aGlzLnpvb20pIHtcbiAgICAgIHpvb20ub24oJ3pvb20nLCB6b29tZWQpO1xuICAgIH1cbiAgICBzdmdcbiAgICAgIC5jYWxsKHpvb20pXG4gICAgICAuc3R5bGUoJ2N1cnNvcicsICdncmFiJylcbiAgICAgIC5vbignZGJsY2xpY2suem9vbScsIG51bGwpO1xuICAgIGlmICghdGhpcy56b29tKSB7XG4gICAgICBzdmcub24oJ3doZWVsLnpvb20nLCBudWxsKTtcbiAgICB9XG4gICAgem9vbS5maWx0ZXIoKCkgPT4gIWQzLmV2ZW50LnNoaWZ0S2V5KTtcblxuICAgIC8vIFpvb20gYnV0dG9uIGNvbnRyb2xzXG4gICAgZDMuc2VsZWN0KCcjem9vbV9pbicpLm9uKCdjbGljaycsIGZ1bmN0aW9uICgpIHtcbiAgICAgIHpvb20uc2NhbGVCeShzdmcudHJhbnNpdGlvbigpLmR1cmF0aW9uKDc1MCksIDEuMik7XG4gICAgICB1cGRhdGVab29tTGV2ZWwoKTtcbiAgICB9KTtcbiAgICBkMy5zZWxlY3QoJyN6b29tX291dCcpLm9uKCdjbGljaycsIGZ1bmN0aW9uICgpIHtcbiAgICAgIHpvb20uc2NhbGVCeShzdmcudHJhbnNpdGlvbigpLmR1cmF0aW9uKDc1MCksIDAuOCk7XG4gICAgICB1cGRhdGVab29tTGV2ZWwoKTtcbiAgICB9KTtcbiAgICBkMy5zZWxlY3QoJyN6b29tX3Jlc2V0Jykub24oJ2NsaWNrJywgZnVuY3Rpb24gKCkge1xuICAgICAgem9vbS5zY2FsZVRvKHN2Zy50cmFuc2l0aW9uKCkuZHVyYXRpb24oNzUwKSwgMSk7XG4gICAgICB1cGRhdGVab29tTGV2ZWwoKTtcbiAgICB9KTtcbiAgICAvLyBab29tIHRvIGZpdCBmdW5jdGlvbiBhbmQgQnV0dG9uXG4gICAgY29uc3QgaGFuZGxlWm9vbVRvRml0ID0gKCkgPT4ge1xuICAgICAgY29uc3Qgem9vbUNvbnRhaW5lckVsZW1lbnQgPSB6b29tQ29udGFpbmVyLm5vZGUoKTtcbiAgICAgIGlmICghem9vbUNvbnRhaW5lckVsZW1lbnQpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgbm9kZUJCb3ggPSB6b29tQ29udGFpbmVyRWxlbWVudC5nZXRCQm94KCk7XG5cbiAgICAgIC8vIENhbGN1bGF0ZSBzY2FsZSBhbmQgdHJhbnNsYXRlIHZhbHVlcyB0byBmaXQgYWxsIG5vZGVzXG4gICAgICBjb25zdCBwYWRkaW5nID0gMzA7XG4gICAgICBjb25zdCBzY2FsZVggPSAocGFyZW50V2lkdGggLSBwYWRkaW5nICogMikgLyBub2RlQkJveC53aWR0aDtcbiAgICAgIGNvbnN0IHNjYWxlWSA9IChwYXJlbnRIZWlnaHQgLSBwYWRkaW5nICogMikgLyBub2RlQkJveC5oZWlnaHQ7XG4gICAgICBjb25zdCBzY2FsZSA9IE1hdGgubWluKHNjYWxlWCwgc2NhbGVZLCAxLjApOyAvLyBSZXN0cmljdCBzY2FsZSB0byBhIG1heGltdW0gb2YgMS4wXG5cbiAgICAgIGNvbnN0IHRyYW5zbGF0ZVggPVxuICAgICAgICAtbm9kZUJCb3gueCAqIHNjYWxlICsgKHBhcmVudFdpZHRoIC0gbm9kZUJCb3gud2lkdGggKiBzY2FsZSkgLyAyO1xuICAgICAgY29uc3QgdHJhbnNsYXRlWSA9XG4gICAgICAgIC1ub2RlQkJveC55ICogc2NhbGUgKyAocGFyZW50SGVpZ2h0IC0gbm9kZUJCb3guaGVpZ2h0ICogc2NhbGUpIC8gMjtcblxuICAgICAgLy8gR2V0IHRoZSBib3VuZGluZyBib3ggb2YgYWxsIG5vZGVzXG4gICAgICBjb25zdCBhbGxOb2RlcyA9IHpvb21Db250YWluZXIuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXInKTtcbiAgICAgIGNvbnN0IGFsbE5vZGVzQkJveCA9IGFsbE5vZGVzLm5vZGVzKCkucmVkdWNlKFxuICAgICAgICAoYWNjLCBub2RlKSA9PiB7XG4gICAgICAgICAgY29uc3Qgbm9kZUJCb3ggPSBub2RlLmdldEJCb3goKTtcbiAgICAgICAgICBhY2MueCA9IE1hdGgubWluKGFjYy54LCBub2RlQkJveC54KTtcbiAgICAgICAgICBhY2MueSA9IE1hdGgubWluKGFjYy55LCBub2RlQkJveC55KTtcbiAgICAgICAgICBhY2Mud2lkdGggPSBNYXRoLm1heChhY2Mud2lkdGgsIG5vZGVCQm94LnggKyBub2RlQkJveC53aWR0aCk7XG4gICAgICAgICAgYWNjLmhlaWdodCA9IE1hdGgubWF4KGFjYy5oZWlnaHQsIG5vZGVCQm94LnkgKyBub2RlQkJveC5oZWlnaHQpO1xuICAgICAgICAgIHJldHVybiBhY2M7XG4gICAgICAgIH0sXG4gICAgICAgIHsgeDogSW5maW5pdHksIHk6IEluZmluaXR5LCB3aWR0aDogLUluZmluaXR5LCBoZWlnaHQ6IC1JbmZpbml0eSB9XG4gICAgICApO1xuXG4gICAgICAvLyBDaGVjayBpZiBhbGwgbm9kZXMgYXJlIHdpdGhpbiB0aGUgdmlld2FibGUgY29udGFpbmVyXG4gICAgICBpZiAoXG4gICAgICAgIGFsbE5vZGVzQkJveC54ICogc2NhbGUgPj0gMCAmJlxuICAgICAgICBhbGxOb2Rlc0JCb3gueSAqIHNjYWxlID49IDAgJiZcbiAgICAgICAgYWxsTm9kZXNCQm94LndpZHRoICogc2NhbGUgPD0gcGFyZW50V2lkdGggJiZcbiAgICAgICAgYWxsTm9kZXNCQm94LmhlaWdodCAqIHNjYWxlIDw9IHBhcmVudEhlaWdodFxuICAgICAgKSB7XG4gICAgICAgIC8vIEFsbCBub2RlcyBhcmUgd2l0aGluIHRoZSB2aWV3YWJsZSBjb250YWluZXIsIG5vIG5lZWQgdG8gYXBwbHkgem9vbSB0cmFuc2Zvcm1cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICAvLyBNYW51YWxseSByZXNldCB0aGUgem9vbSB0cmFuc2Zvcm1cbiAgICAgIHpvb21Db250YWluZXJcbiAgICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgICAuZHVyYXRpb24oNzUwKVxuICAgICAgICAuYXR0cigndHJhbnNmb3JtJywgJ3RyYW5zbGF0ZSgwLCAwKSBzY2FsZSgxKScpO1xuXG4gICAgICAvLyBBcHBseSB6b29tIHRyYW5zZm9ybSB0byB6b29tQ29udGFpbmVyXG4gICAgICB6b29tQ29udGFpbmVyXG4gICAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgICAgLmR1cmF0aW9uKDc1MClcbiAgICAgICAgLmF0dHIoXG4gICAgICAgICAgJ3RyYW5zZm9ybScsXG4gICAgICAgICAgYHRyYW5zbGF0ZSgke3RyYW5zbGF0ZVh9LCAke3RyYW5zbGF0ZVl9KSBzY2FsZSgke3NjYWxlfSlgXG4gICAgICAgICk7XG5cbiAgICAgIC8vIFVwZGF0ZSB0aGUgY3VycmVudFpvb20gdmFyaWFibGUgd2l0aCB0aGUgbmV3IHRyYW5zZm9ybVxuICAgICAgLy8gem9vbWVkSW5pdCAtIGNyZWF0ZWQgYmVjYXVzZSBpZiB6b29tVG9GaXQgaXMgY2FsbGVkIGJlZm9yZSBhbnl0aGluZyBlbHNlIGl0IHNjcmV3cyB1cCB0aGUgYmFzZSB0cmFuc2Zvcm0gLSBlLmcuIHNob3dDdXJyZW50TWF0Y2hcbiAgICAgIGlmICh6b29tZWRJbml0KSB7XG4gICAgICAgIGN1cnJlbnRab29tID0gZDMuem9vbUlkZW50aXR5LnRyYW5zbGF0ZSh0cmFuc2xhdGVYLCB0cmFuc2xhdGVZKS5zY2FsZShzY2FsZSk7XG4gICAgICB9XG4gICAgICB1cGRhdGVab29tTGV2ZWwoKTtcbiAgICB9O1xuXG4gICAgZDMuc2VsZWN0KCcjem9vbV90b19maXQnKS5vbignY2xpY2snLCBoYW5kbGVab29tVG9GaXQpO1xuXG4gICAgLy8gQ2hlY2sgaWYgem9vbSBsZXZlbCBpcyBhdCAwJSBvciAxMDAlIGJlZm9yZSBhbGxvd2luZyBtb3VzZXdoZWVsIHpvb20gLSB0aGlzIHN0YWJpbGlzZXMgdGhlIGNhbnZhcyB3aGVuIHRoZSBsaW1pdCBpcyByZWFjaGVkXG4gICAgc3ZnLm9uKCd3aGVlbCcsICgpID0+IHtcbiAgICAgIGNvbnN0IGN1cnJlbnRTY2FsZSA9IGN1cnJlbnRab29tLms7XG4gICAgICBjb25zdCBtYXhTY2FsZSA9IHpvb20uc2NhbGVFeHRlbnQoKVsxXTtcbiAgICAgIGNvbnN0IG1pblNjYWxlID0gem9vbS5zY2FsZUV4dGVudCgpWzBdO1xuICAgICAgaWYgKGN1cnJlbnRTY2FsZSA9PT0gbWF4U2NhbGUgfHwgY3VycmVudFNjYWxlID09PSBtaW5TY2FsZSkge1xuICAgICAgICBkMy5ldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gWm9vbSBFbmRcbiAgICAvLyBTZWxlY3Rpb24gYnV0dG9uc1xuICAgIGNvbnN0IHNlbGVjdEFsbE5vZGVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbGVjdF9hbGwnKTtcbiAgICBjb25zdCBoYW5kbGVTZWxlY3RBbGxOb2RlcyA9ICgpID0+IHtcbiAgICAgIGNvbnN0IHRvdGFsU2l6ZSA9IG5vZGVFbnRlci5zaXplKCk7XG4gICAgICBjb25zdCBub25TZWxlY3RlZE5vZGVzID0gZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXI6bm90KC5zZWxlY3RlZCknKTtcbiAgICAgIGNvbnN0IGNvdW50ID0gbm9uU2VsZWN0ZWROb2Rlcy5zaXplKCk7XG4gICAgICBjb25zdCBub3RTZWxlY3RlZFNpemUgPSB0b3RhbFNpemUgLSBjb3VudDtcblxuICAgICAgaWYgKG5vdFNlbGVjdGVkU2l6ZSAhPT0gdG90YWxTaXplKSB7XG4gICAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLmlubmVySFRNTCA9ICc8aSBjbGFzcz1cImJpIGJpLWdyaWRcIj48L2k+JztcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzAuNjUnO1xuICAgICAgICB9XG4gICAgICAgIF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKHApIHtcbiAgICAgICAgICBwLnByZXZpb3VzbHlTZWxlY3RlZCA9IHAuc2VsZWN0ZWQ7XG4gICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gdHJ1ZSk7XG4gICAgICAgIH0pO1xuICAgICAgICBkMy5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGVUZXh0JylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAoZCkgPT4gKGQuc2VsZWN0ZWQgPyAnYmx1ZScgOiAnIzk5OScpKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCAoZCkgPT4gKGQuc2VsZWN0ZWQgPyA3MDAgOiA0MDApKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLmlubmVySFRNTCA9ICc8aSBjbGFzcz1cImJpIGJpLWdyaWQtZmlsbFwiPjwvaT4nO1xuICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICAgIH1cbiAgICAgICAgX2QzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyJykuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmYWxzZSk7XG4gICAgICAgIF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKHApIHtcbiAgICAgICAgICByZXR1cm4gKHAuc2VsZWN0ZWQgPSBwLnByZXZpb3VzbHlTZWxlY3RlZCA9IGZhbHNlKTtcbiAgICAgICAgfSk7XG4gICAgICAgIF9kM1xuICAgICAgICAgIC5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGVUZXh0JylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgICB9XG4gICAgICAvLyByZXNldCBsaW5rIHN0eWxlXG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgfTtcbiAgICBkMy5zZWxlY3QoJyNzZWxlY3RfYWxsJykub24oJ2NsaWNrJywgaGFuZGxlU2VsZWN0QWxsTm9kZXMpO1xuXG4gICAgY29uc3QgaGFuZGxlVG9nZ2xlU2VsZWN0aW9uID0gKCkgPT4ge1xuICAgICAgY29uc3QgdG90YWxTaXplID0gbm9kZUVudGVyLnNpemUoKTtcbiAgICAgIGNvbnN0IHNlbGVjdGVkTm9kZXMgPSBkMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlci5zZWxlY3RlZCcpO1xuICAgICAgY29uc3Qgbm9uU2VsZWN0ZWROb2RlcyA9IGQzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyOm5vdCguc2VsZWN0ZWQpJyk7XG4gICAgICBjb25zdCBzZWxlY3RlZENvdW50ID0gc2VsZWN0ZWROb2Rlcy5zaXplKCk7XG4gICAgICBjb25zdCBub25TZWxlY3RlZENvdW50ID0gbm9uU2VsZWN0ZWROb2Rlcy5zaXplKCk7XG5cbiAgICAgIGlmIChzZWxlY3RlZENvdW50ID4gMCkge1xuICAgICAgICAvLyBEZXNlbGVjdCBzZWxlY3RlZCBub2RlcyBhbmQgc2VsZWN0IG5vbi1zZWxlY3RlZCBub2Rlc1xuICAgICAgICBzZWxlY3RlZE5vZGVzLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKHApIHtcbiAgICAgICAgICBwLnByZXZpb3VzbHlTZWxlY3RlZCA9IHAuc2VsZWN0ZWQ7XG4gICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gZmFsc2UpO1xuICAgICAgICB9KTtcblxuICAgICAgICBub25TZWxlY3RlZE5vZGVzLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKHApIHtcbiAgICAgICAgICBwLnByZXZpb3VzbHlTZWxlY3RlZCA9IHAuc2VsZWN0ZWQ7XG4gICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gdHJ1ZSk7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIC8vIElmIHRoZXJlIGFyZSBvbmx5IHR3byBub2RlcyBzZWxlY3RlZCB3ZSBuZWVkIHRvIHVwZGF0ZSB0aGUgc3ViamVjdCBzZWxlY3RlZE5vZGVzQXJyYXkgc28gd2UgY2FuIGNyZWF0ZSBhIG5ldyBsaW5rIHdpdGggdGhlIGNvcnJlY3Qgbm9kZXMgYXR0YWNoZWQuXG4gICAgICAgIGNvbnN0IHNlbGVjdGVkU2l6ZSA9IHN2Zy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJykuc2l6ZSgpO1xuICAgICAgICBpZiAoc2VsZWN0ZWRTaXplIDw9IDIpIHtcbiAgICAgICAgICAvLyBnZXQgZGF0YSBmcm9tIG5vZGVcbiAgICAgICAgICBjb25zdCBsb2NhbHNlbGVjdGVkTm9kZXNBcnJheSA9IF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJykuZGF0YSgpO1xuICAgICAgICAgIGNvbnN0IGZpbHRlcklkID0gbG9jYWxzZWxlY3RlZE5vZGVzQXJyYXkuZmlsdGVyKCh4KSA9PiB4KTtcbiAgICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KGZpbHRlcklkKTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIFVwZGF0ZSBzdHlsZXMgb2Ygbm9kZSBlbGVtZW50c1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgKGQpID0+IChkLnNlbGVjdGVkID8gJ2JsdWUnIDogJyMyMTI1MjknKSlcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgKGQpID0+IChkLnNlbGVjdGVkID8gNzAwIDogNDAwKSk7XG4gICAgICB9IGVsc2UgaWYgKG5vblNlbGVjdGVkQ291bnQgPiAwKSB7XG4gICAgICAgIC8vIFNlbGVjdCBhbGwgbm9kZXMgaWYgbm9uZSBhcmUgc2VsZWN0ZWRcbiAgICAgICAgX2QzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyJykuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmdW5jdGlvbiAocCkge1xuICAgICAgICAgIHAucHJldmlvdXNseVNlbGVjdGVkID0gcC5zZWxlY3RlZDtcbiAgICAgICAgICByZXR1cm4gKHAuc2VsZWN0ZWQgPSB0cnVlKTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgLy8gVXBkYXRlIHN0eWxlcyBvZiBub2RlIGVsZW1lbnRzXG4gICAgICAgIF9kM1xuICAgICAgICAgIC5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGVUZXh0JylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNzAwKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICdibHVlJyk7XG4gICAgICB9XG5cbiAgICAgIC8vIFVwZGF0ZSB0aGUgc3RhdGUgb2YgYW5vdGhlciBidXR0b24gYmFzZWQgb24gdGhlIGN1cnJlbnQgc2VsZWN0aW9uXG4gICAgICBjb25zdCB1cGRhdGVkU2VsZWN0ZWRDb3VudCA9XG4gICAgICAgIHNlbGVjdGVkQ291bnQgPiAwID8gdG90YWxTaXplIC0gc2VsZWN0ZWRDb3VudCA6IHRvdGFsU2l6ZTtcbiAgICAgIGlmICh1cGRhdGVkU2VsZWN0ZWRDb3VudCA9PT0gdG90YWxTaXplKSB7XG4gICAgICAgIC8vIFVwZGF0ZSB0aGUgc3RhdGUgb2YgYW5vdGhlciBidXR0b24gaWYgYWxsIG5vZGVzIGFyZSBzZWxlY3RlZFxuICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkXCI+PC9pPic7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcwLjY1JztcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gVXBkYXRlIHRoZSBzdGF0ZSBvZiBhbm90aGVyIGJ1dHRvbiBpZiBub3QgYWxsIG5vZGVzIGFyZSBzZWxlY3RlZFxuICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICAvLyByZXNldCBsaW5rIHN0eWxlXG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgfTtcblxuICAgIGQzLnNlbGVjdCgnI3RvZ2dsZV9zZWxlY3Rpb24nKS5vbignY2xpY2snLCBoYW5kbGVUb2dnbGVTZWxlY3Rpb24pO1xuXG4gICAgLy8gc2VhcmNoXG4gICAgY29uc3Qgc2VhcmNoQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlYXJjaEJ1dHRvbicpO1xuICAgIC8vIENoZWNrIHRvIHNlZSBpZiBleGlzdHMgLSBjb250cm9sIGJvb2xcbiAgICBpZiAoc2VhcmNoQnRuKSB7XG4gICAgICBjb25zdCBzZWFyY2hJbnB1dEVsZW1lbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VhcmNoSW5wdXQnKTtcbiAgICAgIGNvbnN0IGNsZWFyQnV0dG9uRWxlbWVudCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhckJ1dHRvbicpO1xuICAgICAgY29uc3QgcHJldkJ1dHRvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwcmV2QnV0dG9uJyk7XG4gICAgICBjb25zdCBuZXh0QnV0dG9uID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ25leHRCdXR0b24nKTtcbiAgICAgIGlmIChcbiAgICAgICAgIShzZWFyY2hJbnB1dEVsZW1lbnQgaW5zdGFuY2VvZiBIVE1MSW5wdXRFbGVtZW50KSB8fFxuICAgICAgICAhKGNsZWFyQnV0dG9uRWxlbWVudCBpbnN0YW5jZW9mIEhUTUxCdXR0b25FbGVtZW50KSB8fFxuICAgICAgICAhKHByZXZCdXR0b24gaW5zdGFuY2VvZiBIVE1MQnV0dG9uRWxlbWVudCkgfHxcbiAgICAgICAgIShuZXh0QnV0dG9uIGluc3RhbmNlb2YgSFRNTEJ1dHRvbkVsZW1lbnQpXG4gICAgICApIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdTZWFyY2ggY29udHJvbHMgYXJlIHVuYXZhaWxhYmxlLicpO1xuICAgICAgfVxuICAgICAgY29uc3Qgc2VhcmNoSW5wdXQgPSBzZWFyY2hJbnB1dEVsZW1lbnQ7XG4gICAgICBjb25zdCBjbGVhckJ1dHRvbiA9IGNsZWFyQnV0dG9uRWxlbWVudDtcbiAgICAgIGNvbnN0IGhhbmRsZVNlYXJjaCA9IChldmVudDogS2V5Ym9hcmRFdmVudCkgPT4ge1xuICAgICAgICBpZiAoZXZlbnQua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICBwZXJmb3JtU2VhcmNoKCk7XG4gICAgICAgIH1cbiAgICAgIH07XG5cbiAgICAgIGxldCBtYXRjaGluZ05vZGVzOiBTZWxlY3RhYmxlTm9kZVtdID0gW107XG4gICAgICBsZXQgY3VycmVudE1hdGNoSW5kZXggPSAtMTtcblxuICAgICAgY29uc3Qgc2hvd0N1cnJlbnRNYXRjaCA9ICgpID0+IHtcbiAgICAgICAgLy8gUmVtb3ZlIGFueSBwcmV2aW91c2x5IGFkZGVkIGJhY2tncm91bmQgY2lyY2xlXG4gICAgICAgIGQzLnNlbGVjdEFsbCgnY2lyY2xlLmhpZ2hsaWdodC1iYWNrZ3JvdW5kJykucmVtb3ZlKCk7XG5cbiAgICAgICAgY29uc3QgbWF0Y2hpbmdOb2RlID0gbWF0Y2hpbmdOb2Rlc1tjdXJyZW50TWF0Y2hJbmRleF07XG4gICAgICAgIC8vIEhpZ2hsaWdodCB0aGUgbWF0Y2hpbmcgbm9kZVxuICAgICAgICBjb25zdCBub2RlV3JhcHBlciA9IGQzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyJykuZmlsdGVyKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICByZXR1cm4gZDMuc2VsZWN0KHRoaXMpLmF0dHIoJ2lkJykgPT09IG1hdGNoaW5nTm9kZS5pZDtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgLy8gQWRkIGEgbmV3IGJhY2tncm91bmQgY2lyY2xlIHRvIHRoZSBlbnRpcmUgPGc+IG5vZGVcbiAgICAgICAgY29uc3Qgbm9kZVdyYXBwZXJFbGVtZW50ID0gbm9kZVdyYXBwZXIubm9kZSgpO1xuICAgICAgICBpZiAoIW5vZGVXcmFwcGVyRWxlbWVudCkge1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBiYm94ID0gbm9kZVdyYXBwZXJFbGVtZW50LmdldEJCb3goKTtcbiAgICAgICAgY29uc3QgY2VudGVyWCA9IGJib3gueCArIGJib3gud2lkdGggLyAyO1xuICAgICAgICBjb25zdCBjZW50ZXJZID0gYmJveC55ICsgYmJveC5oZWlnaHQgLyAyO1xuICAgICAgICBjb25zdCByYWRpdXMgPSBNYXRoLm1heChiYm94LndpZHRoICsgMzAsIGJib3guaGVpZ2h0KSAvIDI7XG5cbiAgICAgICAgY29uc3QgYmFja2dyb3VuZENpcmNsZSA9IG5vZGVXcmFwcGVyXG4gICAgICAgICAgLmluc2VydCgnY2lyY2xlJywgJzpmaXJzdC1jaGlsZCcpXG4gICAgICAgICAgLmF0dHIoJ2NsYXNzJywgJ2hpZ2hsaWdodC1iYWNrZ3JvdW5kJylcbiAgICAgICAgICAuYXR0cignZmlsbCcsICd5ZWxsb3cnKVxuICAgICAgICAgIC5hdHRyKCdvcGFjaXR5JywgJzAuMycpXG4gICAgICAgICAgLmF0dHIoJ2N4JywgY2VudGVyWClcbiAgICAgICAgICAuYXR0cignY3knLCBjZW50ZXJZKTtcblxuICAgICAgICAvLyBBbmltYXRlIHRoZSBiYWNrZ3JvdW5kIGNpcmNsZVxuICAgICAgICBiYWNrZ3JvdW5kQ2lyY2xlXG4gICAgICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgICAgIC5hdHRyKCdyJywgcmFkaXVzKVxuICAgICAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgICAgICAuYXR0cigncicsIHJhZGl1cyAvIDQpXG4gICAgICAgICAgLmF0dHIoJ29wYWNpdHknLCAnMC41JylcbiAgICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAgICAgLmF0dHIoJ3InLCByYWRpdXMpXG4gICAgICAgICAgLmF0dHIoJ29wYWNpdHknLCAnMC4zJyk7XG5cbiAgICAgICAgLy8gWm9vbSB0byB0aGUgbWF0Y2hpbmcgbm9kZVxuICAgICAgICBjb25zdCB6b29tVHJhbnNmb3JtID0gZDMuem9vbVRyYW5zZm9ybShzdmdFbGVtZW50KTtcbiAgICAgICAgY29uc3QgeyBrIH0gPSB6b29tVHJhbnNmb3JtO1xuICAgICAgICBjb25zdCB7IGZ4LCBmeSB9ID0gbWF0Y2hpbmdOb2RlO1xuICAgICAgICBpZiAoZnggPT09IG51bGwgfHwgZnkgPT09IG51bGwpIHtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgbmV3Wm9vbVRyYW5zZm9ybSA9IGQzLnpvb21JZGVudGl0eVxuICAgICAgICAgIC50cmFuc2xhdGUoLWZ4ICogayArIHBhcmVudFdpZHRoIC8gMiwgLWZ5ICogayArIHBhcmVudEhlaWdodCAvIDIpXG4gICAgICAgICAgLnNjYWxlKGspO1xuICAgICAgICBzdmdcbiAgICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgICAgLmR1cmF0aW9uKDc1MClcbiAgICAgICAgICAuY2FsbCh6b29tLnRyYW5zZm9ybSwgbmV3Wm9vbVRyYW5zZm9ybSk7XG5cbiAgICAgICAgLy8gRGlzYWJsZS9FbmFibGUgbmF2aWdhdGlvbiBidXR0b25zXG4gICAgICAgIGlmIChwcmV2QnV0dG9uKSB7XG4gICAgICAgICAgcHJldkJ1dHRvbi5kaXNhYmxlZCA9IGN1cnJlbnRNYXRjaEluZGV4ID09PSAwO1xuICAgICAgICB9XG4gICAgICAgIGlmIChuZXh0QnV0dG9uKSB7XG4gICAgICAgICAgbmV4dEJ1dHRvbi5kaXNhYmxlZCA9IGN1cnJlbnRNYXRjaEluZGV4ID09PSBtYXRjaGluZ05vZGVzLmxlbmd0aCAtIDE7XG4gICAgICAgIH1cbiAgICAgIH07XG5cbiAgICAgIGNvbnN0IHBlcmZvcm1TZWFyY2ggPSAoKSA9PiB7XG4gICAgICAgIC8vIFJlbW92ZSBhbnkgcHJldmlvdXNseSBhZGRlZCBiYWNrZ3JvdW5kIGNpcmNsZVxuICAgICAgICBkMy5zZWxlY3RBbGwoJ2NpcmNsZS5oaWdobGlnaHQtYmFja2dyb3VuZCcpLnJlbW92ZSgpO1xuXG4gICAgICAgIGNvbnN0IHNlYXJjaFRlcm0gPSBzZWFyY2hJbnB1dC52YWx1ZS50b0xvd2VyQ2FzZSgpLnRyaW0oKTtcblxuICAgICAgICBpZiAoc2VhcmNoVGVybS5sZW5ndGggPj0gMykge1xuICAgICAgICAgIC8vIFBlcmZvcm0gdGhlIHNlYXJjaFxuICAgICAgICAgIG1hdGNoaW5nTm9kZXMgPSB0aGlzLm5vZGVzLmZpbHRlcigobm9kZSkgPT4ge1xuICAgICAgICAgICAgY29uc3QgbGFiZWwgPSBub2RlLmxhYmVsLm1hcCgoaXRlbSkgPT4gaXRlbS50b0xvd2VyQ2FzZSgpKTtcblxuICAgICAgICAgICAgcmV0dXJuIChcbiAgICAgICAgICAgICAgbGFiZWwuc29tZSgobGFiZWxJdGVtKSA9PiBsYWJlbEl0ZW0uaW5jbHVkZXMoc2VhcmNoVGVybSkpIHx8XG4gICAgICAgICAgICAgIG5vZGUubGFiZWwuc29tZSgob2JqKSA9PlxuICAgICAgICAgICAgICAgIE9iamVjdC52YWx1ZXMob2JqKS5zb21lKCh2YWx1ZSkgPT5cbiAgICAgICAgICAgICAgICAgIFN0cmluZyh2YWx1ZSkudG9Mb3dlckNhc2UoKS5pbmNsdWRlcyhzZWFyY2hUZXJtKVxuICAgICAgICAgICAgICAgIClcbiAgICAgICAgICAgICAgKVxuICAgICAgICAgICAgKTtcbiAgICAgICAgICB9KTtcblxuICAgICAgICAgIGlmIChtYXRjaGluZ05vZGVzLmxlbmd0aCA+IDApIHtcbiAgICAgICAgICAgIGN1cnJlbnRNYXRjaEluZGV4ID0gMDtcbiAgICAgICAgICAgIHNob3dDdXJyZW50TWF0Y2goKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY3VycmVudE1hdGNoSW5kZXggPSAtMTtcbiAgICAgICAgICAgIHNob3dOb01hdGNoZXMoKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgLy8gQ2xlYXIgc2VhcmNoXG4gICAgICAgICAgbWF0Y2hpbmdOb2RlcyA9IFtdO1xuICAgICAgICAgIGN1cnJlbnRNYXRjaEluZGV4ID0gLTE7XG4gICAgICAgICAgc2hvd05vTWF0Y2hlcygpO1xuICAgICAgICB9XG5cbiAgICAgICAgdXBkYXRlQ2xlYXJCdXR0b24oKTtcbiAgICAgIH07XG5cbiAgICAgIGNvbnN0IHNob3dOb01hdGNoZXMgPSAoKSA9PiB7XG4gICAgICAgIC8vIFJlc2V0IHpvb20gbGV2ZWxcbiAgICAgICAgY29uc3QgbmV3Wm9vbVRyYW5zZm9ybSA9IGQzLnpvb21JZGVudGl0eS50cmFuc2xhdGUoMCwgMCkuc2NhbGUoMSk7XG4gICAgICAgIHN2Z1xuICAgICAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgICAgICAuZHVyYXRpb24oNzUwKVxuICAgICAgICAgIC5jYWxsKHpvb20udHJhbnNmb3JtLCBuZXdab29tVHJhbnNmb3JtKTtcbiAgICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgICAgIC8vIERpc2FibGUgbmF2aWdhdGlvbiBidXR0b25zXG4gICAgICAgIGlmIChwcmV2QnV0dG9uKSB7XG4gICAgICAgICAgcHJldkJ1dHRvbi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG5leHRCdXR0b24pIHtcbiAgICAgICAgICBuZXh0QnV0dG9uLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIFNob3cgXCJubyBtYXRjaGVzIGZvdW5kXCIgdGV4dCB3aXRoIGZhZGUtaW4gdHJhbnNpdGlvblxuICAgICAgICBjb25zdCBub01hdGNoZXNUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ25vTWF0Y2hlc1RleHQnKTtcbiAgICAgICAgaWYgKG5vTWF0Y2hlc1RleHQgJiYgc2VhcmNoSW5wdXQudmFsdWUgIT09ICcnKSB7XG4gICAgICAgICAgbm9NYXRjaGVzVGV4dC5jbGFzc0xpc3QuYWRkKCdzaG93Jyk7XG4gICAgICAgICAgLy8gRmFkZSBhd2F5IGFmdGVyIGEgZmV3IHNlY29uZHNcbiAgICAgICAgICBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgICAgIC8vIEhpZGUgXCJubyBtYXRjaGVzIGZvdW5kXCIgdGV4dCB3aXRoIGZhZGUtb3V0IHRyYW5zaXRpb25cbiAgICAgICAgICAgIG5vTWF0Y2hlc1RleHQuY2xhc3NMaXN0LnJlbW92ZSgnc2hvdycpO1xuICAgICAgICAgIH0sIDMwMDApO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBuYXZpZ2F0ZU5leHQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50TWF0Y2hJbmRleCA8IG1hdGNoaW5nTm9kZXMubGVuZ3RoIC0gMSkge1xuICAgICAgICAgIGN1cnJlbnRNYXRjaEluZGV4Kys7XG4gICAgICAgICAgc2hvd0N1cnJlbnRNYXRjaCgpO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBuYXZpZ2F0ZVByZXZpb3VzID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudE1hdGNoSW5kZXggPiAwKSB7XG4gICAgICAgICAgY3VycmVudE1hdGNoSW5kZXgtLTtcbiAgICAgICAgICBzaG93Q3VycmVudE1hdGNoKCk7XG4gICAgICAgIH1cbiAgICAgIH07XG5cbiAgICAgIGNvbnN0IGNsZWFyU2VhcmNoSW5wdXQgPSAoKSA9PiB7XG4gICAgICAgIHNlYXJjaElucHV0LnZhbHVlID0gJyc7XG4gICAgICAgIHNlYXJjaElucHV0LmZvY3VzKCk7XG4gICAgICAgIHVwZGF0ZUNsZWFyQnV0dG9uKCk7XG4gICAgICAgIG1hdGNoaW5nTm9kZXMgPSBbXTtcbiAgICAgICAgY3VycmVudE1hdGNoSW5kZXggPSAtMTtcbiAgICAgICAgLy8gUmVtb3ZlIGFueSBwcmV2aW91c2x5IGFkZGVkIGJhY2tncm91bmQgY2lyY2xlXG4gICAgICAgIGQzLnNlbGVjdEFsbCgnY2lyY2xlLmhpZ2hsaWdodC1iYWNrZ3JvdW5kJykucmVtb3ZlKCk7XG5cbiAgICAgICAgLy8gRGlzYWJsZSB0aGUgbmV4dEJ1dHRvbiAmIHByZXZCdXR0b25cbiAgICAgICAgY29uc3QgbmV4dEJ1dHRvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKFxuICAgICAgICAgICduZXh0QnV0dG9uJ1xuICAgICAgICApIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgICAgICBuZXh0QnV0dG9uLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgICAgY29uc3QgcHJldkJ1dHRvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKFxuICAgICAgICAgICdwcmV2QnV0dG9uJ1xuICAgICAgICApIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgICAgICBwcmV2QnV0dG9uLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgIH07XG5cbiAgICAgIGNvbnN0IHVwZGF0ZUNsZWFyQnV0dG9uID0gKCkgPT4ge1xuICAgICAgICBjbGVhckJ1dHRvbi5kaXNhYmxlZCA9IHNlYXJjaElucHV0LnZhbHVlLnRyaW0oKS5sZW5ndGggPT09IDA7XG4gICAgICB9O1xuXG4gICAgICAvLyBXZSByZXNldCB0aGUgc2VhcmNoIHdoZW4gd2UgcmVzZXQgdGhlIGRhdGFcbiAgICAgIGlmICh0aGlzLnJlc2V0U2VhcmNoKSB7XG4gICAgICAgIGNsZWFyU2VhcmNoSW5wdXQoKTtcbiAgICAgICAgdGhpcy5yZXNldFNlYXJjaCA9IGZhbHNlO1xuICAgICAgfVxuXG4gICAgICBzZWFyY2hJbnB1dC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsIHVwZGF0ZUNsZWFyQnV0dG9uKTtcbiAgICAgIHNlYXJjaEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHBlcmZvcm1TZWFyY2gpO1xuICAgICAgY2xlYXJCdXR0b24uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBjbGVhclNlYXJjaElucHV0KTtcbiAgICAgIHNlYXJjaElucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBoYW5kbGVTZWFyY2gpO1xuICAgICAgbmV4dEJ1dHRvbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG5hdmlnYXRlTmV4dCk7XG4gICAgICBwcmV2QnV0dG9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgbmF2aWdhdGVQcmV2aW91cyk7XG4gICAgfVxuICAgIC8vIEZvciBhcnJvd3NcbiAgICB0aGlzLmluaXREZWZpbml0aW9ucyhzdmcpO1xuXG4gICAgY29uc3QgeyBzaW11bGF0aW9uLCBsaW5rRm9yY2UgfSA9IHRoaXMuZm9yY2VTaW11bGF0aW9uKF9kMywge1xuICAgICAgd2lkdGg6ICtzdmcuYXR0cignd2lkdGgnKSxcbiAgICAgIGhlaWdodDogK3N2Zy5hdHRyKCdoZWlnaHQnKSxcbiAgICB9KTtcblxuICAgIC8vIEJydXNoIFN0YXJ0XG4gICAgY29uc3QgZ0JydXNoSG9sZGVyID0gc3ZnLmFwcGVuZDxTVkdHRWxlbWVudD4oJ2cnKTtcblxuICAgIGNvbnN0IGJydXNoID0gZDNcbiAgICAgIC5icnVzaDx1bmtub3duPigpXG4gICAgICAub24oJ3N0YXJ0JywgKCkgPT4ge1xuICAgICAgICB0aGlzLmJydXNoaW5nID0gdHJ1ZTtcblxuICAgICAgICBub2RlRW50ZXIuZWFjaCgoZCkgPT4ge1xuICAgICAgICAgIGQucHJldmlvdXNseVNlbGVjdGVkID0gQm9vbGVhbih0aGlzLnNoaWZ0S2V5ICYmIGQuc2VsZWN0ZWQpO1xuICAgICAgICB9KTtcblxuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG5cbiAgICAgICAgLy8gQXBwbHkgc3R5bGluZyBmb3IgdGhlIHJlY3Quc2VsZWN0aW9uXG4gICAgICAgIGQzLnNlbGVjdEFsbCgncmVjdC5zZWxlY3Rpb24nKVxuICAgICAgICAgIC5zdHlsZSgnc3Ryb2tlJywgJ25vbmUnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICdzdGVlbGJsdWUnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbC1vcGFjaXR5JywgMC40KTtcbiAgICAgIH0pXG4gICAgICAub24oJ2JydXNoJywgKCkgPT4ge1xuICAgICAgICBjb25zdCBzZWxlY3Rpb24gPSBkMy5ldmVudC5zZWxlY3Rpb24gYXMgW1tudW1iZXIsIG51bWJlcl0sIFtudW1iZXIsIG51bWJlcl1dIHwgbnVsbDtcbiAgICAgICAgdGhpcy5leHRlbnQgPSBzZWxlY3Rpb247XG4gICAgICAgIGlmICghZDMuZXZlbnQuc291cmNlRXZlbnQgfHwgIXNlbGVjdGlvbiB8fCAhdGhpcy5icnVzaE1vZGUpIHJldHVybjtcbiAgICAgICAgaWYgKCFjdXJyZW50Wm9vbSkgcmV0dXJuO1xuXG4gICAgICAgIG5vZGVFbnRlclxuICAgICAgICAgIC5jbGFzc2VkKCdzZWxlY3RlZCcsIChkKSA9PiB7XG4gICAgICAgICAgICBpZiAoZC54ID09PSB1bmRlZmluZWQgfHwgZC55ID09PSB1bmRlZmluZWQpIHtcbiAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgY29uc3QgaXNJblNlbGVjdGlvbiA9XG4gICAgICAgICAgICAgIHNlbGVjdGlvblswXVswXSA8PSBkLnggKiBjdXJyZW50Wm9vbS5rICsgY3VycmVudFpvb20ueCAmJlxuICAgICAgICAgICAgICBkLnggKiBjdXJyZW50Wm9vbS5rICsgY3VycmVudFpvb20ueCA8IHNlbGVjdGlvblsxXVswXSAmJlxuICAgICAgICAgICAgICBzZWxlY3Rpb25bMF1bMV0gPD0gZC55ICogY3VycmVudFpvb20uayArIGN1cnJlbnRab29tLnkgJiZcbiAgICAgICAgICAgICAgZC55ICogY3VycmVudFpvb20uayArIGN1cnJlbnRab29tLnkgPCBzZWxlY3Rpb25bMV1bMV07XG4gICAgICAgICAgICByZXR1cm4gKGQuc2VsZWN0ZWQgPSBCb29sZWFuKGQucHJldmlvdXNseVNlbGVjdGVkKSAhPT0gaXNJblNlbGVjdGlvbik7XG4gICAgICAgICAgfSlcbiAgICAgICAgICAuc2VsZWN0KCcubm9kZVRleHQnKVxuICAgICAgICAgIC5jbGFzc2VkKCdzZWxlY3RlZCcsIChkKSA9PiBCb29sZWFuKGQuc2VsZWN0ZWQpKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsIChkKSA9PiAoZC5zZWxlY3RlZCA/ICdibHVlJyA6ICcjOTk5JykpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIChkKSA9PiAoZC5zZWxlY3RlZCA/IDcwMCA6IDQwMCkpO1xuXG4gICAgICAgIHRoaXMuZXh0ZW50ID0gZDMuZXZlbnQuc2VsZWN0aW9uO1xuICAgICAgfSlcbiAgICAgIC5vbignZW5kJywgKCkgPT4ge1xuICAgICAgICBpZiAoIWQzLmV2ZW50LnNvdXJjZUV2ZW50IHx8ICF0aGlzLmV4dGVudCB8fCAhdGhpcy5nQnJ1c2gpIHJldHVybjtcblxuICAgICAgICB0aGlzLmdCcnVzaC5jYWxsKGJydXNoLm1vdmUsIG51bGwpO1xuICAgICAgICBpZiAoIXRoaXMuYnJ1c2hNb2RlKSB7XG4gICAgICAgICAgLy8gdGhlIHNoaWZ0IGtleSBoYXMgYmVlbiByZWxlYXNlIGJlZm9yZSB3ZSBlbmRlZCBvdXIgYnJ1c2hpbmdcbiAgICAgICAgICB0aGlzLmdCcnVzaC5yZW1vdmUoKTtcbiAgICAgICAgICB0aGlzLmdCcnVzaCA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5icnVzaGluZyA9IGZhbHNlO1xuXG4gICAgICAgIG5vZGVFbnRlclxuICAgICAgICAgIC5zZWxlY3Q8U1ZHVGV4dEVsZW1lbnQ+KCcubm9kZVRleHQnKVxuICAgICAgICAgIC5maWx0ZXIoZnVuY3Rpb24gKCkge1xuICAgICAgICAgICAgcmV0dXJuICF0aGlzLnBhcmVudEVsZW1lbnQ/LmNsYXNzTGlzdC5jb250YWlucygnc2VsZWN0ZWQnKTtcbiAgICAgICAgICB9KVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcblxuICAgICAgICBjb25zdCB0b3RhbFNpemUgPSBub2RlRW50ZXIuc2l6ZSgpO1xuICAgICAgICBjb25zdCBub25TZWxlY3RlZE5vZGVzID0gZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXI6bm90KC5zZWxlY3RlZCknKTtcbiAgICAgICAgY29uc3QgY291bnQgPSBub25TZWxlY3RlZE5vZGVzLnNpemUoKTtcbiAgICAgICAgY29uc3Qgbm90U2VsZWN0ZWRTaXplID0gdG90YWxTaXplIC0gY291bnQ7XG5cbiAgICAgICAgaWYgKG5vdFNlbGVjdGVkU2l6ZSA9PT0gdG90YWxTaXplKSB7XG4gICAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkXCI+PC9pPic7XG4gICAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzAuNjUnO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLmlubmVySFRNTCA9ICc8aSBjbGFzcz1cImJpIGJpLWdyaWQtZmlsbFwiPjwvaT4nO1xuICAgICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBjb3VudHMgbnVtYmVyIG9mIHNlbGVjdGVkIGNsYXNzZXMgdG8gbm90IGV4Y2VlZCAyXG4gICAgICAgIGNvbnN0IHNlbGVjdGVkU2l6ZSA9IG5vZGVFbnRlci5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJykuc2l6ZSgpO1xuICAgICAgICBpZiAoc2VsZWN0ZWRTaXplIDw9IDIpIHtcbiAgICAgICAgICAvLyBnZXQgZGF0YSBmcm9tIG5vZGVcbiAgICAgICAgICBjb25zdCBsb2NhbHNlbGVjdGVkTm9kZXNBcnJheSA9IG5vZGVFbnRlclxuICAgICAgICAgICAgLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcuc2VsZWN0ZWQnKVxuICAgICAgICAgICAgLmRhdGEoKTtcbiAgICAgICAgICBjb25zdCBmaWx0ZXJJZCA9IGxvY2Fsc2VsZWN0ZWROb2Rlc0FycmF5LmZpbHRlcigoeCkgPT4geCk7XG4gICAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChmaWx0ZXJJZCk7XG4gICAgICAgICAgcmV0dXJuIGZpbHRlcklkO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoW10pO1xuICAgICAgICB9XG4gICAgICB9KTtcblxuICAgIGNvbnN0IGtleXVwID0gKCkgPT4ge1xuICAgICAgdGhpcy5zaGlmdEtleSA9IGZhbHNlO1xuICAgICAgdGhpcy5icnVzaE1vZGUgPSBmYWxzZTtcbiAgICAgIGlmICh0aGlzLmdCcnVzaCAmJiAhdGhpcy5icnVzaGluZykge1xuICAgICAgICAvLyBvbmx5IHJlbW92ZSB0aGUgYnJ1c2ggaWYgd2UncmUgbm90IGFjdGl2ZWx5IGJydXNoaW5nXG4gICAgICAgIC8vIG90aGVyd2lzZSBpdCdsbCBiZSByZW1vdmVkIHdoZW4gdGhlIGJydXNoaW5nIGVuZHNcbiAgICAgICAgdGhpcy5nQnJ1c2gucmVtb3ZlKCk7XG4gICAgICAgIHRoaXMuZ0JydXNoID0gbnVsbDtcbiAgICAgIH1cbiAgICB9O1xuXG4gICAgY29uc3Qga2V5ZG93biA9ICgpID0+IHtcbiAgICAgIC8vIEFsbG93cyB1cyB0byB0dXJuIG9mZiBkZWZhdWx0IGxpc3RlbmVycyBmb3Iga2V5TW9kaWZpZXJzKHNoaWZ0KVxuICAgICAgYnJ1c2guZmlsdGVyKCgpID0+IGQzLmV2ZW50LnNoaWZ0S2V5KTtcbiAgICAgIGJydXNoLmtleU1vZGlmaWVycyhmYWxzZSk7XG4gICAgICAvLyBob2xkaW5nIHNoaWZ0IGtleVxuICAgICAgaWYgKGQzLmV2ZW50LmtleUNvZGUgPT09IDE2KSB7XG4gICAgICAgIHRoaXMuc2hpZnRLZXkgPSB0cnVlO1xuXG4gICAgICAgIGlmICghdGhpcy5nQnJ1c2gpIHtcbiAgICAgICAgICB0aGlzLmJydXNoTW9kZSA9IHRydWU7XG4gICAgICAgICAgY29uc3QgYnJ1c2hTZWxlY3Rpb24gPSBnQnJ1c2hIb2xkZXIuYXBwZW5kPFNWR0dFbGVtZW50PignZycpLmF0dHIoJ2NsYXNzJywgJ2JydXNoJyk7XG4gICAgICAgICAgdGhpcy5nQnJ1c2ggPSBicnVzaFNlbGVjdGlvbjtcbiAgICAgICAgICBicnVzaFNlbGVjdGlvbi5jYWxsKGJydXNoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH07XG5cbiAgICBkMy5zZWxlY3QoJ2JvZHknKS5vbigna2V5ZG93bicsIGtleWRvd24pLm9uKCdrZXl1cCcsIGtleXVwKTtcbiAgICAvLyBCcnVzaCBFbmRcblxuICAgIGNvbnN0IGZpbHRlcmVkTGluZSA9IHRoaXMubGlua3MuZmlsdGVyKFxuICAgICAgKHsgc291cmNlLCB0YXJnZXQgfSwgaW5kZXgsIGxpbmtzQXJyYXkpID0+IHtcbiAgICAgICAgLy8gRmlsdGVyIG91dCBhbnkgb2JqZWN0cyB0aGF0IGhhdmUgbWF0Y2hpbmcgc291cmNlIGFuZCB0YXJnZXQgcHJvcGVydHkgdmFsdWVzXG4gICAgICAgIC8vIFRvIGRpc3BsYXkgb25seSBvbmUgbGluZSAocGFyZW50TGluZVN0eWxlKSAtIHJlbW92ZXMgaHRtbCBibG9hdCBhbmQgYSBkYXJrZW5lZCBsaW5lXG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgaW5kZXggPT09XG4gICAgICAgICAgbGlua3NBcnJheS5maW5kSW5kZXgoXG4gICAgICAgICAgICAob2JqKSA9PiBvYmouc291cmNlID09PSBzb3VyY2UgJiYgb2JqLnRhcmdldCA9PT0gdGFyZ2V0XG4gICAgICAgICAgKVxuICAgICAgICApO1xuICAgICAgfVxuICAgICk7XG5cbiAgICBjb25zdCBsaW5rID0gem9vbUNvbnRhaW5lclxuICAgICAgLnNlbGVjdEFsbDxTVkdMaW5lRWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCdsaW5lJylcbiAgICAgIC5kYXRhKGZpbHRlcmVkTGluZSwgZWRnZUtleSk7XG5cbiAgICBjb25zdCBsaW5rRW50ZXIgPSBsaW5rXG4gICAgICAuam9pbjxTVkdMaW5lRWxlbWVudD4oJ2xpbmUnKVxuICAgICAgLnN0eWxlKCdzdHJva2UnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoZC5wYXJlbnRMaW5lU3R5bGUgPT09ICdTb2xpZCcpIHtcbiAgICAgICAgICByZXR1cm4gJyM3NzcnO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHJldHVybiAnI2I0YjRiNCc7XG4gICAgICAgIH1cbiAgICAgIH0pXG4gICAgICAuc3R5bGUoJ3N0cm9rZS1vcGFjaXR5JywgJy42JylcbiAgICAgIC5zdHlsZSgnc3Ryb2tlLWRhc2hhcnJheScsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmIChkLnBhcmVudExpbmVTdHlsZSA9PT0gJ0RvdHRlZCcpIHtcbiAgICAgICAgICByZXR1cm4gJzgsNSc7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9KVxuICAgICAgLnN0eWxlKCdzdHJva2Utd2lkdGgnLCAnMnB4JylcbiAgICAgIC5hdHRyKCdjbGFzcycsICdsaW5rJylcbiAgICAgIC5hdHRyKCdpZCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGNvbnN0IHN1ZmZpeCA9ICdfbGluZSc7XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGQuc291cmNlID8gZC5zb3VyY2UgOiAnJztcbiAgICAgICAgY29uc3QgdGFyZ2V0ID0gZC50YXJnZXQgPyBkLnRhcmdldCA6ICcnO1xuICAgICAgICByZXR1cm4gYCR7c291cmNlfV8ke3RhcmdldH0ke3N1ZmZpeH1gO1xuICAgICAgfSlcbiAgICAgIC5hdHRyKCdtYXJrZXItZW5kJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgaWYgKGQucGFyZW50U291cmNlQXJyb3cgPT09IHRydWUpIHtcbiAgICAgICAgICByZXR1cm4gJ3VybCgjYXJyb3doZWFkU291cmNlKSc7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9KVxuICAgICAgLmF0dHIoJ21hcmtlci1zdGFydCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmIChkLnBhcmVudFRhcmdldEFycm93ID09PSB0cnVlKSB7XG4gICAgICAgICAgcmV0dXJuICd1cmwoI2Fycm93aGVhZFRhcmdldCknO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSk7XG5cbiAgICBsaW5rXG4gICAgICAuc2VsZWN0QWxsPFNWR1RpdGxlRWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCd0aXRsZScpXG4gICAgICAuZGF0YSgoZCkgPT4gW2RdKVxuICAgICAgLmpvaW4oJ3RpdGxlJylcbiAgICAgIC50ZXh0KChkKSA9PiBBcnJheS5pc0FycmF5KGQubGFiZWwpID8gZC5sYWJlbC5qb2luKCcsICcpIDogZC5sYWJlbCA/PyAnJyk7XG5cbiAgICBjb25zdCBlZGdlcGF0aHMgPSB6b29tQ29udGFpbmVyXG4gICAgICAuc2VsZWN0QWxsPFNWR1BhdGhFbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oJ3BhdGguZWRnZXBhdGgnKVxuICAgICAgLmRhdGEodGhpcy5saW5rcywgbGlua0tleSk7XG5cbiAgICBjb25zdCBlZGdlcGF0aHNFbnRlciA9IGVkZ2VwYXRoc1xuICAgICAgLmpvaW48U1ZHUGF0aEVsZW1lbnQ+KCdzdmc6cGF0aCcpXG4gICAgICAuYXR0cignY2xhc3MnLCAnZWRnZXBhdGgnKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDApXG4gICAgICAuYXR0cignc3Ryb2tlLW9wYWNpdHknLCAwKVxuICAgICAgLmF0dHIoJ2lkJywgKGQpID0+IGBlZGdlcGF0aF8ke2xpbmtLZXkoZCl9YCk7XG5cbiAgICBjb25zdCBlZGdlbGFiZWxzID0gem9vbUNvbnRhaW5lclxuICAgICAgLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCd0ZXh0LmVkZ2VsYWJlbCcpXG4gICAgICAuZGF0YSh0aGlzLmxpbmtzLCBsaW5rS2V5KTtcblxuICAgIGNvbnN0IGVkZ2VsYWJlbHNFbnRlciA9IGVkZ2VsYWJlbHNcbiAgICAgIC5lbnRlcigpXG4gICAgICAuYXBwZW5kPFNWR1RleHRFbGVtZW50PigndGV4dCcpXG4gICAgICAuYXR0cignY2xhc3MnLCAnZWRnZWxhYmVsJyk7XG4gICAgY29uc3QgZWRnZWxhYmVsc01lcmdlZCA9IGVkZ2VsYWJlbHNFbnRlci5tZXJnZShlZGdlbGFiZWxzKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ2VkZ2VsYWJlbCcpXG4gICAgICAuYXR0cignaWQnLCAoZCkgPT4gYCR7bGlua0tleShkKX1fdGV4dGApXG4gICAgICAuc3R5bGUoJ3RleHQtYW5jaG9yJywgJ21pZGRsZScpXG4gICAgICAuYXR0cignZm9udC1zaXplJywgMTQpXG4gICAgICAuYXR0cignZHknLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICByZXR1cm4gZC5keSA/PyAwO1xuICAgICAgfSk7XG5cbiAgICBzdmcuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oJy5lZGdlbGFiZWwnKS5vbignZGJsY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBkYmxDbGljayA9IGQzLnNlbGVjdDxTVkdUZXh0RWxlbWVudCwgVmlzdWFsaXNlckxpbms+KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0IGFzIFNWR1RleHRFbGVtZW50KS5kYXRhKCk7XG4gICAgICB0aGlzLmRibENsaWNrTGlua1BheWxvYWQubmV4dChkYmxDbGljayk7XG4gICAgfSk7XG5cbiAgICBjb25zdCB0ZXh0UGF0aHMgPSBlZGdlbGFiZWxzTWVyZ2VkXG4gICAgICAuc2VsZWN0QWxsPFNWR1RleHRQYXRoRWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCd0ZXh0UGF0aCcpXG4gICAgICAuZGF0YSgoZCkgPT4gW2RdKVxuICAgICAgLmpvaW48U1ZHVGV4dFBhdGhFbGVtZW50PigndGV4dFBhdGgnKVxuICAgICAgLmF0dHIoJ3hsaW5rOmhyZWYnLCAoZCkgPT4gYCNlZGdlcGF0aF8ke2xpbmtLZXkoZCl9YClcbiAgICAgIC5zdHlsZSgnY3Vyc29yJywgJ3BvaW50ZXInKVxuICAgICAgLmF0dHIoJ2RvbWluYW50LWJhc2VsaW5lJywgJ2JvdHRvbScpXG4gICAgICAuYXR0cignc3RhcnRPZmZzZXQnLCAnNTAlJylcbiAgICAgIC50ZXh0KChkKSA9PiBBcnJheS5pc0FycmF5KGQubGFiZWwpID8gZC5sYWJlbC5qb2luKCcsICcpIDogZC5sYWJlbCA/PyAnJyk7XG5cbiAgICB0ZXh0UGF0aHNcbiAgICAgIC5zZWxlY3RBbGw8U1ZHVFNwYW5FbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oJ3RzcGFuLmZhJylcbiAgICAgIC5kYXRhKChkKSA9PiBkLmxpbmtJY29uID8gW2RdIDogW10pXG4gICAgICAuam9pbjxTVkdUU3BhbkVsZW1lbnQ+KCd0c3BhbicpXG4gICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzg1NjQwNCcpXG4gICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgJzcwMCcpXG4gICAgICAuYXR0cignY2xhc3MnLCAnZmEnKVxuICAgICAgLnRleHQoJyBcXHVmMGMxJyk7XG5cbiAgICAvLyBvbiBub3JtYWwgbGFiZWwgbGluayBjbGljayAtIGhpZ2hsaWdodCBsYWJlbHNcbiAgICBzdmcuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oJy5lZGdlbGFiZWwnKS5vbignY2xpY2snLCAoKSA9PiB7XG4gICAgICBfZDMuZXZlbnQuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICBub2RlRW50ZXIuZWFjaChmdW5jdGlvbiAoZCkge1xuICAgICAgICBkLnNlbGVjdGVkID0gZmFsc2U7XG4gICAgICAgIGQucHJldmlvdXNseVNlbGVjdGVkID0gZmFsc2U7XG4gICAgICB9KTtcbiAgICAgIG5vZGUuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmYWxzZSk7XG4gICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZC1maWxsXCI+PC9pPic7XG4gICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICB9XG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKTtcbiAgICAgIF9kMy5zZWxlY3QoX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQpLnN0eWxlKCdmaWxsJywgJ2JsdWUnKS5zdHlsZSgnZm9udC13ZWlnaHQnLCA3MDApO1xuICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChbXSk7XG4gICAgfSk7XG5cbiAgICAvLyBvbiByaWdodCBsYWJlbCBsaW5rIGNsaWNrIC0gaGlnaHRsaWdodCBsYWJlbHMgYW5kIHBhY2thZ2UgZGF0YSBmb3IgY29udGV4dCBtZW51XG4gICAgc3ZnLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCcuZWRnZWxhYmVsJykub24oJ2NvbnRleHRtZW51JywgKCkgPT4ge1xuICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChbXSk7XG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKTtcbiAgICAgIF9kMy5zZWxlY3QoX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQpLnN0eWxlKCdmaWxsJywgJ2JsdWUnKS5zdHlsZSgnZm9udC13ZWlnaHQnLCA3MDApO1xuICAgICAgY29uc3QgbG9jYWxTZWxlY3RlZExpbmtBcnJheSA9IGQzLnNlbGVjdDxTVkdUZXh0RWxlbWVudCwgVmlzdWFsaXNlckxpbms+KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0IGFzIFNWR1RleHRFbGVtZW50KS5kYXRhKCk7XG4gICAgICB0aGlzLnNlbGVjdGVkTGlua0FycmF5Lm5leHQobG9jYWxTZWxlY3RlZExpbmtBcnJheSk7XG4gICAgfSk7XG5cbiAgICBjb25zdCBub2RlID0gem9vbUNvbnRhaW5lci5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignZy5ub2RlLXdyYXBwZXInKS5kYXRhKHRoaXMubm9kZXMsIGZ1bmN0aW9uIChkKSB7XG4gICAgICByZXR1cm4gZC5pZDtcbiAgICB9KTtcblxuICAgIHpvb21Db250YWluZXIuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJ2cubm9kZS13cmFwcGVyJykuZGF0YSh0aGlzLm5vZGVzKS5leGl0KCkucmVtb3ZlKCk7XG5cbiAgICBjb25zdCBub2RlRW50ZXIgPSBub2RlXG4gICAgICAuam9pbjxTVkdHRWxlbWVudD4oJ2cnKVxuICAgICAgLmNhbGwoXG4gICAgICAgIF9kM1xuICAgICAgICAgIC5kcmFnPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oKVxuICAgICAgICAgIC5vbignc3RhcnQnLCBmdW5jdGlvbiBkcmFnc3RhcnRlZChkKSB7XG4gICAgICAgICAgICAvLyBFbmFibGUgdGhlIHNhdmUgJiByZXNldCBidG5cbiAgICAgICAgICAgIGlmIChyZXNldEJ0biAmJiBzYXZlQnRuKSB7XG4gICAgICAgICAgICAgIHJlc2V0QnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgICAgICAgICAgICAgc2F2ZUJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoIV9kMy5ldmVudC5hY3RpdmUpIHNpbXVsYXRpb24uYWxwaGFUYXJnZXQoMC45KS5yZXN0YXJ0KCk7XG5cbiAgICAgICAgICAgIGlmICghZC5zZWxlY3RlZCAmJiAhaXNTaGlmdEtleVByZXNzZWQoKSkge1xuICAgICAgICAgICAgICAvLyBpZiB0aGlzIG5vZGUgaXNuJ3Qgc2VsZWN0ZWQsIHRoZW4gd2UgaGF2ZSB0byB1bnNlbGVjdCBldmVyeSBvdGhlciBub2RlXG4gICAgICAgICAgICAgIG5vZGVFbnRlci5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBmYWxzZSk7XG4gICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAvLyByZW1vdmUgdGhlIHNlbGVjdGVkIHN0eWxpbmcgb24gb3RoZXIgbm9kZXMgYW5kIGxhYmVscyB3aGVuIHdlIGRyYWcgYSBub24tc2VsZWN0ZWQgbm9kZVxuICAgICAgICAgICAgICBfZDNcbiAgICAgICAgICAgICAgICAuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJylcbiAgICAgICAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICAgICAgICAgIF9kM1xuICAgICAgICAgICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBfZDMuc2VsZWN0KHRoaXMpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKCkge1xuICAgICAgICAgICAgICBkLnByZXZpb3VzbHlTZWxlY3RlZCA9IGQuc2VsZWN0ZWQ7XG4gICAgICAgICAgICAgIHJldHVybiAoZC5zZWxlY3RlZCA9IHRydWUpO1xuICAgICAgICAgICAgfSk7XG5cbiAgICAgICAgICAgIG5vZGVFbnRlclxuICAgICAgICAgICAgICAuZmlsdGVyKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIEJvb2xlYW4oZC5zZWxlY3RlZCk7XG4gICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgIC5lYWNoKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgICAgICAgICAgZC5meCA9IGQueCA/PyBudWxsO1xuICAgICAgICAgICAgICAgIGQuZnkgPSBkLnkgPz8gbnVsbDtcbiAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgfSlcbiAgICAgICAgICAub24oJ2RyYWcnLCBmdW5jdGlvbiBkcmFnZ2VkKCkge1xuICAgICAgICAgICAgbm9kZUVudGVyXG4gICAgICAgICAgICAgIC5maWx0ZXIoZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gQm9vbGVhbihkLnNlbGVjdGVkKTtcbiAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgLmVhY2goZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgICAgICAgICBkLmZ4ID0gKGQuZnggPz8gZC54ID8/IDApICsgX2QzLmV2ZW50LmR4O1xuICAgICAgICAgICAgICAgIGQuZnkgPSAoZC5meSA/PyBkLnkgPz8gMCkgKyBfZDMuZXZlbnQuZHk7XG4gICAgICAgICAgICAgIH0pO1xuICAgICAgICAgIH0pXG4gICAgICAgICAgLm9uKCdlbmQnLCAoZCkgPT4ge1xuICAgICAgICAgICAgaWYgKCFfZDMuZXZlbnQuYWN0aXZlKSB7XG4gICAgICAgICAgICAgIHNpbXVsYXRpb24uYWxwaGFUYXJnZXQoMC4zKS5yZXN0YXJ0KCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBkLmZ4ID0gZC54ID8/IG51bGw7XG4gICAgICAgICAgICBkLmZ5ID0gZC55ID8/IG51bGw7XG4gICAgICAgICAgICAvLyBTdWJzY3JpYmVzIHRvIHVwZGF0ZWQgZ3JhcGggcG9zaXRpb25zIGZvciBzYXZlXG4gICAgICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGEubmV4dChkYXRhKTtcbiAgICAgICAgICB9KVxuICAgICAgKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ25vZGUtd3JhcHBlcicpXG4gICAgICAuYXR0cignaWQnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICByZXR1cm4gZC5pZDtcbiAgICAgIH0pO1xuXG4gICAgc3ZnLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyJykub24oJ2RibGNsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgZGJsQ2xpY2sgPSBkMy5zZWxlY3Q8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPihfZDMuZXZlbnQuY3VycmVudFRhcmdldCBhcyBTVkdHRWxlbWVudCkuZGF0YSgpO1xuICAgICAgdGhpcy5kYmxDbGlja05vZGVQYXlsb2FkLm5leHQoZGJsQ2xpY2spO1xuICAgIH0pO1xuXG4gICAgLy8gbm9kZSBjbGljayBhbmQgY3RybCArIGNsaWNrXG4gICAgc3ZnLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyJykub24oJ2NsaWNrJywgKGQpID0+IHtcbiAgICAgIC8vIHNvIHdlIGRvbid0IGFjdGl2YXRlIHRoZSBjYW52YXMgLmNsaWNrIGV2ZW50XG4gICAgICBfZDMuZXZlbnQuc3RvcFByb3BhZ2F0aW9uKCk7XG5cbiAgICAgIC8vIHNldHRpbmcgdGhlIHNlbGVjdCBhdHRyaWJ1dGUgdG8gdGhlIG9iamVjdCBvbiBzaW5nbGUgc2VsZWN0IHNvIHdlIGNhbiBkcmFnIHRoZW1cbiAgICAgIGQuc2VsZWN0ZWQgPSB0cnVlO1xuXG4gICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZC1maWxsXCI+PC9pPic7XG4gICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICB9XG4gICAgICAvLyBJZiBjdHJsIGtleSBpcyBoZWxkIG9uIGNsaWNrXG4gICAgICBpZiAoX2QzLmV2ZW50LmN0cmxLZXkpIHtcbiAgICAgICAgLy8gdG9nZ2xlIHRoZSBjbGFzcyBvbiBhbmQgb2ZmIHdoZW4gY3RybCBjbGljayBpcyBhY3RpdmVcbiAgICAgICAgY29uc3QgY2xpY2tlZE5vZGUgPSBkMy5zZWxlY3QoX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQpO1xuICAgICAgICBjb25zdCBpc1NlbGVjdGVkID0gY2xpY2tlZE5vZGUuY2xhc3NlZCgnc2VsZWN0ZWQnKTtcbiAgICAgICAgY2xpY2tlZE5vZGUuY2xhc3NlZCgnc2VsZWN0ZWQnLCAhaXNTZWxlY3RlZCk7XG4gICAgICAgIGQuc2VsZWN0ZWQgPSAhaXNTZWxlY3RlZDtcbiAgICAgICAgZC5wcmV2aW91c2x5U2VsZWN0ZWQgPSAhaXNTZWxlY3RlZDtcblxuICAgICAgICBjb25zdCB0b3RhbFNpemUgPSBub2RlRW50ZXIuc2l6ZSgpO1xuICAgICAgICBjb25zdCBub25TZWxlY3RlZE5vZGVzID0gZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXI6bm90KC5zZWxlY3RlZCknKTtcbiAgICAgICAgY29uc3QgY291bnQgPSBub25TZWxlY3RlZE5vZGVzLnNpemUoKTtcbiAgICAgICAgY29uc3Qgbm90U2VsZWN0ZWRTaXplID0gdG90YWxTaXplIC0gY291bnQ7XG5cbiAgICAgICAgaWYgKG5vdFNlbGVjdGVkU2l6ZSA9PT0gdG90YWxTaXplKSB7XG4gICAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkXCI+PC9pPic7XG4gICAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzAuNjUnO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICAvLyByZW1vdmUgdGhlIHNpbmdsZSBjbGljayBzdHlsaW5nIG9uIG90aGVyIG5vZGVzIGFuZCBsYWJlbHNcbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKTtcbiAgICAgICAgc3ZnXG4gICAgICAgICAgLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcuc2VsZWN0ZWQnKVxuICAgICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgJ2JsdWUnKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA3MDApO1xuICAgICAgICAvLyBjb3VudHMgbnVtYmVyIG9mIHNlbGVjdGVkIGNsYXNzZXMgdG8gbm90IGV4Y2VlZCAyXG4gICAgICAgIGNvbnN0IHNlbGVjdGVkU2l6ZSA9IHN2Zy5zZWxlY3RBbGwoJy5zZWxlY3RlZCcpLnNpemUoKTtcblxuICAgICAgICBpZiAoc2VsZWN0ZWRTaXplIDw9IDIpIHtcbiAgICAgICAgICAvLyBBcyB3ZSBhbGxvdyBmb3Igc2luZ2xlIGNsaWNrIHdpdGhvdXQgYSBjdHJsK2NsaWNrIHRvIHNlbGVjdCB0d28gbm9kZXMsIHdlIGhhdmUgdG8gYXBwbHkgZC5zZWxlY3RlZCB0byBpdFxuICAgICAgICAgIF9kM1xuICAgICAgICAgICAgLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcuc2VsZWN0ZWQnKVxuICAgICAgICAgICAgLmF0dHIoJ3NlbGVjdGVkJywgdHJ1ZSlcbiAgICAgICAgICAgIC5lYWNoKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgICAgICAgIGlmIChkKSB7XG4gICAgICAgICAgICAgICAgZC5zZWxlY3RlZCA9IHRydWU7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgIC8vIGdldCBkYXRhIGZyb20gbm9kZVxuICAgICAgICAgIGNvbnN0IGxvY2Fsc2VsZWN0ZWROb2Rlc0FycmF5ID0gX2QzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcuc2VsZWN0ZWQnKS5kYXRhKCk7XG4gICAgICAgICAgY29uc3QgZmlsdGVySWQgPSBsb2NhbHNlbGVjdGVkTm9kZXNBcnJheS5maWx0ZXIoKHgpID0+IHgpO1xuICAgICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoZmlsdGVySWQpO1xuICAgICAgICAgIHJldHVybiBmaWx0ZXJJZDtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHN2Zy5zZWxlY3RBbGwoJy5ub2RlLXdyYXBwZXInKS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZhbHNlKTtcbiAgICAgICAgZDMuc2VsZWN0KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0KS5jbGFzc2VkKCdzZWxlY3RlZCcsIHRydWUpO1xuICAgICAgICBub2RlRW50ZXIuZWFjaChmdW5jdGlvbiAoZCkge1xuICAgICAgICAgIGQuc2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgICAgICBkLnByZXZpb3VzbHlTZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgICB9KTtcbiAgICAgIH1cblxuICAgICAgLy8gcmVtb3ZlIHN0eWxlIGZyb20gc2VsZWN0ZWQgbm9kZSBiZWZvcmUgdGhlIGNsYXNzIGlzIHJlbW92ZWRcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcuc2VsZWN0ZWQnKVxuICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgLy8gUmVtb3ZlIHN0eWxlcyBmcm9tIGFsbCBvdGhlciBub2RlcyBhbmQgbGFiZWxzIG9uIHNpbmdsZSBsZWZ0IGNsaWNrXG4gICAgICBfZDMuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJykuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICAvLyBBZGQgc3R5bGUgb24gc2luZ2xlIGxlZnQgY2xpY2tcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0KVxuICAgICAgICAuc2VsZWN0KCcubm9kZVRleHQnKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA3MDApO1xuICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChbXSk7XG5cbiAgICAgIHJldHVybiBudWxsO1xuICAgIH0pO1xuXG4gICAgLy8gUmlnaHQgY2xpY2sgb24gYSBub2RlIGhpZ2hsaWdodHMgZm9yIGNvbnRleHQgbWVudVxuICAgIHN2Zy5zZWxlY3RBbGwoJy5ub2RlLXdyYXBwZXInKS5vbignY29udGV4dG1lbnUnLCAoKSA9PiB7XG4gICAgICBjb25zdCB0YXJnZXQgPSBfZDMuZXZlbnQuY3VycmVudFRhcmdldCBhcyBTVkdHRWxlbWVudDtcbiAgICAgIGNvbnN0IHNlbGVjdGVkTm9kZXMgPSBzdmdcbiAgICAgICAgLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyLnNlbGVjdGVkJylcbiAgICAgICAgLmRhdGEoKTtcbiAgICAgIGNvbnN0IHRhcmdldElzU2VsZWN0ZWQgPSBzZWxlY3RlZE5vZGVzLnNvbWUoKHNlbGVjdGVkTm9kZSkgPT4gc2VsZWN0ZWROb2RlLmlkID09PSB0YXJnZXQuaWQpO1xuXG4gICAgICBpZiAoc2VsZWN0ZWROb2Rlcy5sZW5ndGggPT09IDIgJiYgdGFyZ2V0SXNTZWxlY3RlZCkge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KHNlbGVjdGVkTm9kZXMpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gQ2xlYXIgYW55IHByZXZpb3VzIHNlbGVjdGlvbiBiZWZvcmUgc2hvd2luZyB0aGUgc2luZ2xlLW5vZGUgY29udGV4dCBtZW51LlxuICAgICAgICBzdmcuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXIuc2VsZWN0ZWQnKVxuICAgICAgICAgIC5jbGFzc2VkKCdzZWxlY3RlZCcsIGZhbHNlKVxuICAgICAgICAgIC5lYWNoKChzZWxlY3RlZE5vZGUpID0+IHtcbiAgICAgICAgICAgIHNlbGVjdGVkTm9kZS5zZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgICAgICAgc2VsZWN0ZWROb2RlLnByZXZpb3VzbHlTZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgICAgIH0pO1xuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KFtdKTtcbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgICAgLy8gQWRkIHN0eWxlIG9uIHNpbmdsZSByaWdodCBjbGlja1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0KVxuICAgICAgICAgIC5zZWxlY3QoJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgJ2JsdWUnKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA3MDApO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy9jbGljayBvbiBjYW52YXMgdG8gcmVtb3ZlIHNlbGVjdGVkIG5vZGVzXG4gICAgc3ZnLm9uKCdjbGljaycsICgpID0+IHtcbiAgICAgIG5vZGVFbnRlci5lYWNoKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGQuc2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgICAgZC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgIH0pO1xuICAgICAgbm9kZS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZhbHNlKTtcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcuc2VsZWN0ZWQnKVxuICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgX2QzLnNlbGVjdEFsbCgnLnNlbGVjdGVkJykuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmYWxzZSk7XG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KFtdKTtcbiAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIG5vZGVFbnRlclxuICAgICAgLmZpbHRlcihmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoIWQuaW1hZ2VVcmwgfHwgZC5pbWFnZVVybCA9PT0gJycpIHtcbiAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICB9KVxuICAgICAgLmFwcGVuZCgnaW1hZ2UnKVxuICAgICAgLmF0dHIoJ3hsaW5rOmhyZWYnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICByZXR1cm4gZC5pbWFnZVVybDtcbiAgICAgIH0pXG4gICAgICAuYXR0cigneCcsIC0xNSlcbiAgICAgIC5hdHRyKCd5JywgLTYwKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgY29uc3Qgc3VmZml4ID0gJ2ltYWdlJztcbiAgICAgICAgY29uc3QgaWQgPSBkLmlkID8gZC5pZCA6ICcnO1xuICAgICAgICByZXR1cm4gYCR7aWR9XyR7c3VmZml4fWA7XG4gICAgICB9KVxuICAgICAgLmF0dHIoJ2lkJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgY29uc3QgaWQgPSBkLmlkID8gZC5pZCA6ICcnO1xuICAgICAgICByZXR1cm4gYCR7aWR9YDtcbiAgICAgIH0pXG4gICAgICAuYXR0cignd2lkdGgnLCAzMilcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCAzMilcbiAgICAgIC5hdHRyKCdjbGFzcycsICdpbWFnZScpXG4gICAgICAuc3R5bGUoJ2N1cnNvcicsICdwb2ludGVyJyk7XG5cbiAgICBub2RlRW50ZXJcbiAgICAgIC5maWx0ZXIoZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgaWYgKCFkLmljb24gfHwgZC5pY29uID09PSAnJykge1xuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0pXG4gICAgICAuYXBwZW5kKCd0ZXh0JylcbiAgICAgIC50ZXh0KGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIHJldHVybiBkLmljb247XG4gICAgICB9KVxuICAgICAgLmF0dHIoJ3gnLCAtMTgpXG4gICAgICAuYXR0cigneScsIC0zMClcbiAgICAgIC5hdHRyKCdjbGFzcycsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGNvbnN0IHN1ZmZpeCA9ICdpY29uJztcbiAgICAgICAgY29uc3QgaWQgPSBkLmlkID8gZC5pZCA6ICcnO1xuICAgICAgICByZXR1cm4gYCR7aWR9XyR7c3VmZml4fSBmYWA7XG4gICAgICB9KVxuICAgICAgLmF0dHIoJ2lkJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgY29uc3QgaWQgPSBkLmlkID8gZC5pZCA6ICcnO1xuICAgICAgICByZXR1cm4gYCR7aWR9YDtcbiAgICAgIH0pXG4gICAgICAuc3R5bGUoJ2ZvbnQtc2l6ZScsICczNXB4JylcbiAgICAgIC5zdHlsZSgnY3Vyc29yJywgJ3BvaW50ZXInKTtcblxuXG4gICAgY29uc3Qgbm9kZVRleHQgPSBub2RlRW50ZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFNlbGVjdGFibGVOb2RlPigndGV4dC5ub2RlVGV4dCcpXG4gICAgICAuZGF0YSgoZCkgPT4gW2RdLCAoZCkgPT4gZC5pZClcbiAgICAgIC5qb2luPFNWR1RleHRFbGVtZW50PigndGV4dCcpXG4gICAgICAuYXR0cignaWQnLCAnbm9kZVRleHQnKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ25vZGVUZXh0JylcbiAgICAgIC5zdHlsZSgndGV4dC1hbmNob3InLCAnbWlkZGxlJylcbiAgICAgIC5zdHlsZSgnY3Vyc29yJywgJ3BvaW50ZXInKVxuICAgICAgLmF0dHIoJ2R5JywgLTMpXG4gICAgICAuYXR0cigneScsIC0yNSlcbiAgICAgIC5hdHRyKCd0ZXN0aG9vaycsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGNvbnN0IHN1ZmZpeCA9ICd0ZXh0JztcbiAgICAgICAgY29uc3QgaWQgPSBkLmlkID8gZC5pZCA6ICcnO1xuICAgICAgICByZXR1cm4gYCR7aWR9XyR7c3VmZml4fWA7XG4gICAgICB9KTtcblxuICAgIG5vZGVUZXh0XG4gICAgICAuc2VsZWN0QWxsPFNWR1RTcGFuRWxlbWVudCwgc3RyaW5nPigndHNwYW4ubm9kZVRleHRUc3BhbicpXG4gICAgICAuZGF0YSgoZCkgPT4gZC5sYWJlbClcbiAgICAgIC5qb2luPFNWR1RTcGFuRWxlbWVudD4oJ3RzcGFuJylcbiAgICAgIC5hdHRyKCdjbGFzcycsICdub2RlVGV4dFRzcGFuJylcbiAgICAgIC50ZXh0KChkKSA9PiBkKVxuICAgICAgLnN0eWxlKCdmb250LXNpemUnLCAnMTRweCcpXG4gICAgICAuYXR0cigneCcsIC0xMClcbiAgICAgIC5hdHRyKCdkeCcsIDEwKVxuICAgICAgLmF0dHIoJ2R5JywgMTUpO1xuXG4gICAgbm9kZUVudGVyXG4gICAgICAuZmlsdGVyKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmICghZC5hZGRpdGlvbmFsSWNvbikge1xuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0pXG4gICAgICAuYXBwZW5kKCd0ZXh0JylcbiAgICAgIC5hdHRyKCdpZCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGNvbnN0IHN1ZmZpeCA9ICdhZGRpdGlvbmFsSWNvbic7XG4gICAgICAgIGNvbnN0IGlkID0gZC5pZCA/IGQuaWQgOiAnJztcbiAgICAgICAgcmV0dXJuIGAke2lkfV8ke3N1ZmZpeH1gO1xuICAgICAgfSlcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDEwMClcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCAyNSlcbiAgICAgIC5hdHRyKCd4JywgMzApXG4gICAgICAuYXR0cigneScsIC01MClcbiAgICAgIC5hdHRyKCdjbGFzcycsICdmYScpXG4gICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzg1NjQwNCcpXG4gICAgICAudGV4dChmdW5jdGlvbiAoZCkge1xuICAgICAgICByZXR1cm4gZC5hZGRpdGlvbmFsSWNvbjtcbiAgICAgIH0pO1xuXG4gICAgLy8gdHJhbnNpdGlvbiBlZmZlY3RzIGZvciBuZXcgcHVsc2F0aW5nIG5vZGVzXG4gICAgbm9kZUVudGVyXG4gICAgICAuZmlsdGVyKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmICghZC5uZXdJdGVtKSB7XG4gICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfSlcbiAgICAgIC5zZWxlY3QoJ3RleHQnKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignZmlsbCcsICdibHVlJylcbiAgICAgIC5hdHRyKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgIC5hdHRyKCdmaWxsLW9wYWNpdHknLCAxKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignZmlsbCcsICdibHVlJylcbiAgICAgIC5hdHRyKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgIC5hdHRyKCdmaWxsLW9wYWNpdHknLCAwLjEpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCdmaWxsJywgJ2JsdWUnKVxuICAgICAgLmF0dHIoJ2ZvbnQtd2VpZ2h0JywgNzAwKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDEpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCdmaWxsJywgJ2JsdWUnKVxuICAgICAgLmF0dHIoJ2ZvbnQtd2VpZ2h0JywgNzAwKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDAuMSlcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAuYXR0cignZm9udC13ZWlnaHQnLCA3MDApXG4gICAgICAuYXR0cignZmlsbC1vcGFjaXR5JywgMSlcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAuYXR0cignZm9udC13ZWlnaHQnLCA0MDApXG4gICAgICAuYXR0cignZmlsbC1vcGFjaXR5JywgMSk7XG5cbiAgICBub2RlRW50ZXJcbiAgICAgIC5maWx0ZXIoZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgaWYgKCFkLm5ld0l0ZW0pIHtcbiAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICB9KVxuICAgICAgLnNlbGVjdCgnaW1hZ2UnKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignd2lkdGgnLCA0NSlcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCA0NSlcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ3dpZHRoJywgMzIpXG4gICAgICAuYXR0cignaGVpZ2h0JywgMzIpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDQ1KVxuICAgICAgLmF0dHIoJ2hlaWdodCcsIDQ1KVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignd2lkdGgnLCAzMilcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCAzMilcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ3dpZHRoJywgNDUpXG4gICAgICAuYXR0cignaGVpZ2h0JywgNDUpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDMyKVxuICAgICAgLmF0dHIoJ2hlaWdodCcsIDMyKTtcblxuICAgIC8vIFJlbW92ZSB0aGUgbmV3Q2xhc3Mgc28gdGhleSBkb24ndCBhbmltYXRlIG5leHQgdGltZVxuICAgIHRoaXMubm9kZXMgPSB0aGlzLnJlbW92ZU5ld0l0ZW0odGhpcy5ub2Rlcyk7XG5cbiAgICBub2RlRW50ZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHVGl0bGVFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJ3RpdGxlJylcbiAgICAgIC5kYXRhKChkKSA9PiBbZF0pXG4gICAgICAuam9pbigndGl0bGUnKVxuICAgICAgLnRleHQoKGQpID0+IGQubGFiZWwuam9pbignLCAnKSk7XG5cbiAgICBjb25zdCBtYXhUaWNrcyA9IDMwO1xuICAgIGxldCB0aWNrQ291bnQgPSAwO1xuICAgIGxldCB6b29tVG9GaXRDYWxsZWQgPSBmYWxzZTtcblxuICAgIHNpbXVsYXRpb24ubm9kZXModGhpcy5ub2Rlcykub24oJ3RpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy56b29tVG9GaXQgJiYgdGlja0NvdW50ID49IG1heFRpY2tzICYmICF6b29tVG9GaXRDYWxsZWQpIHtcbiAgICAgICAgc2ltdWxhdGlvbi5zdG9wKCk7XG4gICAgICAgIGhhbmRsZVpvb21Ub0ZpdCgpO1xuICAgICAgICB6b29tVG9GaXRDYWxsZWQgPSB0cnVlO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50aWNrZWQobGlua0VudGVyLCBub2RlRW50ZXIsIGVkZ2VwYXRoc0VudGVyKTtcbiAgICAgICAgdGlja0NvdW50Kys7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBsaW5rRm9yY2UubGlua3ModGhpcy5saW5rcyk7XG4gICAgdGhpcy5zYXZlR3JhcGhEYXRhLm5leHQoZGF0YSk7XG4gIH1cblxuICBwdWJsaWMgcmVzZXRHcmFwaChpbml0aWFsRGF0YTogRGF0YSwgZWxlbWVudDogU1ZHU1ZHRWxlbWVudCwgem9vbTogYm9vbGVhbiwgem9vbVRvRml0OiBib29sZWFuKTogdm9pZCB7XG4gICAgLy8gVG8gcmVzZXQgdGhlIHNlYXJjaCB3aGVuIHdlIHJlc2V0IHRoZSBkYXRhXG4gICAgdGhpcy5yZXNldFNlYXJjaCA9IHRydWU7XG4gICAgLy8gUmVzZXQgdGhlIGRhdGEgdG8gaXRzIGluaXRpYWwgc3RhdGVcbiAgICB0aGlzLm5vZGVzID0gW107XG4gICAgdGhpcy5saW5rcyA9IFtdO1xuICAgIC8vIENhbGwgdGhlIHVwZGF0ZSBtZXRob2QgYWdhaW4gdG8gcmUtc2ltdWxhdGUgdGhlIGdyYXBoIHdpdGggdGhlIG5ldyBkYXRhXG4gICAgdGhpcy51cGRhdGUoaW5pdGlhbERhdGEsIGVsZW1lbnQsIHpvb20sIHpvb21Ub0ZpdCk7XG4gIH1cbn1cbiJdfQ==