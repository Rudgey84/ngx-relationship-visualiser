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
            .text((d) => ` ${typeof d.linkIcon === 'string' ? d.linkIcon : '\uf0c1'}`);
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
            .selectAll('image.node-image')
            .data((d) => d.imageUrl ? [d] : [])
            .join('image')
            .attr('xlink:href', (d) => d.imageUrl)
            .attr('x', -15)
            .attr('y', -60)
            .attr('class', 'image node-image')
            .attr('id', (d) => d.id)
            .attr('width', 32)
            .attr('height', 32)
            .style('cursor', 'pointer');
        nodeEnter
            .selectAll('text.node-icon')
            .data((d) => d.icon ? [d] : [])
            .join('text')
            .text((d) => d.icon)
            .attr('x', -18)
            .attr('y', -30)
            .attr('class', (d) => `${d.id}_icon fa node-icon`)
            .attr('id', (d) => d.id)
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
            .selectAll('text.additional-icon')
            .data((d) => d.additionalIcon ? [d] : [])
            .join('text')
            .attr('id', (d) => `${d.id}_additionalIcon`)
            .attr('width', 100)
            .attr('height', 25)
            .attr('x', 30)
            .attr('y', -50)
            .attr('class', 'fa additional-icon')
            .style('fill', '#856404')
            .text((d) => d.additionalIcon);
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
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: VisualiserGraphService, deps: [{ token: i1.DexieService }], target: i0.ɵɵFactoryTarget.Injectable });
    static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: VisualiserGraphService, providedIn: 'root' });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: VisualiserGraphService, decorators: [{
            type: Injectable,
            args: [{
                    providedIn: 'root',
                }]
        }], ctorParameters: () => [{ type: i1.DexieService }] });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5zZXJ2aWNlLmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vcHJvamVjdHMvbmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLWxpYi9saWIvdmlzdWFsaXNlci9zZXJ2aWNlcy92aXN1YWxpc2VyLWdyYXBoLnNlcnZpY2UudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFVBQVUsRUFBRSxNQUFNLGVBQWUsQ0FBQztBQUMzQyxPQUFPLEtBQUssRUFBRSxNQUFNLElBQUksQ0FBQztBQUN6QixPQUFPLEVBQUUsT0FBTyxFQUFFLGFBQWEsRUFBRSxNQUFNLE1BQU0sQ0FBQzs7O0FBa0M5QyxTQUFTLFVBQVUsQ0FBQyxRQUFpQztJQUNuRCxPQUFPLE9BQU8sUUFBUSxLQUFLLFFBQVEsQ0FBQyxDQUFDLENBQUMsUUFBUSxDQUFDLENBQUMsQ0FBQyxRQUFRLENBQUMsRUFBRSxDQUFDO0FBQy9ELENBQUM7QUFFRCxTQUFTLE9BQU8sQ0FBQyxJQUFvQjtJQUNuQyxPQUFPLEdBQUcsVUFBVSxDQUFDLElBQUksQ0FBQyxNQUFNLENBQUMsSUFBSSxVQUFVLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxJQUFJLElBQUksQ0FBQyxVQUFVLElBQUksRUFBRSxFQUFFLENBQUM7QUFDMUYsQ0FBQztBQUVELFNBQVMsT0FBTyxDQUFDLElBQW9CO0lBQ25DLE9BQU8sR0FBRyxVQUFVLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxJQUFJLFVBQVUsQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDLEVBQUUsQ0FBQztBQUNqRSxDQUFDO0FBS0QsTUFBTSxPQUFPLHNCQUFzQjtJQUNiO0lBQXBCLFlBQW9CLFlBQTBCO1FBQTFCLGlCQUFZLEdBQVosWUFBWSxDQUFjO0lBQUksQ0FBQztJQUM1QyxLQUFLLEdBQXFCLEVBQUUsQ0FBQztJQUM3QixLQUFLLEdBQXFCLEVBQUUsQ0FBQztJQUM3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cmUnO1xuaW1wb3J0ICogYXMgZDMgZnJvbSAnZDMnO1xuaW1wb3J0IHsgU3ViamVjdCwgUmVwbGF5U3ViamVjdCB9IGZyb20gJ3J4anMnO1xuaW1wb3J0IHsgRGV4aWVTZXJ2aWNlIH0gZnJvbSAnLi4vLi4vZGIvZ3JhcGhEYXRhYmFzZSc7XG5pbXBvcnQgeyBEYXRhLCBOb2RlLCBSZWxhdGlvbnNoaXAgfSBmcm9tICcuLi8uLi9tb2RlbHMvZGF0YS5pbnRlcmZhY2UnO1xuXG5pbnRlcmZhY2UgU2VsZWN0YWJsZU5vZGUgZXh0ZW5kcyBOb2RlIHtcbiAgeD86IG51bWJlcjtcbiAgeT86IG51bWJlcjtcbiAgc2VsZWN0ZWQ/OiBib29sZWFuO1xuICBwcmV2aW91c2x5U2VsZWN0ZWQ/OiBib29sZWFuO1xuICBuZXdJdGVtPzogYm9vbGVhbjtcbn1cblxuaW50ZXJmYWNlIFZpc3VhbGlzZXJMaW5rIHtcbiAgc291cmNlOiBzdHJpbmcgfCBTZWxlY3RhYmxlTm9kZTtcbiAgdGFyZ2V0OiBzdHJpbmcgfCBTZWxlY3RhYmxlTm9kZTtcbiAgbGFiZWw/OiBzdHJpbmcgfCBzdHJpbmdbXTtcbiAgbGlua0lkPzogc3RyaW5nO1xuICBpZD86IHN0cmluZztcbiAgbGluZVN0eWxlPzogc3RyaW5nO1xuICBzb3VyY2VBcnJvdz86IGJvb2xlYW47XG4gIHRhcmdldEFycm93PzogYm9vbGVhbjtcbiAgcmVsYXRpb25zaGlwcz86IFJlbGF0aW9uc2hpcFtdO1xuICBsYWJlbEluZGV4PzogbnVtYmVyO1xuICBwYXJlbnRMaW5lU3R5bGU/OiBzdHJpbmc7XG4gIHBhcmVudFNvdXJjZUFycm93PzogYm9vbGVhbjtcbiAgcGFyZW50VGFyZ2V0QXJyb3c/OiBib29sZWFuO1xuICBsaW5rSWNvbj86IHN0cmluZyB8IGJvb2xlYW47XG4gIGR5PzogbnVtYmVyO1xufVxuXG50eXBlIExpbmVTZWxlY3Rpb24gPSBkMy5TZWxlY3Rpb248U1ZHTGluZUVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rLCBTVkdHRWxlbWVudCwgdW5rbm93bj47XG50eXBlIE5vZGVTZWxlY3Rpb24gPSBkMy5TZWxlY3Rpb248U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlLCBTVkdHRWxlbWVudCwgdW5rbm93bj47XG50eXBlIEVkZ2VQYXRoU2VsZWN0aW9uID0gZDMuU2VsZWN0aW9uPFNWR1BhdGhFbGVtZW50LCBWaXN1YWxpc2VyTGluaywgU1ZHR0VsZW1lbnQsIHVua25vd24+O1xuXG5mdW5jdGlvbiBlbmRwb2ludElkKGVuZHBvaW50OiBzdHJpbmcgfCBTZWxlY3RhYmxlTm9kZSk6IHN0cmluZyB7XG4gIHJldHVybiB0eXBlb2YgZW5kcG9pbnQgPT09ICdzdHJpbmcnID8gZW5kcG9pbnQgOiBlbmRwb2ludC5pZDtcbn1cblxuZnVuY3Rpb24gbGlua0tleShsaW5rOiBWaXN1YWxpc2VyTGluayk6IHN0cmluZyB7XG4gIHJldHVybiBgJHtlbmRwb2ludElkKGxpbmsuc291cmNlKX1fJHtlbmRwb2ludElkKGxpbmsudGFyZ2V0KX1fJHtsaW5rLmxhYmVsSW5kZXggPz8gJyd9YDtcbn1cblxuZnVuY3Rpb24gZWRnZUtleShsaW5rOiBWaXN1YWxpc2VyTGluayk6IHN0cmluZyB7XG4gIHJldHVybiBgJHtlbmRwb2ludElkKGxpbmsuc291cmNlKX1fJHtlbmRwb2ludElkKGxpbmsudGFyZ2V0KX1gO1xufVxuXG5ASW5qZWN0YWJsZSh7XG4gIHByb3ZpZGVkSW46ICdyb290Jyxcbn0pXG5leHBvcnQgY2xhc3MgVmlzdWFsaXNlckdyYXBoU2VydmljZSB7XG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZGV4aWVTZXJ2aWNlOiBEZXhpZVNlcnZpY2UpIHsgfVxuICBwdWJsaWMgbGlua3M6IFZpc3VhbGlzZXJMaW5rW10gPSBbXTtcbiAgcHVibGljIG5vZGVzOiBTZWxlY3RhYmxlTm9kZVtdID0gW107XG4gIHB1YmxpYyBnQnJ1c2g6IGQzLlNlbGVjdGlvbjxTVkdHRWxlbWVudCwgdW5rbm93biwgbnVsbCwgdW5kZWZpbmVkPiB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgYnJ1c2hNb2RlID0gZmFsc2U7XG4gIHB1YmxpYyBicnVzaGluZyA9IGZhbHNlO1xuICBwdWJsaWMgc2hpZnRLZXkgPSBmYWxzZTtcbiAgcHVibGljIGV4dGVudDogW1tudW1iZXIsIG51bWJlcl0sIFtudW1iZXIsIG51bWJlcl1dIHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyB6b29tID0gZmFsc2U7XG4gIHB1YmxpYyB6b29tVG9GaXQgPSBmYWxzZTtcbiAgcHVibGljIHJlc2V0U2VhcmNoID0gZmFsc2U7XG4gIC8qKiBSeEpTIHN1YmplY3QgdG8gbGlzdGVuIGZvciB1cGRhdGVzIG9mIHRoZSBzZWxlY3Rpb24gKi9cbiAgcHVibGljIHNlbGVjdGVkTm9kZXNBcnJheSA9IG5ldyBTdWJqZWN0PFNlbGVjdGFibGVOb2RlW10+KCk7XG4gIHB1YmxpYyBkYmxDbGlja05vZGVQYXlsb2FkID0gbmV3IFN1YmplY3Q8U2VsZWN0YWJsZU5vZGVbXT4oKTtcbiAgcHVibGljIGRibENsaWNrTGlua1BheWxvYWQgPSBuZXcgU3ViamVjdDxWaXN1YWxpc2VyTGlua1tdPigpO1xuICBwdWJsaWMgc2VsZWN0ZWRMaW5rQXJyYXkgPSBuZXcgU3ViamVjdDxWaXN1YWxpc2VyTGlua1tdPigpO1xuICBwdWJsaWMgc2F2ZUdyYXBoRGF0YSA9IG5ldyBSZXBsYXlTdWJqZWN0PERhdGE+KDEpO1xuXG4gIHB1YmxpYyB1cGRhdGUoZGF0YTogRGF0YSwgZWxlbWVudDogU1ZHU1ZHRWxlbWVudCwgem9vbTogYm9vbGVhbiwgem9vbVRvRml0OiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgc3ZnID0gZDMuc2VsZWN0KGVsZW1lbnQpO1xuICAgIHRoaXMuem9vbSA9IHpvb207XG4gICAgdGhpcy56b29tVG9GaXQgPSB6b29tVG9GaXQ7XG4gICAgcmV0dXJuIHRoaXMuX3VwZGF0ZShkMywgc3ZnLCBkYXRhKTtcbiAgfVxuXG4gIHByaXZhdGUgdGlja2VkKGxpbms6IExpbmVTZWxlY3Rpb24sIG5vZGU6IE5vZGVTZWxlY3Rpb24sIGVkZ2VwYXRoczogRWRnZVBhdGhTZWxlY3Rpb24pOiB2b2lkIHtcbiAgICBsaW5rLmVhY2goZnVuY3Rpb24gKGQsIGksIG4pIHtcbiAgICAgIGlmIChcbiAgICAgICAgdHlwZW9mIGQuc291cmNlID09PSAnc3RyaW5nJyB8fFxuICAgICAgICB0eXBlb2YgZC50YXJnZXQgPT09ICdzdHJpbmcnIHx8XG4gICAgICAgIGQuc291cmNlLnggPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICBkLnNvdXJjZS55ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgIGQudGFyZ2V0LnkgPT09IHVuZGVmaW5lZFxuICAgICAgKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIC8vIFRvdGFsIGRpZmZlcmVuY2UgaW4geCBhbmQgeSBmcm9tIHNvdXJjZSB0byB0YXJnZXRcbiAgICAgIGNvbnN0IGRpZmZYID0gZC50YXJnZXQueCAtIGQuc291cmNlLng7XG4gICAgICBjb25zdCBkaWZmWSA9IGQudGFyZ2V0LnkgLSBkLnNvdXJjZS55O1xuXG4gICAgICAvLyBMZW5ndGggb2YgcGF0aCBmcm9tIGNlbnRlciBvZiBzb3VyY2Ugbm9kZSB0byBjZW50ZXIgb2YgdGFyZ2V0IG5vZGVcbiAgICAgIGNvbnN0IHBhdGhMZW5ndGggPSBNYXRoLnNxcnQoZGlmZlggKiBkaWZmWCArIGRpZmZZICogZGlmZlkpO1xuXG4gICAgICAvLyB4IGFuZCB5IGRpc3RhbmNlcyBmcm9tIGNlbnRlciB0byBvdXRzaWRlIGVkZ2Ugb2YgdGFyZ2V0IG5vZGVcbiAgICAgIGNvbnN0IG9mZnNldFggPSAoZGlmZlggKiA0MCkgLyBwYXRoTGVuZ3RoO1xuICAgICAgY29uc3Qgb2Zmc2V0WSA9IChkaWZmWSAqIDQwKSAvIHBhdGhMZW5ndGg7XG5cbiAgICAgIGQzLnNlbGVjdChuW2ldKVxuICAgICAgICAuYXR0cigneDEnLCBkLnNvdXJjZS54ICsgb2Zmc2V0WClcbiAgICAgICAgLmF0dHIoJ3kxJywgZC5zb3VyY2UueSArIG9mZnNldFkpXG4gICAgICAgIC5hdHRyKCd4MicsIGQudGFyZ2V0LnggLSBvZmZzZXRYKVxuICAgICAgICAuYXR0cigneTInLCBkLnRhcmdldC55IC0gb2Zmc2V0WSk7XG4gICAgfSk7XG5cbiAgICBub2RlLmF0dHIoJ3RyYW5zZm9ybScsIGZ1bmN0aW9uIChkKSB7XG4gICAgICByZXR1cm4gYHRyYW5zbGF0ZSgke2QueCA/PyAwfSwgJHsoZC55ID8/IDApICsgNTB9KWA7XG4gICAgfSk7XG5cbiAgICAvLyBTZXRzIGEgYm91bmRyeSBmb3IgdGhlIG5vZGVzXG4gICAgLy8gbm9kZS5hdHRyKCdjeCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgLy8gICByZXR1cm4gKGQueCA9IE1hdGgubWF4KDQwLCBNYXRoLm1pbig5MDAgLSAxNSwgZC54KSkpO1xuICAgIC8vIH0pO1xuICAgIC8vIG5vZGUuYXR0cignY3knLCBmdW5jdGlvbiAoZCkge1xuICAgIC8vICAgcmV0dXJuIChkLnkgPSBNYXRoLm1heCg1MCwgTWF0aC5taW4oNjAwIC0gNDAsIGQueSkpKTtcbiAgICAvLyB9KTtcblxuICAgIGVkZ2VwYXRocy5hdHRyKCdkJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgIGlmIChcbiAgICAgICAgdHlwZW9mIGQuc291cmNlID09PSAnc3RyaW5nJyB8fFxuICAgICAgICB0eXBlb2YgZC50YXJnZXQgPT09ICdzdHJpbmcnIHx8XG4gICAgICAgIGQuc291cmNlLnggPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICBkLnNvdXJjZS55ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgIGQudGFyZ2V0LnkgPT09IHVuZGVmaW5lZFxuICAgICAgKSB7XG4gICAgICAgIHJldHVybiAnJztcbiAgICAgIH1cbiAgICAgIHJldHVybiBgTSAke2Quc291cmNlLnh9ICR7ZC5zb3VyY2UueX0gTCAke2QudGFyZ2V0Lnh9ICR7ZC50YXJnZXQueX1gO1xuICAgIH0pO1xuXG4gICAgZWRnZXBhdGhzLmF0dHIoJ3RyYW5zZm9ybScsIGZ1bmN0aW9uIChkKSB7XG4gICAgICBpZiAoXG4gICAgICAgIHR5cGVvZiBkLnNvdXJjZSA9PT0gJ3N0cmluZycgfHxcbiAgICAgICAgdHlwZW9mIGQudGFyZ2V0ID09PSAnc3RyaW5nJyB8fFxuICAgICAgICBkLnNvdXJjZS54ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueCA9PT0gdW5kZWZpbmVkXG4gICAgICApIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZC50YXJnZXQueCA8IGQuc291cmNlLngpIHtcbiAgICAgICAgY29uc3QgYmJveCA9IHRoaXMuZ2V0QkJveCgpO1xuICAgICAgICBjb25zdCByeCA9IGJib3gueCArIGJib3gud2lkdGggLyAyO1xuICAgICAgICBjb25zdCByeSA9IGJib3gueSArIGJib3guaGVpZ2h0IC8gMjtcbiAgICAgICAgcmV0dXJuIGByb3RhdGUoMTgwICR7cnh9ICR7cnl9KWA7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICByZXR1cm4gJ3JvdGF0ZSgwKSc7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGluaXREZWZpbml0aW9ucyhzdmc6IGQzLlNlbGVjdGlvbjxTVkdTVkdFbGVtZW50LCB1bmtub3duLCBudWxsLCB1bmRlZmluZWQ+KTogZDMuU2VsZWN0aW9uPFNWR1NWR0VsZW1lbnQsIHVua25vd24sIG51bGwsIHVuZGVmaW5lZD4ge1xuICAgIGNvbnN0IGRlZnMgPSBzdmcuYXBwZW5kKCdkZWZzJyk7XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVNYXJrZXIoaWQ6IHN0cmluZywgcmVmWDogbnVtYmVyLCBwYXRoOiBzdHJpbmcpOiB2b2lkIHtcbiAgICAgIGRlZnNcbiAgICAgICAgLmFwcGVuZCgnbWFya2VyJylcbiAgICAgICAgLmF0dHIoJ2lkJywgaWQpXG4gICAgICAgIC5hdHRyKCd2aWV3Qm94JywgJy0wIC01IDEwIDEwJylcbiAgICAgICAgLmF0dHIoJ3JlZlgnLCByZWZYKVxuICAgICAgICAuYXR0cigncmVmWScsIDApXG4gICAgICAgIC5hdHRyKCdvcmllbnQnLCAnYXV0bycpXG4gICAgICAgIC5hdHRyKCdtYXJrZXJXaWR0aCcsIDgpXG4gICAgICAgIC5hdHRyKCdtYXJrZXJIZWlnaHQnLCA4KVxuICAgICAgICAuYXR0cigneG92ZXJmbG93JywgJ3Zpc2libGUnKVxuICAgICAgICAuYXBwZW5kKCdzdmc6cGF0aCcpXG4gICAgICAgIC5hdHRyKCdkJywgcGF0aClcbiAgICAgICAgLmF0dHIoJ2ZpbGwnLCAnI2I0YjRiNCcpXG4gICAgICAgIC5zdHlsZSgnc3Ryb2tlJywgJ25vbmUnKTtcbiAgICB9XG5cbiAgICBjcmVhdGVNYXJrZXIoJ2Fycm93aGVhZFNvdXJjZScsIDAsICdNIDAsLTUgTCAxMCAsMCBMIDAsNScpO1xuICAgIGNyZWF0ZU1hcmtlcignYXJyb3doZWFkVGFyZ2V0JywgMiwgJ00gMTAgLTUgTCAwIDAgTCAxMCA1Jyk7XG5cbiAgICByZXR1cm4gc3ZnO1xuICB9XG5cbiAgcHJpdmF0ZSBmb3JjZVNpbXVsYXRpb24oXG4gICAgX2QzOiB0eXBlb2YgZDMsXG4gICAgeyB3aWR0aCwgaGVpZ2h0IH06IHsgd2lkdGg6IG51bWJlcjsgaGVpZ2h0OiBudW1iZXIgfVxuICApOiB7IHNpbXVsYXRpb246IGQzLlNpbXVsYXRpb248U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPjsgbGlua0ZvcmNlOiBkMy5Gb3JjZUxpbms8U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPiB9IHtcbiAgICBjb25zdCBsaW5rRm9yY2UgPSBfZDNcbiAgICAgIC5mb3JjZUxpbms8U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPigpXG4gICAgICAuaWQoKGQpID0+IGQuaWQpXG4gICAgICAuZGlzdGFuY2UoNTAwKVxuICAgICAgLnN0cmVuZ3RoKDEpO1xuICAgIGNvbnN0IHNpbXVsYXRpb24gPSBfZDNcbiAgICAgIC5mb3JjZVNpbXVsYXRpb248U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPigpXG4gICAgICAudmVsb2NpdHlEZWNheSgwLjEpXG4gICAgICAuZm9yY2UoJ2xpbmsnLCBsaW5rRm9yY2UpXG4gICAgICAuZm9yY2UoJ2NoYXJnZScsIF9kMy5mb3JjZU1hbnlCb2R5KCkuc3RyZW5ndGgoMC4xKSlcbiAgICAgIC5mb3JjZSgnY2VudGVyJywgX2QzLmZvcmNlQ2VudGVyKHdpZHRoIC8gMiwgaGVpZ2h0IC8gMikpXG4gICAgICAuZm9yY2UoJ2NvbGxpc2lvbicsIF9kMy5mb3JjZUNvbGxpZGU8U2VsZWN0YWJsZU5vZGU+KCkucmFkaXVzKDE1KSk7XG4gICAgcmV0dXJuIHsgc2ltdWxhdGlvbiwgbGlua0ZvcmNlIH07XG4gIH1cblxuICBwcml2YXRlIGNvbXBhcmVBbmRNYXJrTm9kZXNOZXcobm9kZXM6IFNlbGVjdGFibGVOb2RlW10sIG9sZF9ub2RlczogTm9kZVtdKTogU2VsZWN0YWJsZU5vZGVbXSB7XG4gICAgLy8gQ3JlYXRlIGEgbWFwIG9mIGlkcyB0byBub2RlIG9iamVjdHMgZm9yIHRoZSBvbGRfbm9kZXMgYXJyYXlcbiAgICBjb25zdCBvbGRNYXAgPSBuZXcgTWFwKG9sZF9ub2Rlcy5tYXAoKG5vZGUpID0+IFtub2RlLmlkLCBub2RlXSkpO1xuXG4gICAgLy8gQ2hlY2sgZWFjaCBub2RlIGluIHRoZSBub2RlcyBhcnJheSB0byBzZWUgaWYgaXQncyBuZXcgb3Igbm90XG4gICAgbm9kZXMuZm9yRWFjaCgobm9kZSkgPT4ge1xuICAgICAgaWYgKCFvbGRNYXAuaGFzKG5vZGUuaWQpKSB7XG4gICAgICAgIC8vIE5vZGUgaXMgbmV3LCBtYXJrIGl0IHdpdGggdGhlIG5ld0l0ZW0gcHJvcGVydHlcbiAgICAgICAgbm9kZS5uZXdJdGVtID0gdHJ1ZTtcbiAgICAgICAgLy8gUmVtb3ZlIHRoZSBkYWdyZSBjb29yZGluYXRlcyBmcm9tIG5ldyBub2RlcyBzbyB3ZSBjYW4gc2V0IGEgcmFuZG9tIG9uZSBpbiB2aWV3XG4gICAgICAgIG5vZGUuZnggPSBudWxsO1xuICAgICAgICBub2RlLmZ5ID0gbnVsbDtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHJldHVybiBub2RlcztcbiAgfVxuXG4gIHByaXZhdGUgcmVtb3ZlTmV3SXRlbShub2RlczogU2VsZWN0YWJsZU5vZGVbXSk6IFNlbGVjdGFibGVOb2RlW10ge1xuICAgIGZvciAoY29uc3Qgbm9kZSBvZiBub2Rlcykge1xuICAgICAgaWYgKE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbChub2RlLCAnbmV3SXRlbScpKSB7XG4gICAgICAgIGRlbGV0ZSBub2RlLm5ld0l0ZW07XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBub2RlcztcbiAgfVxuXG4gIHByaXZhdGUgcmFuZG9taXNlTm9kZVBvc2l0aW9ucyhub2RlRGF0YTogU2VsZWN0YWJsZU5vZGVbXSwgd2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiBTZWxlY3RhYmxlTm9kZVtdIHtcbiAgICBsZXQgbWluRGlzdGFuY2UgPSAxMDA7XG4gICAgY29uc3QgYXZhaWxhYmxlU3BhY2UgPSB3aWR0aCAqIGhlaWdodDtcbiAgICBsZXQgYWRqdXN0ZWRSZXF1aXJlZFNwYWNlID0gbm9kZURhdGEubGVuZ3RoICogbWluRGlzdGFuY2UgKiBtaW5EaXN0YW5jZTtcblxuICAgIGlmIChhZGp1c3RlZFJlcXVpcmVkU3BhY2UgPiBhdmFpbGFibGVTcGFjZSkge1xuICAgICAgd2hpbGUgKGFkanVzdGVkUmVxdWlyZWRTcGFjZSA+IGF2YWlsYWJsZVNwYWNlICYmIG1pbkRpc3RhbmNlID4gMCkge1xuICAgICAgICBtaW5EaXN0YW5jZSAtPSAxMDtcbiAgICAgICAgYWRqdXN0ZWRSZXF1aXJlZFNwYWNlID0gbm9kZURhdGEubGVuZ3RoICogbWluRGlzdGFuY2UgKiBtaW5EaXN0YW5jZTtcbiAgICAgIH1cblxuICAgICAgaWYgKGFkanVzdGVkUmVxdWlyZWRTcGFjZSA+IGF2YWlsYWJsZVNwYWNlKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihcbiAgICAgICAgICAnTm90IGVub3VnaCBzcGFjZSB0byBhY2NvbW1vZGF0ZSBhbGwgbm9kZXMgd2l0aG91dCBhIGZpeGVkIHBvc2l0aW9uLidcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBub2RlRGF0YS5mb3JFYWNoKChub2RlKSA9PiB7XG4gICAgICBpZiAobm9kZS5meCA9PT0gbnVsbCAmJiBub2RlLmZ5ID09PSBudWxsKSB7XG4gICAgICAgIGxldCBjdXJyZW50TWluRGlzdGFuY2UgPSBtaW5EaXN0YW5jZTtcbiAgICAgICAgbGV0IGNhblBsYWNlTm9kZSA9IGZhbHNlO1xuXG4gICAgICAgIHdoaWxlICghY2FuUGxhY2VOb2RlICYmIGN1cnJlbnRNaW5EaXN0YW5jZSA+IDApIHtcbiAgICAgICAgICBub2RlLmZ4ID0gY3J5cHRvLmdldFJhbmRvbVZhbHVlcyhuZXcgVWludDMyQXJyYXkoMSkpWzBdICUgd2lkdGg7XG4gICAgICAgICAgbm9kZS5meSA9IGNyeXB0by5nZXRSYW5kb21WYWx1ZXMobmV3IFVpbnQzMkFycmF5KDEpKVswXSAlIGhlaWdodDtcblxuICAgICAgICAgIGNhblBsYWNlTm9kZSA9ICFub2RlRGF0YS5zb21lKChvdGhlck5vZGUpID0+IHtcbiAgICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICAgb3RoZXJOb2RlLmZ4ID09PSBudWxsIHx8XG4gICAgICAgICAgICAgIG90aGVyTm9kZS5meCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgICAgICAgIG90aGVyTm9kZS5meSA9PT0gbnVsbCB8fFxuICAgICAgICAgICAgICBvdGhlck5vZGUuZnkgPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICAgICAgICBub2RlLmZ4ID09PSBudWxsIHx8XG4gICAgICAgICAgICAgIG5vZGUuZnkgPT09IG51bGwgfHxcbiAgICAgICAgICAgICAgb3RoZXJOb2RlID09PSBub2RlXG4gICAgICAgICAgICApIHtcbiAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBjb25zdCBkeCA9IG90aGVyTm9kZS5meCAtIG5vZGUuZng7XG4gICAgICAgICAgICBjb25zdCBkeSA9IG90aGVyTm9kZS5meSAtIG5vZGUuZnk7XG4gICAgICAgICAgICByZXR1cm4gTWF0aC5zcXJ0KGR4ICogZHggKyBkeSAqIGR5KSA8IGN1cnJlbnRNaW5EaXN0YW5jZTtcbiAgICAgICAgICB9KTtcblxuICAgICAgICAgIGlmICghY2FuUGxhY2VOb2RlKSB7XG4gICAgICAgICAgICBjdXJyZW50TWluRGlzdGFuY2UtLTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoIWNhblBsYWNlTm9kZSkge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihcbiAgICAgICAgICAgICdOb3QgZW5vdWdoIHNwYWNlIHRvIGFjY29tbW9kYXRlIGFsbCBub2RlcyB3aXRob3V0IGEgZml4ZWQgcG9zaXRpb24uJ1xuICAgICAgICAgICk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHJldHVybiBub2RlRGF0YTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBfdXBkYXRlKFxuICAgIF9kMzogdHlwZW9mIGQzLFxuICAgIHN2ZzogZDMuU2VsZWN0aW9uPFNWR1NWR0VsZW1lbnQsIHVua25vd24sIG51bGwsIHVuZGVmaW5lZD4sXG4gICAgZGF0YTogRGF0YVxuICApOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBpc1NoaWZ0S2V5UHJlc3NlZCA9ICgpID0+IHRoaXMuc2hpZnRLZXk7XG4gICAgY29uc3QgeyBub2RlcywgbGlua3MgfSA9IGRhdGE7XG4gICAgdGhpcy5ub2RlcyA9IG5vZGVzIHx8IFtdO1xuICAgIHRoaXMubGlua3MgPSBsaW5rcyB8fCBbXTtcblxuICAgIC8vIERpc2FibGUgdGhlIHJlc2V0IGJ0blxuICAgIGNvbnN0IHJlc2V0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc2V0X2dyYXBoJyk7XG4gICAgY29uc3Qgc2F2ZUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzYXZlX2dyYXBoJyk7XG4gICAgaWYgKHJlc2V0QnRuICYmIHNhdmVCdG4pIHtcbiAgICAgIHJlc2V0QnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgICAgc2F2ZUJ0bi5zZXRBdHRyaWJ1dGUoJ2Rpc2FibGVkJywgJ3RydWUnKTtcbiAgICB9XG4gICAgLy8gV2lkdGgvSGVpZ2h0IG9mIGNhbnZhc1xuICAgIGNvbnN0IHN2Z0VsZW1lbnQgPSBzdmcubm9kZSgpO1xuICAgIGlmICghc3ZnRWxlbWVudCkge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKCdUaGUgZ3JhcGggU1ZHIGVsZW1lbnQgaXMgdW5hdmFpbGFibGUuJyk7XG4gICAgfVxuICAgIGNvbnN0IHBhcmVudEVsZW1lbnQgPSBzdmdFbGVtZW50LnBhcmVudEVsZW1lbnQ7XG4gICAgaWYgKCFwYXJlbnRFbGVtZW50KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBncmFwaCBTVkcgZWxlbWVudCBoYXMgbm8gcGFyZW50IGVsZW1lbnQuJyk7XG4gICAgfVxuICAgIGNvbnN0IHBhcmVudFdpZHRoID0gcGFyZW50RWxlbWVudC5jbGllbnRXaWR0aDtcbiAgICBjb25zdCBwYXJlbnRIZWlnaHQgPSBwYXJlbnRFbGVtZW50LmNsaWVudEhlaWdodDtcblxuICAgIC8vIENoZWNrIHRvIHNlZSBpZiBub2RlcyBhcmUgaW4gRGV4aWVcbiAgICBjb25zdCBvbGREYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKCdub2RlcycpO1xuICAgIGNvbnN0IG9sZE5vZGVzID0gb2xkRGF0YSA/IG9sZERhdGEubm9kZXMgOiBbXTtcbiAgICBpZiAoQXJyYXkuaXNBcnJheShvbGROb2RlcykpIHtcbiAgICAgIC8vIENvbXBhcmUgYW5kIHNldCBwcm9wZXJ0eSBmb3IgbmV3IG5vZGVzXG4gICAgICB0aGlzLm5vZGVzID0gdGhpcy5jb21wYXJlQW5kTWFya05vZGVzTmV3KG5vZGVzLCBvbGROb2Rlcyk7XG4gICAgICAvLyBSZW1vdmUgb2xkIG5vZGVzIGZyb20gRGV4aWVcbiAgICAgIGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmRlbGV0ZUdyYXBoRGF0YSgnbm9kZXMnKTtcbiAgICAgIC8vIEFkZCBuZXcgbm9kZXMgdG8gRGV4aWVcbiAgICAgIGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLnNhdmVHcmFwaERhdGEoeyBkYXRhSWQ6ICdub2RlcycsIG5vZGVzOiBkYXRhLm5vZGVzLCBsaW5rczogZGF0YS5saW5rcyB9KTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gQWRkIGZpcnN0IHNldCBvZiBub2RlcyB0byBEZXhpZVxuICAgICAgYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2Uuc2F2ZUdyYXBoRGF0YSh7IGRhdGFJZDogJ25vZGVzJywgbm9kZXM6IGRhdGEubm9kZXMsIGxpbmtzOiBkYXRhLmxpbmtzIH0pO1xuICAgIH1cblxuICAgIC8vIElmIG5vZGVzIGRvbid0IGhhdmUgYSBmeC9meSBjb29yZGluYXRlIHdlIGdlbmVyYXRlIGEgcmFuZG9tIG9uZSAtIGRhZ3JlIG5vZGVzIHdpdGhvdXQgbGlua3MgYW5kIG5ldyBub2RlcyBhZGRlZCB0byBjYW52YXMgaGF2ZSBudWxsIGNvb3JkaW5hdGVzIGJ5IGRlc2lnblxuICAgIHRoaXMubm9kZXMgPSB0aGlzLnJhbmRvbWlzZU5vZGVQb3NpdGlvbnMoXG4gICAgICB0aGlzLm5vZGVzLFxuICAgICAgcGFyZW50V2lkdGgsXG4gICAgICBwYXJlbnRIZWlnaHRcbiAgICApO1xuXG4gICAgLy8gR2V0dGluZyBwYXJlbnRzIGxpbmVTdHlsZSBhbmQgYWRkaW5nIGl0IHRvIGNoaWxkIG9iamVjdHNcbiAgICBjb25zdCByZWxhdGlvbnNoaXBzQXJyYXk6IFZpc3VhbGlzZXJMaW5rW11bXSA9IHRoaXMubGlua3MubWFwKFxuICAgICAgKHsgbGluZVN0eWxlLCB0YXJnZXRBcnJvdywgc291cmNlQXJyb3csIHJlbGF0aW9uc2hpcHMgfSkgPT5cbiAgICAgICAgKHJlbGF0aW9uc2hpcHMgPz8gW10pLm1hcCgocikgPT4gKHtcbiAgICAgICAgICBwYXJlbnRMaW5lU3R5bGU6IGxpbmVTdHlsZSxcbiAgICAgICAgICBwYXJlbnRTb3VyY2VBcnJvdzogc291cmNlQXJyb3csXG4gICAgICAgICAgcGFyZW50VGFyZ2V0QXJyb3c6IHRhcmdldEFycm93LFxuICAgICAgICAgIC4uLnIsXG4gICAgICAgIH0pKVxuICAgICk7XG5cbiAgICAvLyBBZGRpbmcgZHkgdmFsdWUgYmFzZWQgb24gbGluayBudW1iZXIgYW5kIHBvc2l0aW9uIGluIHBhcmVudFxuICAgIHJlbGF0aW9uc2hpcHNBcnJheS5tYXAoKGxpbmtSZWxhdGlvbnNoaXApID0+IHtcbiAgICAgIGxpbmtSZWxhdGlvbnNoaXAubWFwKChsaW5rT2JqZWN0LCBpKSA9PiB7XG4gICAgICAgIC8vIGR5IGluY3JlbWVudHMgb2YgMTVweFxuICAgICAgICBsaW5rT2JqZWN0WydkeSddID0gMjAgKyBpICogMTU7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIElFMTEgZG9lcyBub3QgbGlrZSAuZmxhdFxuICAgIHRoaXMubGlua3MgPSByZWxhdGlvbnNoaXBzQXJyYXkucmVkdWNlPFZpc3VhbGlzZXJMaW5rW10+KChhY2MsIHZhbCkgPT4gYWNjLmNvbmNhdCh2YWwpLCBbXSk7XG5cbiAgICBkMy5zZWxlY3QoJ3N2ZycpLmFwcGVuZCgnZycpO1xuXG4gICAgLy8gWm9vbSBTdGFydFxuICAgIGNvbnN0IHpvb21Db250YWluZXIgPSBfZDMuc2VsZWN0PFNWR0dFbGVtZW50LCB1bmtub3duPignc3ZnIGcnKTtcbiAgICBsZXQgY3VycmVudFpvb20gPSBkMy56b29tVHJhbnNmb3JtKHN2Z0VsZW1lbnQpO1xuICAgIGNvbnN0IHVwZGF0ZVpvb21MZXZlbCA9ICgpID0+IHtcbiAgICAgIGNvbnN0IGN1cnJlbnRTY2FsZSA9IGN1cnJlbnRab29tLms7XG4gICAgICBjb25zdCBtYXhTY2FsZSA9IHpvb20uc2NhbGVFeHRlbnQoKVsxXTtcbiAgICAgIGNvbnN0IHpvb21QZXJjZW50YWdlID0gKChjdXJyZW50U2NhbGUgLSAwLjUpIC8gKG1heFNjYWxlIC0gMC41KSkgKiAyMDA7XG4gICAgICBjb25zdCB6b29tTGV2ZWxEaXNwbGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3pvb21fbGV2ZWwnKTtcbiAgICAgIGNvbnN0IHpvb21MZXZlbFRleHQgPSBgWm9vbTogJHt6b29tUGVyY2VudGFnZS50b0ZpeGVkKDApfSVgO1xuICAgICAgY29uc3Qgem9vbUluQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3pvb21faW4nKTtcbiAgICAgIGNvbnN0IHpvb21PdXRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnem9vbV9vdXQnKTtcbiAgICAgIGNvbnN0IHpvb21SZXNldEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd6b29tX3Jlc2V0Jyk7XG5cbiAgICAgIC8vIEl0IG1pZ2h0IG5vdCBleGlzdCBkZXBlbmRpbmcgb24gdGhlIHRoaXMuem9vbSBib29sZWFuXG4gICAgICBpZiAoem9vbVJlc2V0QnRuKSB7XG4gICAgICAgIHpvb21SZXNldEJ0bi5zZXRBdHRyaWJ1dGUoJ2Rpc2FibGVkJywgJ3RydWUnKTtcbiAgICAgIH1cbiAgICAgIC8vIENoZWNrIGlmIHRoZSB6b29tIGxldmVsIGhhcyBjaGFuZ2VkIGJlZm9yZSB1cGRhdGluZyB0aGUgZGlzcGxheSAvIGFsbG93cyBmb3IgcGFubmluZyB3aXRob3V0IHNob3dpbmcgdGhlIHpvb20gcGVyY2VudGFnZVxuICAgICAgaWYgKHpvb21MZXZlbERpc3BsYXkgJiYgem9vbUxldmVsRGlzcGxheS5pbm5lckhUTUwgIT09IHpvb21MZXZlbFRleHQpIHtcbiAgICAgICAgem9vbUxldmVsRGlzcGxheS5pbm5lckhUTUwgPSB6b29tTGV2ZWxUZXh0O1xuICAgICAgICB6b29tTGV2ZWxEaXNwbGF5LnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICAgIHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgICAgIGlmICh6b29tTGV2ZWxEaXNwbGF5KSB7XG4gICAgICAgICAgICB6b29tTGV2ZWxEaXNwbGF5LnN0eWxlLm9wYWNpdHkgPSAnMCc7XG4gICAgICAgICAgfVxuICAgICAgICB9LCAyMDAwKTtcbiAgICAgIH1cbiAgICAgIC8vIERpc2FibGUgdGhlIHpvb21JbkJ0biBpZiB0aGUgem9vbSBsZXZlbCBpcyBhdCAyMDAlXG4gICAgICBpZiAoem9vbUluQnRuKSB7XG4gICAgICAgIGlmICh6b29tUGVyY2VudGFnZSA9PT0gMjAwKSB7XG4gICAgICAgICAgem9vbUluQnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHpvb21JbkJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIC8vIERpc2FibGUgdGhlIHpvb21PdXRCdG4gaWYgdGhlIHpvb20gbGV2ZWwgaXMgYXQgMCVcbiAgICAgIGlmICh6b29tT3V0QnRuKSB7XG4gICAgICAgIGlmICh6b29tUGVyY2VudGFnZSA9PT0gMCkge1xuICAgICAgICAgIHpvb21PdXRCdG4uc2V0QXR0cmlidXRlKCdkaXNhYmxlZCcsICd0cnVlJyk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgem9vbU91dEJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIC8vIERpc2FibGUgdGhlIHpvb21SZXNldEJ0biBpZiB0aGUgem9vbSBsZXZlbCBpcyBhdCAxMDAlXG4gICAgICBpZiAoem9vbVJlc2V0QnRuKSB7XG4gICAgICAgIGlmICh6b29tUGVyY2VudGFnZSA9PT0gMTAwKSB7XG4gICAgICAgICAgem9vbVJlc2V0QnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHpvb21SZXNldEJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9O1xuICAgIGxldCB6b29tZWRJbml0ID0gZmFsc2U7XG4gICAgY29uc3Qgem9vbWVkID0gKCkgPT4ge1xuICAgICAgY29uc3QgdHJhbnNmb3JtID0gZDMuZXZlbnQudHJhbnNmb3JtO1xuICAgICAgem9vbUNvbnRhaW5lci5hdHRyKFxuICAgICAgICAndHJhbnNmb3JtJyxcbiAgICAgICAgYHRyYW5zbGF0ZSgke3RyYW5zZm9ybS54fSwgJHt0cmFuc2Zvcm0ueX0pIHNjYWxlKCR7dHJhbnNmb3JtLmt9KWBcbiAgICAgICk7XG4gICAgICBjdXJyZW50Wm9vbSA9IHRyYW5zZm9ybTtcbiAgICAgIHpvb21lZEluaXQgPSB0cnVlO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfTtcblxuICAgIGNvbnN0IHpvb20gPSBkM1xuICAgICAgLnpvb208U1ZHU1ZHRWxlbWVudCwgdW5rbm93bj4oKVxuICAgICAgLnNjYWxlRXh0ZW50KFswLjUsIDEuNV0pXG4gICAgICAub24oJ3N0YXJ0JywgZnVuY3Rpb24gKCkge1xuICAgICAgICBkMy5zZWxlY3QodGhpcykuc3R5bGUoJ2N1cnNvcicsICdncmFiYmluZycpO1xuICAgICAgfSlcbiAgICAgIC5vbignZW5kJywgZnVuY3Rpb24gKCkge1xuICAgICAgICBkMy5zZWxlY3QodGhpcykuc3R5bGUoJ2N1cnNvcicsICdncmFiJyk7XG4gICAgICB9KTtcbiAgICBpZiAodGhpcy56b29tKSB7XG4gICAgICB6b29tLm9uKCd6b29tJywgem9vbWVkKTtcbiAgICB9XG4gICAgc3ZnXG4gICAgICAuY2FsbCh6b29tKVxuICAgICAgLnN0eWxlKCdjdXJzb3InLCAnZ3JhYicpXG4gICAgICAub24oJ2RibGNsaWNrLnpvb20nLCBudWxsKTtcbiAgICBpZiAoIXRoaXMuem9vbSkge1xuICAgICAgc3ZnLm9uKCd3aGVlbC56b29tJywgbnVsbCk7XG4gICAgfVxuICAgIHpvb20uZmlsdGVyKCgpID0+ICFkMy5ldmVudC5zaGlmdEtleSk7XG5cbiAgICAvLyBab29tIGJ1dHRvbiBjb250cm9sc1xuICAgIGQzLnNlbGVjdCgnI3pvb21faW4nKS5vbignY2xpY2snLCBmdW5jdGlvbiAoKSB7XG4gICAgICB6b29tLnNjYWxlQnkoc3ZnLnRyYW5zaXRpb24oKS5kdXJhdGlvbig3NTApLCAxLjIpO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfSk7XG4gICAgZDMuc2VsZWN0KCcjem9vbV9vdXQnKS5vbignY2xpY2snLCBmdW5jdGlvbiAoKSB7XG4gICAgICB6b29tLnNjYWxlQnkoc3ZnLnRyYW5zaXRpb24oKS5kdXJhdGlvbig3NTApLCAwLjgpO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfSk7XG4gICAgZDMuc2VsZWN0KCcjem9vbV9yZXNldCcpLm9uKCdjbGljaycsIGZ1bmN0aW9uICgpIHtcbiAgICAgIHpvb20uc2NhbGVUbyhzdmcudHJhbnNpdGlvbigpLmR1cmF0aW9uKDc1MCksIDEpO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfSk7XG4gICAgLy8gWm9vbSB0byBmaXQgZnVuY3Rpb24gYW5kIEJ1dHRvblxuICAgIGNvbnN0IGhhbmRsZVpvb21Ub0ZpdCA9ICgpID0+IHtcbiAgICAgIGNvbnN0IHpvb21Db250YWluZXJFbGVtZW50ID0gem9vbUNvbnRhaW5lci5ub2RlKCk7XG4gICAgICBpZiAoIXpvb21Db250YWluZXJFbGVtZW50KSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IG5vZGVCQm94ID0gem9vbUNvbnRhaW5lckVsZW1lbnQuZ2V0QkJveCgpO1xuXG4gICAgICAvLyBDYWxjdWxhdGUgc2NhbGUgYW5kIHRyYW5zbGF0ZSB2YWx1ZXMgdG8gZml0IGFsbCBub2Rlc1xuICAgICAgY29uc3QgcGFkZGluZyA9IDMwO1xuICAgICAgY29uc3Qgc2NhbGVYID0gKHBhcmVudFdpZHRoIC0gcGFkZGluZyAqIDIpIC8gbm9kZUJCb3gud2lkdGg7XG4gICAgICBjb25zdCBzY2FsZVkgPSAocGFyZW50SGVpZ2h0IC0gcGFkZGluZyAqIDIpIC8gbm9kZUJCb3guaGVpZ2h0O1xuICAgICAgY29uc3Qgc2NhbGUgPSBNYXRoLm1pbihzY2FsZVgsIHNjYWxlWSwgMS4wKTsgLy8gUmVzdHJpY3Qgc2NhbGUgdG8gYSBtYXhpbXVtIG9mIDEuMFxuXG4gICAgICBjb25zdCB0cmFuc2xhdGVYID1cbiAgICAgICAgLW5vZGVCQm94LnggKiBzY2FsZSArIChwYXJlbnRXaWR0aCAtIG5vZGVCQm94LndpZHRoICogc2NhbGUpIC8gMjtcbiAgICAgIGNvbnN0IHRyYW5zbGF0ZVkgPVxuICAgICAgICAtbm9kZUJCb3gueSAqIHNjYWxlICsgKHBhcmVudEhlaWdodCAtIG5vZGVCQm94LmhlaWdodCAqIHNjYWxlKSAvIDI7XG5cbiAgICAgIC8vIEdldCB0aGUgYm91bmRpbmcgYm94IG9mIGFsbCBub2Rlc1xuICAgICAgY29uc3QgYWxsTm9kZXMgPSB6b29tQ29udGFpbmVyLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyJyk7XG4gICAgICBjb25zdCBhbGxOb2Rlc0JCb3ggPSBhbGxOb2Rlcy5ub2RlcygpLnJlZHVjZShcbiAgICAgICAgKGFjYywgbm9kZSkgPT4ge1xuICAgICAgICAgIGNvbnN0IG5vZGVCQm94ID0gbm9kZS5nZXRCQm94KCk7XG4gICAgICAgICAgYWNjLnggPSBNYXRoLm1pbihhY2MueCwgbm9kZUJCb3gueCk7XG4gICAgICAgICAgYWNjLnkgPSBNYXRoLm1pbihhY2MueSwgbm9kZUJCb3gueSk7XG4gICAgICAgICAgYWNjLndpZHRoID0gTWF0aC5tYXgoYWNjLndpZHRoLCBub2RlQkJveC54ICsgbm9kZUJCb3gud2lkdGgpO1xuICAgICAgICAgIGFjYy5oZWlnaHQgPSBNYXRoLm1heChhY2MuaGVpZ2h0LCBub2RlQkJveC55ICsgbm9kZUJCb3guaGVpZ2h0KTtcbiAgICAgICAgICByZXR1cm4gYWNjO1xuICAgICAgICB9LFxuICAgICAgICB7IHg6IEluZmluaXR5LCB5OiBJbmZpbml0eSwgd2lkdGg6IC1JbmZpbml0eSwgaGVpZ2h0OiAtSW5maW5pdHkgfVxuICAgICAgKTtcblxuICAgICAgLy8gQ2hlY2sgaWYgYWxsIG5vZGVzIGFyZSB3aXRoaW4gdGhlIHZpZXdhYmxlIGNvbnRhaW5lclxuICAgICAgaWYgKFxuICAgICAgICBhbGxOb2Rlc0JCb3gueCAqIHNjYWxlID49IDAgJiZcbiAgICAgICAgYWxsTm9kZXNCQm94LnkgKiBzY2FsZSA+PSAwICYmXG4gICAgICAgIGFsbE5vZGVzQkJveC53aWR0aCAqIHNjYWxlIDw9IHBhcmVudFdpZHRoICYmXG4gICAgICAgIGFsbE5vZGVzQkJveC5oZWlnaHQgKiBzY2FsZSA8PSBwYXJlbnRIZWlnaHRcbiAgICAgICkge1xuICAgICAgICAvLyBBbGwgbm9kZXMgYXJlIHdpdGhpbiB0aGUgdmlld2FibGUgY29udGFpbmVyLCBubyBuZWVkIHRvIGFwcGx5IHpvb20gdHJhbnNmb3JtXG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgLy8gTWFudWFsbHkgcmVzZXQgdGhlIHpvb20gdHJhbnNmb3JtXG4gICAgICB6b29tQ29udGFpbmVyXG4gICAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgICAgLmR1cmF0aW9uKDc1MClcbiAgICAgICAgLmF0dHIoJ3RyYW5zZm9ybScsICd0cmFuc2xhdGUoMCwgMCkgc2NhbGUoMSknKTtcblxuICAgICAgLy8gQXBwbHkgem9vbSB0cmFuc2Zvcm0gdG8gem9vbUNvbnRhaW5lclxuICAgICAgem9vbUNvbnRhaW5lclxuICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgIC5kdXJhdGlvbig3NTApXG4gICAgICAgIC5hdHRyKFxuICAgICAgICAgICd0cmFuc2Zvcm0nLFxuICAgICAgICAgIGB0cmFuc2xhdGUoJHt0cmFuc2xhdGVYfSwgJHt0cmFuc2xhdGVZfSkgc2NhbGUoJHtzY2FsZX0pYFxuICAgICAgICApO1xuXG4gICAgICAvLyBVcGRhdGUgdGhlIGN1cnJlbnRab29tIHZhcmlhYmxlIHdpdGggdGhlIG5ldyB0cmFuc2Zvcm1cbiAgICAgIC8vIHpvb21lZEluaXQgLSBjcmVhdGVkIGJlY2F1c2UgaWYgem9vbVRvRml0IGlzIGNhbGxlZCBiZWZvcmUgYW55dGhpbmcgZWxzZSBpdCBzY3Jld3MgdXAgdGhlIGJhc2UgdHJhbnNmb3JtIC0gZS5nLiBzaG93Q3VycmVudE1hdGNoXG4gICAgICBpZiAoem9vbWVkSW5pdCkge1xuICAgICAgICBjdXJyZW50Wm9vbSA9IGQzLnpvb21JZGVudGl0eS50cmFuc2xhdGUodHJhbnNsYXRlWCwgdHJhbnNsYXRlWSkuc2NhbGUoc2NhbGUpO1xuICAgICAgfVxuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfTtcblxuICAgIGQzLnNlbGVjdCgnI3pvb21fdG9fZml0Jykub24oJ2NsaWNrJywgaGFuZGxlWm9vbVRvRml0KTtcblxuICAgIC8vIENoZWNrIGlmIHpvb20gbGV2ZWwgaXMgYXQgMCUgb3IgMTAwJSBiZWZvcmUgYWxsb3dpbmcgbW91c2V3aGVlbCB6b29tIC0gdGhpcyBzdGFiaWxpc2VzIHRoZSBjYW52YXMgd2hlbiB0aGUgbGltaXQgaXMgcmVhY2hlZFxuICAgIHN2Zy5vbignd2hlZWwnLCAoKSA9PiB7XG4gICAgICBjb25zdCBjdXJyZW50U2NhbGUgPSBjdXJyZW50Wm9vbS5rO1xuICAgICAgY29uc3QgbWF4U2NhbGUgPSB6b29tLnNjYWxlRXh0ZW50KClbMV07XG4gICAgICBjb25zdCBtaW5TY2FsZSA9IHpvb20uc2NhbGVFeHRlbnQoKVswXTtcbiAgICAgIGlmIChjdXJyZW50U2NhbGUgPT09IG1heFNjYWxlIHx8IGN1cnJlbnRTY2FsZSA9PT0gbWluU2NhbGUpIHtcbiAgICAgICAgZDMuZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIFpvb20gRW5kXG4gICAgLy8gU2VsZWN0aW9uIGJ1dHRvbnNcbiAgICBjb25zdCBzZWxlY3RBbGxOb2RlcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWxlY3RfYWxsJyk7XG4gICAgY29uc3QgaGFuZGxlU2VsZWN0QWxsTm9kZXMgPSAoKSA9PiB7XG4gICAgICBjb25zdCB0b3RhbFNpemUgPSBub2RlRW50ZXIuc2l6ZSgpO1xuICAgICAgY29uc3Qgbm9uU2VsZWN0ZWROb2RlcyA9IGQzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyOm5vdCguc2VsZWN0ZWQpJyk7XG4gICAgICBjb25zdCBjb3VudCA9IG5vblNlbGVjdGVkTm9kZXMuc2l6ZSgpO1xuICAgICAgY29uc3Qgbm90U2VsZWN0ZWRTaXplID0gdG90YWxTaXplIC0gY291bnQ7XG5cbiAgICAgIGlmIChub3RTZWxlY3RlZFNpemUgIT09IHRvdGFsU2l6ZSkge1xuICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkXCI+PC9pPic7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcwLjY1JztcbiAgICAgICAgfVxuICAgICAgICBfZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXInKS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBwLnNlbGVjdGVkO1xuICAgICAgICAgIHJldHVybiAocC5zZWxlY3RlZCA9IHRydWUpO1xuICAgICAgICB9KTtcbiAgICAgICAgZDMuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgKGQpID0+IChkLnNlbGVjdGVkID8gJ2JsdWUnIDogJyM5OTknKSlcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgKGQpID0+IChkLnNlbGVjdGVkID8gNzAwIDogNDAwKSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgICB9XG4gICAgICAgIF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZmFsc2UpO1xuICAgICAgICBfZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXInKS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBmYWxzZSk7XG4gICAgICAgIH0pO1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgfVxuICAgICAgLy8gcmVzZXQgbGluayBzdHlsZVxuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgIH07XG4gICAgZDMuc2VsZWN0KCcjc2VsZWN0X2FsbCcpLm9uKCdjbGljaycsIGhhbmRsZVNlbGVjdEFsbE5vZGVzKTtcblxuICAgIGNvbnN0IGhhbmRsZVRvZ2dsZVNlbGVjdGlvbiA9ICgpID0+IHtcbiAgICAgIGNvbnN0IHRvdGFsU2l6ZSA9IG5vZGVFbnRlci5zaXplKCk7XG4gICAgICBjb25zdCBzZWxlY3RlZE5vZGVzID0gZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXIuc2VsZWN0ZWQnKTtcbiAgICAgIGNvbnN0IG5vblNlbGVjdGVkTm9kZXMgPSBkMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcjpub3QoLnNlbGVjdGVkKScpO1xuICAgICAgY29uc3Qgc2VsZWN0ZWRDb3VudCA9IHNlbGVjdGVkTm9kZXMuc2l6ZSgpO1xuICAgICAgY29uc3Qgbm9uU2VsZWN0ZWRDb3VudCA9IG5vblNlbGVjdGVkTm9kZXMuc2l6ZSgpO1xuXG4gICAgICBpZiAoc2VsZWN0ZWRDb3VudCA+IDApIHtcbiAgICAgICAgLy8gRGVzZWxlY3Qgc2VsZWN0ZWQgbm9kZXMgYW5kIHNlbGVjdCBub24tc2VsZWN0ZWQgbm9kZXNcbiAgICAgICAgc2VsZWN0ZWROb2Rlcy5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBwLnNlbGVjdGVkO1xuICAgICAgICAgIHJldHVybiAocC5zZWxlY3RlZCA9IGZhbHNlKTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgbm9uU2VsZWN0ZWROb2Rlcy5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBwLnNlbGVjdGVkO1xuICAgICAgICAgIHJldHVybiAocC5zZWxlY3RlZCA9IHRydWUpO1xuICAgICAgICB9KTtcblxuICAgICAgICAvLyBJZiB0aGVyZSBhcmUgb25seSB0d28gbm9kZXMgc2VsZWN0ZWQgd2UgbmVlZCB0byB1cGRhdGUgdGhlIHN1YmplY3Qgc2VsZWN0ZWROb2Rlc0FycmF5IHNvIHdlIGNhbiBjcmVhdGUgYSBuZXcgbGluayB3aXRoIHRoZSBjb3JyZWN0IG5vZGVzIGF0dGFjaGVkLlxuICAgICAgICBjb25zdCBzZWxlY3RlZFNpemUgPSBzdmcuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpLnNpemUoKTtcbiAgICAgICAgaWYgKHNlbGVjdGVkU2l6ZSA8PSAyKSB7XG4gICAgICAgICAgLy8gZ2V0IGRhdGEgZnJvbSBub2RlXG4gICAgICAgICAgY29uc3QgbG9jYWxzZWxlY3RlZE5vZGVzQXJyYXkgPSBfZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpLmRhdGEoKTtcbiAgICAgICAgICBjb25zdCBmaWx0ZXJJZCA9IGxvY2Fsc2VsZWN0ZWROb2Rlc0FycmF5LmZpbHRlcigoeCkgPT4geCk7XG4gICAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChmaWx0ZXJJZCk7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBVcGRhdGUgc3R5bGVzIG9mIG5vZGUgZWxlbWVudHNcbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZVRleHQnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsIChkKSA9PiAoZC5zZWxlY3RlZCA/ICdibHVlJyA6ICcjMjEyNTI5JykpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIChkKSA9PiAoZC5zZWxlY3RlZCA/IDcwMCA6IDQwMCkpO1xuICAgICAgfSBlbHNlIGlmIChub25TZWxlY3RlZENvdW50ID4gMCkge1xuICAgICAgICAvLyBTZWxlY3QgYWxsIG5vZGVzIGlmIG5vbmUgYXJlIHNlbGVjdGVkXG4gICAgICAgIF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKHApIHtcbiAgICAgICAgICBwLnByZXZpb3VzbHlTZWxlY3RlZCA9IHAuc2VsZWN0ZWQ7XG4gICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gdHJ1ZSk7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIC8vIFVwZGF0ZSBzdHlsZXMgb2Ygbm9kZSBlbGVtZW50c1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnYmx1ZScpO1xuICAgICAgfVxuXG4gICAgICAvLyBVcGRhdGUgdGhlIHN0YXRlIG9mIGFub3RoZXIgYnV0dG9uIGJhc2VkIG9uIHRoZSBjdXJyZW50IHNlbGVjdGlvblxuICAgICAgY29uc3QgdXBkYXRlZFNlbGVjdGVkQ291bnQgPVxuICAgICAgICBzZWxlY3RlZENvdW50ID4gMCA/IHRvdGFsU2l6ZSAtIHNlbGVjdGVkQ291bnQgOiB0b3RhbFNpemU7XG4gICAgICBpZiAodXBkYXRlZFNlbGVjdGVkQ291bnQgPT09IHRvdGFsU2l6ZSkge1xuICAgICAgICAvLyBVcGRhdGUgdGhlIHN0YXRlIG9mIGFub3RoZXIgYnV0dG9uIGlmIGFsbCBub2RlcyBhcmUgc2VsZWN0ZWRcbiAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZFwiPjwvaT4nO1xuICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMC42NSc7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIFVwZGF0ZSB0aGUgc3RhdGUgb2YgYW5vdGhlciBidXR0b24gaWYgbm90IGFsbCBub2RlcyBhcmUgc2VsZWN0ZWRcbiAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZC1maWxsXCI+PC9pPic7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgLy8gcmVzZXQgbGluayBzdHlsZVxuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgIH07XG5cbiAgICBkMy5zZWxlY3QoJyN0b2dnbGVfc2VsZWN0aW9uJykub24oJ2NsaWNrJywgaGFuZGxlVG9nZ2xlU2VsZWN0aW9uKTtcblxuICAgIC8vIHNlYXJjaFxuICAgIGNvbnN0IHNlYXJjaEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWFyY2hCdXR0b24nKTtcbiAgICAvLyBDaGVjayB0byBzZWUgaWYgZXhpc3RzIC0gY29udHJvbCBib29sXG4gICAgaWYgKHNlYXJjaEJ0bikge1xuICAgICAgY29uc3Qgc2VhcmNoSW5wdXRFbGVtZW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlYXJjaElucHV0Jyk7XG4gICAgICBjb25zdCBjbGVhckJ1dHRvbkVsZW1lbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXJCdXR0b24nKTtcbiAgICAgIGNvbnN0IHByZXZCdXR0b24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJldkJ1dHRvbicpO1xuICAgICAgY29uc3QgbmV4dEJ1dHRvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCduZXh0QnV0dG9uJyk7XG4gICAgICBpZiAoXG4gICAgICAgICEoc2VhcmNoSW5wdXRFbGVtZW50IGluc3RhbmNlb2YgSFRNTElucHV0RWxlbWVudCkgfHxcbiAgICAgICAgIShjbGVhckJ1dHRvbkVsZW1lbnQgaW5zdGFuY2VvZiBIVE1MQnV0dG9uRWxlbWVudCkgfHxcbiAgICAgICAgIShwcmV2QnV0dG9uIGluc3RhbmNlb2YgSFRNTEJ1dHRvbkVsZW1lbnQpIHx8XG4gICAgICAgICEobmV4dEJ1dHRvbiBpbnN0YW5jZW9mIEhUTUxCdXR0b25FbGVtZW50KVxuICAgICAgKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcignU2VhcmNoIGNvbnRyb2xzIGFyZSB1bmF2YWlsYWJsZS4nKTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNlYXJjaElucHV0ID0gc2VhcmNoSW5wdXRFbGVtZW50O1xuICAgICAgY29uc3QgY2xlYXJCdXR0b24gPSBjbGVhckJ1dHRvbkVsZW1lbnQ7XG4gICAgICBjb25zdCBoYW5kbGVTZWFyY2ggPSAoZXZlbnQ6IEtleWJvYXJkRXZlbnQpID0+IHtcbiAgICAgICAgaWYgKGV2ZW50LmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgcGVyZm9ybVNlYXJjaCgpO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBsZXQgbWF0Y2hpbmdOb2RlczogU2VsZWN0YWJsZU5vZGVbXSA9IFtdO1xuICAgICAgbGV0IGN1cnJlbnRNYXRjaEluZGV4ID0gLTE7XG5cbiAgICAgIGNvbnN0IHNob3dDdXJyZW50TWF0Y2ggPSAoKSA9PiB7XG4gICAgICAgIC8vIFJlbW92ZSBhbnkgcHJldmlvdXNseSBhZGRlZCBiYWNrZ3JvdW5kIGNpcmNsZVxuICAgICAgICBkMy5zZWxlY3RBbGwoJ2NpcmNsZS5oaWdobGlnaHQtYmFja2dyb3VuZCcpLnJlbW92ZSgpO1xuXG4gICAgICAgIGNvbnN0IG1hdGNoaW5nTm9kZSA9IG1hdGNoaW5nTm9kZXNbY3VycmVudE1hdGNoSW5kZXhdO1xuICAgICAgICAvLyBIaWdobGlnaHQgdGhlIG1hdGNoaW5nIG5vZGVcbiAgICAgICAgY29uc3Qgbm9kZVdyYXBwZXIgPSBkMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmZpbHRlcihmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgcmV0dXJuIGQzLnNlbGVjdCh0aGlzKS5hdHRyKCdpZCcpID09PSBtYXRjaGluZ05vZGUuaWQ7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIC8vIEFkZCBhIG5ldyBiYWNrZ3JvdW5kIGNpcmNsZSB0byB0aGUgZW50aXJlIDxnPiBub2RlXG4gICAgICAgIGNvbnN0IG5vZGVXcmFwcGVyRWxlbWVudCA9IG5vZGVXcmFwcGVyLm5vZGUoKTtcbiAgICAgICAgaWYgKCFub2RlV3JhcHBlckVsZW1lbnQpIHtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYmJveCA9IG5vZGVXcmFwcGVyRWxlbWVudC5nZXRCQm94KCk7XG4gICAgICAgIGNvbnN0IGNlbnRlclggPSBiYm94LnggKyBiYm94LndpZHRoIC8gMjtcbiAgICAgICAgY29uc3QgY2VudGVyWSA9IGJib3gueSArIGJib3guaGVpZ2h0IC8gMjtcbiAgICAgICAgY29uc3QgcmFkaXVzID0gTWF0aC5tYXgoYmJveC53aWR0aCArIDMwLCBiYm94LmhlaWdodCkgLyAyO1xuXG4gICAgICAgIGNvbnN0IGJhY2tncm91bmRDaXJjbGUgPSBub2RlV3JhcHBlclxuICAgICAgICAgIC5pbnNlcnQoJ2NpcmNsZScsICc6Zmlyc3QtY2hpbGQnKVxuICAgICAgICAgIC5hdHRyKCdjbGFzcycsICdoaWdobGlnaHQtYmFja2dyb3VuZCcpXG4gICAgICAgICAgLmF0dHIoJ2ZpbGwnLCAneWVsbG93JylcbiAgICAgICAgICAuYXR0cignb3BhY2l0eScsICcwLjMnKVxuICAgICAgICAgIC5hdHRyKCdjeCcsIGNlbnRlclgpXG4gICAgICAgICAgLmF0dHIoJ2N5JywgY2VudGVyWSk7XG5cbiAgICAgICAgLy8gQW5pbWF0ZSB0aGUgYmFja2dyb3VuZCBjaXJjbGVcbiAgICAgICAgYmFja2dyb3VuZENpcmNsZVxuICAgICAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgICAgICAuYXR0cigncicsIHJhZGl1cylcbiAgICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAgICAgLmF0dHIoJ3InLCByYWRpdXMgLyA0KVxuICAgICAgICAgIC5hdHRyKCdvcGFjaXR5JywgJzAuNScpXG4gICAgICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgICAgIC5hdHRyKCdyJywgcmFkaXVzKVxuICAgICAgICAgIC5hdHRyKCdvcGFjaXR5JywgJzAuMycpO1xuXG4gICAgICAgIC8vIFpvb20gdG8gdGhlIG1hdGNoaW5nIG5vZGVcbiAgICAgICAgY29uc3Qgem9vbVRyYW5zZm9ybSA9IGQzLnpvb21UcmFuc2Zvcm0oc3ZnRWxlbWVudCk7XG4gICAgICAgIGNvbnN0IHsgayB9ID0gem9vbVRyYW5zZm9ybTtcbiAgICAgICAgY29uc3QgeyBmeCwgZnkgfSA9IG1hdGNoaW5nTm9kZTtcbiAgICAgICAgaWYgKGZ4ID09PSBudWxsIHx8IGZ5ID09PSBudWxsKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IG5ld1pvb21UcmFuc2Zvcm0gPSBkMy56b29tSWRlbnRpdHlcbiAgICAgICAgICAudHJhbnNsYXRlKC1meCAqIGsgKyBwYXJlbnRXaWR0aCAvIDIsIC1meSAqIGsgKyBwYXJlbnRIZWlnaHQgLyAyKVxuICAgICAgICAgIC5zY2FsZShrKTtcbiAgICAgICAgc3ZnXG4gICAgICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgICAgIC5kdXJhdGlvbig3NTApXG4gICAgICAgICAgLmNhbGwoem9vbS50cmFuc2Zvcm0sIG5ld1pvb21UcmFuc2Zvcm0pO1xuXG4gICAgICAgIC8vIERpc2FibGUvRW5hYmxlIG5hdmlnYXRpb24gYnV0dG9uc1xuICAgICAgICBpZiAocHJldkJ1dHRvbikge1xuICAgICAgICAgIHByZXZCdXR0b24uZGlzYWJsZWQgPSBjdXJyZW50TWF0Y2hJbmRleCA9PT0gMDtcbiAgICAgICAgfVxuICAgICAgICBpZiAobmV4dEJ1dHRvbikge1xuICAgICAgICAgIG5leHRCdXR0b24uZGlzYWJsZWQgPSBjdXJyZW50TWF0Y2hJbmRleCA9PT0gbWF0Y2hpbmdOb2Rlcy5sZW5ndGggLSAxO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBwZXJmb3JtU2VhcmNoID0gKCkgPT4ge1xuICAgICAgICAvLyBSZW1vdmUgYW55IHByZXZpb3VzbHkgYWRkZWQgYmFja2dyb3VuZCBjaXJjbGVcbiAgICAgICAgZDMuc2VsZWN0QWxsKCdjaXJjbGUuaGlnaGxpZ2h0LWJhY2tncm91bmQnKS5yZW1vdmUoKTtcblxuICAgICAgICBjb25zdCBzZWFyY2hUZXJtID0gc2VhcmNoSW5wdXQudmFsdWUudG9Mb3dlckNhc2UoKS50cmltKCk7XG5cbiAgICAgICAgaWYgKHNlYXJjaFRlcm0ubGVuZ3RoID49IDMpIHtcbiAgICAgICAgICAvLyBQZXJmb3JtIHRoZSBzZWFyY2hcbiAgICAgICAgICBtYXRjaGluZ05vZGVzID0gdGhpcy5ub2Rlcy5maWx0ZXIoKG5vZGUpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGxhYmVsID0gbm9kZS5sYWJlbC5tYXAoKGl0ZW0pID0+IGl0ZW0udG9Mb3dlckNhc2UoKSk7XG5cbiAgICAgICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICAgIGxhYmVsLnNvbWUoKGxhYmVsSXRlbSkgPT4gbGFiZWxJdGVtLmluY2x1ZGVzKHNlYXJjaFRlcm0pKSB8fFxuICAgICAgICAgICAgICBub2RlLmxhYmVsLnNvbWUoKG9iaikgPT5cbiAgICAgICAgICAgICAgICBPYmplY3QudmFsdWVzKG9iaikuc29tZSgodmFsdWUpID0+XG4gICAgICAgICAgICAgICAgICBTdHJpbmcodmFsdWUpLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMoc2VhcmNoVGVybSlcbiAgICAgICAgICAgICAgICApXG4gICAgICAgICAgICAgIClcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfSk7XG5cbiAgICAgICAgICBpZiAobWF0Y2hpbmdOb2Rlcy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgICBjdXJyZW50TWF0Y2hJbmRleCA9IDA7XG4gICAgICAgICAgICBzaG93Q3VycmVudE1hdGNoKCk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGN1cnJlbnRNYXRjaEluZGV4ID0gLTE7XG4gICAgICAgICAgICBzaG93Tm9NYXRjaGVzKCk7XG4gICAgICAgICAgfVxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIC8vIENsZWFyIHNlYXJjaFxuICAgICAgICAgIG1hdGNoaW5nTm9kZXMgPSBbXTtcbiAgICAgICAgICBjdXJyZW50TWF0Y2hJbmRleCA9IC0xO1xuICAgICAgICAgIHNob3dOb01hdGNoZXMoKTtcbiAgICAgICAgfVxuXG4gICAgICAgIHVwZGF0ZUNsZWFyQnV0dG9uKCk7XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBzaG93Tm9NYXRjaGVzID0gKCkgPT4ge1xuICAgICAgICAvLyBSZXNldCB6b29tIGxldmVsXG4gICAgICAgIGNvbnN0IG5ld1pvb21UcmFuc2Zvcm0gPSBkMy56b29tSWRlbnRpdHkudHJhbnNsYXRlKDAsIDApLnNjYWxlKDEpO1xuICAgICAgICBzdmdcbiAgICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgICAgLmR1cmF0aW9uKDc1MClcbiAgICAgICAgICAuY2FsbCh6b29tLnRyYW5zZm9ybSwgbmV3Wm9vbVRyYW5zZm9ybSk7XG4gICAgICAgIHVwZGF0ZVpvb21MZXZlbCgpO1xuICAgICAgICAvLyBEaXNhYmxlIG5hdmlnYXRpb24gYnV0dG9uc1xuICAgICAgICBpZiAocHJldkJ1dHRvbikge1xuICAgICAgICAgIHByZXZCdXR0b24uZGlzYWJsZWQgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIGlmIChuZXh0QnV0dG9uKSB7XG4gICAgICAgICAgbmV4dEJ1dHRvbi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBTaG93IFwibm8gbWF0Y2hlcyBmb3VuZFwiIHRleHQgd2l0aCBmYWRlLWluIHRyYW5zaXRpb25cbiAgICAgICAgY29uc3Qgbm9NYXRjaGVzVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdub01hdGNoZXNUZXh0Jyk7XG4gICAgICAgIGlmIChub01hdGNoZXNUZXh0ICYmIHNlYXJjaElucHV0LnZhbHVlICE9PSAnJykge1xuICAgICAgICAgIG5vTWF0Y2hlc1RleHQuY2xhc3NMaXN0LmFkZCgnc2hvdycpO1xuICAgICAgICAgIC8vIEZhZGUgYXdheSBhZnRlciBhIGZldyBzZWNvbmRzXG4gICAgICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgICAgICAvLyBIaWRlIFwibm8gbWF0Y2hlcyBmb3VuZFwiIHRleHQgd2l0aCBmYWRlLW91dCB0cmFuc2l0aW9uXG4gICAgICAgICAgICBub01hdGNoZXNUZXh0LmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3cnKTtcbiAgICAgICAgICB9LCAzMDAwKTtcbiAgICAgICAgfVxuICAgICAgfTtcblxuICAgICAgY29uc3QgbmF2aWdhdGVOZXh0ID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudE1hdGNoSW5kZXggPCBtYXRjaGluZ05vZGVzLmxlbmd0aCAtIDEpIHtcbiAgICAgICAgICBjdXJyZW50TWF0Y2hJbmRleCsrO1xuICAgICAgICAgIHNob3dDdXJyZW50TWF0Y2goKTtcbiAgICAgICAgfVxuICAgICAgfTtcblxuICAgICAgY29uc3QgbmF2aWdhdGVQcmV2aW91cyA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRNYXRjaEluZGV4ID4gMCkge1xuICAgICAgICAgIGN1cnJlbnRNYXRjaEluZGV4LS07XG4gICAgICAgICAgc2hvd0N1cnJlbnRNYXRjaCgpO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBjbGVhclNlYXJjaElucHV0ID0gKCkgPT4ge1xuICAgICAgICBzZWFyY2hJbnB1dC52YWx1ZSA9ICcnO1xuICAgICAgICBzZWFyY2hJbnB1dC5mb2N1cygpO1xuICAgICAgICB1cGRhdGVDbGVhckJ1dHRvbigpO1xuICAgICAgICBtYXRjaGluZ05vZGVzID0gW107XG4gICAgICAgIGN1cnJlbnRNYXRjaEluZGV4ID0gLTE7XG4gICAgICAgIC8vIFJlbW92ZSBhbnkgcHJldmlvdXNseSBhZGRlZCBiYWNrZ3JvdW5kIGNpcmNsZVxuICAgICAgICBkMy5zZWxlY3RBbGwoJ2NpcmNsZS5oaWdobGlnaHQtYmFja2dyb3VuZCcpLnJlbW92ZSgpO1xuXG4gICAgICAgIC8vIERpc2FibGUgdGhlIG5leHRCdXR0b24gJiBwcmV2QnV0dG9uXG4gICAgICAgIGNvbnN0IG5leHRCdXR0b24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChcbiAgICAgICAgICAnbmV4dEJ1dHRvbidcbiAgICAgICAgKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICAgICAgbmV4dEJ1dHRvbi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICAgIGNvbnN0IHByZXZCdXR0b24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChcbiAgICAgICAgICAncHJldkJ1dHRvbidcbiAgICAgICAgKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICAgICAgcHJldkJ1dHRvbi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICB9O1xuXG4gICAgICBjb25zdCB1cGRhdGVDbGVhckJ1dHRvbiA9ICgpID0+IHtcbiAgICAgICAgY2xlYXJCdXR0b24uZGlzYWJsZWQgPSBzZWFyY2hJbnB1dC52YWx1ZS50cmltKCkubGVuZ3RoID09PSAwO1xuICAgICAgfTtcblxuICAgICAgLy8gV2UgcmVzZXQgdGhlIHNlYXJjaCB3aGVuIHdlIHJlc2V0IHRoZSBkYXRhXG4gICAgICBpZiAodGhpcy5yZXNldFNlYXJjaCkge1xuICAgICAgICBjbGVhclNlYXJjaElucHV0KCk7XG4gICAgICAgIHRoaXMucmVzZXRTZWFyY2ggPSBmYWxzZTtcbiAgICAgIH1cblxuICAgICAgc2VhcmNoSW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCB1cGRhdGVDbGVhckJ1dHRvbik7XG4gICAgICBzZWFyY2hCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBwZXJmb3JtU2VhcmNoKTtcbiAgICAgIGNsZWFyQnV0dG9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgY2xlYXJTZWFyY2hJbnB1dCk7XG4gICAgICBzZWFyY2hJbnB1dC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgaGFuZGxlU2VhcmNoKTtcbiAgICAgIG5leHRCdXR0b24uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBuYXZpZ2F0ZU5leHQpO1xuICAgICAgcHJldkJ1dHRvbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG5hdmlnYXRlUHJldmlvdXMpO1xuICAgIH1cbiAgICAvLyBGb3IgYXJyb3dzXG4gICAgdGhpcy5pbml0RGVmaW5pdGlvbnMoc3ZnKTtcblxuICAgIGNvbnN0IHsgc2ltdWxhdGlvbiwgbGlua0ZvcmNlIH0gPSB0aGlzLmZvcmNlU2ltdWxhdGlvbihfZDMsIHtcbiAgICAgIHdpZHRoOiArc3ZnLmF0dHIoJ3dpZHRoJyksXG4gICAgICBoZWlnaHQ6ICtzdmcuYXR0cignaGVpZ2h0JyksXG4gICAgfSk7XG5cbiAgICAvLyBCcnVzaCBTdGFydFxuICAgIGNvbnN0IGdCcnVzaEhvbGRlciA9IHN2Zy5hcHBlbmQ8U1ZHR0VsZW1lbnQ+KCdnJyk7XG5cbiAgICBjb25zdCBicnVzaCA9IGQzXG4gICAgICAuYnJ1c2g8dW5rbm93bj4oKVxuICAgICAgLm9uKCdzdGFydCcsICgpID0+IHtcbiAgICAgICAgdGhpcy5icnVzaGluZyA9IHRydWU7XG5cbiAgICAgICAgbm9kZUVudGVyLmVhY2goKGQpID0+IHtcbiAgICAgICAgICBkLnByZXZpb3VzbHlTZWxlY3RlZCA9IEJvb2xlYW4odGhpcy5zaGlmdEtleSAmJiBkLnNlbGVjdGVkKTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuXG4gICAgICAgIC8vIEFwcGx5IHN0eWxpbmcgZm9yIHRoZSByZWN0LnNlbGVjdGlvblxuICAgICAgICBkMy5zZWxlY3RBbGwoJ3JlY3Quc2VsZWN0aW9uJylcbiAgICAgICAgICAuc3R5bGUoJ3N0cm9rZScsICdub25lJylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnc3RlZWxibHVlJylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwtb3BhY2l0eScsIDAuNCk7XG4gICAgICB9KVxuICAgICAgLm9uKCdicnVzaCcsICgpID0+IHtcbiAgICAgICAgY29uc3Qgc2VsZWN0aW9uID0gZDMuZXZlbnQuc2VsZWN0aW9uIGFzIFtbbnVtYmVyLCBudW1iZXJdLCBbbnVtYmVyLCBudW1iZXJdXSB8IG51bGw7XG4gICAgICAgIHRoaXMuZXh0ZW50ID0gc2VsZWN0aW9uO1xuICAgICAgICBpZiAoIWQzLmV2ZW50LnNvdXJjZUV2ZW50IHx8ICFzZWxlY3Rpb24gfHwgIXRoaXMuYnJ1c2hNb2RlKSByZXR1cm47XG4gICAgICAgIGlmICghY3VycmVudFpvb20pIHJldHVybjtcblxuICAgICAgICBub2RlRW50ZXJcbiAgICAgICAgICAuY2xhc3NlZCgnc2VsZWN0ZWQnLCAoZCkgPT4ge1xuICAgICAgICAgICAgaWYgKGQueCA9PT0gdW5kZWZpbmVkIHx8IGQueSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnN0IGlzSW5TZWxlY3Rpb24gPVxuICAgICAgICAgICAgICBzZWxlY3Rpb25bMF1bMF0gPD0gZC54ICogY3VycmVudFpvb20uayArIGN1cnJlbnRab29tLnggJiZcbiAgICAgICAgICAgICAgZC54ICogY3VycmVudFpvb20uayArIGN1cnJlbnRab29tLnggPCBzZWxlY3Rpb25bMV1bMF0gJiZcbiAgICAgICAgICAgICAgc2VsZWN0aW9uWzBdWzFdIDw9IGQueSAqIGN1cnJlbnRab29tLmsgKyBjdXJyZW50Wm9vbS55ICYmXG4gICAgICAgICAgICAgIGQueSAqIGN1cnJlbnRab29tLmsgKyBjdXJyZW50Wm9vbS55IDwgc2VsZWN0aW9uWzFdWzFdO1xuICAgICAgICAgICAgcmV0dXJuIChkLnNlbGVjdGVkID0gQm9vbGVhbihkLnByZXZpb3VzbHlTZWxlY3RlZCkgIT09IGlzSW5TZWxlY3Rpb24pO1xuICAgICAgICAgIH0pXG4gICAgICAgICAgLnNlbGVjdCgnLm5vZGVUZXh0JylcbiAgICAgICAgICAuY2xhc3NlZCgnc2VsZWN0ZWQnLCAoZCkgPT4gQm9vbGVhbihkLnNlbGVjdGVkKSlcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAoZCkgPT4gKGQuc2VsZWN0ZWQgPyAnYmx1ZScgOiAnIzk5OScpKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCAoZCkgPT4gKGQuc2VsZWN0ZWQgPyA3MDAgOiA0MDApKTtcblxuICAgICAgICB0aGlzLmV4dGVudCA9IGQzLmV2ZW50LnNlbGVjdGlvbjtcbiAgICAgIH0pXG4gICAgICAub24oJ2VuZCcsICgpID0+IHtcbiAgICAgICAgaWYgKCFkMy5ldmVudC5zb3VyY2VFdmVudCB8fCAhdGhpcy5leHRlbnQgfHwgIXRoaXMuZ0JydXNoKSByZXR1cm47XG5cbiAgICAgICAgdGhpcy5nQnJ1c2guY2FsbChicnVzaC5tb3ZlLCBudWxsKTtcbiAgICAgICAgaWYgKCF0aGlzLmJydXNoTW9kZSkge1xuICAgICAgICAgIC8vIHRoZSBzaGlmdCBrZXkgaGFzIGJlZW4gcmVsZWFzZSBiZWZvcmUgd2UgZW5kZWQgb3VyIGJydXNoaW5nXG4gICAgICAgICAgdGhpcy5nQnJ1c2gucmVtb3ZlKCk7XG4gICAgICAgICAgdGhpcy5nQnJ1c2ggPSBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuYnJ1c2hpbmcgPSBmYWxzZTtcblxuICAgICAgICBub2RlRW50ZXJcbiAgICAgICAgICAuc2VsZWN0PFNWR1RleHRFbGVtZW50PignLm5vZGVUZXh0JylcbiAgICAgICAgICAuZmlsdGVyKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICAgIHJldHVybiAhdGhpcy5wYXJlbnRFbGVtZW50Py5jbGFzc0xpc3QuY29udGFpbnMoJ3NlbGVjdGVkJyk7XG4gICAgICAgICAgfSlcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG5cbiAgICAgICAgY29uc3QgdG90YWxTaXplID0gbm9kZUVudGVyLnNpemUoKTtcbiAgICAgICAgY29uc3Qgbm9uU2VsZWN0ZWROb2RlcyA9IGQzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyOm5vdCguc2VsZWN0ZWQpJyk7XG4gICAgICAgIGNvbnN0IGNvdW50ID0gbm9uU2VsZWN0ZWROb2Rlcy5zaXplKCk7XG4gICAgICAgIGNvbnN0IG5vdFNlbGVjdGVkU2l6ZSA9IHRvdGFsU2l6ZSAtIGNvdW50O1xuXG4gICAgICAgIGlmIChub3RTZWxlY3RlZFNpemUgPT09IHRvdGFsU2l6ZSkge1xuICAgICAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZFwiPjwvaT4nO1xuICAgICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcwLjY1JztcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gY291bnRzIG51bWJlciBvZiBzZWxlY3RlZCBjbGFzc2VzIHRvIG5vdCBleGNlZWQgMlxuICAgICAgICBjb25zdCBzZWxlY3RlZFNpemUgPSBub2RlRW50ZXIuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpLnNpemUoKTtcbiAgICAgICAgaWYgKHNlbGVjdGVkU2l6ZSA8PSAyKSB7XG4gICAgICAgICAgLy8gZ2V0IGRhdGEgZnJvbSBub2RlXG4gICAgICAgICAgY29uc3QgbG9jYWxzZWxlY3RlZE5vZGVzQXJyYXkgPSBub2RlRW50ZXJcbiAgICAgICAgICAgIC5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJylcbiAgICAgICAgICAgIC5kYXRhKCk7XG4gICAgICAgICAgY29uc3QgZmlsdGVySWQgPSBsb2NhbHNlbGVjdGVkTm9kZXNBcnJheS5maWx0ZXIoKHgpID0+IHgpO1xuICAgICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoZmlsdGVySWQpO1xuICAgICAgICAgIHJldHVybiBmaWx0ZXJJZDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KFtdKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG5cbiAgICBjb25zdCBrZXl1cCA9ICgpID0+IHtcbiAgICAgIHRoaXMuc2hpZnRLZXkgPSBmYWxzZTtcbiAgICAgIHRoaXMuYnJ1c2hNb2RlID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5nQnJ1c2ggJiYgIXRoaXMuYnJ1c2hpbmcpIHtcbiAgICAgICAgLy8gb25seSByZW1vdmUgdGhlIGJydXNoIGlmIHdlJ3JlIG5vdCBhY3RpdmVseSBicnVzaGluZ1xuICAgICAgICAvLyBvdGhlcndpc2UgaXQnbGwgYmUgcmVtb3ZlZCB3aGVuIHRoZSBicnVzaGluZyBlbmRzXG4gICAgICAgIHRoaXMuZ0JydXNoLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmdCcnVzaCA9IG51bGw7XG4gICAgICB9XG4gICAgfTtcblxuICAgIGNvbnN0IGtleWRvd24gPSAoKSA9PiB7XG4gICAgICAvLyBBbGxvd3MgdXMgdG8gdHVybiBvZmYgZGVmYXVsdCBsaXN0ZW5lcnMgZm9yIGtleU1vZGlmaWVycyhzaGlmdClcbiAgICAgIGJydXNoLmZpbHRlcigoKSA9PiBkMy5ldmVudC5zaGlmdEtleSk7XG4gICAgICBicnVzaC5rZXlNb2RpZmllcnMoZmFsc2UpO1xuICAgICAgLy8gaG9sZGluZyBzaGlmdCBrZXlcbiAgICAgIGlmIChkMy5ldmVudC5rZXlDb2RlID09PSAxNikge1xuICAgICAgICB0aGlzLnNoaWZ0S2V5ID0gdHJ1ZTtcblxuICAgICAgICBpZiAoIXRoaXMuZ0JydXNoKSB7XG4gICAgICAgICAgdGhpcy5icnVzaE1vZGUgPSB0cnVlO1xuICAgICAgICAgIGNvbnN0IGJydXNoU2VsZWN0aW9uID0gZ0JydXNoSG9sZGVyLmFwcGVuZDxTVkdHRWxlbWVudD4oJ2cnKS5hdHRyKCdjbGFzcycsICdicnVzaCcpO1xuICAgICAgICAgIHRoaXMuZ0JydXNoID0gYnJ1c2hTZWxlY3Rpb247XG4gICAgICAgICAgYnJ1c2hTZWxlY3Rpb24uY2FsbChicnVzaCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9O1xuXG4gICAgZDMuc2VsZWN0KCdib2R5Jykub24oJ2tleWRvd24nLCBrZXlkb3duKS5vbigna2V5dXAnLCBrZXl1cCk7XG4gICAgLy8gQnJ1c2ggRW5kXG5cbiAgICBjb25zdCBmaWx0ZXJlZExpbmUgPSB0aGlzLmxpbmtzLmZpbHRlcihcbiAgICAgICh7IHNvdXJjZSwgdGFyZ2V0IH0sIGluZGV4LCBsaW5rc0FycmF5KSA9PiB7XG4gICAgICAgIC8vIEZpbHRlciBvdXQgYW55IG9iamVjdHMgdGhhdCBoYXZlIG1hdGNoaW5nIHNvdXJjZSBhbmQgdGFyZ2V0IHByb3BlcnR5IHZhbHVlc1xuICAgICAgICAvLyBUbyBkaXNwbGF5IG9ubHkgb25lIGxpbmUgKHBhcmVudExpbmVTdHlsZSkgLSByZW1vdmVzIGh0bWwgYmxvYXQgYW5kIGEgZGFya2VuZWQgbGluZVxuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgIGluZGV4ID09PVxuICAgICAgICAgIGxpbmtzQXJyYXkuZmluZEluZGV4KFxuICAgICAgICAgICAgKG9iaikgPT4gb2JqLnNvdXJjZSA9PT0gc291cmNlICYmIG9iai50YXJnZXQgPT09IHRhcmdldFxuICAgICAgICAgIClcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICApO1xuXG4gICAgY29uc3QgbGluayA9IHpvb21Db250YWluZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHTGluZUVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPignbGluZScpXG4gICAgICAuZGF0YShmaWx0ZXJlZExpbmUsIGVkZ2VLZXkpO1xuXG4gICAgY29uc3QgbGlua0VudGVyID0gbGlua1xuICAgICAgLmpvaW48U1ZHTGluZUVsZW1lbnQ+KCdsaW5lJylcbiAgICAgIC5zdHlsZSgnc3Ryb2tlJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgaWYgKGQucGFyZW50TGluZVN0eWxlID09PSAnU29saWQnKSB7XG4gICAgICAgICAgcmV0dXJuICcjNzc3JztcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICByZXR1cm4gJyNiNGI0YjQnO1xuICAgICAgICB9XG4gICAgICB9KVxuICAgICAgLnN0eWxlKCdzdHJva2Utb3BhY2l0eScsICcuNicpXG4gICAgICAuc3R5bGUoJ3N0cm9rZS1kYXNoYXJyYXknLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoZC5wYXJlbnRMaW5lU3R5bGUgPT09ICdEb3R0ZWQnKSB7XG4gICAgICAgICAgcmV0dXJuICc4LDUnO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSlcbiAgICAgIC5zdHlsZSgnc3Ryb2tlLXdpZHRoJywgJzJweCcpXG4gICAgICAuYXR0cignY2xhc3MnLCAnbGluaycpXG4gICAgICAuYXR0cignaWQnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBjb25zdCBzdWZmaXggPSAnX2xpbmUnO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBkLnNvdXJjZSA/IGQuc291cmNlIDogJyc7XG4gICAgICAgIGNvbnN0IHRhcmdldCA9IGQudGFyZ2V0ID8gZC50YXJnZXQgOiAnJztcbiAgICAgICAgcmV0dXJuIGAke3NvdXJjZX1fJHt0YXJnZXR9JHtzdWZmaXh9YDtcbiAgICAgIH0pXG4gICAgICAuYXR0cignbWFya2VyLWVuZCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmIChkLnBhcmVudFNvdXJjZUFycm93ID09PSB0cnVlKSB7XG4gICAgICAgICAgcmV0dXJuICd1cmwoI2Fycm93aGVhZFNvdXJjZSknO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSlcbiAgICAgIC5hdHRyKCdtYXJrZXItc3RhcnQnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoZC5wYXJlbnRUYXJnZXRBcnJvdyA9PT0gdHJ1ZSkge1xuICAgICAgICAgIHJldHVybiAndXJsKCNhcnJvd2hlYWRUYXJnZXQpJztcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0pO1xuXG4gICAgbGlua1xuICAgICAgLnNlbGVjdEFsbDxTVkdUaXRsZUVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPigndGl0bGUnKVxuICAgICAgLmRhdGEoKGQpID0+IFtkXSlcbiAgICAgIC5qb2luKCd0aXRsZScpXG4gICAgICAudGV4dCgoZCkgPT4gQXJyYXkuaXNBcnJheShkLmxhYmVsKSA/IGQubGFiZWwuam9pbignLCAnKSA6IGQubGFiZWwgPz8gJycpO1xuXG4gICAgY29uc3QgZWRnZXBhdGhzID0gem9vbUNvbnRhaW5lclxuICAgICAgLnNlbGVjdEFsbDxTVkdQYXRoRWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCdwYXRoLmVkZ2VwYXRoJylcbiAgICAgIC5kYXRhKHRoaXMubGlua3MsIGxpbmtLZXkpO1xuXG4gICAgY29uc3QgZWRnZXBhdGhzRW50ZXIgPSBlZGdlcGF0aHNcbiAgICAgIC5qb2luPFNWR1BhdGhFbGVtZW50Pignc3ZnOnBhdGgnKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ2VkZ2VwYXRoJylcbiAgICAgIC5hdHRyKCdmaWxsLW9wYWNpdHknLCAwKVxuICAgICAgLmF0dHIoJ3N0cm9rZS1vcGFjaXR5JywgMClcbiAgICAgIC5hdHRyKCdpZCcsIChkKSA9PiBgZWRnZXBhdGhfJHtsaW5rS2V5KGQpfWApO1xuXG4gICAgY29uc3QgZWRnZWxhYmVscyA9IHpvb21Db250YWluZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPigndGV4dC5lZGdlbGFiZWwnKVxuICAgICAgLmRhdGEodGhpcy5saW5rcywgbGlua0tleSk7XG5cbiAgICBjb25zdCBlZGdlbGFiZWxzRW50ZXIgPSBlZGdlbGFiZWxzXG4gICAgICAuZW50ZXIoKVxuICAgICAgLmFwcGVuZDxTVkdUZXh0RWxlbWVudD4oJ3RleHQnKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ2VkZ2VsYWJlbCcpO1xuICAgIGNvbnN0IGVkZ2VsYWJlbHNNZXJnZWQgPSBlZGdlbGFiZWxzRW50ZXIubWVyZ2UoZWRnZWxhYmVscylcbiAgICAgIC5hdHRyKCdjbGFzcycsICdlZGdlbGFiZWwnKVxuICAgICAgLmF0dHIoJ2lkJywgKGQpID0+IGAke2xpbmtLZXkoZCl9X3RleHRgKVxuICAgICAgLnN0eWxlKCd0ZXh0LWFuY2hvcicsICdtaWRkbGUnKVxuICAgICAgLmF0dHIoJ2ZvbnQtc2l6ZScsIDE0KVxuICAgICAgLmF0dHIoJ2R5JywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgcmV0dXJuIGQuZHkgPz8gMDtcbiAgICAgIH0pO1xuXG4gICAgc3ZnLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCcuZWRnZWxhYmVsJykub24oJ2RibGNsaWNrJywgKCkgPT4ge1xuICAgICAgY29uc3QgZGJsQ2xpY2sgPSBkMy5zZWxlY3Q8U1ZHVGV4dEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPihfZDMuZXZlbnQuY3VycmVudFRhcmdldCBhcyBTVkdUZXh0RWxlbWVudCkuZGF0YSgpO1xuICAgICAgdGhpcy5kYmxDbGlja0xpbmtQYXlsb2FkLm5leHQoZGJsQ2xpY2spO1xuICAgIH0pO1xuXG4gICAgY29uc3QgdGV4dFBhdGhzID0gZWRnZWxhYmVsc01lcmdlZFxuICAgICAgLnNlbGVjdEFsbDxTVkdUZXh0UGF0aEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPigndGV4dFBhdGgnKVxuICAgICAgLmRhdGEoKGQpID0+IFtkXSlcbiAgICAgIC5qb2luPFNWR1RleHRQYXRoRWxlbWVudD4oJ3RleHRQYXRoJylcbiAgICAgIC5hdHRyKCd4bGluazpocmVmJywgKGQpID0+IGAjZWRnZXBhdGhfJHtsaW5rS2V5KGQpfWApXG4gICAgICAuc3R5bGUoJ2N1cnNvcicsICdwb2ludGVyJylcbiAgICAgIC5hdHRyKCdkb21pbmFudC1iYXNlbGluZScsICdib3R0b20nKVxuICAgICAgLmF0dHIoJ3N0YXJ0T2Zmc2V0JywgJzUwJScpXG4gICAgICAudGV4dCgoZCkgPT4gQXJyYXkuaXNBcnJheShkLmxhYmVsKSA/IGQubGFiZWwuam9pbignLCAnKSA6IGQubGFiZWwgPz8gJycpO1xuXG4gICAgdGV4dFBhdGhzXG4gICAgICAuc2VsZWN0QWxsPFNWR1RTcGFuRWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCd0c3Bhbi5mYScpXG4gICAgICAuZGF0YSgoZCkgPT4gZC5saW5rSWNvbiA/IFtkXSA6IFtdKVxuICAgICAgLmpvaW48U1ZHVFNwYW5FbGVtZW50PigndHNwYW4nKVxuICAgICAgLnN0eWxlKCdmaWxsJywgJyM4NTY0MDQnKVxuICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsICc3MDAnKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ2ZhJylcbiAgICAgIC50ZXh0KChkKSA9PiBgICR7dHlwZW9mIGQubGlua0ljb24gPT09ICdzdHJpbmcnID8gZC5saW5rSWNvbiA6ICdcXHVmMGMxJ31gKTtcblxuICAgIC8vIG9uIG5vcm1hbCBsYWJlbCBsaW5rIGNsaWNrIC0gaGlnaGxpZ2h0IGxhYmVsc1xuICAgIHN2Zy5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPignLmVkZ2VsYWJlbCcpLm9uKCdjbGljaycsICgpID0+IHtcbiAgICAgIF9kMy5ldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIG5vZGVFbnRlci5lYWNoKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGQuc2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgICAgZC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgIH0pO1xuICAgICAgbm9kZS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZhbHNlKTtcbiAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgIH1cbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgX2QzLnNlbGVjdChfZDMuZXZlbnQuY3VycmVudFRhcmdldCkuc3R5bGUoJ2ZpbGwnLCAnYmx1ZScpLnN0eWxlKCdmb250LXdlaWdodCcsIDcwMCk7XG4gICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KFtdKTtcbiAgICB9KTtcblxuICAgIC8vIG9uIHJpZ2h0IGxhYmVsIGxpbmsgY2xpY2sgLSBoaWdodGxpZ2h0IGxhYmVscyBhbmQgcGFja2FnZSBkYXRhIGZvciBjb250ZXh0IG1lbnVcbiAgICBzdmcuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oJy5lZGdlbGFiZWwnKS5vbignY29udGV4dG1lbnUnLCAoKSA9PiB7XG4gICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KFtdKTtcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgX2QzLnNlbGVjdChfZDMuZXZlbnQuY3VycmVudFRhcmdldCkuc3R5bGUoJ2ZpbGwnLCAnYmx1ZScpLnN0eWxlKCdmb250LXdlaWdodCcsIDcwMCk7XG4gICAgICBjb25zdCBsb2NhbFNlbGVjdGVkTGlua0FycmF5ID0gZDMuc2VsZWN0PFNWR1RleHRFbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQgYXMgU1ZHVGV4dEVsZW1lbnQpLmRhdGEoKTtcbiAgICAgIHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXkubmV4dChsb2NhbFNlbGVjdGVkTGlua0FycmF5KTtcbiAgICB9KTtcblxuICAgIGNvbnN0IG5vZGUgPSB6b29tQ29udGFpbmVyLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCdnLm5vZGUtd3JhcHBlcicpLmRhdGEodGhpcy5ub2RlcywgZnVuY3Rpb24gKGQpIHtcbiAgICAgIHJldHVybiBkLmlkO1xuICAgIH0pO1xuXG4gICAgem9vbUNvbnRhaW5lci5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignZy5ub2RlLXdyYXBwZXInKS5kYXRhKHRoaXMubm9kZXMpLmV4aXQoKS5yZW1vdmUoKTtcblxuICAgIGNvbnN0IG5vZGVFbnRlciA9IG5vZGVcbiAgICAgIC5qb2luPFNWR0dFbGVtZW50PignZycpXG4gICAgICAuY2FsbChcbiAgICAgICAgX2QzXG4gICAgICAgICAgLmRyYWc8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPigpXG4gICAgICAgICAgLm9uKCdzdGFydCcsIGZ1bmN0aW9uIGRyYWdzdGFydGVkKGQpIHtcbiAgICAgICAgICAgIC8vIEVuYWJsZSB0aGUgc2F2ZSAmIHJlc2V0IGJ0blxuICAgICAgICAgICAgaWYgKHJlc2V0QnRuICYmIHNhdmVCdG4pIHtcbiAgICAgICAgICAgICAgcmVzZXRCdG4ucmVtb3ZlQXR0cmlidXRlKCdkaXNhYmxlZCcpO1xuICAgICAgICAgICAgICBzYXZlQnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmICghX2QzLmV2ZW50LmFjdGl2ZSkgc2ltdWxhdGlvbi5hbHBoYVRhcmdldCgwLjkpLnJlc3RhcnQoKTtcblxuICAgICAgICAgICAgaWYgKCFkLnNlbGVjdGVkICYmICFpc1NoaWZ0S2V5UHJlc3NlZCgpKSB7XG4gICAgICAgICAgICAgIC8vIGlmIHRoaXMgbm9kZSBpc24ndCBzZWxlY3RlZCwgdGhlbiB3ZSBoYXZlIHRvIHVuc2VsZWN0IGV2ZXJ5IG90aGVyIG5vZGVcbiAgICAgICAgICAgICAgbm9kZUVudGVyLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKHApIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gKHAuc2VsZWN0ZWQgPSBwLnByZXZpb3VzbHlTZWxlY3RlZCA9IGZhbHNlKTtcbiAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgICAgIC8vIHJlbW92ZSB0aGUgc2VsZWN0ZWQgc3R5bGluZyBvbiBvdGhlciBub2RlcyBhbmQgbGFiZWxzIHdoZW4gd2UgZHJhZyBhIG5vbi1zZWxlY3RlZCBub2RlXG4gICAgICAgICAgICAgIF9kM1xuICAgICAgICAgICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgICAgICAgICAgX2QzXG4gICAgICAgICAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIF9kMy5zZWxlY3QodGhpcykuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgICAgIGQucHJldmlvdXNseVNlbGVjdGVkID0gZC5zZWxlY3RlZDtcbiAgICAgICAgICAgICAgcmV0dXJuIChkLnNlbGVjdGVkID0gdHJ1ZSk7XG4gICAgICAgICAgICB9KTtcblxuICAgICAgICAgICAgbm9kZUVudGVyXG4gICAgICAgICAgICAgIC5maWx0ZXIoZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gQm9vbGVhbihkLnNlbGVjdGVkKTtcbiAgICAgICAgICAgICAgfSlcbiAgICAgICAgICAgICAgLmVhY2goZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgICAgICAgICBkLmZ4ID0gZC54ID8/IG51bGw7XG4gICAgICAgICAgICAgICAgZC5meSA9IGQueSA/PyBudWxsO1xuICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICB9KVxuICAgICAgICAgIC5vbignZHJhZycsIGZ1bmN0aW9uIGRyYWdnZWQoKSB7XG4gICAgICAgICAgICBub2RlRW50ZXJcbiAgICAgICAgICAgICAgLmZpbHRlcihmdW5jdGlvbiAoZCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBCb29sZWFuKGQuc2VsZWN0ZWQpO1xuICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAuZWFjaChmdW5jdGlvbiAoZCkge1xuICAgICAgICAgICAgICAgIGQuZnggPSAoZC5meCA/PyBkLnggPz8gMCkgKyBfZDMuZXZlbnQuZHg7XG4gICAgICAgICAgICAgICAgZC5meSA9IChkLmZ5ID8/IGQueSA/PyAwKSArIF9kMy5ldmVudC5keTtcbiAgICAgICAgICAgICAgfSk7XG4gICAgICAgICAgfSlcbiAgICAgICAgICAub24oJ2VuZCcsIChkKSA9PiB7XG4gICAgICAgICAgICBpZiAoIV9kMy5ldmVudC5hY3RpdmUpIHtcbiAgICAgICAgICAgICAgc2ltdWxhdGlvbi5hbHBoYVRhcmdldCgwLjMpLnJlc3RhcnQoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGQuZnggPSBkLnggPz8gbnVsbDtcbiAgICAgICAgICAgIGQuZnkgPSBkLnkgPz8gbnVsbDtcbiAgICAgICAgICAgIC8vIFN1YnNjcmliZXMgdG8gdXBkYXRlZCBncmFwaCBwb3NpdGlvbnMgZm9yIHNhdmVcbiAgICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YS5uZXh0KGRhdGEpO1xuICAgICAgICAgIH0pXG4gICAgICApXG4gICAgICAuYXR0cignY2xhc3MnLCAnbm9kZS13cmFwcGVyJylcbiAgICAgIC5hdHRyKCdpZCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIHJldHVybiBkLmlkO1xuICAgICAgfSk7XG5cbiAgICBzdmcuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXInKS5vbignZGJsY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBkYmxDbGljayA9IGQzLnNlbGVjdDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0IGFzIFNWR0dFbGVtZW50KS5kYXRhKCk7XG4gICAgICB0aGlzLmRibENsaWNrTm9kZVBheWxvYWQubmV4dChkYmxDbGljayk7XG4gICAgfSk7XG5cbiAgICAvLyBub2RlIGNsaWNrIGFuZCBjdHJsICsgY2xpY2tcbiAgICBzdmcuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXInKS5vbignY2xpY2snLCAoZCkgPT4ge1xuICAgICAgLy8gc28gd2UgZG9uJ3QgYWN0aXZhdGUgdGhlIGNhbnZhcyAuY2xpY2sgZXZlbnRcbiAgICAgIF9kMy5ldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcblxuICAgICAgLy8gc2V0dGluZyB0aGUgc2VsZWN0IGF0dHJpYnV0ZSB0byB0aGUgb2JqZWN0IG9uIHNpbmdsZSBzZWxlY3Qgc28gd2UgY2FuIGRyYWcgdGhlbVxuICAgICAgZC5zZWxlY3RlZCA9IHRydWU7XG5cbiAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgIH1cbiAgICAgIC8vIElmIGN0cmwga2V5IGlzIGhlbGQgb24gY2xpY2tcbiAgICAgIGlmIChfZDMuZXZlbnQuY3RybEtleSkge1xuICAgICAgICAvLyB0b2dnbGUgdGhlIGNsYXNzIG9uIGFuZCBvZmYgd2hlbiBjdHJsIGNsaWNrIGlzIGFjdGl2ZVxuICAgICAgICBjb25zdCBjbGlja2VkTm9kZSA9IGQzLnNlbGVjdChfZDMuZXZlbnQuY3VycmVudFRhcmdldCk7XG4gICAgICAgIGNvbnN0IGlzU2VsZWN0ZWQgPSBjbGlja2VkTm9kZS5jbGFzc2VkKCdzZWxlY3RlZCcpO1xuICAgICAgICBjbGlja2VkTm9kZS5jbGFzc2VkKCdzZWxlY3RlZCcsICFpc1NlbGVjdGVkKTtcbiAgICAgICAgZC5zZWxlY3RlZCA9ICFpc1NlbGVjdGVkO1xuICAgICAgICBkLnByZXZpb3VzbHlTZWxlY3RlZCA9ICFpc1NlbGVjdGVkO1xuXG4gICAgICAgIGNvbnN0IHRvdGFsU2l6ZSA9IG5vZGVFbnRlci5zaXplKCk7XG4gICAgICAgIGNvbnN0IG5vblNlbGVjdGVkTm9kZXMgPSBkMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcjpub3QoLnNlbGVjdGVkKScpO1xuICAgICAgICBjb25zdCBjb3VudCA9IG5vblNlbGVjdGVkTm9kZXMuc2l6ZSgpO1xuICAgICAgICBjb25zdCBub3RTZWxlY3RlZFNpemUgPSB0b3RhbFNpemUgLSBjb3VudDtcblxuICAgICAgICBpZiAobm90U2VsZWN0ZWRTaXplID09PSB0b3RhbFNpemUpIHtcbiAgICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLmlubmVySFRNTCA9ICc8aSBjbGFzcz1cImJpIGJpLWdyaWRcIj48L2k+JztcbiAgICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMC42NSc7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIC8vIHJlbW92ZSB0aGUgc2luZ2xlIGNsaWNrIHN0eWxpbmcgb24gb3RoZXIgbm9kZXMgYW5kIGxhYmVsc1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICAgIF9kM1xuICAgICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgICBzdmdcbiAgICAgICAgICAuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpXG4gICAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDcwMCk7XG4gICAgICAgIC8vIGNvdW50cyBudW1iZXIgb2Ygc2VsZWN0ZWQgY2xhc3NlcyB0byBub3QgZXhjZWVkIDJcbiAgICAgICAgY29uc3Qgc2VsZWN0ZWRTaXplID0gc3ZnLnNlbGVjdEFsbCgnLnNlbGVjdGVkJykuc2l6ZSgpO1xuXG4gICAgICAgIGlmIChzZWxlY3RlZFNpemUgPD0gMikge1xuICAgICAgICAgIC8vIEFzIHdlIGFsbG93IGZvciBzaW5nbGUgY2xpY2sgd2l0aG91dCBhIGN0cmwrY2xpY2sgdG8gc2VsZWN0IHR3byBub2Rlcywgd2UgaGF2ZSB0byBhcHBseSBkLnNlbGVjdGVkIHRvIGl0XG4gICAgICAgICAgX2QzXG4gICAgICAgICAgICAuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpXG4gICAgICAgICAgICAuYXR0cignc2VsZWN0ZWQnLCB0cnVlKVxuICAgICAgICAgICAgLmVhY2goZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgICAgICAgaWYgKGQpIHtcbiAgICAgICAgICAgICAgICBkLnNlbGVjdGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgLy8gZ2V0IGRhdGEgZnJvbSBub2RlXG4gICAgICAgICAgY29uc3QgbG9jYWxzZWxlY3RlZE5vZGVzQXJyYXkgPSBfZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpLmRhdGEoKTtcbiAgICAgICAgICBjb25zdCBmaWx0ZXJJZCA9IGxvY2Fsc2VsZWN0ZWROb2Rlc0FycmF5LmZpbHRlcigoeCkgPT4geCk7XG4gICAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChmaWx0ZXJJZCk7XG4gICAgICAgICAgcmV0dXJuIGZpbHRlcklkO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgc3ZnLnNlbGVjdEFsbCgnLm5vZGUtd3JhcHBlcicpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZmFsc2UpO1xuICAgICAgICBkMy5zZWxlY3QoX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQpLmNsYXNzZWQoJ3NlbGVjdGVkJywgdHJ1ZSk7XG4gICAgICAgIG5vZGVFbnRlci5lYWNoKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgICAgZC5zZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgICAgIGQucHJldmlvdXNseVNlbGVjdGVkID0gZmFsc2U7XG4gICAgICAgIH0pO1xuICAgICAgfVxuXG4gICAgICAvLyByZW1vdmUgc3R5bGUgZnJvbSBzZWxlY3RlZCBub2RlIGJlZm9yZSB0aGUgY2xhc3MgaXMgcmVtb3ZlZFxuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5zZWxlY3RlZCcpXG4gICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgICAvLyBSZW1vdmUgc3R5bGVzIGZyb20gYWxsIG90aGVyIG5vZGVzIGFuZCBsYWJlbHMgb24gc2luZ2xlIGxlZnQgY2xpY2tcbiAgICAgIF9kMy5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKS5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgIC8vIEFkZCBzdHlsZSBvbiBzaW5nbGUgbGVmdCBjbGlja1xuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3QoX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQpXG4gICAgICAgIC5zZWxlY3QoJy5ub2RlVGV4dCcpXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICdibHVlJylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDcwMCk7XG4gICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KFtdKTtcblxuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfSk7XG5cbiAgICAvLyBSaWdodCBjbGljayBvbiBhIG5vZGUgaGlnaGxpZ2h0cyBmb3IgY29udGV4dCBtZW51XG4gICAgc3ZnLnNlbGVjdEFsbCgnLm5vZGUtd3JhcHBlcicpLm9uKCdjb250ZXh0bWVudScsICgpID0+IHtcbiAgICAgIGNvbnN0IHRhcmdldCA9IF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0IGFzIFNWR0dFbGVtZW50O1xuICAgICAgY29uc3Qgc2VsZWN0ZWROb2RlcyA9IHN2Z1xuICAgICAgICAuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXIuc2VsZWN0ZWQnKVxuICAgICAgICAuZGF0YSgpO1xuICAgICAgY29uc3QgdGFyZ2V0SXNTZWxlY3RlZCA9IHNlbGVjdGVkTm9kZXMuc29tZSgoc2VsZWN0ZWROb2RlKSA9PiBzZWxlY3RlZE5vZGUuaWQgPT09IHRhcmdldC5pZCk7XG5cbiAgICAgIGlmIChzZWxlY3RlZE5vZGVzLmxlbmd0aCA9PT0gMiAmJiB0YXJnZXRJc1NlbGVjdGVkKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoc2VsZWN0ZWROb2Rlcyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBDbGVhciBhbnkgcHJldmlvdXMgc2VsZWN0aW9uIGJlZm9yZSBzaG93aW5nIHRoZSBzaW5nbGUtbm9kZSBjb250ZXh0IG1lbnUuXG4gICAgICAgIHN2Zy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlci5zZWxlY3RlZCcpXG4gICAgICAgICAgLmNsYXNzZWQoJ3NlbGVjdGVkJywgZmFsc2UpXG4gICAgICAgICAgLmVhY2goKHNlbGVjdGVkTm9kZSkgPT4ge1xuICAgICAgICAgICAgc2VsZWN0ZWROb2RlLnNlbGVjdGVkID0gZmFsc2U7XG4gICAgICAgICAgICBzZWxlY3RlZE5vZGUucHJldmlvdXNseVNlbGVjdGVkID0gZmFsc2U7XG4gICAgICAgICAgfSk7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoW10pO1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICAgIF9kM1xuICAgICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgICAvLyBBZGQgc3R5bGUgb24gc2luZ2xlIHJpZ2h0IGNsaWNrXG4gICAgICAgIF9kM1xuICAgICAgICAgIC5zZWxlY3QoX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQpXG4gICAgICAgICAgLnNlbGVjdCgnLm5vZGVUZXh0JylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDcwMCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvL2NsaWNrIG9uIGNhbnZhcyB0byByZW1vdmUgc2VsZWN0ZWQgbm9kZXNcbiAgICBzdmcub24oJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgbm9kZUVudGVyLmVhY2goZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgZC5zZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgICBkLnByZXZpb3VzbHlTZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgfSk7XG4gICAgICBub2RlLmNsYXNzZWQoJ3NlbGVjdGVkJywgZmFsc2UpO1xuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5zZWxlY3RlZCcpXG4gICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICBfZDMuc2VsZWN0QWxsKCcuc2VsZWN0ZWQnKS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZhbHNlKTtcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcuZWRnZWxhYmVsJylcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoW10pO1xuICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgIHNlbGVjdEFsbE5vZGVzLmlubmVySFRNTCA9ICc8aSBjbGFzcz1cImJpIGJpLWdyaWQtZmlsbFwiPjwvaT4nO1xuICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgbm9kZUVudGVyXG4gICAgICAuc2VsZWN0QWxsPFNWR0ltYWdlRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCdpbWFnZS5ub2RlLWltYWdlJylcbiAgICAgIC5kYXRhKChkKSA9PiBkLmltYWdlVXJsID8gW2RdIDogW10pXG4gICAgICAuam9pbjxTVkdJbWFnZUVsZW1lbnQ+KCdpbWFnZScpXG4gICAgICAuYXR0cigneGxpbms6aHJlZicsIChkKSA9PiBkLmltYWdlVXJsKVxuICAgICAgLmF0dHIoJ3gnLCAtMTUpXG4gICAgICAuYXR0cigneScsIC02MClcbiAgICAgIC5hdHRyKCdjbGFzcycsICdpbWFnZSBub2RlLWltYWdlJylcbiAgICAgIC5hdHRyKCdpZCcsIChkKSA9PiBkLmlkKVxuICAgICAgLmF0dHIoJ3dpZHRoJywgMzIpXG4gICAgICAuYXR0cignaGVpZ2h0JywgMzIpXG4gICAgICAuc3R5bGUoJ2N1cnNvcicsICdwb2ludGVyJyk7XG5cbiAgICBub2RlRW50ZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFNlbGVjdGFibGVOb2RlPigndGV4dC5ub2RlLWljb24nKVxuICAgICAgLmRhdGEoKGQpID0+IGQuaWNvbiA/IFtkXSA6IFtdKVxuICAgICAgLmpvaW48U1ZHVGV4dEVsZW1lbnQ+KCd0ZXh0JylcbiAgICAgIC50ZXh0KChkKSA9PiBkLmljb24pXG4gICAgICAuYXR0cigneCcsIC0xOClcbiAgICAgIC5hdHRyKCd5JywgLTMwKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgKGQpID0+IGAke2QuaWR9X2ljb24gZmEgbm9kZS1pY29uYClcbiAgICAgIC5hdHRyKCdpZCcsIChkKSA9PiBkLmlkKVxuICAgICAgLnN0eWxlKCdmb250LXNpemUnLCAnMzVweCcpXG4gICAgICAuc3R5bGUoJ2N1cnNvcicsICdwb2ludGVyJyk7XG5cblxuICAgIGNvbnN0IG5vZGVUZXh0ID0gbm9kZUVudGVyXG4gICAgICAuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJ3RleHQubm9kZVRleHQnKVxuICAgICAgLmRhdGEoKGQpID0+IFtkXSwgKGQpID0+IGQuaWQpXG4gICAgICAuam9pbjxTVkdUZXh0RWxlbWVudD4oJ3RleHQnKVxuICAgICAgLmF0dHIoJ2lkJywgJ25vZGVUZXh0JylcbiAgICAgIC5hdHRyKCdjbGFzcycsICdub2RlVGV4dCcpXG4gICAgICAuc3R5bGUoJ3RleHQtYW5jaG9yJywgJ21pZGRsZScpXG4gICAgICAuc3R5bGUoJ2N1cnNvcicsICdwb2ludGVyJylcbiAgICAgIC5hdHRyKCdkeScsIC0zKVxuICAgICAgLmF0dHIoJ3knLCAtMjUpXG4gICAgICAuYXR0cigndGVzdGhvb2snLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBjb25zdCBzdWZmaXggPSAndGV4dCc7XG4gICAgICAgIGNvbnN0IGlkID0gZC5pZCA/IGQuaWQgOiAnJztcbiAgICAgICAgcmV0dXJuIGAke2lkfV8ke3N1ZmZpeH1gO1xuICAgICAgfSk7XG5cbiAgICBub2RlVGV4dFxuICAgICAgLnNlbGVjdEFsbDxTVkdUU3BhbkVsZW1lbnQsIHN0cmluZz4oJ3RzcGFuLm5vZGVUZXh0VHNwYW4nKVxuICAgICAgLmRhdGEoKGQpID0+IGQubGFiZWwpXG4gICAgICAuam9pbjxTVkdUU3BhbkVsZW1lbnQ+KCd0c3BhbicpXG4gICAgICAuYXR0cignY2xhc3MnLCAnbm9kZVRleHRUc3BhbicpXG4gICAgICAudGV4dCgoZCkgPT4gZClcbiAgICAgIC5zdHlsZSgnZm9udC1zaXplJywgJzE0cHgnKVxuICAgICAgLmF0dHIoJ3gnLCAtMTApXG4gICAgICAuYXR0cignZHgnLCAxMClcbiAgICAgIC5hdHRyKCdkeScsIDE1KTtcblxuICAgIG5vZGVFbnRlclxuICAgICAgLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCd0ZXh0LmFkZGl0aW9uYWwtaWNvbicpXG4gICAgICAuZGF0YSgoZCkgPT4gZC5hZGRpdGlvbmFsSWNvbiA/IFtkXSA6IFtdKVxuICAgICAgLmpvaW48U1ZHVGV4dEVsZW1lbnQ+KCd0ZXh0JylcbiAgICAgIC5hdHRyKCdpZCcsIChkKSA9PiBgJHtkLmlkfV9hZGRpdGlvbmFsSWNvbmApXG4gICAgICAuYXR0cignd2lkdGgnLCAxMDApXG4gICAgICAuYXR0cignaGVpZ2h0JywgMjUpXG4gICAgICAuYXR0cigneCcsIDMwKVxuICAgICAgLmF0dHIoJ3knLCAtNTApXG4gICAgICAuYXR0cignY2xhc3MnLCAnZmEgYWRkaXRpb25hbC1pY29uJylcbiAgICAgIC5zdHlsZSgnZmlsbCcsICcjODU2NDA0JylcbiAgICAgIC50ZXh0KChkKSA9PiBkLmFkZGl0aW9uYWxJY29uKTtcblxuICAgIC8vIHRyYW5zaXRpb24gZWZmZWN0cyBmb3IgbmV3IHB1bHNhdGluZyBub2Rlc1xuICAgIG5vZGVFbnRlclxuICAgICAgLmZpbHRlcihmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoIWQubmV3SXRlbSkge1xuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0pXG4gICAgICAuc2VsZWN0KCd0ZXh0JylcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAuYXR0cignZm9udC13ZWlnaHQnLCA3MDApXG4gICAgICAuYXR0cignZmlsbC1vcGFjaXR5JywgMSlcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAuYXR0cignZm9udC13ZWlnaHQnLCA3MDApXG4gICAgICAuYXR0cignZmlsbC1vcGFjaXR5JywgMC4xKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignZmlsbCcsICdibHVlJylcbiAgICAgIC5hdHRyKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgIC5hdHRyKCdmaWxsLW9wYWNpdHknLCAxKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignZmlsbCcsICdibHVlJylcbiAgICAgIC5hdHRyKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgIC5hdHRyKCdmaWxsLW9wYWNpdHknLCAwLjEpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCdmaWxsJywgJ2JsdWUnKVxuICAgICAgLmF0dHIoJ2ZvbnQtd2VpZ2h0JywgNzAwKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDEpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgLmF0dHIoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDEpO1xuXG4gICAgbm9kZUVudGVyXG4gICAgICAuZmlsdGVyKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmICghZC5uZXdJdGVtKSB7XG4gICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfSlcbiAgICAgIC5zZWxlY3QoJ2ltYWdlJylcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ3dpZHRoJywgNDUpXG4gICAgICAuYXR0cignaGVpZ2h0JywgNDUpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDMyKVxuICAgICAgLmF0dHIoJ2hlaWdodCcsIDMyKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignd2lkdGgnLCA0NSlcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCA0NSlcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ3dpZHRoJywgMzIpXG4gICAgICAuYXR0cignaGVpZ2h0JywgMzIpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDQ1KVxuICAgICAgLmF0dHIoJ2hlaWdodCcsIDQ1KVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignd2lkdGgnLCAzMilcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCAzMik7XG5cbiAgICAvLyBSZW1vdmUgdGhlIG5ld0NsYXNzIHNvIHRoZXkgZG9uJ3QgYW5pbWF0ZSBuZXh0IHRpbWVcbiAgICB0aGlzLm5vZGVzID0gdGhpcy5yZW1vdmVOZXdJdGVtKHRoaXMubm9kZXMpO1xuXG4gICAgbm9kZUVudGVyXG4gICAgICAuc2VsZWN0QWxsPFNWR1RpdGxlRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCd0aXRsZScpXG4gICAgICAuZGF0YSgoZCkgPT4gW2RdKVxuICAgICAgLmpvaW4oJ3RpdGxlJylcbiAgICAgIC50ZXh0KChkKSA9PiBkLmxhYmVsLmpvaW4oJywgJykpO1xuXG4gICAgY29uc3QgbWF4VGlja3MgPSAzMDtcbiAgICBsZXQgdGlja0NvdW50ID0gMDtcbiAgICBsZXQgem9vbVRvRml0Q2FsbGVkID0gZmFsc2U7XG5cbiAgICBzaW11bGF0aW9uLm5vZGVzKHRoaXMubm9kZXMpLm9uKCd0aWNrJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuem9vbVRvRml0ICYmIHRpY2tDb3VudCA+PSBtYXhUaWNrcyAmJiAhem9vbVRvRml0Q2FsbGVkKSB7XG4gICAgICAgIHNpbXVsYXRpb24uc3RvcCgpO1xuICAgICAgICBoYW5kbGVab29tVG9GaXQoKTtcbiAgICAgICAgem9vbVRvRml0Q2FsbGVkID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMudGlja2VkKGxpbmtFbnRlciwgbm9kZUVudGVyLCBlZGdlcGF0aHNFbnRlcik7XG4gICAgICAgIHRpY2tDb3VudCsrO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgbGlua0ZvcmNlLmxpbmtzKHRoaXMubGlua3MpO1xuICAgIHRoaXMuc2F2ZUdyYXBoRGF0YS5uZXh0KGRhdGEpO1xuICB9XG5cbiAgcHVibGljIHJlc2V0R3JhcGgoaW5pdGlhbERhdGE6IERhdGEsIGVsZW1lbnQ6IFNWR1NWR0VsZW1lbnQsIHpvb206IGJvb2xlYW4sIHpvb21Ub0ZpdDogYm9vbGVhbik6IHZvaWQge1xuICAgIC8vIFRvIHJlc2V0IHRoZSBzZWFyY2ggd2hlbiB3ZSByZXNldCB0aGUgZGF0YVxuICAgIHRoaXMucmVzZXRTZWFyY2ggPSB0cnVlO1xuICAgIC8vIFJlc2V0IHRoZSBkYXRhIHRvIGl0cyBpbml0aWFsIHN0YXRlXG4gICAgdGhpcy5ub2RlcyA9IFtdO1xuICAgIHRoaXMubGlua3MgPSBbXTtcbiAgICAvLyBDYWxsIHRoZSB1cGRhdGUgbWV0aG9kIGFnYWluIHRvIHJlLXNpbXVsYXRlIHRoZSBncmFwaCB3aXRoIHRoZSBuZXcgZGF0YVxuICAgIHRoaXMudXBkYXRlKGluaXRpYWxEYXRhLCBlbGVtZW50LCB6b29tLCB6b29tVG9GaXQpO1xuICB9XG59XG4iXX0=