import { Injectable } from '@angular/core';
import * as d3 from 'd3';
import { Subject, ReplaySubject } from 'rxjs';
import { DEFAULT_ADDITIONAL_ICON_COLOR, DEFAULT_LINK_ICON_COLOR, DEFAULT_NODE_ICON_COLOR } from '../../models/data.interface';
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
        // Nodes from the previous render, if any. On first load in a fresh browser
        // there is no 'nodes' record yet, so this must not throw.
        const oldData = await this.dexieService.findGraphData('nodes');
        if (oldData && Array.isArray(oldData.nodes)) {
            // Compare and set property for new nodes
            this.nodes = this.compareAndMarkNodesNew(this.nodes, oldData.nodes);
        }
        // Store this render's nodes for next time (put() overwrites any existing record)
        await this.dexieService.saveGraphData({ dataId: 'nodes', nodes: data.nodes, links: data.links });
        // If nodes don't have a fx/fy coordinate we generate a random one - dagre nodes without links and new nodes added to canvas have null coordinates by design
        this.nodes = this.randomiseNodePositions(this.nodes, parentWidth, parentHeight);
        // Getting parents lineStyle and adding it to child objects
        const relationshipsArray = this.links.map(({ source, target, linkId, lineStyle, targetArrow, sourceArrow, relationships }) => {
            const relationshipLinks = (relationships ?? []).map((r) => ({
                parentLineStyle: lineStyle,
                parentSourceArrow: sourceArrow,
                parentTargetArrow: targetArrow,
                ...r,
            }));
            return relationshipLinks.length
                ? relationshipLinks
                : [{
                        source,
                        target,
                        linkId,
                        parentLineStyle: lineStyle,
                        parentSourceArrow: sourceArrow,
                        parentTargetArrow: targetArrow,
                    }];
        });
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
            .data(this.links.filter(({ labelIndex }) => labelIndex !== undefined), linkKey);
        const edgepathsEnter = edgepaths
            .join('svg:path')
            .attr('class', 'edgepath')
            .attr('fill-opacity', 0)
            .attr('stroke-opacity', 0)
            .attr('id', (d) => `edgepath_${linkKey(d)}`);
        const edgelabels = zoomContainer
            .selectAll('text.edgelabel')
            .data(this.links.filter(({ labelIndex }) => labelIndex !== undefined), linkKey);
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
            .style('fill', (d) => d.linkIconColor || DEFAULT_LINK_ICON_COLOR)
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
            .style('fill', (d) => d.iconColor || DEFAULT_NODE_ICON_COLOR)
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
            .style('fill', (d) => d.additionalIconColor || DEFAULT_ADDITIONAL_ICON_COLOR)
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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5zZXJ2aWNlLmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vcHJvamVjdHMvbmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLWxpYi9saWIvdmlzdWFsaXNlci9zZXJ2aWNlcy92aXN1YWxpc2VyLWdyYXBoLnNlcnZpY2UudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFVBQVUsRUFBRSxNQUFNLGVBQWUsQ0FBQztBQUMzQyxPQUFPLEtBQUssRUFBRSxNQUFNLElBQUksQ0FBQztBQUN6QixPQUFPLEVBQUUsT0FBTyxFQUFFLGFBQWEsRUFBRSxNQUFNLE1BQU0sQ0FBQztBQUU5QyxPQUFPLEVBRUwsNkJBQTZCLEVBQzdCLHVCQUF1QixFQUN2Qix1QkFBdUIsRUFHeEIsTUFBTSw2QkFBNkIsQ0FBQzs7O0FBaUNyQyxTQUFTLFVBQVUsQ0FBQyxRQUFpQztJQUNuRCxPQUFPLE9BQU8sUUFBUSxLQUFLLFFBQVEsQ0FBQyxDQUFDLENBQUMsUUFBUSxDQUFDLENBQUMsQ0FBQyxRQUFRLENBQUMsRUFBRSxDQUFDO0FBQy9ELENBQUM7QUFFRCxTQUFTLE9BQU8sQ0FBQyxJQUFvQjtJQUNuQyxPQUFPLEdBQUcsVUFBVSxDQUFDLElBQUksQ0FBQyxNQUFNLENBQUMsSUFBSSxVQUFVLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxJQUFJLElBQUksQ0FBQyxVQUFVLElBQUksRUFBRSxFQUFFLENBQUM7QUFDMUYsQ0FBQztBQUVELFNBQVMsT0FBTyxDQUFDLElBQW9CO0lBQ25DLE9BQU8sR0FBRyxVQUFVLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxJQUFJLFVBQVUsQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDLEVBQUUsQ0FBQztBQUNqRSxDQUFDO0FBS0QsTUFBTSxPQUFPLHNCQUFzQjtJQUNiO0lBQXBCLFlBQW9CLFlBQTBCO1FBQTFCLGlCQUFZLEdBQVosWUFBWSxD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LDZDQUE2QztRQUM3QyxJQUFJLENBQUMsV0FBVyxHQUFHLElBQUksQ0FBQztRQUN4QixzQ0FBc0M7UUFDdEMsSUFBSSxDQUFDLEtBQUssR0FBRyxFQUFFLENBQUM7UUFDaEIsSUFBSSxDQUFDLEtBQUssR0FBRyxFQUFFLENBQUM7UUFDaEIsMEVBQTBFO1FBQzFFLElBQUksQ0FBQyxNQUFNLENBQUMsV0FBVyxFQUFFLE9BQU8sRUFBRSxJQUFJLEVBQUUsU0FBUyxDQUFDLENBQUM7SUFDckQsQ0FBQzt3R0FsL0NVLHNCQUFzQjs0R0FBdEIsc0JBQXNCLGNBRnJCLE1BQU07OzRGQUVQLHNCQUFzQjtrQkFIbEMsVUFBVTttQkFBQztvQkFDVixVQUFVLEVBQUUsTUFBTTtpQkFDbkIiLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgeyBJbmplY3RhYmxlIH0gZnJvbSAnQGFuZ3VsYXIvY29yZSc7XG5pbXBvcnQgKiBhcyBkMyBmcm9tICdkMyc7XG5pbXBvcnQgeyBTdWJqZWN0LCBSZXBsYXlTdWJqZWN0IH0gZnJvbSAncnhqcyc7XG5pbXBvcnQgeyBEZXhpZVNlcnZpY2UgfSBmcm9tICcuLi8uLi9kYi9ncmFwaERhdGFiYXNlJztcbmltcG9ydCB7XG4gIERhdGEsXG4gIERFRkFVTFRfQURESVRJT05BTF9JQ09OX0NPTE9SLFxuICBERUZBVUxUX0xJTktfSUNPTl9DT0xPUixcbiAgREVGQVVMVF9OT0RFX0lDT05fQ09MT1IsXG4gIE5vZGUsXG4gIFJlbGF0aW9uc2hpcFxufSBmcm9tICcuLi8uLi9tb2RlbHMvZGF0YS5pbnRlcmZhY2UnO1xuXG5pbnRlcmZhY2UgU2VsZWN0YWJsZU5vZGUgZXh0ZW5kcyBOb2RlIHtcbiAgeD86IG51bWJlcjtcbiAgeT86IG51bWJlcjtcbiAgc2VsZWN0ZWQ/OiBib29sZWFuO1xuICBwcmV2aW91c2x5U2VsZWN0ZWQ/OiBib29sZWFuO1xuICBuZXdJdGVtPzogYm9vbGVhbjtcbn1cblxuaW50ZXJmYWNlIFZpc3VhbGlzZXJMaW5rIHtcbiAgc291cmNlOiBzdHJpbmcgfCBTZWxlY3RhYmxlTm9kZTtcbiAgdGFyZ2V0OiBzdHJpbmcgfCBTZWxlY3RhYmxlTm9kZTtcbiAgbGFiZWw/OiBzdHJpbmcgfCBzdHJpbmdbXTtcbiAgbGlua0lkPzogc3RyaW5nO1xuICBpZD86IHN0cmluZztcbiAgbGluZVN0eWxlPzogc3RyaW5nO1xuICBzb3VyY2VBcnJvdz86IGJvb2xlYW47XG4gIHRhcmdldEFycm93PzogYm9vbGVhbjtcbiAgcmVsYXRpb25zaGlwcz86IFJlbGF0aW9uc2hpcFtdO1xuICBsYWJlbEluZGV4PzogbnVtYmVyO1xuICBwYXJlbnRMaW5lU3R5bGU/OiBzdHJpbmc7XG4gIHBhcmVudFNvdXJjZUFycm93PzogYm9vbGVhbjtcbiAgcGFyZW50VGFyZ2V0QXJyb3c/OiBib29sZWFuO1xuICBsaW5rSWNvbj86IHN0cmluZyB8IGJvb2xlYW47XG4gIGxpbmtJY29uQ29sb3I/OiBzdHJpbmc7XG4gIGR5PzogbnVtYmVyO1xufVxuXG50eXBlIExpbmVTZWxlY3Rpb24gPSBkMy5TZWxlY3Rpb248U1ZHTGluZUVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rLCBTVkdHRWxlbWVudCwgdW5rbm93bj47XG50eXBlIE5vZGVTZWxlY3Rpb24gPSBkMy5TZWxlY3Rpb248U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlLCBTVkdHRWxlbWVudCwgdW5rbm93bj47XG50eXBlIEVkZ2VQYXRoU2VsZWN0aW9uID0gZDMuU2VsZWN0aW9uPFNWR1BhdGhFbGVtZW50LCBWaXN1YWxpc2VyTGluaywgU1ZHR0VsZW1lbnQsIHVua25vd24+O1xuXG5mdW5jdGlvbiBlbmRwb2ludElkKGVuZHBvaW50OiBzdHJpbmcgfCBTZWxlY3RhYmxlTm9kZSk6IHN0cmluZyB7XG4gIHJldHVybiB0eXBlb2YgZW5kcG9pbnQgPT09ICdzdHJpbmcnID8gZW5kcG9pbnQgOiBlbmRwb2ludC5pZDtcbn1cblxuZnVuY3Rpb24gbGlua0tleShsaW5rOiBWaXN1YWxpc2VyTGluayk6IHN0cmluZyB7XG4gIHJldHVybiBgJHtlbmRwb2ludElkKGxpbmsuc291cmNlKX1fJHtlbmRwb2ludElkKGxpbmsudGFyZ2V0KX1fJHtsaW5rLmxhYmVsSW5kZXggPz8gJyd9YDtcbn1cblxuZnVuY3Rpb24gZWRnZUtleShsaW5rOiBWaXN1YWxpc2VyTGluayk6IHN0cmluZyB7XG4gIHJldHVybiBgJHtlbmRwb2ludElkKGxpbmsuc291cmNlKX1fJHtlbmRwb2ludElkKGxpbmsudGFyZ2V0KX1gO1xufVxuXG5ASW5qZWN0YWJsZSh7XG4gIHByb3ZpZGVkSW46ICdyb290Jyxcbn0pXG5leHBvcnQgY2xhc3MgVmlzdWFsaXNlckdyYXBoU2VydmljZSB7XG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgZGV4aWVTZXJ2aWNlOiBEZXhpZVNlcnZpY2UpIHsgfVxuICBwdWJsaWMgbGlua3M6IFZpc3VhbGlzZXJMaW5rW10gPSBbXTtcbiAgcHVibGljIG5vZGVzOiBTZWxlY3RhYmxlTm9kZVtdID0gW107XG4gIHB1YmxpYyBnQnJ1c2g6IGQzLlNlbGVjdGlvbjxTVkdHRWxlbWVudCwgdW5rbm93biwgbnVsbCwgdW5kZWZpbmVkPiB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgYnJ1c2hNb2RlID0gZmFsc2U7XG4gIHB1YmxpYyBicnVzaGluZyA9IGZhbHNlO1xuICBwdWJsaWMgc2hpZnRLZXkgPSBmYWxzZTtcbiAgcHVibGljIGV4dGVudDogW1tudW1iZXIsIG51bWJlcl0sIFtudW1iZXIsIG51bWJlcl1dIHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyB6b29tID0gZmFsc2U7XG4gIHB1YmxpYyB6b29tVG9GaXQgPSBmYWxzZTtcbiAgcHVibGljIHJlc2V0U2VhcmNoID0gZmFsc2U7XG4gIC8qKiBSeEpTIHN1YmplY3QgdG8gbGlzdGVuIGZvciB1cGRhdGVzIG9mIHRoZSBzZWxlY3Rpb24gKi9cbiAgcHVibGljIHNlbGVjdGVkTm9kZXNBcnJheSA9IG5ldyBTdWJqZWN0PFNlbGVjdGFibGVOb2RlW10+KCk7XG4gIHB1YmxpYyBkYmxDbGlja05vZGVQYXlsb2FkID0gbmV3IFN1YmplY3Q8U2VsZWN0YWJsZU5vZGVbXT4oKTtcbiAgcHVibGljIGRibENsaWNrTGlua1BheWxvYWQgPSBuZXcgU3ViamVjdDxWaXN1YWxpc2VyTGlua1tdPigpO1xuICBwdWJsaWMgc2VsZWN0ZWRMaW5rQXJyYXkgPSBuZXcgU3ViamVjdDxWaXN1YWxpc2VyTGlua1tdPigpO1xuICBwdWJsaWMgc2F2ZUdyYXBoRGF0YSA9IG5ldyBSZXBsYXlTdWJqZWN0PERhdGE+KDEpO1xuXG4gIHB1YmxpYyB1cGRhdGUoZGF0YTogRGF0YSwgZWxlbWVudDogU1ZHU1ZHRWxlbWVudCwgem9vbTogYm9vbGVhbiwgem9vbVRvRml0OiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgc3ZnID0gZDMuc2VsZWN0KGVsZW1lbnQpO1xuICAgIHRoaXMuem9vbSA9IHpvb207XG4gICAgdGhpcy56b29tVG9GaXQgPSB6b29tVG9GaXQ7XG4gICAgcmV0dXJuIHRoaXMuX3VwZGF0ZShkMywgc3ZnLCBkYXRhKTtcbiAgfVxuXG4gIHByaXZhdGUgdGlja2VkKGxpbms6IExpbmVTZWxlY3Rpb24sIG5vZGU6IE5vZGVTZWxlY3Rpb24sIGVkZ2VwYXRoczogRWRnZVBhdGhTZWxlY3Rpb24pOiB2b2lkIHtcbiAgICBsaW5rLmVhY2goZnVuY3Rpb24gKGQsIGksIG4pIHtcbiAgICAgIGlmIChcbiAgICAgICAgdHlwZW9mIGQuc291cmNlID09PSAnc3RyaW5nJyB8fFxuICAgICAgICB0eXBlb2YgZC50YXJnZXQgPT09ICdzdHJpbmcnIHx8XG4gICAgICAgIGQuc291cmNlLnggPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICBkLnNvdXJjZS55ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgIGQudGFyZ2V0LnkgPT09IHVuZGVmaW5lZFxuICAgICAgKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIC8vIFRvdGFsIGRpZmZlcmVuY2UgaW4geCBhbmQgeSBmcm9tIHNvdXJjZSB0byB0YXJnZXRcbiAgICAgIGNvbnN0IGRpZmZYID0gZC50YXJnZXQueCAtIGQuc291cmNlLng7XG4gICAgICBjb25zdCBkaWZmWSA9IGQudGFyZ2V0LnkgLSBkLnNvdXJjZS55O1xuXG4gICAgICAvLyBMZW5ndGggb2YgcGF0aCBmcm9tIGNlbnRlciBvZiBzb3VyY2Ugbm9kZSB0byBjZW50ZXIgb2YgdGFyZ2V0IG5vZGVcbiAgICAgIGNvbnN0IHBhdGhMZW5ndGggPSBNYXRoLnNxcnQoZGlmZlggKiBkaWZmWCArIGRpZmZZICogZGlmZlkpO1xuXG4gICAgICAvLyB4IGFuZCB5IGRpc3RhbmNlcyBmcm9tIGNlbnRlciB0byBvdXRzaWRlIGVkZ2Ugb2YgdGFyZ2V0IG5vZGVcbiAgICAgIGNvbnN0IG9mZnNldFggPSAoZGlmZlggKiA0MCkgLyBwYXRoTGVuZ3RoO1xuICAgICAgY29uc3Qgb2Zmc2V0WSA9IChkaWZmWSAqIDQwKSAvIHBhdGhMZW5ndGg7XG5cbiAgICAgIGQzLnNlbGVjdChuW2ldKVxuICAgICAgICAuYXR0cigneDEnLCBkLnNvdXJjZS54ICsgb2Zmc2V0WClcbiAgICAgICAgLmF0dHIoJ3kxJywgZC5zb3VyY2UueSArIG9mZnNldFkpXG4gICAgICAgIC5hdHRyKCd4MicsIGQudGFyZ2V0LnggLSBvZmZzZXRYKVxuICAgICAgICAuYXR0cigneTInLCBkLnRhcmdldC55IC0gb2Zmc2V0WSk7XG4gICAgfSk7XG5cbiAgICBub2RlLmF0dHIoJ3RyYW5zZm9ybScsIGZ1bmN0aW9uIChkKSB7XG4gICAgICByZXR1cm4gYHRyYW5zbGF0ZSgke2QueCA/PyAwfSwgJHsoZC55ID8/IDApICsgNTB9KWA7XG4gICAgfSk7XG5cbiAgICAvLyBTZXRzIGEgYm91bmRyeSBmb3IgdGhlIG5vZGVzXG4gICAgLy8gbm9kZS5hdHRyKCdjeCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgLy8gICByZXR1cm4gKGQueCA9IE1hdGgubWF4KDQwLCBNYXRoLm1pbig5MDAgLSAxNSwgZC54KSkpO1xuICAgIC8vIH0pO1xuICAgIC8vIG5vZGUuYXR0cignY3knLCBmdW5jdGlvbiAoZCkge1xuICAgIC8vICAgcmV0dXJuIChkLnkgPSBNYXRoLm1heCg1MCwgTWF0aC5taW4oNjAwIC0gNDAsIGQueSkpKTtcbiAgICAvLyB9KTtcblxuICAgIGVkZ2VwYXRocy5hdHRyKCdkJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgIGlmIChcbiAgICAgICAgdHlwZW9mIGQuc291cmNlID09PSAnc3RyaW5nJyB8fFxuICAgICAgICB0eXBlb2YgZC50YXJnZXQgPT09ICdzdHJpbmcnIHx8XG4gICAgICAgIGQuc291cmNlLnggPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICBkLnNvdXJjZS55ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgIGQudGFyZ2V0LnkgPT09IHVuZGVmaW5lZFxuICAgICAgKSB7XG4gICAgICAgIHJldHVybiAnJztcbiAgICAgIH1cbiAgICAgIHJldHVybiBgTSAke2Quc291cmNlLnh9ICR7ZC5zb3VyY2UueX0gTCAke2QudGFyZ2V0Lnh9ICR7ZC50YXJnZXQueX1gO1xuICAgIH0pO1xuXG4gICAgZWRnZXBhdGhzLmF0dHIoJ3RyYW5zZm9ybScsIGZ1bmN0aW9uIChkKSB7XG4gICAgICBpZiAoXG4gICAgICAgIHR5cGVvZiBkLnNvdXJjZSA9PT0gJ3N0cmluZycgfHxcbiAgICAgICAgdHlwZW9mIGQudGFyZ2V0ID09PSAnc3RyaW5nJyB8fFxuICAgICAgICBkLnNvdXJjZS54ID09PSB1bmRlZmluZWQgfHxcbiAgICAgICAgZC50YXJnZXQueCA9PT0gdW5kZWZpbmVkXG4gICAgICApIHtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZC50YXJnZXQueCA8IGQuc291cmNlLngpIHtcbiAgICAgICAgY29uc3QgYmJveCA9IHRoaXMuZ2V0QkJveCgpO1xuICAgICAgICBjb25zdCByeCA9IGJib3gueCArIGJib3gud2lkdGggLyAyO1xuICAgICAgICBjb25zdCByeSA9IGJib3gueSArIGJib3guaGVpZ2h0IC8gMjtcbiAgICAgICAgcmV0dXJuIGByb3RhdGUoMTgwICR7cnh9ICR7cnl9KWA7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICByZXR1cm4gJ3JvdGF0ZSgwKSc7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGluaXREZWZpbml0aW9ucyhzdmc6IGQzLlNlbGVjdGlvbjxTVkdTVkdFbGVtZW50LCB1bmtub3duLCBudWxsLCB1bmRlZmluZWQ+KTogZDMuU2VsZWN0aW9uPFNWR1NWR0VsZW1lbnQsIHVua25vd24sIG51bGwsIHVuZGVmaW5lZD4ge1xuICAgIGNvbnN0IGRlZnMgPSBzdmcuYXBwZW5kKCdkZWZzJyk7XG5cbiAgICBmdW5jdGlvbiBjcmVhdGVNYXJrZXIoaWQ6IHN0cmluZywgcmVmWDogbnVtYmVyLCBwYXRoOiBzdHJpbmcpOiB2b2lkIHtcbiAgICAgIGRlZnNcbiAgICAgICAgLmFwcGVuZCgnbWFya2VyJylcbiAgICAgICAgLmF0dHIoJ2lkJywgaWQpXG4gICAgICAgIC5hdHRyKCd2aWV3Qm94JywgJy0wIC01IDEwIDEwJylcbiAgICAgICAgLmF0dHIoJ3JlZlgnLCByZWZYKVxuICAgICAgICAuYXR0cigncmVmWScsIDApXG4gICAgICAgIC5hdHRyKCdvcmllbnQnLCAnYXV0bycpXG4gICAgICAgIC5hdHRyKCdtYXJrZXJXaWR0aCcsIDgpXG4gICAgICAgIC5hdHRyKCdtYXJrZXJIZWlnaHQnLCA4KVxuICAgICAgICAuYXR0cigneG92ZXJmbG93JywgJ3Zpc2libGUnKVxuICAgICAgICAuYXBwZW5kKCdzdmc6cGF0aCcpXG4gICAgICAgIC5hdHRyKCdkJywgcGF0aClcbiAgICAgICAgLmF0dHIoJ2ZpbGwnLCAnI2I0YjRiNCcpXG4gICAgICAgIC5zdHlsZSgnc3Ryb2tlJywgJ25vbmUnKTtcbiAgICB9XG5cbiAgICBjcmVhdGVNYXJrZXIoJ2Fycm93aGVhZFNvdXJjZScsIDAsICdNIDAsLTUgTCAxMCAsMCBMIDAsNScpO1xuICAgIGNyZWF0ZU1hcmtlcignYXJyb3doZWFkVGFyZ2V0JywgMiwgJ00gMTAgLTUgTCAwIDAgTCAxMCA1Jyk7XG5cbiAgICByZXR1cm4gc3ZnO1xuICB9XG5cbiAgcHJpdmF0ZSBmb3JjZVNpbXVsYXRpb24oXG4gICAgX2QzOiB0eXBlb2YgZDMsXG4gICAgeyB3aWR0aCwgaGVpZ2h0IH06IHsgd2lkdGg6IG51bWJlcjsgaGVpZ2h0OiBudW1iZXIgfVxuICApOiB7IHNpbXVsYXRpb246IGQzLlNpbXVsYXRpb248U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPjsgbGlua0ZvcmNlOiBkMy5Gb3JjZUxpbms8U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPiB9IHtcbiAgICBjb25zdCBsaW5rRm9yY2UgPSBfZDNcbiAgICAgIC5mb3JjZUxpbms8U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPigpXG4gICAgICAuaWQoKGQpID0+IGQuaWQpXG4gICAgICAuZGlzdGFuY2UoNTAwKVxuICAgICAgLnN0cmVuZ3RoKDEpO1xuICAgIGNvbnN0IHNpbXVsYXRpb24gPSBfZDNcbiAgICAgIC5mb3JjZVNpbXVsYXRpb248U2VsZWN0YWJsZU5vZGUsIFZpc3VhbGlzZXJMaW5rPigpXG4gICAgICAudmVsb2NpdHlEZWNheSgwLjEpXG4gICAgICAuZm9yY2UoJ2xpbmsnLCBsaW5rRm9yY2UpXG4gICAgICAuZm9yY2UoJ2NoYXJnZScsIF9kMy5mb3JjZU1hbnlCb2R5KCkuc3RyZW5ndGgoMC4xKSlcbiAgICAgIC5mb3JjZSgnY2VudGVyJywgX2QzLmZvcmNlQ2VudGVyKHdpZHRoIC8gMiwgaGVpZ2h0IC8gMikpXG4gICAgICAuZm9yY2UoJ2NvbGxpc2lvbicsIF9kMy5mb3JjZUNvbGxpZGU8U2VsZWN0YWJsZU5vZGU+KCkucmFkaXVzKDE1KSk7XG4gICAgcmV0dXJuIHsgc2ltdWxhdGlvbiwgbGlua0ZvcmNlIH07XG4gIH1cblxuICBwcml2YXRlIGNvbXBhcmVBbmRNYXJrTm9kZXNOZXcobm9kZXM6IFNlbGVjdGFibGVOb2RlW10sIG9sZF9ub2RlczogTm9kZVtdKTogU2VsZWN0YWJsZU5vZGVbXSB7XG4gICAgLy8gQ3JlYXRlIGEgbWFwIG9mIGlkcyB0byBub2RlIG9iamVjdHMgZm9yIHRoZSBvbGRfbm9kZXMgYXJyYXlcbiAgICBjb25zdCBvbGRNYXAgPSBuZXcgTWFwKG9sZF9ub2Rlcy5tYXAoKG5vZGUpID0+IFtub2RlLmlkLCBub2RlXSkpO1xuXG4gICAgLy8gQ2hlY2sgZWFjaCBub2RlIGluIHRoZSBub2RlcyBhcnJheSB0byBzZWUgaWYgaXQncyBuZXcgb3Igbm90XG4gICAgbm9kZXMuZm9yRWFjaCgobm9kZSkgPT4ge1xuICAgICAgaWYgKCFvbGRNYXAuaGFzKG5vZGUuaWQpKSB7XG4gICAgICAgIC8vIE5vZGUgaXMgbmV3LCBtYXJrIGl0IHdpdGggdGhlIG5ld0l0ZW0gcHJvcGVydHlcbiAgICAgICAgbm9kZS5uZXdJdGVtID0gdHJ1ZTtcbiAgICAgICAgLy8gUmVtb3ZlIHRoZSBkYWdyZSBjb29yZGluYXRlcyBmcm9tIG5ldyBub2RlcyBzbyB3ZSBjYW4gc2V0IGEgcmFuZG9tIG9uZSBpbiB2aWV3XG4gICAgICAgIG5vZGUuZnggPSBudWxsO1xuICAgICAgICBub2RlLmZ5ID0gbnVsbDtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHJldHVybiBub2RlcztcbiAgfVxuXG4gIHByaXZhdGUgcmVtb3ZlTmV3SXRlbShub2RlczogU2VsZWN0YWJsZU5vZGVbXSk6IFNlbGVjdGFibGVOb2RlW10ge1xuICAgIGZvciAoY29uc3Qgbm9kZSBvZiBub2Rlcykge1xuICAgICAgaWYgKE9iamVjdC5wcm90b3R5cGUuaGFzT3duUHJvcGVydHkuY2FsbChub2RlLCAnbmV3SXRlbScpKSB7XG4gICAgICAgIGRlbGV0ZSBub2RlLm5ld0l0ZW07XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBub2RlcztcbiAgfVxuXG4gIHByaXZhdGUgcmFuZG9taXNlTm9kZVBvc2l0aW9ucyhub2RlRGF0YTogU2VsZWN0YWJsZU5vZGVbXSwgd2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiBTZWxlY3RhYmxlTm9kZVtdIHtcbiAgICBsZXQgbWluRGlzdGFuY2UgPSAxMDA7XG4gICAgY29uc3QgYXZhaWxhYmxlU3BhY2UgPSB3aWR0aCAqIGhlaWdodDtcbiAgICBsZXQgYWRqdXN0ZWRSZXF1aXJlZFNwYWNlID0gbm9kZURhdGEubGVuZ3RoICogbWluRGlzdGFuY2UgKiBtaW5EaXN0YW5jZTtcblxuICAgIGlmIChhZGp1c3RlZFJlcXVpcmVkU3BhY2UgPiBhdmFpbGFibGVTcGFjZSkge1xuICAgICAgd2hpbGUgKGFkanVzdGVkUmVxdWlyZWRTcGFjZSA+IGF2YWlsYWJsZVNwYWNlICYmIG1pbkRpc3RhbmNlID4gMCkge1xuICAgICAgICBtaW5EaXN0YW5jZSAtPSAxMDtcbiAgICAgICAgYWRqdXN0ZWRSZXF1aXJlZFNwYWNlID0gbm9kZURhdGEubGVuZ3RoICogbWluRGlzdGFuY2UgKiBtaW5EaXN0YW5jZTtcbiAgICAgIH1cblxuICAgICAgaWYgKGFkanVzdGVkUmVxdWlyZWRTcGFjZSA+IGF2YWlsYWJsZVNwYWNlKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihcbiAgICAgICAgICAnTm90IGVub3VnaCBzcGFjZSB0byBhY2NvbW1vZGF0ZSBhbGwgbm9kZXMgd2l0aG91dCBhIGZpeGVkIHBvc2l0aW9uLidcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBub2RlRGF0YS5mb3JFYWNoKChub2RlKSA9PiB7XG4gICAgICBpZiAobm9kZS5meCA9PT0gbnVsbCAmJiBub2RlLmZ5ID09PSBudWxsKSB7XG4gICAgICAgIGxldCBjdXJyZW50TWluRGlzdGFuY2UgPSBtaW5EaXN0YW5jZTtcbiAgICAgICAgbGV0IGNhblBsYWNlTm9kZSA9IGZhbHNlO1xuXG4gICAgICAgIHdoaWxlICghY2FuUGxhY2VOb2RlICYmIGN1cnJlbnRNaW5EaXN0YW5jZSA+IDApIHtcbiAgICAgICAgICBub2RlLmZ4ID0gY3J5cHRvLmdldFJhbmRvbVZhbHVlcyhuZXcgVWludDMyQXJyYXkoMSkpWzBdICUgd2lkdGg7XG4gICAgICAgICAgbm9kZS5meSA9IGNyeXB0by5nZXRSYW5kb21WYWx1ZXMobmV3IFVpbnQzMkFycmF5KDEpKVswXSAlIGhlaWdodDtcblxuICAgICAgICAgIGNhblBsYWNlTm9kZSA9ICFub2RlRGF0YS5zb21lKChvdGhlck5vZGUpID0+IHtcbiAgICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICAgb3RoZXJOb2RlLmZ4ID09PSBudWxsIHx8XG4gICAgICAgICAgICAgIG90aGVyTm9kZS5meCA9PT0gdW5kZWZpbmVkIHx8XG4gICAgICAgICAgICAgIG90aGVyTm9kZS5meSA9PT0gbnVsbCB8fFxuICAgICAgICAgICAgICBvdGhlck5vZGUuZnkgPT09IHVuZGVmaW5lZCB8fFxuICAgICAgICAgICAgICBub2RlLmZ4ID09PSBudWxsIHx8XG4gICAgICAgICAgICAgIG5vZGUuZnkgPT09IG51bGwgfHxcbiAgICAgICAgICAgICAgb3RoZXJOb2RlID09PSBub2RlXG4gICAgICAgICAgICApIHtcbiAgICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBjb25zdCBkeCA9IG90aGVyTm9kZS5meCAtIG5vZGUuZng7XG4gICAgICAgICAgICBjb25zdCBkeSA9IG90aGVyTm9kZS5meSAtIG5vZGUuZnk7XG4gICAgICAgICAgICByZXR1cm4gTWF0aC5zcXJ0KGR4ICogZHggKyBkeSAqIGR5KSA8IGN1cnJlbnRNaW5EaXN0YW5jZTtcbiAgICAgICAgICB9KTtcblxuICAgICAgICAgIGlmICghY2FuUGxhY2VOb2RlKSB7XG4gICAgICAgICAgICBjdXJyZW50TWluRGlzdGFuY2UtLTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoIWNhblBsYWNlTm9kZSkge1xuICAgICAgICAgIHRocm93IG5ldyBFcnJvcihcbiAgICAgICAgICAgICdOb3QgZW5vdWdoIHNwYWNlIHRvIGFjY29tbW9kYXRlIGFsbCBub2RlcyB3aXRob3V0IGEgZml4ZWQgcG9zaXRpb24uJ1xuICAgICAgICAgICk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHJldHVybiBub2RlRGF0YTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBfdXBkYXRlKFxuICAgIF9kMzogdHlwZW9mIGQzLFxuICAgIHN2ZzogZDMuU2VsZWN0aW9uPFNWR1NWR0VsZW1lbnQsIHVua25vd24sIG51bGwsIHVuZGVmaW5lZD4sXG4gICAgZGF0YTogRGF0YVxuICApOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBpc1NoaWZ0S2V5UHJlc3NlZCA9ICgpID0+IHRoaXMuc2hpZnRLZXk7XG4gICAgY29uc3QgeyBub2RlcywgbGlua3MgfSA9IGRhdGE7XG4gICAgdGhpcy5ub2RlcyA9IG5vZGVzIHx8IFtdO1xuICAgIHRoaXMubGlua3MgPSBsaW5rcyB8fCBbXTtcblxuICAgIC8vIERpc2FibGUgdGhlIHJlc2V0IGJ0blxuICAgIGNvbnN0IHJlc2V0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc2V0X2dyYXBoJyk7XG4gICAgY29uc3Qgc2F2ZUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzYXZlX2dyYXBoJyk7XG4gICAgaWYgKHJlc2V0QnRuICYmIHNhdmVCdG4pIHtcbiAgICAgIHJlc2V0QnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgICAgc2F2ZUJ0bi5zZXRBdHRyaWJ1dGUoJ2Rpc2FibGVkJywgJ3RydWUnKTtcbiAgICB9XG4gICAgLy8gV2lkdGgvSGVpZ2h0IG9mIGNhbnZhc1xuICAgIGNvbnN0IHN2Z0VsZW1lbnQgPSBzdmcubm9kZSgpO1xuICAgIGlmICghc3ZnRWxlbWVudCkge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKCdUaGUgZ3JhcGggU1ZHIGVsZW1lbnQgaXMgdW5hdmFpbGFibGUuJyk7XG4gICAgfVxuICAgIGNvbnN0IHBhcmVudEVsZW1lbnQgPSBzdmdFbGVtZW50LnBhcmVudEVsZW1lbnQ7XG4gICAgaWYgKCFwYXJlbnRFbGVtZW50KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBncmFwaCBTVkcgZWxlbWVudCBoYXMgbm8gcGFyZW50IGVsZW1lbnQuJyk7XG4gICAgfVxuICAgIGNvbnN0IHBhcmVudFdpZHRoID0gcGFyZW50RWxlbWVudC5jbGllbnRXaWR0aDtcbiAgICBjb25zdCBwYXJlbnRIZWlnaHQgPSBwYXJlbnRFbGVtZW50LmNsaWVudEhlaWdodDtcblxuICAgIC8vIE5vZGVzIGZyb20gdGhlIHByZXZpb3VzIHJlbmRlciwgaWYgYW55LiBPbiBmaXJzdCBsb2FkIGluIGEgZnJlc2ggYnJvd3NlclxuICAgIC8vIHRoZXJlIGlzIG5vICdub2RlcycgcmVjb3JkIHlldCwgc28gdGhpcyBtdXN0IG5vdCB0aHJvdy5cbiAgICBjb25zdCBvbGREYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZmluZEdyYXBoRGF0YSgnbm9kZXMnKTtcbiAgICBpZiAob2xkRGF0YSAmJiBBcnJheS5pc0FycmF5KG9sZERhdGEubm9kZXMpKSB7XG4gICAgICAvLyBDb21wYXJlIGFuZCBzZXQgcHJvcGVydHkgZm9yIG5ldyBub2Rlc1xuICAgICAgdGhpcy5ub2RlcyA9IHRoaXMuY29tcGFyZUFuZE1hcmtOb2Rlc05ldyh0aGlzLm5vZGVzLCBvbGREYXRhLm5vZGVzKTtcbiAgICB9XG4gICAgLy8gU3RvcmUgdGhpcyByZW5kZXIncyBub2RlcyBmb3IgbmV4dCB0aW1lIChwdXQoKSBvdmVyd3JpdGVzIGFueSBleGlzdGluZyByZWNvcmQpXG4gICAgYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2Uuc2F2ZUdyYXBoRGF0YSh7IGRhdGFJZDogJ25vZGVzJywgbm9kZXM6IGRhdGEubm9kZXMsIGxpbmtzOiBkYXRhLmxpbmtzIH0pO1xuXG4gICAgLy8gSWYgbm9kZXMgZG9uJ3QgaGF2ZSBhIGZ4L2Z5IGNvb3JkaW5hdGUgd2UgZ2VuZXJhdGUgYSByYW5kb20gb25lIC0gZGFncmUgbm9kZXMgd2l0aG91dCBsaW5rcyBhbmQgbmV3IG5vZGVzIGFkZGVkIHRvIGNhbnZhcyBoYXZlIG51bGwgY29vcmRpbmF0ZXMgYnkgZGVzaWduXG4gICAgdGhpcy5ub2RlcyA9IHRoaXMucmFuZG9taXNlTm9kZVBvc2l0aW9ucyhcbiAgICAgIHRoaXMubm9kZXMsXG4gICAgICBwYXJlbnRXaWR0aCxcbiAgICAgIHBhcmVudEhlaWdodFxuICAgICk7XG5cbiAgICAvLyBHZXR0aW5nIHBhcmVudHMgbGluZVN0eWxlIGFuZCBhZGRpbmcgaXQgdG8gY2hpbGQgb2JqZWN0c1xuICAgIGNvbnN0IHJlbGF0aW9uc2hpcHNBcnJheTogVmlzdWFsaXNlckxpbmtbXVtdID0gdGhpcy5saW5rcy5tYXAoXG4gICAgICAoeyBzb3VyY2UsIHRhcmdldCwgbGlua0lkLCBsaW5lU3R5bGUsIHRhcmdldEFycm93LCBzb3VyY2VBcnJvdywgcmVsYXRpb25zaGlwcyB9KSA9PiB7XG4gICAgICAgIGNvbnN0IHJlbGF0aW9uc2hpcExpbmtzID0gKHJlbGF0aW9uc2hpcHMgPz8gW10pLm1hcCgocikgPT4gKHtcbiAgICAgICAgICBwYXJlbnRMaW5lU3R5bGU6IGxpbmVTdHlsZSxcbiAgICAgICAgICBwYXJlbnRTb3VyY2VBcnJvdzogc291cmNlQXJyb3csXG4gICAgICAgICAgcGFyZW50VGFyZ2V0QXJyb3c6IHRhcmdldEFycm93LFxuICAgICAgICAgIC4uLnIsXG4gICAgICAgIH0pKTtcblxuICAgICAgICByZXR1cm4gcmVsYXRpb25zaGlwTGlua3MubGVuZ3RoXG4gICAgICAgICAgPyByZWxhdGlvbnNoaXBMaW5rc1xuICAgICAgICAgIDogW3tcbiAgICAgICAgICAgIHNvdXJjZSxcbiAgICAgICAgICAgIHRhcmdldCxcbiAgICAgICAgICAgIGxpbmtJZCxcbiAgICAgICAgICAgIHBhcmVudExpbmVTdHlsZTogbGluZVN0eWxlLFxuICAgICAgICAgICAgcGFyZW50U291cmNlQXJyb3c6IHNvdXJjZUFycm93LFxuICAgICAgICAgICAgcGFyZW50VGFyZ2V0QXJyb3c6IHRhcmdldEFycm93LFxuICAgICAgICAgIH1dO1xuICAgICAgfVxuICAgICk7XG5cbiAgICAvLyBBZGRpbmcgZHkgdmFsdWUgYmFzZWQgb24gbGluayBudW1iZXIgYW5kIHBvc2l0aW9uIGluIHBhcmVudFxuICAgIHJlbGF0aW9uc2hpcHNBcnJheS5tYXAoKGxpbmtSZWxhdGlvbnNoaXApID0+IHtcbiAgICAgIGxpbmtSZWxhdGlvbnNoaXAubWFwKChsaW5rT2JqZWN0LCBpKSA9PiB7XG4gICAgICAgIC8vIGR5IGluY3JlbWVudHMgb2YgMTVweFxuICAgICAgICBsaW5rT2JqZWN0WydkeSddID0gMjAgKyBpICogMTU7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIElFMTEgZG9lcyBub3QgbGlrZSAuZmxhdFxuICAgIHRoaXMubGlua3MgPSByZWxhdGlvbnNoaXBzQXJyYXkucmVkdWNlPFZpc3VhbGlzZXJMaW5rW10+KChhY2MsIHZhbCkgPT4gYWNjLmNvbmNhdCh2YWwpLCBbXSk7XG5cbiAgICBkMy5zZWxlY3QoJ3N2ZycpLmFwcGVuZCgnZycpO1xuXG4gICAgLy8gWm9vbSBTdGFydFxuICAgIGNvbnN0IHpvb21Db250YWluZXIgPSBfZDMuc2VsZWN0PFNWR0dFbGVtZW50LCB1bmtub3duPignc3ZnIGcnKTtcbiAgICBsZXQgY3VycmVudFpvb20gPSBkMy56b29tVHJhbnNmb3JtKHN2Z0VsZW1lbnQpO1xuICAgIGNvbnN0IHVwZGF0ZVpvb21MZXZlbCA9ICgpID0+IHtcbiAgICAgIGNvbnN0IGN1cnJlbnRTY2FsZSA9IGN1cnJlbnRab29tLms7XG4gICAgICBjb25zdCBtYXhTY2FsZSA9IHpvb20uc2NhbGVFeHRlbnQoKVsxXTtcbiAgICAgIGNvbnN0IHpvb21QZXJjZW50YWdlID0gKChjdXJyZW50U2NhbGUgLSAwLjUpIC8gKG1heFNjYWxlIC0gMC41KSkgKiAyMDA7XG4gICAgICBjb25zdCB6b29tTGV2ZWxEaXNwbGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3pvb21fbGV2ZWwnKTtcbiAgICAgIGNvbnN0IHpvb21MZXZlbFRleHQgPSBgWm9vbTogJHt6b29tUGVyY2VudGFnZS50b0ZpeGVkKDApfSVgO1xuICAgICAgY29uc3Qgem9vbUluQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3pvb21faW4nKTtcbiAgICAgIGNvbnN0IHpvb21PdXRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnem9vbV9vdXQnKTtcbiAgICAgIGNvbnN0IHpvb21SZXNldEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd6b29tX3Jlc2V0Jyk7XG5cbiAgICAgIC8vIEl0IG1pZ2h0IG5vdCBleGlzdCBkZXBlbmRpbmcgb24gdGhlIHRoaXMuem9vbSBib29sZWFuXG4gICAgICBpZiAoem9vbVJlc2V0QnRuKSB7XG4gICAgICAgIHpvb21SZXNldEJ0bi5zZXRBdHRyaWJ1dGUoJ2Rpc2FibGVkJywgJ3RydWUnKTtcbiAgICAgIH1cbiAgICAgIC8vIENoZWNrIGlmIHRoZSB6b29tIGxldmVsIGhhcyBjaGFuZ2VkIGJlZm9yZSB1cGRhdGluZyB0aGUgZGlzcGxheSAvIGFsbG93cyBmb3IgcGFubmluZyB3aXRob3V0IHNob3dpbmcgdGhlIHpvb20gcGVyY2VudGFnZVxuICAgICAgaWYgKHpvb21MZXZlbERpc3BsYXkgJiYgem9vbUxldmVsRGlzcGxheS5pbm5lckhUTUwgIT09IHpvb21MZXZlbFRleHQpIHtcbiAgICAgICAgem9vbUxldmVsRGlzcGxheS5pbm5lckhUTUwgPSB6b29tTGV2ZWxUZXh0O1xuICAgICAgICB6b29tTGV2ZWxEaXNwbGF5LnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICAgIHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgICAgIGlmICh6b29tTGV2ZWxEaXNwbGF5KSB7XG4gICAgICAgICAgICB6b29tTGV2ZWxEaXNwbGF5LnN0eWxlLm9wYWNpdHkgPSAnMCc7XG4gICAgICAgICAgfVxuICAgICAgICB9LCAyMDAwKTtcbiAgICAgIH1cbiAgICAgIC8vIERpc2FibGUgdGhlIHpvb21JbkJ0biBpZiB0aGUgem9vbSBsZXZlbCBpcyBhdCAyMDAlXG4gICAgICBpZiAoem9vbUluQnRuKSB7XG4gICAgICAgIGlmICh6b29tUGVyY2VudGFnZSA9PT0gMjAwKSB7XG4gICAgICAgICAgem9vbUluQnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHpvb21JbkJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIC8vIERpc2FibGUgdGhlIHpvb21PdXRCdG4gaWYgdGhlIHpvb20gbGV2ZWwgaXMgYXQgMCVcbiAgICAgIGlmICh6b29tT3V0QnRuKSB7XG4gICAgICAgIGlmICh6b29tUGVyY2VudGFnZSA9PT0gMCkge1xuICAgICAgICAgIHpvb21PdXRCdG4uc2V0QXR0cmlidXRlKCdkaXNhYmxlZCcsICd0cnVlJyk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgem9vbU91dEJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIC8vIERpc2FibGUgdGhlIHpvb21SZXNldEJ0biBpZiB0aGUgem9vbSBsZXZlbCBpcyBhdCAxMDAlXG4gICAgICBpZiAoem9vbVJlc2V0QnRuKSB7XG4gICAgICAgIGlmICh6b29tUGVyY2VudGFnZSA9PT0gMTAwKSB7XG4gICAgICAgICAgem9vbVJlc2V0QnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCAndHJ1ZScpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHpvb21SZXNldEJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9O1xuICAgIGxldCB6b29tZWRJbml0ID0gZmFsc2U7XG4gICAgY29uc3Qgem9vbWVkID0gKCkgPT4ge1xuICAgICAgY29uc3QgdHJhbnNmb3JtID0gZDMuZXZlbnQudHJhbnNmb3JtO1xuICAgICAgem9vbUNvbnRhaW5lci5hdHRyKFxuICAgICAgICAndHJhbnNmb3JtJyxcbiAgICAgICAgYHRyYW5zbGF0ZSgke3RyYW5zZm9ybS54fSwgJHt0cmFuc2Zvcm0ueX0pIHNjYWxlKCR7dHJhbnNmb3JtLmt9KWBcbiAgICAgICk7XG4gICAgICBjdXJyZW50Wm9vbSA9IHRyYW5zZm9ybTtcbiAgICAgIHpvb21lZEluaXQgPSB0cnVlO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfTtcblxuICAgIGNvbnN0IHpvb20gPSBkM1xuICAgICAgLnpvb208U1ZHU1ZHRWxlbWVudCwgdW5rbm93bj4oKVxuICAgICAgLnNjYWxlRXh0ZW50KFswLjUsIDEuNV0pXG4gICAgICAub24oJ3N0YXJ0JywgZnVuY3Rpb24gKCkge1xuICAgICAgICBkMy5zZWxlY3QodGhpcykuc3R5bGUoJ2N1cnNvcicsICdncmFiYmluZycpO1xuICAgICAgfSlcbiAgICAgIC5vbignZW5kJywgZnVuY3Rpb24gKCkge1xuICAgICAgICBkMy5zZWxlY3QodGhpcykuc3R5bGUoJ2N1cnNvcicsICdncmFiJyk7XG4gICAgICB9KTtcbiAgICBpZiAodGhpcy56b29tKSB7XG4gICAgICB6b29tLm9uKCd6b29tJywgem9vbWVkKTtcbiAgICB9XG4gICAgc3ZnXG4gICAgICAuY2FsbCh6b29tKVxuICAgICAgLnN0eWxlKCdjdXJzb3InLCAnZ3JhYicpXG4gICAgICAub24oJ2RibGNsaWNrLnpvb20nLCBudWxsKTtcbiAgICBpZiAoIXRoaXMuem9vbSkge1xuICAgICAgc3ZnLm9uKCd3aGVlbC56b29tJywgbnVsbCk7XG4gICAgfVxuICAgIHpvb20uZmlsdGVyKCgpID0+ICFkMy5ldmVudC5zaGlmdEtleSk7XG5cbiAgICAvLyBab29tIGJ1dHRvbiBjb250cm9sc1xuICAgIGQzLnNlbGVjdCgnI3pvb21faW4nKS5vbignY2xpY2snLCBmdW5jdGlvbiAoKSB7XG4gICAgICB6b29tLnNjYWxlQnkoc3ZnLnRyYW5zaXRpb24oKS5kdXJhdGlvbig3NTApLCAxLjIpO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfSk7XG4gICAgZDMuc2VsZWN0KCcjem9vbV9vdXQnKS5vbignY2xpY2snLCBmdW5jdGlvbiAoKSB7XG4gICAgICB6b29tLnNjYWxlQnkoc3ZnLnRyYW5zaXRpb24oKS5kdXJhdGlvbig3NTApLCAwLjgpO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfSk7XG4gICAgZDMuc2VsZWN0KCcjem9vbV9yZXNldCcpLm9uKCdjbGljaycsIGZ1bmN0aW9uICgpIHtcbiAgICAgIHpvb20uc2NhbGVUbyhzdmcudHJhbnNpdGlvbigpLmR1cmF0aW9uKDc1MCksIDEpO1xuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfSk7XG4gICAgLy8gWm9vbSB0byBmaXQgZnVuY3Rpb24gYW5kIEJ1dHRvblxuICAgIGNvbnN0IGhhbmRsZVpvb21Ub0ZpdCA9ICgpID0+IHtcbiAgICAgIGNvbnN0IHpvb21Db250YWluZXJFbGVtZW50ID0gem9vbUNvbnRhaW5lci5ub2RlKCk7XG4gICAgICBpZiAoIXpvb21Db250YWluZXJFbGVtZW50KSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IG5vZGVCQm94ID0gem9vbUNvbnRhaW5lckVsZW1lbnQuZ2V0QkJveCgpO1xuXG4gICAgICAvLyBDYWxjdWxhdGUgc2NhbGUgYW5kIHRyYW5zbGF0ZSB2YWx1ZXMgdG8gZml0IGFsbCBub2Rlc1xuICAgICAgY29uc3QgcGFkZGluZyA9IDMwO1xuICAgICAgY29uc3Qgc2NhbGVYID0gKHBhcmVudFdpZHRoIC0gcGFkZGluZyAqIDIpIC8gbm9kZUJCb3gud2lkdGg7XG4gICAgICBjb25zdCBzY2FsZVkgPSAocGFyZW50SGVpZ2h0IC0gcGFkZGluZyAqIDIpIC8gbm9kZUJCb3guaGVpZ2h0O1xuICAgICAgY29uc3Qgc2NhbGUgPSBNYXRoLm1pbihzY2FsZVgsIHNjYWxlWSwgMS4wKTsgLy8gUmVzdHJpY3Qgc2NhbGUgdG8gYSBtYXhpbXVtIG9mIDEuMFxuXG4gICAgICBjb25zdCB0cmFuc2xhdGVYID1cbiAgICAgICAgLW5vZGVCQm94LnggKiBzY2FsZSArIChwYXJlbnRXaWR0aCAtIG5vZGVCQm94LndpZHRoICogc2NhbGUpIC8gMjtcbiAgICAgIGNvbnN0IHRyYW5zbGF0ZVkgPVxuICAgICAgICAtbm9kZUJCb3gueSAqIHNjYWxlICsgKHBhcmVudEhlaWdodCAtIG5vZGVCQm94LmhlaWdodCAqIHNjYWxlKSAvIDI7XG5cbiAgICAgIC8vIEdldCB0aGUgYm91bmRpbmcgYm94IG9mIGFsbCBub2Rlc1xuICAgICAgY29uc3QgYWxsTm9kZXMgPSB6b29tQ29udGFpbmVyLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyJyk7XG4gICAgICBjb25zdCBhbGxOb2Rlc0JCb3ggPSBhbGxOb2Rlcy5ub2RlcygpLnJlZHVjZShcbiAgICAgICAgKGFjYywgbm9kZSkgPT4ge1xuICAgICAgICAgIGNvbnN0IG5vZGVCQm94ID0gbm9kZS5nZXRCQm94KCk7XG4gICAgICAgICAgYWNjLnggPSBNYXRoLm1pbihhY2MueCwgbm9kZUJCb3gueCk7XG4gICAgICAgICAgYWNjLnkgPSBNYXRoLm1pbihhY2MueSwgbm9kZUJCb3gueSk7XG4gICAgICAgICAgYWNjLndpZHRoID0gTWF0aC5tYXgoYWNjLndpZHRoLCBub2RlQkJveC54ICsgbm9kZUJCb3gud2lkdGgpO1xuICAgICAgICAgIGFjYy5oZWlnaHQgPSBNYXRoLm1heChhY2MuaGVpZ2h0LCBub2RlQkJveC55ICsgbm9kZUJCb3guaGVpZ2h0KTtcbiAgICAgICAgICByZXR1cm4gYWNjO1xuICAgICAgICB9LFxuICAgICAgICB7IHg6IEluZmluaXR5LCB5OiBJbmZpbml0eSwgd2lkdGg6IC1JbmZpbml0eSwgaGVpZ2h0OiAtSW5maW5pdHkgfVxuICAgICAgKTtcblxuICAgICAgLy8gQ2hlY2sgaWYgYWxsIG5vZGVzIGFyZSB3aXRoaW4gdGhlIHZpZXdhYmxlIGNvbnRhaW5lclxuICAgICAgaWYgKFxuICAgICAgICBhbGxOb2Rlc0JCb3gueCAqIHNjYWxlID49IDAgJiZcbiAgICAgICAgYWxsTm9kZXNCQm94LnkgKiBzY2FsZSA+PSAwICYmXG4gICAgICAgIGFsbE5vZGVzQkJveC53aWR0aCAqIHNjYWxlIDw9IHBhcmVudFdpZHRoICYmXG4gICAgICAgIGFsbE5vZGVzQkJveC5oZWlnaHQgKiBzY2FsZSA8PSBwYXJlbnRIZWlnaHRcbiAgICAgICkge1xuICAgICAgICAvLyBBbGwgbm9kZXMgYXJlIHdpdGhpbiB0aGUgdmlld2FibGUgY29udGFpbmVyLCBubyBuZWVkIHRvIGFwcGx5IHpvb20gdHJhbnNmb3JtXG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgLy8gTWFudWFsbHkgcmVzZXQgdGhlIHpvb20gdHJhbnNmb3JtXG4gICAgICB6b29tQ29udGFpbmVyXG4gICAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgICAgLmR1cmF0aW9uKDc1MClcbiAgICAgICAgLmF0dHIoJ3RyYW5zZm9ybScsICd0cmFuc2xhdGUoMCwgMCkgc2NhbGUoMSknKTtcblxuICAgICAgLy8gQXBwbHkgem9vbSB0cmFuc2Zvcm0gdG8gem9vbUNvbnRhaW5lclxuICAgICAgem9vbUNvbnRhaW5lclxuICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgIC5kdXJhdGlvbig3NTApXG4gICAgICAgIC5hdHRyKFxuICAgICAgICAgICd0cmFuc2Zvcm0nLFxuICAgICAgICAgIGB0cmFuc2xhdGUoJHt0cmFuc2xhdGVYfSwgJHt0cmFuc2xhdGVZfSkgc2NhbGUoJHtzY2FsZX0pYFxuICAgICAgICApO1xuXG4gICAgICAvLyBVcGRhdGUgdGhlIGN1cnJlbnRab29tIHZhcmlhYmxlIHdpdGggdGhlIG5ldyB0cmFuc2Zvcm1cbiAgICAgIC8vIHpvb21lZEluaXQgLSBjcmVhdGVkIGJlY2F1c2UgaWYgem9vbVRvRml0IGlzIGNhbGxlZCBiZWZvcmUgYW55dGhpbmcgZWxzZSBpdCBzY3Jld3MgdXAgdGhlIGJhc2UgdHJhbnNmb3JtIC0gZS5nLiBzaG93Q3VycmVudE1hdGNoXG4gICAgICBpZiAoem9vbWVkSW5pdCkge1xuICAgICAgICBjdXJyZW50Wm9vbSA9IGQzLnpvb21JZGVudGl0eS50cmFuc2xhdGUodHJhbnNsYXRlWCwgdHJhbnNsYXRlWSkuc2NhbGUoc2NhbGUpO1xuICAgICAgfVxuICAgICAgdXBkYXRlWm9vbUxldmVsKCk7XG4gICAgfTtcblxuICAgIGQzLnNlbGVjdCgnI3pvb21fdG9fZml0Jykub24oJ2NsaWNrJywgaGFuZGxlWm9vbVRvRml0KTtcblxuICAgIC8vIENoZWNrIGlmIHpvb20gbGV2ZWwgaXMgYXQgMCUgb3IgMTAwJSBiZWZvcmUgYWxsb3dpbmcgbW91c2V3aGVlbCB6b29tIC0gdGhpcyBzdGFiaWxpc2VzIHRoZSBjYW52YXMgd2hlbiB0aGUgbGltaXQgaXMgcmVhY2hlZFxuICAgIHN2Zy5vbignd2hlZWwnLCAoKSA9PiB7XG4gICAgICBjb25zdCBjdXJyZW50U2NhbGUgPSBjdXJyZW50Wm9vbS5rO1xuICAgICAgY29uc3QgbWF4U2NhbGUgPSB6b29tLnNjYWxlRXh0ZW50KClbMV07XG4gICAgICBjb25zdCBtaW5TY2FsZSA9IHpvb20uc2NhbGVFeHRlbnQoKVswXTtcbiAgICAgIGlmIChjdXJyZW50U2NhbGUgPT09IG1heFNjYWxlIHx8IGN1cnJlbnRTY2FsZSA9PT0gbWluU2NhbGUpIHtcbiAgICAgICAgZDMuZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIFpvb20gRW5kXG4gICAgLy8gU2VsZWN0aW9uIGJ1dHRvbnNcbiAgICBjb25zdCBzZWxlY3RBbGxOb2RlcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWxlY3RfYWxsJyk7XG4gICAgY29uc3QgaGFuZGxlU2VsZWN0QWxsTm9kZXMgPSAoKSA9PiB7XG4gICAgICBjb25zdCB0b3RhbFNpemUgPSBub2RlRW50ZXIuc2l6ZSgpO1xuICAgICAgY29uc3Qgbm9uU2VsZWN0ZWROb2RlcyA9IGQzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyOm5vdCguc2VsZWN0ZWQpJyk7XG4gICAgICBjb25zdCBjb3VudCA9IG5vblNlbGVjdGVkTm9kZXMuc2l6ZSgpO1xuICAgICAgY29uc3Qgbm90U2VsZWN0ZWRTaXplID0gdG90YWxTaXplIC0gY291bnQ7XG5cbiAgICAgIGlmIChub3RTZWxlY3RlZFNpemUgIT09IHRvdGFsU2l6ZSkge1xuICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkXCI+PC9pPic7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcwLjY1JztcbiAgICAgICAgfVxuICAgICAgICBfZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXInKS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBwLnNlbGVjdGVkO1xuICAgICAgICAgIHJldHVybiAocC5zZWxlY3RlZCA9IHRydWUpO1xuICAgICAgICB9KTtcbiAgICAgICAgZDMuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmaWxsJywgKGQpID0+IChkLnNlbGVjdGVkID8gJ2JsdWUnIDogJyM5OTknKSlcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgKGQpID0+IChkLnNlbGVjdGVkID8gNzAwIDogNDAwKSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgICB9XG4gICAgICAgIF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZmFsc2UpO1xuICAgICAgICBfZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXInKS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBmYWxzZSk7XG4gICAgICAgIH0pO1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgICAgfVxuICAgICAgLy8gcmVzZXQgbGluayBzdHlsZVxuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgIH07XG4gICAgZDMuc2VsZWN0KCcjc2VsZWN0X2FsbCcpLm9uKCdjbGljaycsIGhhbmRsZVNlbGVjdEFsbE5vZGVzKTtcblxuICAgIGNvbnN0IGhhbmRsZVRvZ2dsZVNlbGVjdGlvbiA9ICgpID0+IHtcbiAgICAgIGNvbnN0IHRvdGFsU2l6ZSA9IG5vZGVFbnRlci5zaXplKCk7XG4gICAgICBjb25zdCBzZWxlY3RlZE5vZGVzID0gZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlLXdyYXBwZXIuc2VsZWN0ZWQnKTtcbiAgICAgIGNvbnN0IG5vblNlbGVjdGVkTm9kZXMgPSBkMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcjpub3QoLnNlbGVjdGVkKScpO1xuICAgICAgY29uc3Qgc2VsZWN0ZWRDb3VudCA9IHNlbGVjdGVkTm9kZXMuc2l6ZSgpO1xuICAgICAgY29uc3Qgbm9uU2VsZWN0ZWRDb3VudCA9IG5vblNlbGVjdGVkTm9kZXMuc2l6ZSgpO1xuXG4gICAgICBpZiAoc2VsZWN0ZWRDb3VudCA+IDApIHtcbiAgICAgICAgLy8gRGVzZWxlY3Qgc2VsZWN0ZWQgbm9kZXMgYW5kIHNlbGVjdCBub24tc2VsZWN0ZWQgbm9kZXNcbiAgICAgICAgc2VsZWN0ZWROb2Rlcy5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBwLnNlbGVjdGVkO1xuICAgICAgICAgIHJldHVybiAocC5zZWxlY3RlZCA9IGZhbHNlKTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgbm9uU2VsZWN0ZWROb2Rlcy5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uIChwKSB7XG4gICAgICAgICAgcC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBwLnNlbGVjdGVkO1xuICAgICAgICAgIHJldHVybiAocC5zZWxlY3RlZCA9IHRydWUpO1xuICAgICAgICB9KTtcblxuICAgICAgICAvLyBJZiB0aGVyZSBhcmUgb25seSB0d28gbm9kZXMgc2VsZWN0ZWQgd2UgbmVlZCB0byB1cGRhdGUgdGhlIHN1YmplY3Qgc2VsZWN0ZWROb2Rlc0FycmF5IHNvIHdlIGNhbiBjcmVhdGUgYSBuZXcgbGluayB3aXRoIHRoZSBjb3JyZWN0IG5vZGVzIGF0dGFjaGVkLlxuICAgICAgICBjb25zdCBzZWxlY3RlZFNpemUgPSBzdmcuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpLnNpemUoKTtcbiAgICAgICAgaWYgKHNlbGVjdGVkU2l6ZSA8PSAyKSB7XG4gICAgICAgICAgLy8gZ2V0IGRhdGEgZnJvbSBub2RlXG4gICAgICAgICAgY29uc3QgbG9jYWxzZWxlY3RlZE5vZGVzQXJyYXkgPSBfZDMuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpLmRhdGEoKTtcbiAgICAgICAgICBjb25zdCBmaWx0ZXJJZCA9IGxvY2Fsc2VsZWN0ZWROb2Rlc0FycmF5LmZpbHRlcigoeCkgPT4geCk7XG4gICAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChmaWx0ZXJJZCk7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBVcGRhdGUgc3R5bGVzIG9mIG5vZGUgZWxlbWVudHNcbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZVRleHQnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsIChkKSA9PiAoZC5zZWxlY3RlZCA/ICdibHVlJyA6ICcjMjEyNTI5JykpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIChkKSA9PiAoZC5zZWxlY3RlZCA/IDcwMCA6IDQwMCkpO1xuICAgICAgfSBlbHNlIGlmIChub25TZWxlY3RlZENvdW50ID4gMCkge1xuICAgICAgICAvLyBTZWxlY3QgYWxsIG5vZGVzIGlmIG5vbmUgYXJlIHNlbGVjdGVkXG4gICAgICAgIF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZnVuY3Rpb24gKHApIHtcbiAgICAgICAgICBwLnByZXZpb3VzbHlTZWxlY3RlZCA9IHAuc2VsZWN0ZWQ7XG4gICAgICAgICAgcmV0dXJuIChwLnNlbGVjdGVkID0gdHJ1ZSk7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIC8vIFVwZGF0ZSBzdHlsZXMgb2Ygbm9kZSBlbGVtZW50c1xuICAgICAgICBfZDNcbiAgICAgICAgICAuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5ub2RlVGV4dCcpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnYmx1ZScpO1xuICAgICAgfVxuXG4gICAgICAvLyBVcGRhdGUgdGhlIHN0YXRlIG9mIGFub3RoZXIgYnV0dG9uIGJhc2VkIG9uIHRoZSBjdXJyZW50IHNlbGVjdGlvblxuICAgICAgY29uc3QgdXBkYXRlZFNlbGVjdGVkQ291bnQgPVxuICAgICAgICBzZWxlY3RlZENvdW50ID4gMCA/IHRvdGFsU2l6ZSAtIHNlbGVjdGVkQ291bnQgOiB0b3RhbFNpemU7XG4gICAgICBpZiAodXBkYXRlZFNlbGVjdGVkQ291bnQgPT09IHRvdGFsU2l6ZSkge1xuICAgICAgICAvLyBVcGRhdGUgdGhlIHN0YXRlIG9mIGFub3RoZXIgYnV0dG9uIGlmIGFsbCBub2RlcyBhcmUgc2VsZWN0ZWRcbiAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZFwiPjwvaT4nO1xuICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMC42NSc7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIFVwZGF0ZSB0aGUgc3RhdGUgb2YgYW5vdGhlciBidXR0b24gaWYgbm90IGFsbCBub2RlcyBhcmUgc2VsZWN0ZWRcbiAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZC1maWxsXCI+PC9pPic7XG4gICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgLy8gcmVzZXQgbGluayBzdHlsZVxuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuICAgIH07XG5cbiAgICBkMy5zZWxlY3QoJyN0b2dnbGVfc2VsZWN0aW9uJykub24oJ2NsaWNrJywgaGFuZGxlVG9nZ2xlU2VsZWN0aW9uKTtcblxuICAgIC8vIHNlYXJjaFxuICAgIGNvbnN0IHNlYXJjaEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWFyY2hCdXR0b24nKTtcbiAgICAvLyBDaGVjayB0byBzZWUgaWYgZXhpc3RzIC0gY29udHJvbCBib29sXG4gICAgaWYgKHNlYXJjaEJ0bikge1xuICAgICAgY29uc3Qgc2VhcmNoSW5wdXRFbGVtZW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlYXJjaElucHV0Jyk7XG4gICAgICBjb25zdCBjbGVhckJ1dHRvbkVsZW1lbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXJCdXR0b24nKTtcbiAgICAgIGNvbnN0IHByZXZCdXR0b24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHJldkJ1dHRvbicpO1xuICAgICAgY29uc3QgbmV4dEJ1dHRvbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCduZXh0QnV0dG9uJyk7XG4gICAgICBpZiAoXG4gICAgICAgICEoc2VhcmNoSW5wdXRFbGVtZW50IGluc3RhbmNlb2YgSFRNTElucHV0RWxlbWVudCkgfHxcbiAgICAgICAgIShjbGVhckJ1dHRvbkVsZW1lbnQgaW5zdGFuY2VvZiBIVE1MQnV0dG9uRWxlbWVudCkgfHxcbiAgICAgICAgIShwcmV2QnV0dG9uIGluc3RhbmNlb2YgSFRNTEJ1dHRvbkVsZW1lbnQpIHx8XG4gICAgICAgICEobmV4dEJ1dHRvbiBpbnN0YW5jZW9mIEhUTUxCdXR0b25FbGVtZW50KVxuICAgICAgKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcignU2VhcmNoIGNvbnRyb2xzIGFyZSB1bmF2YWlsYWJsZS4nKTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNlYXJjaElucHV0ID0gc2VhcmNoSW5wdXRFbGVtZW50O1xuICAgICAgY29uc3QgY2xlYXJCdXR0b24gPSBjbGVhckJ1dHRvbkVsZW1lbnQ7XG4gICAgICBjb25zdCBoYW5kbGVTZWFyY2ggPSAoZXZlbnQ6IEtleWJvYXJkRXZlbnQpID0+IHtcbiAgICAgICAgaWYgKGV2ZW50LmtleSA9PT0gJ0VudGVyJykge1xuICAgICAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgcGVyZm9ybVNlYXJjaCgpO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBsZXQgbWF0Y2hpbmdOb2RlczogU2VsZWN0YWJsZU5vZGVbXSA9IFtdO1xuICAgICAgbGV0IGN1cnJlbnRNYXRjaEluZGV4ID0gLTE7XG5cbiAgICAgIGNvbnN0IHNob3dDdXJyZW50TWF0Y2ggPSAoKSA9PiB7XG4gICAgICAgIC8vIFJlbW92ZSBhbnkgcHJldmlvdXNseSBhZGRlZCBiYWNrZ3JvdW5kIGNpcmNsZVxuICAgICAgICBkMy5zZWxlY3RBbGwoJ2NpcmNsZS5oaWdobGlnaHQtYmFja2dyb3VuZCcpLnJlbW92ZSgpO1xuXG4gICAgICAgIGNvbnN0IG1hdGNoaW5nTm9kZSA9IG1hdGNoaW5nTm9kZXNbY3VycmVudE1hdGNoSW5kZXhdO1xuICAgICAgICAvLyBIaWdobGlnaHQgdGhlIG1hdGNoaW5nIG5vZGVcbiAgICAgICAgY29uc3Qgbm9kZVdyYXBwZXIgPSBkMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLmZpbHRlcihmdW5jdGlvbiAoKSB7XG4gICAgICAgICAgcmV0dXJuIGQzLnNlbGVjdCh0aGlzKS5hdHRyKCdpZCcpID09PSBtYXRjaGluZ05vZGUuaWQ7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIC8vIEFkZCBhIG5ldyBiYWNrZ3JvdW5kIGNpcmNsZSB0byB0aGUgZW50aXJlIDxnPiBub2RlXG4gICAgICAgIGNvbnN0IG5vZGVXcmFwcGVyRWxlbWVudCA9IG5vZGVXcmFwcGVyLm5vZGUoKTtcbiAgICAgICAgaWYgKCFub2RlV3JhcHBlckVsZW1lbnQpIHtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYmJveCA9IG5vZGVXcmFwcGVyRWxlbWVudC5nZXRCQm94KCk7XG4gICAgICAgIGNvbnN0IGNlbnRlclggPSBiYm94LnggKyBiYm94LndpZHRoIC8gMjtcbiAgICAgICAgY29uc3QgY2VudGVyWSA9IGJib3gueSArIGJib3guaGVpZ2h0IC8gMjtcbiAgICAgICAgY29uc3QgcmFkaXVzID0gTWF0aC5tYXgoYmJveC53aWR0aCArIDMwLCBiYm94LmhlaWdodCkgLyAyO1xuXG4gICAgICAgIGNvbnN0IGJhY2tncm91bmRDaXJjbGUgPSBub2RlV3JhcHBlclxuICAgICAgICAgIC5pbnNlcnQoJ2NpcmNsZScsICc6Zmlyc3QtY2hpbGQnKVxuICAgICAgICAgIC5hdHRyKCdjbGFzcycsICdoaWdobGlnaHQtYmFja2dyb3VuZCcpXG4gICAgICAgICAgLmF0dHIoJ2ZpbGwnLCAneWVsbG93JylcbiAgICAgICAgICAuYXR0cignb3BhY2l0eScsICcwLjMnKVxuICAgICAgICAgIC5hdHRyKCdjeCcsIGNlbnRlclgpXG4gICAgICAgICAgLmF0dHIoJ2N5JywgY2VudGVyWSk7XG5cbiAgICAgICAgLy8gQW5pbWF0ZSB0aGUgYmFja2dyb3VuZCBjaXJjbGVcbiAgICAgICAgYmFja2dyb3VuZENpcmNsZVxuICAgICAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgICAgICAuYXR0cigncicsIHJhZGl1cylcbiAgICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAgICAgLmF0dHIoJ3InLCByYWRpdXMgLyA0KVxuICAgICAgICAgIC5hdHRyKCdvcGFjaXR5JywgJzAuNScpXG4gICAgICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgICAgIC5hdHRyKCdyJywgcmFkaXVzKVxuICAgICAgICAgIC5hdHRyKCdvcGFjaXR5JywgJzAuMycpO1xuXG4gICAgICAgIC8vIFpvb20gdG8gdGhlIG1hdGNoaW5nIG5vZGVcbiAgICAgICAgY29uc3Qgem9vbVRyYW5zZm9ybSA9IGQzLnpvb21UcmFuc2Zvcm0oc3ZnRWxlbWVudCk7XG4gICAgICAgIGNvbnN0IHsgayB9ID0gem9vbVRyYW5zZm9ybTtcbiAgICAgICAgY29uc3QgeyBmeCwgZnkgfSA9IG1hdGNoaW5nTm9kZTtcbiAgICAgICAgaWYgKGZ4ID09PSBudWxsIHx8IGZ5ID09PSBudWxsKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IG5ld1pvb21UcmFuc2Zvcm0gPSBkMy56b29tSWRlbnRpdHlcbiAgICAgICAgICAudHJhbnNsYXRlKC1meCAqIGsgKyBwYXJlbnRXaWR0aCAvIDIsIC1meSAqIGsgKyBwYXJlbnRIZWlnaHQgLyAyKVxuICAgICAgICAgIC5zY2FsZShrKTtcbiAgICAgICAgc3ZnXG4gICAgICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgICAgIC5kdXJhdGlvbig3NTApXG4gICAgICAgICAgLmNhbGwoem9vbS50cmFuc2Zvcm0sIG5ld1pvb21UcmFuc2Zvcm0pO1xuXG4gICAgICAgIC8vIERpc2FibGUvRW5hYmxlIG5hdmlnYXRpb24gYnV0dG9uc1xuICAgICAgICBpZiAocHJldkJ1dHRvbikge1xuICAgICAgICAgIHByZXZCdXR0b24uZGlzYWJsZWQgPSBjdXJyZW50TWF0Y2hJbmRleCA9PT0gMDtcbiAgICAgICAgfVxuICAgICAgICBpZiAobmV4dEJ1dHRvbikge1xuICAgICAgICAgIG5leHRCdXR0b24uZGlzYWJsZWQgPSBjdXJyZW50TWF0Y2hJbmRleCA9PT0gbWF0Y2hpbmdOb2Rlcy5sZW5ndGggLSAxO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBwZXJmb3JtU2VhcmNoID0gKCkgPT4ge1xuICAgICAgICAvLyBSZW1vdmUgYW55IHByZXZpb3VzbHkgYWRkZWQgYmFja2dyb3VuZCBjaXJjbGVcbiAgICAgICAgZDMuc2VsZWN0QWxsKCdjaXJjbGUuaGlnaGxpZ2h0LWJhY2tncm91bmQnKS5yZW1vdmUoKTtcblxuICAgICAgICBjb25zdCBzZWFyY2hUZXJtID0gc2VhcmNoSW5wdXQudmFsdWUudG9Mb3dlckNhc2UoKS50cmltKCk7XG5cbiAgICAgICAgaWYgKHNlYXJjaFRlcm0ubGVuZ3RoID49IDMpIHtcbiAgICAgICAgICAvLyBQZXJmb3JtIHRoZSBzZWFyY2hcbiAgICAgICAgICBtYXRjaGluZ05vZGVzID0gdGhpcy5ub2Rlcy5maWx0ZXIoKG5vZGUpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGxhYmVsID0gbm9kZS5sYWJlbC5tYXAoKGl0ZW0pID0+IGl0ZW0udG9Mb3dlckNhc2UoKSk7XG5cbiAgICAgICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICAgIGxhYmVsLnNvbWUoKGxhYmVsSXRlbSkgPT4gbGFiZWxJdGVtLmluY2x1ZGVzKHNlYXJjaFRlcm0pKSB8fFxuICAgICAgICAgICAgICBub2RlLmxhYmVsLnNvbWUoKG9iaikgPT5cbiAgICAgICAgICAgICAgICBPYmplY3QudmFsdWVzKG9iaikuc29tZSgodmFsdWUpID0+XG4gICAgICAgICAgICAgICAgICBTdHJpbmcodmFsdWUpLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMoc2VhcmNoVGVybSlcbiAgICAgICAgICAgICAgICApXG4gICAgICAgICAgICAgIClcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfSk7XG5cbiAgICAgICAgICBpZiAobWF0Y2hpbmdOb2Rlcy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgICBjdXJyZW50TWF0Y2hJbmRleCA9IDA7XG4gICAgICAgICAgICBzaG93Q3VycmVudE1hdGNoKCk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGN1cnJlbnRNYXRjaEluZGV4ID0gLTE7XG4gICAgICAgICAgICBzaG93Tm9NYXRjaGVzKCk7XG4gICAgICAgICAgfVxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIC8vIENsZWFyIHNlYXJjaFxuICAgICAgICAgIG1hdGNoaW5nTm9kZXMgPSBbXTtcbiAgICAgICAgICBjdXJyZW50TWF0Y2hJbmRleCA9IC0xO1xuICAgICAgICAgIHNob3dOb01hdGNoZXMoKTtcbiAgICAgICAgfVxuXG4gICAgICAgIHVwZGF0ZUNsZWFyQnV0dG9uKCk7XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBzaG93Tm9NYXRjaGVzID0gKCkgPT4ge1xuICAgICAgICAvLyBSZXNldCB6b29tIGxldmVsXG4gICAgICAgIGNvbnN0IG5ld1pvb21UcmFuc2Zvcm0gPSBkMy56b29tSWRlbnRpdHkudHJhbnNsYXRlKDAsIDApLnNjYWxlKDEpO1xuICAgICAgICBzdmdcbiAgICAgICAgICAudHJhbnNpdGlvbigpXG4gICAgICAgICAgLmR1cmF0aW9uKDc1MClcbiAgICAgICAgICAuY2FsbCh6b29tLnRyYW5zZm9ybSwgbmV3Wm9vbVRyYW5zZm9ybSk7XG4gICAgICAgIHVwZGF0ZVpvb21MZXZlbCgpO1xuICAgICAgICAvLyBEaXNhYmxlIG5hdmlnYXRpb24gYnV0dG9uc1xuICAgICAgICBpZiAocHJldkJ1dHRvbikge1xuICAgICAgICAgIHByZXZCdXR0b24uZGlzYWJsZWQgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIGlmIChuZXh0QnV0dG9uKSB7XG4gICAgICAgICAgbmV4dEJ1dHRvbi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBTaG93IFwibm8gbWF0Y2hlcyBmb3VuZFwiIHRleHQgd2l0aCBmYWRlLWluIHRyYW5zaXRpb25cbiAgICAgICAgY29uc3Qgbm9NYXRjaGVzVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdub01hdGNoZXNUZXh0Jyk7XG4gICAgICAgIGlmIChub01hdGNoZXNUZXh0ICYmIHNlYXJjaElucHV0LnZhbHVlICE9PSAnJykge1xuICAgICAgICAgIG5vTWF0Y2hlc1RleHQuY2xhc3NMaXN0LmFkZCgnc2hvdycpO1xuICAgICAgICAgIC8vIEZhZGUgYXdheSBhZnRlciBhIGZldyBzZWNvbmRzXG4gICAgICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgICAgICAvLyBIaWRlIFwibm8gbWF0Y2hlcyBmb3VuZFwiIHRleHQgd2l0aCBmYWRlLW91dCB0cmFuc2l0aW9uXG4gICAgICAgICAgICBub01hdGNoZXNUZXh0LmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3cnKTtcbiAgICAgICAgICB9LCAzMDAwKTtcbiAgICAgICAgfVxuICAgICAgfTtcblxuICAgICAgY29uc3QgbmF2aWdhdGVOZXh0ID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudE1hdGNoSW5kZXggPCBtYXRjaGluZ05vZGVzLmxlbmd0aCAtIDEpIHtcbiAgICAgICAgICBjdXJyZW50TWF0Y2hJbmRleCsrO1xuICAgICAgICAgIHNob3dDdXJyZW50TWF0Y2goKTtcbiAgICAgICAgfVxuICAgICAgfTtcblxuICAgICAgY29uc3QgbmF2aWdhdGVQcmV2aW91cyA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRNYXRjaEluZGV4ID4gMCkge1xuICAgICAgICAgIGN1cnJlbnRNYXRjaEluZGV4LS07XG4gICAgICAgICAgc2hvd0N1cnJlbnRNYXRjaCgpO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICBjb25zdCBjbGVhclNlYXJjaElucHV0ID0gKCkgPT4ge1xuICAgICAgICBzZWFyY2hJbnB1dC52YWx1ZSA9ICcnO1xuICAgICAgICBzZWFyY2hJbnB1dC5mb2N1cygpO1xuICAgICAgICB1cGRhdGVDbGVhckJ1dHRvbigpO1xuICAgICAgICBtYXRjaGluZ05vZGVzID0gW107XG4gICAgICAgIGN1cnJlbnRNYXRjaEluZGV4ID0gLTE7XG4gICAgICAgIC8vIFJlbW92ZSBhbnkgcHJldmlvdXNseSBhZGRlZCBiYWNrZ3JvdW5kIGNpcmNsZVxuICAgICAgICBkMy5zZWxlY3RBbGwoJ2NpcmNsZS5oaWdobGlnaHQtYmFja2dyb3VuZCcpLnJlbW92ZSgpO1xuXG4gICAgICAgIC8vIERpc2FibGUgdGhlIG5leHRCdXR0b24gJiBwcmV2QnV0dG9uXG4gICAgICAgIGNvbnN0IG5leHRCdXR0b24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChcbiAgICAgICAgICAnbmV4dEJ1dHRvbidcbiAgICAgICAgKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICAgICAgbmV4dEJ1dHRvbi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICAgIGNvbnN0IHByZXZCdXR0b24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChcbiAgICAgICAgICAncHJldkJ1dHRvbidcbiAgICAgICAgKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICAgICAgcHJldkJ1dHRvbi5kaXNhYmxlZCA9IHRydWU7XG4gICAgICB9O1xuXG4gICAgICBjb25zdCB1cGRhdGVDbGVhckJ1dHRvbiA9ICgpID0+IHtcbiAgICAgICAgY2xlYXJCdXR0b24uZGlzYWJsZWQgPSBzZWFyY2hJbnB1dC52YWx1ZS50cmltKCkubGVuZ3RoID09PSAwO1xuICAgICAgfTtcblxuICAgICAgLy8gV2UgcmVzZXQgdGhlIHNlYXJjaCB3aGVuIHdlIHJlc2V0IHRoZSBkYXRhXG4gICAgICBpZiAodGhpcy5yZXNldFNlYXJjaCkge1xuICAgICAgICBjbGVhclNlYXJjaElucHV0KCk7XG4gICAgICAgIHRoaXMucmVzZXRTZWFyY2ggPSBmYWxzZTtcbiAgICAgIH1cblxuICAgICAgc2VhcmNoSW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCB1cGRhdGVDbGVhckJ1dHRvbik7XG4gICAgICBzZWFyY2hCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBwZXJmb3JtU2VhcmNoKTtcbiAgICAgIGNsZWFyQnV0dG9uLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgY2xlYXJTZWFyY2hJbnB1dCk7XG4gICAgICBzZWFyY2hJbnB1dC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgaGFuZGxlU2VhcmNoKTtcbiAgICAgIG5leHRCdXR0b24uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBuYXZpZ2F0ZU5leHQpO1xuICAgICAgcHJldkJ1dHRvbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG5hdmlnYXRlUHJldmlvdXMpO1xuICAgIH1cbiAgICAvLyBGb3IgYXJyb3dzXG4gICAgdGhpcy5pbml0RGVmaW5pdGlvbnMoc3ZnKTtcblxuICAgIGNvbnN0IHsgc2ltdWxhdGlvbiwgbGlua0ZvcmNlIH0gPSB0aGlzLmZvcmNlU2ltdWxhdGlvbihfZDMsIHtcbiAgICAgIHdpZHRoOiArc3ZnLmF0dHIoJ3dpZHRoJyksXG4gICAgICBoZWlnaHQ6ICtzdmcuYXR0cignaGVpZ2h0JyksXG4gICAgfSk7XG5cbiAgICAvLyBCcnVzaCBTdGFydFxuICAgIGNvbnN0IGdCcnVzaEhvbGRlciA9IHN2Zy5hcHBlbmQ8U1ZHR0VsZW1lbnQ+KCdnJyk7XG5cbiAgICBjb25zdCBicnVzaCA9IGQzXG4gICAgICAuYnJ1c2g8dW5rbm93bj4oKVxuICAgICAgLm9uKCdzdGFydCcsICgpID0+IHtcbiAgICAgICAgdGhpcy5icnVzaGluZyA9IHRydWU7XG5cbiAgICAgICAgbm9kZUVudGVyLmVhY2goKGQpID0+IHtcbiAgICAgICAgICBkLnByZXZpb3VzbHlTZWxlY3RlZCA9IEJvb2xlYW4odGhpcy5zaGlmdEtleSAmJiBkLnNlbGVjdGVkKTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMClcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpO1xuXG4gICAgICAgIC8vIEFwcGx5IHN0eWxpbmcgZm9yIHRoZSByZWN0LnNlbGVjdGlvblxuICAgICAgICBkMy5zZWxlY3RBbGwoJ3JlY3Quc2VsZWN0aW9uJylcbiAgICAgICAgICAuc3R5bGUoJ3N0cm9rZScsICdub25lJylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnc3RlZWxibHVlJylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwtb3BhY2l0eScsIDAuNCk7XG4gICAgICB9KVxuICAgICAgLm9uKCdicnVzaCcsICgpID0+IHtcbiAgICAgICAgY29uc3Qgc2VsZWN0aW9uID0gZDMuZXZlbnQuc2VsZWN0aW9uIGFzIFtbbnVtYmVyLCBudW1iZXJdLCBbbnVtYmVyLCBudW1iZXJdXSB8IG51bGw7XG4gICAgICAgIHRoaXMuZXh0ZW50ID0gc2VsZWN0aW9uO1xuICAgICAgICBpZiAoIWQzLmV2ZW50LnNvdXJjZUV2ZW50IHx8ICFzZWxlY3Rpb24gfHwgIXRoaXMuYnJ1c2hNb2RlKSByZXR1cm47XG4gICAgICAgIGlmICghY3VycmVudFpvb20pIHJldHVybjtcblxuICAgICAgICBub2RlRW50ZXJcbiAgICAgICAgICAuY2xhc3NlZCgnc2VsZWN0ZWQnLCAoZCkgPT4ge1xuICAgICAgICAgICAgaWYgKGQueCA9PT0gdW5kZWZpbmVkIHx8IGQueSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGNvbnN0IGlzSW5TZWxlY3Rpb24gPVxuICAgICAgICAgICAgICBzZWxlY3Rpb25bMF1bMF0gPD0gZC54ICogY3VycmVudFpvb20uayArIGN1cnJlbnRab29tLnggJiZcbiAgICAgICAgICAgICAgZC54ICogY3VycmVudFpvb20uayArIGN1cnJlbnRab29tLnggPCBzZWxlY3Rpb25bMV1bMF0gJiZcbiAgICAgICAgICAgICAgc2VsZWN0aW9uWzBdWzFdIDw9IGQueSAqIGN1cnJlbnRab29tLmsgKyBjdXJyZW50Wm9vbS55ICYmXG4gICAgICAgICAgICAgIGQueSAqIGN1cnJlbnRab29tLmsgKyBjdXJyZW50Wm9vbS55IDwgc2VsZWN0aW9uWzFdWzFdO1xuICAgICAgICAgICAgcmV0dXJuIChkLnNlbGVjdGVkID0gQm9vbGVhbihkLnByZXZpb3VzbHlTZWxlY3RlZCkgIT09IGlzSW5TZWxlY3Rpb24pO1xuICAgICAgICAgIH0pXG4gICAgICAgICAgLnNlbGVjdCgnLm5vZGVUZXh0JylcbiAgICAgICAgICAuY2xhc3NlZCgnc2VsZWN0ZWQnLCAoZCkgPT4gQm9vbGVhbihkLnNlbGVjdGVkKSlcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAoZCkgPT4gKGQuc2VsZWN0ZWQgPyAnYmx1ZScgOiAnIzk5OScpKVxuICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCAoZCkgPT4gKGQuc2VsZWN0ZWQgPyA3MDAgOiA0MDApKTtcblxuICAgICAgICB0aGlzLmV4dGVudCA9IGQzLmV2ZW50LnNlbGVjdGlvbjtcbiAgICAgIH0pXG4gICAgICAub24oJ2VuZCcsICgpID0+IHtcbiAgICAgICAgaWYgKCFkMy5ldmVudC5zb3VyY2VFdmVudCB8fCAhdGhpcy5leHRlbnQgfHwgIXRoaXMuZ0JydXNoKSByZXR1cm47XG5cbiAgICAgICAgdGhpcy5nQnJ1c2guY2FsbChicnVzaC5tb3ZlLCBudWxsKTtcbiAgICAgICAgaWYgKCF0aGlzLmJydXNoTW9kZSkge1xuICAgICAgICAgIC8vIHRoZSBzaGlmdCBrZXkgaGFzIGJlZW4gcmVsZWFzZSBiZWZvcmUgd2UgZW5kZWQgb3VyIGJydXNoaW5nXG4gICAgICAgICAgdGhpcy5nQnJ1c2gucmVtb3ZlKCk7XG4gICAgICAgICAgdGhpcy5nQnJ1c2ggPSBudWxsO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuYnJ1c2hpbmcgPSBmYWxzZTtcblxuICAgICAgICBub2RlRW50ZXJcbiAgICAgICAgICAuc2VsZWN0PFNWR1RleHRFbGVtZW50PignLm5vZGVUZXh0JylcbiAgICAgICAgICAuZmlsdGVyKGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICAgIHJldHVybiAhdGhpcy5wYXJlbnRFbGVtZW50Py5jbGFzc0xpc3QuY29udGFpbnMoJ3NlbGVjdGVkJyk7XG4gICAgICAgICAgfSlcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG5cbiAgICAgICAgY29uc3QgdG90YWxTaXplID0gbm9kZUVudGVyLnNpemUoKTtcbiAgICAgICAgY29uc3Qgbm9uU2VsZWN0ZWROb2RlcyA9IGQzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyOm5vdCguc2VsZWN0ZWQpJyk7XG4gICAgICAgIGNvbnN0IGNvdW50ID0gbm9uU2VsZWN0ZWROb2Rlcy5zaXplKCk7XG4gICAgICAgIGNvbnN0IG5vdFNlbGVjdGVkU2l6ZSA9IHRvdGFsU2l6ZSAtIGNvdW50O1xuXG4gICAgICAgIGlmIChub3RTZWxlY3RlZFNpemUgPT09IHRvdGFsU2l6ZSkge1xuICAgICAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZFwiPjwvaT4nO1xuICAgICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcwLjY1JztcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgICAgICBzZWxlY3RBbGxOb2Rlcy5pbm5lckhUTUwgPSAnPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+JztcbiAgICAgICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gY291bnRzIG51bWJlciBvZiBzZWxlY3RlZCBjbGFzc2VzIHRvIG5vdCBleGNlZWQgMlxuICAgICAgICBjb25zdCBzZWxlY3RlZFNpemUgPSBub2RlRW50ZXIuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJy5zZWxlY3RlZCcpLnNpemUoKTtcbiAgICAgICAgaWYgKHNlbGVjdGVkU2l6ZSA8PSAyKSB7XG4gICAgICAgICAgLy8gZ2V0IGRhdGEgZnJvbSBub2RlXG4gICAgICAgICAgY29uc3QgbG9jYWxzZWxlY3RlZE5vZGVzQXJyYXkgPSBub2RlRW50ZXJcbiAgICAgICAgICAgIC5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJylcbiAgICAgICAgICAgIC5kYXRhKCk7XG4gICAgICAgICAgY29uc3QgZmlsdGVySWQgPSBsb2NhbHNlbGVjdGVkTm9kZXNBcnJheS5maWx0ZXIoKHgpID0+IHgpO1xuICAgICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoZmlsdGVySWQpO1xuICAgICAgICAgIHJldHVybiBmaWx0ZXJJZDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KFtdKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG5cbiAgICBjb25zdCBrZXl1cCA9ICgpID0+IHtcbiAgICAgIHRoaXMuc2hpZnRLZXkgPSBmYWxzZTtcbiAgICAgIHRoaXMuYnJ1c2hNb2RlID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5nQnJ1c2ggJiYgIXRoaXMuYnJ1c2hpbmcpIHtcbiAgICAgICAgLy8gb25seSByZW1vdmUgdGhlIGJydXNoIGlmIHdlJ3JlIG5vdCBhY3RpdmVseSBicnVzaGluZ1xuICAgICAgICAvLyBvdGhlcndpc2UgaXQnbGwgYmUgcmVtb3ZlZCB3aGVuIHRoZSBicnVzaGluZyBlbmRzXG4gICAgICAgIHRoaXMuZ0JydXNoLnJlbW92ZSgpO1xuICAgICAgICB0aGlzLmdCcnVzaCA9IG51bGw7XG4gICAgICB9XG4gICAgfTtcblxuICAgIGNvbnN0IGtleWRvd24gPSAoKSA9PiB7XG4gICAgICAvLyBBbGxvd3MgdXMgdG8gdHVybiBvZmYgZGVmYXVsdCBsaXN0ZW5lcnMgZm9yIGtleU1vZGlmaWVycyhzaGlmdClcbiAgICAgIGJydXNoLmZpbHRlcigoKSA9PiBkMy5ldmVudC5zaGlmdEtleSk7XG4gICAgICBicnVzaC5rZXlNb2RpZmllcnMoZmFsc2UpO1xuICAgICAgLy8gaG9sZGluZyBzaGlmdCBrZXlcbiAgICAgIGlmIChkMy5ldmVudC5rZXlDb2RlID09PSAxNikge1xuICAgICAgICB0aGlzLnNoaWZ0S2V5ID0gdHJ1ZTtcblxuICAgICAgICBpZiAoIXRoaXMuZ0JydXNoKSB7XG4gICAgICAgICAgdGhpcy5icnVzaE1vZGUgPSB0cnVlO1xuICAgICAgICAgIGNvbnN0IGJydXNoU2VsZWN0aW9uID0gZ0JydXNoSG9sZGVyLmFwcGVuZDxTVkdHRWxlbWVudD4oJ2cnKS5hdHRyKCdjbGFzcycsICdicnVzaCcpO1xuICAgICAgICAgIHRoaXMuZ0JydXNoID0gYnJ1c2hTZWxlY3Rpb247XG4gICAgICAgICAgYnJ1c2hTZWxlY3Rpb24uY2FsbChicnVzaCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9O1xuXG4gICAgZDMuc2VsZWN0KCdib2R5Jykub24oJ2tleWRvd24nLCBrZXlkb3duKS5vbigna2V5dXAnLCBrZXl1cCk7XG4gICAgLy8gQnJ1c2ggRW5kXG5cbiAgICBjb25zdCBmaWx0ZXJlZExpbmUgPSB0aGlzLmxpbmtzLmZpbHRlcihcbiAgICAgICh7IHNvdXJjZSwgdGFyZ2V0IH0sIGluZGV4LCBsaW5rc0FycmF5KSA9PiB7XG4gICAgICAgIC8vIEZpbHRlciBvdXQgYW55IG9iamVjdHMgdGhhdCBoYXZlIG1hdGNoaW5nIHNvdXJjZSBhbmQgdGFyZ2V0IHByb3BlcnR5IHZhbHVlc1xuICAgICAgICAvLyBUbyBkaXNwbGF5IG9ubHkgb25lIGxpbmUgKHBhcmVudExpbmVTdHlsZSkgLSByZW1vdmVzIGh0bWwgYmxvYXQgYW5kIGEgZGFya2VuZWQgbGluZVxuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgIGluZGV4ID09PVxuICAgICAgICAgIGxpbmtzQXJyYXkuZmluZEluZGV4KFxuICAgICAgICAgICAgKG9iaikgPT4gb2JqLnNvdXJjZSA9PT0gc291cmNlICYmIG9iai50YXJnZXQgPT09IHRhcmdldFxuICAgICAgICAgIClcbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICApO1xuXG4gICAgY29uc3QgbGluayA9IHpvb21Db250YWluZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHTGluZUVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPignbGluZScpXG4gICAgICAuZGF0YShmaWx0ZXJlZExpbmUsIGVkZ2VLZXkpO1xuXG4gICAgY29uc3QgbGlua0VudGVyID0gbGlua1xuICAgICAgLmpvaW48U1ZHTGluZUVsZW1lbnQ+KCdsaW5lJylcbiAgICAgIC5zdHlsZSgnc3Ryb2tlJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgaWYgKGQucGFyZW50TGluZVN0eWxlID09PSAnU29saWQnKSB7XG4gICAgICAgICAgcmV0dXJuICcjNzc3JztcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICByZXR1cm4gJyNiNGI0YjQnO1xuICAgICAgICB9XG4gICAgICB9KVxuICAgICAgLnN0eWxlKCdzdHJva2Utb3BhY2l0eScsICcuNicpXG4gICAgICAuc3R5bGUoJ3N0cm9rZS1kYXNoYXJyYXknLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoZC5wYXJlbnRMaW5lU3R5bGUgPT09ICdEb3R0ZWQnKSB7XG4gICAgICAgICAgcmV0dXJuICc4LDUnO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSlcbiAgICAgIC5zdHlsZSgnc3Ryb2tlLXdpZHRoJywgJzJweCcpXG4gICAgICAuYXR0cignY2xhc3MnLCAnbGluaycpXG4gICAgICAuYXR0cignaWQnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBjb25zdCBzdWZmaXggPSAnX2xpbmUnO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBkLnNvdXJjZSA/IGQuc291cmNlIDogJyc7XG4gICAgICAgIGNvbnN0IHRhcmdldCA9IGQudGFyZ2V0ID8gZC50YXJnZXQgOiAnJztcbiAgICAgICAgcmV0dXJuIGAke3NvdXJjZX1fJHt0YXJnZXR9JHtzdWZmaXh9YDtcbiAgICAgIH0pXG4gICAgICAuYXR0cignbWFya2VyLWVuZCcsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmIChkLnBhcmVudFNvdXJjZUFycm93ID09PSB0cnVlKSB7XG4gICAgICAgICAgcmV0dXJuICd1cmwoI2Fycm93aGVhZFNvdXJjZSknO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSlcbiAgICAgIC5hdHRyKCdtYXJrZXItc3RhcnQnLCBmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoZC5wYXJlbnRUYXJnZXRBcnJvdyA9PT0gdHJ1ZSkge1xuICAgICAgICAgIHJldHVybiAndXJsKCNhcnJvd2hlYWRUYXJnZXQpJztcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0pO1xuXG4gICAgbGlua1xuICAgICAgLnNlbGVjdEFsbDxTVkdUaXRsZUVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPigndGl0bGUnKVxuICAgICAgLmRhdGEoKGQpID0+IFtkXSlcbiAgICAgIC5qb2luKCd0aXRsZScpXG4gICAgICAudGV4dCgoZCkgPT4gQXJyYXkuaXNBcnJheShkLmxhYmVsKSA/IGQubGFiZWwuam9pbignLCAnKSA6IGQubGFiZWwgPz8gJycpO1xuXG4gICAgY29uc3QgZWRnZXBhdGhzID0gem9vbUNvbnRhaW5lclxuICAgICAgLnNlbGVjdEFsbDxTVkdQYXRoRWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCdwYXRoLmVkZ2VwYXRoJylcbiAgICAgIC5kYXRhKHRoaXMubGlua3MuZmlsdGVyKCh7IGxhYmVsSW5kZXggfSkgPT4gbGFiZWxJbmRleCAhPT0gdW5kZWZpbmVkKSwgbGlua0tleSk7XG5cbiAgICBjb25zdCBlZGdlcGF0aHNFbnRlciA9IGVkZ2VwYXRoc1xuICAgICAgLmpvaW48U1ZHUGF0aEVsZW1lbnQ+KCdzdmc6cGF0aCcpXG4gICAgICAuYXR0cignY2xhc3MnLCAnZWRnZXBhdGgnKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDApXG4gICAgICAuYXR0cignc3Ryb2tlLW9wYWNpdHknLCAwKVxuICAgICAgLmF0dHIoJ2lkJywgKGQpID0+IGBlZGdlcGF0aF8ke2xpbmtLZXkoZCl9YCk7XG5cbiAgICBjb25zdCBlZGdlbGFiZWxzID0gem9vbUNvbnRhaW5lclxuICAgICAgLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCd0ZXh0LmVkZ2VsYWJlbCcpXG4gICAgICAuZGF0YSh0aGlzLmxpbmtzLmZpbHRlcigoeyBsYWJlbEluZGV4IH0pID0+IGxhYmVsSW5kZXggIT09IHVuZGVmaW5lZCksIGxpbmtLZXkpO1xuXG4gICAgY29uc3QgZWRnZWxhYmVsc0VudGVyID0gZWRnZWxhYmVsc1xuICAgICAgLmVudGVyKClcbiAgICAgIC5hcHBlbmQ8U1ZHVGV4dEVsZW1lbnQ+KCd0ZXh0JylcbiAgICAgIC5hdHRyKCdjbGFzcycsICdlZGdlbGFiZWwnKTtcbiAgICBjb25zdCBlZGdlbGFiZWxzTWVyZ2VkID0gZWRnZWxhYmVsc0VudGVyLm1lcmdlKGVkZ2VsYWJlbHMpXG4gICAgICAuYXR0cignY2xhc3MnLCAnZWRnZWxhYmVsJylcbiAgICAgIC5hdHRyKCdpZCcsIChkKSA9PiBgJHtsaW5rS2V5KGQpfV90ZXh0YClcbiAgICAgIC5zdHlsZSgndGV4dC1hbmNob3InLCAnbWlkZGxlJylcbiAgICAgIC5hdHRyKCdmb250LXNpemUnLCAxNClcbiAgICAgIC5hdHRyKCdkeScsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIHJldHVybiBkLmR5ID8/IDA7XG4gICAgICB9KTtcblxuICAgIHN2Zy5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPignLmVkZ2VsYWJlbCcpLm9uKCdkYmxjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IGRibENsaWNrID0gZDMuc2VsZWN0PFNWR1RleHRFbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQgYXMgU1ZHVGV4dEVsZW1lbnQpLmRhdGEoKTtcbiAgICAgIHRoaXMuZGJsQ2xpY2tMaW5rUGF5bG9hZC5uZXh0KGRibENsaWNrKTtcbiAgICB9KTtcblxuICAgIGNvbnN0IHRleHRQYXRocyA9IGVkZ2VsYWJlbHNNZXJnZWRcbiAgICAgIC5zZWxlY3RBbGw8U1ZHVGV4dFBhdGhFbGVtZW50LCBWaXN1YWxpc2VyTGluaz4oJ3RleHRQYXRoJylcbiAgICAgIC5kYXRhKChkKSA9PiBbZF0pXG4gICAgICAuam9pbjxTVkdUZXh0UGF0aEVsZW1lbnQ+KCd0ZXh0UGF0aCcpXG4gICAgICAuYXR0cigneGxpbms6aHJlZicsIChkKSA9PiBgI2VkZ2VwYXRoXyR7bGlua0tleShkKX1gKVxuICAgICAgLnN0eWxlKCdjdXJzb3InLCAncG9pbnRlcicpXG4gICAgICAuYXR0cignZG9taW5hbnQtYmFzZWxpbmUnLCAnYm90dG9tJylcbiAgICAgIC5hdHRyKCdzdGFydE9mZnNldCcsICc1MCUnKVxuICAgICAgLnRleHQoKGQpID0+IEFycmF5LmlzQXJyYXkoZC5sYWJlbCkgPyBkLmxhYmVsLmpvaW4oJywgJykgOiBkLmxhYmVsID8/ICcnKTtcblxuICAgIHRleHRQYXRoc1xuICAgICAgLnNlbGVjdEFsbDxTVkdUU3BhbkVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPigndHNwYW4uZmEnKVxuICAgICAgLmRhdGEoKGQpID0+IGQubGlua0ljb24gPyBbZF0gOiBbXSlcbiAgICAgIC5qb2luPFNWR1RTcGFuRWxlbWVudD4oJ3RzcGFuJylcbiAgICAgIC5zdHlsZSgnZmlsbCcsIChkKSA9PiBkLmxpbmtJY29uQ29sb3IgfHwgREVGQVVMVF9MSU5LX0lDT05fQ09MT1IpXG4gICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgJzcwMCcpXG4gICAgICAuYXR0cignY2xhc3MnLCAnZmEnKVxuICAgICAgLnRleHQoKGQpID0+IGAgJHt0eXBlb2YgZC5saW5rSWNvbiA9PT0gJ3N0cmluZycgPyBkLmxpbmtJY29uIDogJ1xcdWYwYzEnfWApO1xuXG4gICAgLy8gb24gbm9ybWFsIGxhYmVsIGxpbmsgY2xpY2sgLSBoaWdobGlnaHQgbGFiZWxzXG4gICAgc3ZnLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgVmlzdWFsaXNlckxpbms+KCcuZWRnZWxhYmVsJykub24oJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgX2QzLmV2ZW50LnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgbm9kZUVudGVyLmVhY2goZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgZC5zZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgICBkLnByZXZpb3VzbHlTZWxlY3RlZCA9IGZhbHNlO1xuICAgICAgfSk7XG4gICAgICBub2RlLmNsYXNzZWQoJ3NlbGVjdGVkJywgZmFsc2UpO1xuICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgIHNlbGVjdEFsbE5vZGVzLmlubmVySFRNTCA9ICc8aSBjbGFzcz1cImJpIGJpLWdyaWQtZmlsbFwiPjwvaT4nO1xuICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgfVxuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgICBfZDMuc2VsZWN0KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0KS5zdHlsZSgnZmlsbCcsICdibHVlJykuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNzAwKTtcbiAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoW10pO1xuICAgIH0pO1xuXG4gICAgLy8gb24gcmlnaHQgbGFiZWwgbGluayBjbGljayAtIGhpZ2h0bGlnaHQgbGFiZWxzIGFuZCBwYWNrYWdlIGRhdGEgZm9yIGNvbnRleHQgbWVudVxuICAgIHN2Zy5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPignLmVkZ2VsYWJlbCcpLm9uKCdjb250ZXh0bWVudScsICgpID0+IHtcbiAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoW10pO1xuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5ub2RlVGV4dCcpXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApXG4gICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgICBfZDMuc2VsZWN0KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0KS5zdHlsZSgnZmlsbCcsICdibHVlJykuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNzAwKTtcbiAgICAgIGNvbnN0IGxvY2FsU2VsZWN0ZWRMaW5rQXJyYXkgPSBkMy5zZWxlY3Q8U1ZHVGV4dEVsZW1lbnQsIFZpc3VhbGlzZXJMaW5rPihfZDMuZXZlbnQuY3VycmVudFRhcmdldCBhcyBTVkdUZXh0RWxlbWVudCkuZGF0YSgpO1xuICAgICAgdGhpcy5zZWxlY3RlZExpbmtBcnJheS5uZXh0KGxvY2FsU2VsZWN0ZWRMaW5rQXJyYXkpO1xuICAgIH0pO1xuXG4gICAgY29uc3Qgbm9kZSA9IHpvb21Db250YWluZXIuc2VsZWN0QWxsPFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJ2cubm9kZS13cmFwcGVyJykuZGF0YSh0aGlzLm5vZGVzLCBmdW5jdGlvbiAoZCkge1xuICAgICAgcmV0dXJuIGQuaWQ7XG4gICAgfSk7XG5cbiAgICB6b29tQ29udGFpbmVyLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCdnLm5vZGUtd3JhcHBlcicpLmRhdGEodGhpcy5ub2RlcykuZXhpdCgpLnJlbW92ZSgpO1xuXG4gICAgY29uc3Qgbm9kZUVudGVyID0gbm9kZVxuICAgICAgLmpvaW48U1ZHR0VsZW1lbnQ+KCdnJylcbiAgICAgIC5jYWxsKFxuICAgICAgICBfZDNcbiAgICAgICAgICAuZHJhZzxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KClcbiAgICAgICAgICAub24oJ3N0YXJ0JywgZnVuY3Rpb24gZHJhZ3N0YXJ0ZWQoZCkge1xuICAgICAgICAgICAgLy8gRW5hYmxlIHRoZSBzYXZlICYgcmVzZXQgYnRuXG4gICAgICAgICAgICBpZiAocmVzZXRCdG4gJiYgc2F2ZUJ0bikge1xuICAgICAgICAgICAgICByZXNldEJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgICAgICAgICAgIHNhdmVCdG4ucmVtb3ZlQXR0cmlidXRlKCdkaXNhYmxlZCcpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKCFfZDMuZXZlbnQuYWN0aXZlKSBzaW11bGF0aW9uLmFscGhhVGFyZ2V0KDAuOSkucmVzdGFydCgpO1xuXG4gICAgICAgICAgICBpZiAoIWQuc2VsZWN0ZWQgJiYgIWlzU2hpZnRLZXlQcmVzc2VkKCkpIHtcbiAgICAgICAgICAgICAgLy8gaWYgdGhpcyBub2RlIGlzbid0IHNlbGVjdGVkLCB0aGVuIHdlIGhhdmUgdG8gdW5zZWxlY3QgZXZlcnkgb3RoZXIgbm9kZVxuICAgICAgICAgICAgICBub2RlRW50ZXIuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmdW5jdGlvbiAocCkge1xuICAgICAgICAgICAgICAgIHJldHVybiAocC5zZWxlY3RlZCA9IHAucHJldmlvdXNseVNlbGVjdGVkID0gZmFsc2UpO1xuICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgLy8gcmVtb3ZlIHRoZSBzZWxlY3RlZCBzdHlsaW5nIG9uIG90aGVyIG5vZGVzIGFuZCBsYWJlbHMgd2hlbiB3ZSBkcmFnIGEgbm9uLXNlbGVjdGVkIG5vZGVcbiAgICAgICAgICAgICAgX2QzXG4gICAgICAgICAgICAgICAgLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpXG4gICAgICAgICAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgICAgICAgICBfZDNcbiAgICAgICAgICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAgICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApXG4gICAgICAgICAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgX2QzLnNlbGVjdCh0aGlzKS5jbGFzc2VkKCdzZWxlY3RlZCcsIGZ1bmN0aW9uICgpIHtcbiAgICAgICAgICAgICAgZC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBkLnNlbGVjdGVkO1xuICAgICAgICAgICAgICByZXR1cm4gKGQuc2VsZWN0ZWQgPSB0cnVlKTtcbiAgICAgICAgICAgIH0pO1xuXG4gICAgICAgICAgICBub2RlRW50ZXJcbiAgICAgICAgICAgICAgLmZpbHRlcihmdW5jdGlvbiAoZCkge1xuICAgICAgICAgICAgICAgIHJldHVybiBCb29sZWFuKGQuc2VsZWN0ZWQpO1xuICAgICAgICAgICAgICB9KVxuICAgICAgICAgICAgICAuZWFjaChmdW5jdGlvbiAoZCkge1xuICAgICAgICAgICAgICAgIGQuZnggPSBkLnggPz8gbnVsbDtcbiAgICAgICAgICAgICAgICBkLmZ5ID0gZC55ID8/IG51bGw7XG4gICAgICAgICAgICAgIH0pO1xuICAgICAgICAgIH0pXG4gICAgICAgICAgLm9uKCdkcmFnJywgZnVuY3Rpb24gZHJhZ2dlZCgpIHtcbiAgICAgICAgICAgIG5vZGVFbnRlclxuICAgICAgICAgICAgICAuZmlsdGVyKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIEJvb2xlYW4oZC5zZWxlY3RlZCk7XG4gICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgIC5lYWNoKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgICAgICAgICAgZC5meCA9IChkLmZ4ID8/IGQueCA/PyAwKSArIF9kMy5ldmVudC5keDtcbiAgICAgICAgICAgICAgICBkLmZ5ID0gKGQuZnkgPz8gZC55ID8/IDApICsgX2QzLmV2ZW50LmR5O1xuICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICB9KVxuICAgICAgICAgIC5vbignZW5kJywgKGQpID0+IHtcbiAgICAgICAgICAgIGlmICghX2QzLmV2ZW50LmFjdGl2ZSkge1xuICAgICAgICAgICAgICBzaW11bGF0aW9uLmFscGhhVGFyZ2V0KDAuMykucmVzdGFydCgpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgZC5meCA9IGQueCA/PyBudWxsO1xuICAgICAgICAgICAgZC5meSA9IGQueSA/PyBudWxsO1xuICAgICAgICAgICAgLy8gU3Vic2NyaWJlcyB0byB1cGRhdGVkIGdyYXBoIHBvc2l0aW9ucyBmb3Igc2F2ZVxuICAgICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhLm5leHQoZGF0YSk7XG4gICAgICAgICAgfSlcbiAgICAgIClcbiAgICAgIC5hdHRyKCdjbGFzcycsICdub2RlLXdyYXBwZXInKVxuICAgICAgLmF0dHIoJ2lkJywgZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgcmV0dXJuIGQuaWQ7XG4gICAgICB9KTtcblxuICAgIHN2Zy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLm9uKCdkYmxjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IGRibENsaWNrID0gZDMuc2VsZWN0PFNWR0dFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQgYXMgU1ZHR0VsZW1lbnQpLmRhdGEoKTtcbiAgICAgIHRoaXMuZGJsQ2xpY2tOb2RlUGF5bG9hZC5uZXh0KGRibENsaWNrKTtcbiAgICB9KTtcblxuICAgIC8vIG5vZGUgY2xpY2sgYW5kIGN0cmwgKyBjbGlja1xuICAgIHN2Zy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlcicpLm9uKCdjbGljaycsIChkKSA9PiB7XG4gICAgICAvLyBzbyB3ZSBkb24ndCBhY3RpdmF0ZSB0aGUgY2FudmFzIC5jbGljayBldmVudFxuICAgICAgX2QzLmV2ZW50LnN0b3BQcm9wYWdhdGlvbigpO1xuXG4gICAgICAvLyBzZXR0aW5nIHRoZSBzZWxlY3QgYXR0cmlidXRlIHRvIHRoZSBvYmplY3Qgb24gc2luZ2xlIHNlbGVjdCBzbyB3ZSBjYW4gZHJhZyB0aGVtXG4gICAgICBkLnNlbGVjdGVkID0gdHJ1ZTtcblxuICAgICAgaWYgKHNlbGVjdEFsbE5vZGVzKSB7XG4gICAgICAgIHNlbGVjdEFsbE5vZGVzLmlubmVySFRNTCA9ICc8aSBjbGFzcz1cImJpIGJpLWdyaWQtZmlsbFwiPjwvaT4nO1xuICAgICAgICBzZWxlY3RBbGxOb2Rlcy5zdHlsZS5vcGFjaXR5ID0gJzEnO1xuICAgICAgfVxuICAgICAgLy8gSWYgY3RybCBrZXkgaXMgaGVsZCBvbiBjbGlja1xuICAgICAgaWYgKF9kMy5ldmVudC5jdHJsS2V5KSB7XG4gICAgICAgIC8vIHRvZ2dsZSB0aGUgY2xhc3Mgb24gYW5kIG9mZiB3aGVuIGN0cmwgY2xpY2sgaXMgYWN0aXZlXG4gICAgICAgIGNvbnN0IGNsaWNrZWROb2RlID0gZDMuc2VsZWN0KF9kMy5ldmVudC5jdXJyZW50VGFyZ2V0KTtcbiAgICAgICAgY29uc3QgaXNTZWxlY3RlZCA9IGNsaWNrZWROb2RlLmNsYXNzZWQoJ3NlbGVjdGVkJyk7XG4gICAgICAgIGNsaWNrZWROb2RlLmNsYXNzZWQoJ3NlbGVjdGVkJywgIWlzU2VsZWN0ZWQpO1xuICAgICAgICBkLnNlbGVjdGVkID0gIWlzU2VsZWN0ZWQ7XG4gICAgICAgIGQucHJldmlvdXNseVNlbGVjdGVkID0gIWlzU2VsZWN0ZWQ7XG5cbiAgICAgICAgY29uc3QgdG90YWxTaXplID0gbm9kZUVudGVyLnNpemUoKTtcbiAgICAgICAgY29uc3Qgbm9uU2VsZWN0ZWROb2RlcyA9IGQzLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyOm5vdCguc2VsZWN0ZWQpJyk7XG4gICAgICAgIGNvbnN0IGNvdW50ID0gbm9uU2VsZWN0ZWROb2Rlcy5zaXplKCk7XG4gICAgICAgIGNvbnN0IG5vdFNlbGVjdGVkU2l6ZSA9IHRvdGFsU2l6ZSAtIGNvdW50O1xuXG4gICAgICAgIGlmIChub3RTZWxlY3RlZFNpemUgPT09IHRvdGFsU2l6ZSkge1xuICAgICAgICAgIGlmIChzZWxlY3RBbGxOb2Rlcykge1xuICAgICAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZFwiPjwvaT4nO1xuICAgICAgICAgICAgc2VsZWN0QWxsTm9kZXMuc3R5bGUub3BhY2l0eSA9ICcwLjY1JztcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgLy8gcmVtb3ZlIHRoZSBzaW5nbGUgY2xpY2sgc3R5bGluZyBvbiBvdGhlciBub2RlcyBhbmQgbGFiZWxzXG4gICAgICAgIF9kM1xuICAgICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5Jyk7XG4gICAgICAgIHN2Z1xuICAgICAgICAgIC5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJylcbiAgICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICdibHVlJylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNzAwKTtcbiAgICAgICAgLy8gY291bnRzIG51bWJlciBvZiBzZWxlY3RlZCBjbGFzc2VzIHRvIG5vdCBleGNlZWQgMlxuICAgICAgICBjb25zdCBzZWxlY3RlZFNpemUgPSBzdmcuc2VsZWN0QWxsKCcuc2VsZWN0ZWQnKS5zaXplKCk7XG5cbiAgICAgICAgaWYgKHNlbGVjdGVkU2l6ZSA8PSAyKSB7XG4gICAgICAgICAgLy8gQXMgd2UgYWxsb3cgZm9yIHNpbmdsZSBjbGljayB3aXRob3V0IGEgY3RybCtjbGljayB0byBzZWxlY3QgdHdvIG5vZGVzLCB3ZSBoYXZlIHRvIGFwcGx5IGQuc2VsZWN0ZWQgdG8gaXRcbiAgICAgICAgICBfZDNcbiAgICAgICAgICAgIC5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJylcbiAgICAgICAgICAgIC5hdHRyKCdzZWxlY3RlZCcsIHRydWUpXG4gICAgICAgICAgICAuZWFjaChmdW5jdGlvbiAoZCkge1xuICAgICAgICAgICAgICBpZiAoZCkge1xuICAgICAgICAgICAgICAgIGQuc2VsZWN0ZWQgPSB0cnVlO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAvLyBnZXQgZGF0YSBmcm9tIG5vZGVcbiAgICAgICAgICBjb25zdCBsb2NhbHNlbGVjdGVkTm9kZXNBcnJheSA9IF9kMy5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLnNlbGVjdGVkJykuZGF0YSgpO1xuICAgICAgICAgIGNvbnN0IGZpbHRlcklkID0gbG9jYWxzZWxlY3RlZE5vZGVzQXJyYXkuZmlsdGVyKCh4KSA9PiB4KTtcbiAgICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5uZXh0KGZpbHRlcklkKTtcbiAgICAgICAgICByZXR1cm4gZmlsdGVySWQ7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBzdmcuc2VsZWN0QWxsKCcubm9kZS13cmFwcGVyJykuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmYWxzZSk7XG4gICAgICAgIGQzLnNlbGVjdChfZDMuZXZlbnQuY3VycmVudFRhcmdldCkuY2xhc3NlZCgnc2VsZWN0ZWQnLCB0cnVlKTtcbiAgICAgICAgbm9kZUVudGVyLmVhY2goZnVuY3Rpb24gKGQpIHtcbiAgICAgICAgICBkLnNlbGVjdGVkID0gZmFsc2U7XG4gICAgICAgICAgZC5wcmV2aW91c2x5U2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICB9XG5cbiAgICAgIC8vIHJlbW92ZSBzdHlsZSBmcm9tIHNlbGVjdGVkIG5vZGUgYmVmb3JlIHRoZSBjbGFzcyBpcyByZW1vdmVkXG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLnNlbGVjdGVkJylcbiAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKTtcbiAgICAgIC8vIFJlbW92ZSBzdHlsZXMgZnJvbSBhbGwgb3RoZXIgbm9kZXMgYW5kIGxhYmVscyBvbiBzaW5nbGUgbGVmdCBjbGlja1xuICAgICAgX2QzLnNlbGVjdEFsbCgnLmVkZ2VsYWJlbCcpLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKTtcbiAgICAgIF9kM1xuICAgICAgICAuc2VsZWN0QWxsKCcubm9kZVRleHQnKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgLy8gQWRkIHN0eWxlIG9uIHNpbmdsZSBsZWZ0IGNsaWNrXG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdChfZDMuZXZlbnQuY3VycmVudFRhcmdldClcbiAgICAgICAgLnNlbGVjdCgnLm5vZGVUZXh0JylcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJ2JsdWUnKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNzAwKTtcbiAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lm5leHQoW10pO1xuXG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9KTtcblxuICAgIC8vIFJpZ2h0IGNsaWNrIG9uIGEgbm9kZSBoaWdobGlnaHRzIGZvciBjb250ZXh0IG1lbnVcbiAgICBzdmcuc2VsZWN0QWxsKCcubm9kZS13cmFwcGVyJykub24oJ2NvbnRleHRtZW51JywgKCkgPT4ge1xuICAgICAgY29uc3QgdGFyZ2V0ID0gX2QzLmV2ZW50LmN1cnJlbnRUYXJnZXQgYXMgU1ZHR0VsZW1lbnQ7XG4gICAgICBjb25zdCBzZWxlY3RlZE5vZGVzID0gc3ZnXG4gICAgICAgIC5zZWxlY3RBbGw8U1ZHR0VsZW1lbnQsIFNlbGVjdGFibGVOb2RlPignLm5vZGUtd3JhcHBlci5zZWxlY3RlZCcpXG4gICAgICAgIC5kYXRhKCk7XG4gICAgICBjb25zdCB0YXJnZXRJc1NlbGVjdGVkID0gc2VsZWN0ZWROb2Rlcy5zb21lKChzZWxlY3RlZE5vZGUpID0+IHNlbGVjdGVkTm9kZS5pZCA9PT0gdGFyZ2V0LmlkKTtcblxuICAgICAgaWYgKHNlbGVjdGVkTm9kZXMubGVuZ3RoID09PSAyICYmIHRhcmdldElzU2VsZWN0ZWQpIHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChzZWxlY3RlZE5vZGVzKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIENsZWFyIGFueSBwcmV2aW91cyBzZWxlY3Rpb24gYmVmb3JlIHNob3dpbmcgdGhlIHNpbmdsZS1ub2RlIGNvbnRleHQgbWVudS5cbiAgICAgICAgc3ZnLnNlbGVjdEFsbDxTVkdHRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCcubm9kZS13cmFwcGVyLnNlbGVjdGVkJylcbiAgICAgICAgICAuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmYWxzZSlcbiAgICAgICAgICAuZWFjaCgoc2VsZWN0ZWROb2RlKSA9PiB7XG4gICAgICAgICAgICBzZWxlY3RlZE5vZGUuc2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgICAgICAgIHNlbGVjdGVkTm9kZS5wcmV2aW91c2x5U2VsZWN0ZWQgPSBmYWxzZTtcbiAgICAgICAgICB9KTtcbiAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChbXSk7XG4gICAgICAgIF9kM1xuICAgICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICcjMjEyNTI5JylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgICAgLnN0eWxlKCdmb250LXdlaWdodCcsIDQwMCk7XG4gICAgICAgIC8vIEFkZCBzdHlsZSBvbiBzaW5nbGUgcmlnaHQgY2xpY2tcbiAgICAgICAgX2QzXG4gICAgICAgICAgLnNlbGVjdChfZDMuZXZlbnQuY3VycmVudFRhcmdldClcbiAgICAgICAgICAuc2VsZWN0KCcubm9kZVRleHQnKVxuICAgICAgICAgIC5zdHlsZSgnZmlsbCcsICdibHVlJylcbiAgICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNzAwKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vY2xpY2sgb24gY2FudmFzIHRvIHJlbW92ZSBzZWxlY3RlZCBub2Rlc1xuICAgIHN2Zy5vbignY2xpY2snLCAoKSA9PiB7XG4gICAgICBub2RlRW50ZXIuZWFjaChmdW5jdGlvbiAoZCkge1xuICAgICAgICBkLnNlbGVjdGVkID0gZmFsc2U7XG4gICAgICAgIGQucHJldmlvdXNseVNlbGVjdGVkID0gZmFsc2U7XG4gICAgICB9KTtcbiAgICAgIG5vZGUuY2xhc3NlZCgnc2VsZWN0ZWQnLCBmYWxzZSk7XG4gICAgICBfZDNcbiAgICAgICAgLnNlbGVjdEFsbCgnLnNlbGVjdGVkJylcbiAgICAgICAgLnNlbGVjdEFsbCgnLm5vZGVUZXh0JylcbiAgICAgICAgLnN0eWxlKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgICAuc3R5bGUoJ2ZvbnQtd2VpZ2h0JywgNDAwKTtcbiAgICAgIF9kMy5zZWxlY3RBbGwoJy5zZWxlY3RlZCcpLmNsYXNzZWQoJ3NlbGVjdGVkJywgZmFsc2UpO1xuICAgICAgX2QzXG4gICAgICAgIC5zZWxlY3RBbGwoJy5lZGdlbGFiZWwnKVxuICAgICAgICAuc3R5bGUoJ2ZpbGwnLCAnIzIxMjUyOScpXG4gICAgICAgIC5zdHlsZSgnZm9udC13ZWlnaHQnLCA0MDApO1xuICAgICAgdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubmV4dChbXSk7XG4gICAgICBpZiAoc2VsZWN0QWxsTm9kZXMpIHtcbiAgICAgICAgc2VsZWN0QWxsTm9kZXMuaW5uZXJIVE1MID0gJzxpIGNsYXNzPVwiYmkgYmktZ3JpZC1maWxsXCI+PC9pPic7XG4gICAgICAgIHNlbGVjdEFsbE5vZGVzLnN0eWxlLm9wYWNpdHkgPSAnMSc7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBub2RlRW50ZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHSW1hZ2VFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJ2ltYWdlLm5vZGUtaW1hZ2UnKVxuICAgICAgLmRhdGEoKGQpID0+IGQuaW1hZ2VVcmwgPyBbZF0gOiBbXSlcbiAgICAgIC5qb2luPFNWR0ltYWdlRWxlbWVudD4oJ2ltYWdlJylcbiAgICAgIC5hdHRyKCd4bGluazpocmVmJywgKGQpID0+IGQuaW1hZ2VVcmwpXG4gICAgICAuYXR0cigneCcsIC0xNSlcbiAgICAgIC5hdHRyKCd5JywgLTYwKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ2ltYWdlIG5vZGUtaW1hZ2UnKVxuICAgICAgLmF0dHIoJ2lkJywgKGQpID0+IGQuaWQpXG4gICAgICAuYXR0cignd2lkdGgnLCAzMilcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCAzMilcbiAgICAgIC5zdHlsZSgnY3Vyc29yJywgJ3BvaW50ZXInKTtcblxuICAgIG5vZGVFbnRlclxuICAgICAgLnNlbGVjdEFsbDxTVkdUZXh0RWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCd0ZXh0Lm5vZGUtaWNvbicpXG4gICAgICAuZGF0YSgoZCkgPT4gZC5pY29uID8gW2RdIDogW10pXG4gICAgICAuam9pbjxTVkdUZXh0RWxlbWVudD4oJ3RleHQnKVxuICAgICAgLnRleHQoKGQpID0+IGQuaWNvbilcbiAgICAgIC5hdHRyKCd4JywgLTE4KVxuICAgICAgLmF0dHIoJ3knLCAtMzApXG4gICAgICAuYXR0cignY2xhc3MnLCAoZCkgPT4gYCR7ZC5pZH1faWNvbiBmYSBub2RlLWljb25gKVxuICAgICAgLmF0dHIoJ2lkJywgKGQpID0+IGQuaWQpXG4gICAgICAuc3R5bGUoJ2ZvbnQtc2l6ZScsICczNXB4JylcbiAgICAgIC5zdHlsZSgnZmlsbCcsIChkKSA9PiBkLmljb25Db2xvciB8fCBERUZBVUxUX05PREVfSUNPTl9DT0xPUilcbiAgICAgIC5zdHlsZSgnY3Vyc29yJywgJ3BvaW50ZXInKTtcblxuXG4gICAgY29uc3Qgbm9kZVRleHQgPSBub2RlRW50ZXJcbiAgICAgIC5zZWxlY3RBbGw8U1ZHVGV4dEVsZW1lbnQsIFNlbGVjdGFibGVOb2RlPigndGV4dC5ub2RlVGV4dCcpXG4gICAgICAuZGF0YSgoZCkgPT4gW2RdLCAoZCkgPT4gZC5pZClcbiAgICAgIC5qb2luPFNWR1RleHRFbGVtZW50PigndGV4dCcpXG4gICAgICAuYXR0cignaWQnLCAnbm9kZVRleHQnKVxuICAgICAgLmF0dHIoJ2NsYXNzJywgJ25vZGVUZXh0JylcbiAgICAgIC5zdHlsZSgndGV4dC1hbmNob3InLCAnbWlkZGxlJylcbiAgICAgIC5zdHlsZSgnY3Vyc29yJywgJ3BvaW50ZXInKVxuICAgICAgLmF0dHIoJ2R5JywgLTMpXG4gICAgICAuYXR0cigneScsIC0yNSlcbiAgICAgIC5hdHRyKCd0ZXN0aG9vaycsIGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGNvbnN0IHN1ZmZpeCA9ICd0ZXh0JztcbiAgICAgICAgY29uc3QgaWQgPSBkLmlkID8gZC5pZCA6ICcnO1xuICAgICAgICByZXR1cm4gYCR7aWR9XyR7c3VmZml4fWA7XG4gICAgICB9KTtcblxuICAgIG5vZGVUZXh0XG4gICAgICAuc2VsZWN0QWxsPFNWR1RTcGFuRWxlbWVudCwgc3RyaW5nPigndHNwYW4ubm9kZVRleHRUc3BhbicpXG4gICAgICAuZGF0YSgoZCkgPT4gZC5sYWJlbClcbiAgICAgIC5qb2luPFNWR1RTcGFuRWxlbWVudD4oJ3RzcGFuJylcbiAgICAgIC5hdHRyKCdjbGFzcycsICdub2RlVGV4dFRzcGFuJylcbiAgICAgIC50ZXh0KChkKSA9PiBkKVxuICAgICAgLnN0eWxlKCdmb250LXNpemUnLCAnMTRweCcpXG4gICAgICAuYXR0cigneCcsIC0xMClcbiAgICAgIC5hdHRyKCdkeCcsIDEwKVxuICAgICAgLmF0dHIoJ2R5JywgMTUpO1xuXG4gICAgbm9kZUVudGVyXG4gICAgICAuc2VsZWN0QWxsPFNWR1RleHRFbGVtZW50LCBTZWxlY3RhYmxlTm9kZT4oJ3RleHQuYWRkaXRpb25hbC1pY29uJylcbiAgICAgIC5kYXRhKChkKSA9PiBkLmFkZGl0aW9uYWxJY29uID8gW2RdIDogW10pXG4gICAgICAuam9pbjxTVkdUZXh0RWxlbWVudD4oJ3RleHQnKVxuICAgICAgLmF0dHIoJ2lkJywgKGQpID0+IGAke2QuaWR9X2FkZGl0aW9uYWxJY29uYClcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDEwMClcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCAyNSlcbiAgICAgIC5hdHRyKCd4JywgMzApXG4gICAgICAuYXR0cigneScsIC01MClcbiAgICAgIC5hdHRyKCdjbGFzcycsICdmYSBhZGRpdGlvbmFsLWljb24nKVxuICAgICAgLnN0eWxlKCdmaWxsJywgKGQpID0+IGQuYWRkaXRpb25hbEljb25Db2xvciB8fCBERUZBVUxUX0FERElUSU9OQUxfSUNPTl9DT0xPUilcbiAgICAgIC50ZXh0KChkKSA9PiBkLmFkZGl0aW9uYWxJY29uKTtcblxuICAgIC8vIHRyYW5zaXRpb24gZWZmZWN0cyBmb3IgbmV3IHB1bHNhdGluZyBub2Rlc1xuICAgIG5vZGVFbnRlclxuICAgICAgLmZpbHRlcihmdW5jdGlvbiAoZCkge1xuICAgICAgICBpZiAoIWQubmV3SXRlbSkge1xuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH0pXG4gICAgICAuc2VsZWN0KCd0ZXh0JylcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAuYXR0cignZm9udC13ZWlnaHQnLCA3MDApXG4gICAgICAuYXR0cignZmlsbC1vcGFjaXR5JywgMSlcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwnLCAnYmx1ZScpXG4gICAgICAuYXR0cignZm9udC13ZWlnaHQnLCA3MDApXG4gICAgICAuYXR0cignZmlsbC1vcGFjaXR5JywgMC4xKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignZmlsbCcsICdibHVlJylcbiAgICAgIC5hdHRyKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgIC5hdHRyKCdmaWxsLW9wYWNpdHknLCAxKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignZmlsbCcsICdibHVlJylcbiAgICAgIC5hdHRyKCdmb250LXdlaWdodCcsIDcwMClcbiAgICAgIC5hdHRyKCdmaWxsLW9wYWNpdHknLCAwLjEpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCdmaWxsJywgJ2JsdWUnKVxuICAgICAgLmF0dHIoJ2ZvbnQtd2VpZ2h0JywgNzAwKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDEpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCdmaWxsJywgJyMyMTI1MjknKVxuICAgICAgLmF0dHIoJ2ZvbnQtd2VpZ2h0JywgNDAwKVxuICAgICAgLmF0dHIoJ2ZpbGwtb3BhY2l0eScsIDEpO1xuXG4gICAgbm9kZUVudGVyXG4gICAgICAuZmlsdGVyKGZ1bmN0aW9uIChkKSB7XG4gICAgICAgIGlmICghZC5uZXdJdGVtKSB7XG4gICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfSlcbiAgICAgIC5zZWxlY3QoJ2ltYWdlJylcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ3dpZHRoJywgNDUpXG4gICAgICAuYXR0cignaGVpZ2h0JywgNDUpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDMyKVxuICAgICAgLmF0dHIoJ2hlaWdodCcsIDMyKVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignd2lkdGgnLCA0NSlcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCA0NSlcbiAgICAgIC50cmFuc2l0aW9uKClcbiAgICAgIC5kdXJhdGlvbigxMDAwKVxuICAgICAgLmF0dHIoJ3dpZHRoJywgMzIpXG4gICAgICAuYXR0cignaGVpZ2h0JywgMzIpXG4gICAgICAudHJhbnNpdGlvbigpXG4gICAgICAuZHVyYXRpb24oMTAwMClcbiAgICAgIC5hdHRyKCd3aWR0aCcsIDQ1KVxuICAgICAgLmF0dHIoJ2hlaWdodCcsIDQ1KVxuICAgICAgLnRyYW5zaXRpb24oKVxuICAgICAgLmR1cmF0aW9uKDEwMDApXG4gICAgICAuYXR0cignd2lkdGgnLCAzMilcbiAgICAgIC5hdHRyKCdoZWlnaHQnLCAzMik7XG5cbiAgICAvLyBSZW1vdmUgdGhlIG5ld0NsYXNzIHNvIHRoZXkgZG9uJ3QgYW5pbWF0ZSBuZXh0IHRpbWVcbiAgICB0aGlzLm5vZGVzID0gdGhpcy5yZW1vdmVOZXdJdGVtKHRoaXMubm9kZXMpO1xuXG4gICAgbm9kZUVudGVyXG4gICAgICAuc2VsZWN0QWxsPFNWR1RpdGxlRWxlbWVudCwgU2VsZWN0YWJsZU5vZGU+KCd0aXRsZScpXG4gICAgICAuZGF0YSgoZCkgPT4gW2RdKVxuICAgICAgLmpvaW4oJ3RpdGxlJylcbiAgICAgIC50ZXh0KChkKSA9PiBkLmxhYmVsLmpvaW4oJywgJykpO1xuXG4gICAgY29uc3QgbWF4VGlja3MgPSAzMDtcbiAgICBsZXQgdGlja0NvdW50ID0gMDtcbiAgICBsZXQgem9vbVRvRml0Q2FsbGVkID0gZmFsc2U7XG5cbiAgICBzaW11bGF0aW9uLm5vZGVzKHRoaXMubm9kZXMpLm9uKCd0aWNrJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuem9vbVRvRml0ICYmIHRpY2tDb3VudCA+PSBtYXhUaWNrcyAmJiAhem9vbVRvRml0Q2FsbGVkKSB7XG4gICAgICAgIHNpbXVsYXRpb24uc3RvcCgpO1xuICAgICAgICBoYW5kbGVab29tVG9GaXQoKTtcbiAgICAgICAgem9vbVRvRml0Q2FsbGVkID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMudGlja2VkKGxpbmtFbnRlciwgbm9kZUVudGVyLCBlZGdlcGF0aHNFbnRlcik7XG4gICAgICAgIHRpY2tDb3VudCsrO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgbGlua0ZvcmNlLmxpbmtzKHRoaXMubGlua3MpO1xuICAgIHRoaXMuc2F2ZUdyYXBoRGF0YS5uZXh0KGRhdGEpO1xuICB9XG5cbiAgcHVibGljIHJlc2V0R3JhcGgoaW5pdGlhbERhdGE6IERhdGEsIGVsZW1lbnQ6IFNWR1NWR0VsZW1lbnQsIHpvb206IGJvb2xlYW4sIHpvb21Ub0ZpdDogYm9vbGVhbik6IHZvaWQge1xuICAgIC8vIFRvIHJlc2V0IHRoZSBzZWFyY2ggd2hlbiB3ZSByZXNldCB0aGUgZGF0YVxuICAgIHRoaXMucmVzZXRTZWFyY2ggPSB0cnVlO1xuICAgIC8vIFJlc2V0IHRoZSBkYXRhIHRvIGl0cyBpbml0aWFsIHN0YXRlXG4gICAgdGhpcy5ub2RlcyA9IFtdO1xuICAgIHRoaXMubGlua3MgPSBbXTtcbiAgICAvLyBDYWxsIHRoZSB1cGRhdGUgbWV0aG9kIGFnYWluIHRvIHJlLXNpbXVsYXRlIHRoZSBncmFwaCB3aXRoIHRoZSBuZXcgZGF0YVxuICAgIHRoaXMudXBkYXRlKGluaXRpYWxEYXRhLCBlbGVtZW50LCB6b29tLCB6b29tVG9GaXQpO1xuICB9XG59XG4iXX0=