import { Injectable, inject } from '@angular/core';
import * as d3 from 'd3';
import { Subject, ReplaySubject } from 'rxjs';
import { DexieService } from '../../db/graphDatabase';
import {
  Data,
  DEFAULT_ADDITIONAL_ICON_COLOR,
  DEFAULT_LINK_ICON_COLOR,
  DEFAULT_NODE_ICON_COLOR,
  Node,
  Relationship
} from '../../models/data.interface';

interface SelectableNode extends Node {
  x?: number;
  y?: number;
  selected?: boolean;
  previouslySelected?: boolean;
  newItem?: boolean;
}

interface VisualiserLink {
  source: string | SelectableNode;
  target: string | SelectableNode;
  label?: string | string[];
  linkId?: string;
  id?: string;
  lineStyle?: string;
  sourceArrow?: boolean;
  targetArrow?: boolean;
  relationships?: Relationship[];
  labelIndex?: number;
  parentLineStyle?: string;
  parentSourceArrow?: boolean;
  parentTargetArrow?: boolean;
  linkIcon?: string | boolean;
  linkIconColor?: string;
  dy?: number;
}

type LineSelection = d3.Selection<SVGLineElement, VisualiserLink, SVGGElement, unknown>;
type NodeSelection = d3.Selection<SVGGElement, SelectableNode, SVGGElement, unknown>;
type EdgePathSelection = d3.Selection<SVGPathElement, VisualiserLink, SVGGElement, unknown>;

function endpointId(endpoint: string | SelectableNode): string {
  return typeof endpoint === 'string' ? endpoint : endpoint.id;
}

function linkKey(link: VisualiserLink): string {
  return `${endpointId(link.source)}_${endpointId(link.target)}_${link.labelIndex ?? ''}`;
}

function edgeKey(link: VisualiserLink): string {
  return `${endpointId(link.source)}_${endpointId(link.target)}`;
}

@Injectable({
  providedIn: 'root',
})
export class VisualiserGraphService {
  private dexieService = inject(DexieService);

  public links: VisualiserLink[] = [];
  public nodes: SelectableNode[] = [];
  public gBrush: d3.Selection<SVGGElement, unknown, null, undefined> | null = null;
  public brushMode = false;
  public brushing = false;
  public shiftKey = false;
  public extent: [[number, number], [number, number]] | null = null;
  public zoom = false;
  public zoomToFit = false;
  public resetSearch = false;
  /** RxJS subject to listen for updates of the selection */
  public selectedNodesArray = new Subject<SelectableNode[]>();
  public dblClickNodePayload = new Subject<SelectableNode[]>();
  public dblClickLinkPayload = new Subject<VisualiserLink[]>();
  public selectedLinkArray = new Subject<VisualiserLink[]>();
  public saveGraphData = new ReplaySubject<Data>(1);

  public update(data: Data, element: SVGSVGElement, zoom: boolean, zoomToFit: boolean): Promise<void> {
    const svg = d3.select(element);
    this.zoom = zoom;
    this.zoomToFit = zoomToFit;
    return this._update(d3, svg, data);
  }

  private ticked(link: LineSelection, node: NodeSelection, edgepaths: EdgePathSelection): void {
    link.each(function (d, i, n) {
      if (
        typeof d.source === 'string' ||
        typeof d.target === 'string' ||
        d.source.x === undefined ||
        d.source.y === undefined ||
        d.target.x === undefined ||
        d.target.y === undefined
      ) {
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
      if (
        typeof d.source === 'string' ||
        typeof d.target === 'string' ||
        d.source.x === undefined ||
        d.source.y === undefined ||
        d.target.x === undefined ||
        d.target.y === undefined
      ) {
        return '';
      }
      return `M ${d.source.x} ${d.source.y} L ${d.target.x} ${d.target.y}`;
    });

    edgepaths.attr('transform', function (d) {
      if (
        typeof d.source === 'string' ||
        typeof d.target === 'string' ||
        d.source.x === undefined ||
        d.target.x === undefined
      ) {
        return null;
      }
      if (d.target.x < d.source.x) {
        const bbox = this.getBBox();
        const rx = bbox.x + bbox.width / 2;
        const ry = bbox.y + bbox.height / 2;
        return `rotate(180 ${rx} ${ry})`;
      } else {
        return 'rotate(0)';
      }
    });
  }

  private initDefinitions(svg: d3.Selection<SVGSVGElement, unknown, null, undefined>): d3.Selection<SVGSVGElement, unknown, null, undefined> {
    const defs = svg.append('defs');

    function createMarker(id: string, refX: number, path: string): void {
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

  private forceSimulation(
    _d3: typeof d3,
    { width, height }: { width: number; height: number }
  ): { simulation: d3.Simulation<SelectableNode, VisualiserLink>; linkForce: d3.ForceLink<SelectableNode, VisualiserLink> } {
    const linkForce = _d3
      .forceLink<SelectableNode, VisualiserLink>()
      .id((d) => d.id)
      .distance(500)
      .strength(1);
    const simulation = _d3
      .forceSimulation<SelectableNode, VisualiserLink>()
      .velocityDecay(0.1)
      .force('link', linkForce)
      .force('charge', _d3.forceManyBody().strength(0.1))
      .force('center', _d3.forceCenter(width / 2, height / 2))
      .force('collision', _d3.forceCollide<SelectableNode>().radius(15));
    return { simulation, linkForce };
  }

  private compareAndMarkNodesNew(nodes: SelectableNode[], old_nodes: Node[]): SelectableNode[] {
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

  private removeNewItem(nodes: SelectableNode[]): SelectableNode[] {
    for (const node of nodes) {
      if (Object.prototype.hasOwnProperty.call(node, 'newItem')) {
        delete node.newItem;
      }
    }
    return nodes;
  }

  private randomiseNodePositions(nodeData: SelectableNode[], width: number, height: number): SelectableNode[] {
    let minDistance = 100;
    const availableSpace = width * height;
    let adjustedRequiredSpace = nodeData.length * minDistance * minDistance;

    if (adjustedRequiredSpace > availableSpace) {
      while (adjustedRequiredSpace > availableSpace && minDistance > 0) {
        minDistance -= 10;
        adjustedRequiredSpace = nodeData.length * minDistance * minDistance;
      }

      if (adjustedRequiredSpace > availableSpace) {
        throw new Error(
          'Not enough space to accommodate all nodes without a fixed position.'
        );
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
            if (
              otherNode.fx === null ||
              otherNode.fx === undefined ||
              otherNode.fy === null ||
              otherNode.fy === undefined ||
              node.fx === null ||
              node.fy === null ||
              otherNode === node
            ) {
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
          throw new Error(
            'Not enough space to accommodate all nodes without a fixed position.'
          );
        }
      }
    });

    return nodeData;
  }

  public async _update(
    _d3: typeof d3,
    svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
    data: Data
  ): Promise<void> {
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
    this.nodes = this.randomiseNodePositions(
      this.nodes,
      parentWidth,
      parentHeight
    );

    // Getting parents lineStyle and adding it to child objects
    const relationshipsArray: VisualiserLink[][] = this.links.map(
      ({ source, target, linkId, lineStyle, targetArrow, sourceArrow, relationships }) => {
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
      }
    );

    // Adding dy value based on link number and position in parent
    relationshipsArray.map((linkRelationship) => {
      linkRelationship.map((linkObject, i) => {
        // dy increments of 15px
        linkObject['dy'] = 20 + i * 15;
      });
    });

    // IE11 does not like .flat
    this.links = relationshipsArray.reduce<VisualiserLink[]>((acc, val) => acc.concat(val), []);

    d3.select('svg').append('g');

    // Zoom Start
    const zoomContainer = _d3.select<SVGGElement, unknown>('svg g');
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
        } else {
          zoomInBtn.removeAttribute('disabled');
        }
      }
      // Disable the zoomOutBtn if the zoom level is at 0%
      if (zoomOutBtn) {
        if (zoomPercentage === 0) {
          zoomOutBtn.setAttribute('disabled', 'true');
        } else {
          zoomOutBtn.removeAttribute('disabled');
        }
      }
      // Disable the zoomResetBtn if the zoom level is at 100%
      if (zoomResetBtn) {
        if (zoomPercentage === 100) {
          zoomResetBtn.setAttribute('disabled', 'true');
        } else {
          zoomResetBtn.removeAttribute('disabled');
        }
      }
    };
    let zoomedInit = false;
    const zoomed = () => {
      const transform = d3.event.transform;
      zoomContainer.attr(
        'transform',
        `translate(${transform.x}, ${transform.y}) scale(${transform.k})`
      );
      currentZoom = transform;
      zoomedInit = true;
      updateZoomLevel();
    };

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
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

      const translateX =
        -nodeBBox.x * scale + (parentWidth - nodeBBox.width * scale) / 2;
      const translateY =
        -nodeBBox.y * scale + (parentHeight - nodeBBox.height * scale) / 2;

      // Get the bounding box of all nodes
      const allNodes = zoomContainer.selectAll<SVGGElement, SelectableNode>('.node-wrapper');
      const allNodesBBox = allNodes.nodes().reduce(
        (acc, node) => {
          const nodeBBox = node.getBBox();
          acc.x = Math.min(acc.x, nodeBBox.x);
          acc.y = Math.min(acc.y, nodeBBox.y);
          acc.width = Math.max(acc.width, nodeBBox.x + nodeBBox.width);
          acc.height = Math.max(acc.height, nodeBBox.y + nodeBBox.height);
          return acc;
        },
        { x: Infinity, y: Infinity, width: -Infinity, height: -Infinity }
      );

      // Check if all nodes are within the viewable container
      if (
        allNodesBBox.x * scale >= 0 &&
        allNodesBBox.y * scale >= 0 &&
        allNodesBBox.width * scale <= parentWidth &&
        allNodesBBox.height * scale <= parentHeight
      ) {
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
        .attr(
          'transform',
          `translate(${translateX}, ${translateY}) scale(${scale})`
        );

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
      const nonSelectedNodes = d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper:not(.selected)');
      const count = nonSelectedNodes.size();
      const notSelectedSize = totalSize - count;

      if (notSelectedSize !== totalSize) {
        if (selectAllNodes) {
          selectAllNodes.innerHTML = '<i class="bi bi-grid"></i>';
          selectAllNodes.style.opacity = '0.65';
        }
        _d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper').classed('selected', function (p) {
          p.previouslySelected = p.selected;
          return (p.selected = true);
        });
        d3.selectAll<SVGTextElement, SelectableNode>('.nodeText')
          .style('fill', (d) => (d.selected ? 'blue' : '#999'))
          .style('font-weight', (d) => (d.selected ? 700 : 400));
      } else {
        if (selectAllNodes) {
          selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
          selectAllNodes.style.opacity = '1';
        }
        _d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper').classed('selected', false);
        _d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper').classed('selected', function (p) {
          return (p.selected = p.previouslySelected = false);
        });
        _d3
          .selectAll<SVGTextElement, SelectableNode>('.nodeText')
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
      const selectedNodes = d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper.selected');
      const nonSelectedNodes = d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper:not(.selected)');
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
        const selectedSize = svg.selectAll<SVGGElement, SelectableNode>('.selected').size();
        if (selectedSize <= 2) {
          // get data from node
          const localselectedNodesArray = _d3.selectAll<SVGGElement, SelectableNode>('.selected').data();
          const filterId = localselectedNodesArray.filter((x) => x);
          this.selectedNodesArray.next(filterId);
        }

        // Update styles of node elements
        _d3
          .selectAll<SVGTextElement, SelectableNode>('.nodeText')
          .style('fill', (d) => (d.selected ? 'blue' : '#212529'))
          .style('font-weight', (d) => (d.selected ? 700 : 400));
      } else if (nonSelectedCount > 0) {
        // Select all nodes if none are selected
        _d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper').classed('selected', function (p) {
          p.previouslySelected = p.selected;
          return (p.selected = true);
        });

        // Update styles of node elements
        _d3
          .selectAll<SVGTextElement, SelectableNode>('.nodeText')
          .style('font-weight', 700)
          .style('fill', 'blue');
      }

      // Update the state of another button based on the current selection
      const updatedSelectedCount =
        selectedCount > 0 ? totalSize - selectedCount : totalSize;
      if (updatedSelectedCount === totalSize) {
        // Update the state of another button if all nodes are selected
        if (selectAllNodes) {
          selectAllNodes.innerHTML = '<i class="bi bi-grid"></i>';
          selectAllNodes.style.opacity = '0.65';
        }
      } else {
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
      if (
        !(searchInputElement instanceof HTMLInputElement) ||
        !(clearButtonElement instanceof HTMLButtonElement) ||
        !(prevButton instanceof HTMLButtonElement) ||
        !(nextButton instanceof HTMLButtonElement)
      ) {
        throw new Error('Search controls are unavailable.');
      }
      const searchInput = searchInputElement;
      const clearButton = clearButtonElement;
      const handleSearch = (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          performSearch();
        }
      };

      let matchingNodes: SelectableNode[] = [];
      let currentMatchIndex = -1;

      const showCurrentMatch = () => {
        // Remove any previously added background circle
        d3.selectAll('circle.highlight-background').remove();

        const matchingNode = matchingNodes[currentMatchIndex];
        // Highlight the matching node
        const nodeWrapper = d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper').filter(function () {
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

            return (
              label.some((labelItem) => labelItem.includes(searchTerm)) ||
              node.label.some((obj) =>
                Object.values(obj).some((value) =>
                  String(value).toLowerCase().includes(searchTerm)
                )
              )
            );
          });

          if (matchingNodes.length > 0) {
            currentMatchIndex = 0;
            showCurrentMatch();
          } else {
            currentMatchIndex = -1;
            showNoMatches();
          }
        } else {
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
        const nextButton = document.getElementById(
          'nextButton'
        ) as HTMLButtonElement;
        nextButton.disabled = true;
        const prevButton = document.getElementById(
          'prevButton'
        ) as HTMLButtonElement;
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
    const gBrushHolder = svg.append<SVGGElement>('g');

    const brush = d3
      .brush<unknown>()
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
        const selection = d3.event.selection as [[number, number], [number, number]] | null;
        this.extent = selection;
        if (!d3.event.sourceEvent || !selection || !this.brushMode) return;
        if (!currentZoom) return;

        nodeEnter
          .classed('selected', (d) => {
            if (d.x === undefined || d.y === undefined) {
              return false;
            }
            const isInSelection =
              selection[0][0] <= d.x * currentZoom.k + currentZoom.x &&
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
        if (!d3.event.sourceEvent || !this.extent || !this.gBrush) return;

        this.gBrush.call(brush.move, null);
        if (!this.brushMode) {
          // the shift key has been release before we ended our brushing
          this.gBrush.remove();
          this.gBrush = null;
        }
        this.brushing = false;

        nodeEnter
          .select<SVGTextElement>('.nodeText')
          .filter(function () {
            return !this.parentElement?.classList.contains('selected');
          })
          .style('fill', '#212529')
          .style('font-weight', 400);

        const totalSize = nodeEnter.size();
        const nonSelectedNodes = d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper:not(.selected)');
        const count = nonSelectedNodes.size();
        const notSelectedSize = totalSize - count;

        if (notSelectedSize === totalSize) {
          if (selectAllNodes) {
            selectAllNodes.innerHTML = '<i class="bi bi-grid"></i>';
            selectAllNodes.style.opacity = '0.65';
          }
        } else {
          if (selectAllNodes) {
            selectAllNodes.innerHTML = '<i class="bi bi-grid-fill"></i>';
            selectAllNodes.style.opacity = '1';
          }
        }

        // counts number of selected classes to not exceed 2
        const selectedSize = nodeEnter.selectAll<SVGGElement, SelectableNode>('.selected').size();
        if (selectedSize <= 2) {
          // get data from node
          const localselectedNodesArray = nodeEnter
            .selectAll<SVGGElement, SelectableNode>('.selected')
            .data();
          const filterId = localselectedNodesArray.filter((x) => x);
          this.selectedNodesArray.next(filterId);
          return filterId;
        } else {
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
          const brushSelection = gBrushHolder.append<SVGGElement>('g').attr('class', 'brush');
          this.gBrush = brushSelection;
          brushSelection.call(brush);
        }
      }
    };

    d3.select('body').on('keydown', keydown).on('keyup', keyup);
    // Brush End

    const filteredLine = this.links.filter(
      ({ source, target }, index, linksArray) => {
        // Filter out any objects that have matching source and target property values
        // To display only one line (parentLineStyle) - removes html bloat and a darkened line
        return (
          index ===
          linksArray.findIndex(
            (obj) => obj.source === source && obj.target === target
          )
        );
      }
    );

    const link = zoomContainer
      .selectAll<SVGLineElement, VisualiserLink>('line')
      .data(filteredLine, edgeKey);

    const linkEnter = link
      .join<SVGLineElement>('line')
      .style('stroke', function (d) {
        if (d.parentLineStyle === 'Solid') {
          return '#777';
        } else {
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
      .selectAll<SVGTitleElement, VisualiserLink>('title')
      .data((d) => [d])
      .join('title')
      .text((d) => Array.isArray(d.label) ? d.label.join(', ') : d.label ?? '');

    const edgepaths = zoomContainer
      .selectAll<SVGPathElement, VisualiserLink>('path.edgepath')
      .data(this.links.filter(({ labelIndex }) => labelIndex !== undefined), linkKey);

    const edgepathsEnter = edgepaths
      .join<SVGPathElement>('svg:path')
      .attr('class', 'edgepath')
      .attr('fill-opacity', 0)
      .attr('stroke-opacity', 0)
      .attr('id', (d) => `edgepath_${linkKey(d)}`);

    const edgelabels = zoomContainer
      .selectAll<SVGTextElement, VisualiserLink>('text.edgelabel')
      .data(this.links.filter(({ labelIndex }) => labelIndex !== undefined), linkKey);

    const edgelabelsEnter = edgelabels
      .enter()
      .append<SVGTextElement>('text')
      .attr('class', 'edgelabel');
    const edgelabelsMerged = edgelabelsEnter.merge(edgelabels)
      .attr('class', 'edgelabel')
      .attr('id', (d) => `${linkKey(d)}_text`)
      .style('text-anchor', 'middle')
      .attr('font-size', 14)
      .attr('dy', function (d) {
        return d.dy ?? 0;
      });

    svg.selectAll<SVGTextElement, VisualiserLink>('.edgelabel').on('dblclick', () => {
      const dblClick = d3.select<SVGTextElement, VisualiserLink>(_d3.event.currentTarget as SVGTextElement).data();
      this.dblClickLinkPayload.next(dblClick);
    });

    const textPaths = edgelabelsMerged
      .selectAll<SVGTextPathElement, VisualiserLink>('textPath')
      .data((d) => [d])
      .join<SVGTextPathElement>('textPath')
      .attr('xlink:href', (d) => `#edgepath_${linkKey(d)}`)
      .style('cursor', 'pointer')
      .attr('dominant-baseline', 'bottom')
      .attr('startOffset', '50%')
      .text((d) => Array.isArray(d.label) ? d.label.join(', ') : d.label ?? '');

    textPaths
      .selectAll<SVGTSpanElement, VisualiserLink>('tspan.fa')
      .data((d) => d.linkIcon ? [d] : [])
      .join<SVGTSpanElement>('tspan')
      .style('fill', (d) => d.linkIconColor || DEFAULT_LINK_ICON_COLOR)
      .style('font-weight', '700')
      .attr('class', 'fa')
      .text((d) => ` ${typeof d.linkIcon === 'string' ? d.linkIcon : '\uf0c1'}`);

    // on normal label link click - highlight labels
    svg.selectAll<SVGTextElement, VisualiserLink>('.edgelabel').on('click', () => {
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
    svg.selectAll<SVGTextElement, VisualiserLink>('.edgelabel').on('contextmenu', () => {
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
      const localSelectedLinkArray = d3.select<SVGTextElement, VisualiserLink>(_d3.event.currentTarget as SVGTextElement).data();
      this.selectedLinkArray.next(localSelectedLinkArray);
    });

    const node = zoomContainer.selectAll<SVGGElement, SelectableNode>('g.node-wrapper').data(this.nodes, function (d) {
      return d.id;
    });

    zoomContainer.selectAll<SVGGElement, SelectableNode>('g.node-wrapper').data(this.nodes).exit().remove();

    const nodeEnter = node
      .join<SVGGElement>('g')
      .call(
        _d3
          .drag<SVGGElement, SelectableNode>()
          .on('start', function dragstarted(d) {
            // Enable the save & reset btn
            if (resetBtn && saveBtn) {
              resetBtn.removeAttribute('disabled');
              saveBtn.removeAttribute('disabled');
            }
            if (!_d3.event.active) simulation.alphaTarget(0.9).restart();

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
          })
      )
      .attr('class', 'node-wrapper')
      .attr('id', function (d) {
        return d.id;
      });

    svg.selectAll<SVGGElement, SelectableNode>('.node-wrapper').on('dblclick', () => {
      const dblClick = d3.select<SVGGElement, SelectableNode>(_d3.event.currentTarget as SVGGElement).data();
      this.dblClickNodePayload.next(dblClick);
    });

    // node click and ctrl + click
    svg.selectAll<SVGGElement, SelectableNode>('.node-wrapper').on('click', (d) => {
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
        const nonSelectedNodes = d3.selectAll<SVGGElement, SelectableNode>('.node-wrapper:not(.selected)');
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
          .selectAll<SVGGElement, SelectableNode>('.selected')
          .selectAll('.nodeText')
          .style('fill', 'blue')
          .style('font-weight', 700);
        // counts number of selected classes to not exceed 2
        const selectedSize = svg.selectAll('.selected').size();

        if (selectedSize <= 2) {
          // As we allow for single click without a ctrl+click to select two nodes, we have to apply d.selected to it
          _d3
            .selectAll<SVGGElement, SelectableNode>('.selected')
            .attr('selected', true)
            .each(function (d) {
              if (d) {
                d.selected = true;
              }
            });
          // get data from node
          const localselectedNodesArray = _d3.selectAll<SVGGElement, SelectableNode>('.selected').data();
          const filterId = localselectedNodesArray.filter((x) => x);
          this.selectedNodesArray.next(filterId);
          return filterId;
        }
        return null;
      } else {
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
      const target = _d3.event.currentTarget as SVGGElement;
      const selectedNodes = svg
        .selectAll<SVGGElement, SelectableNode>('.node-wrapper.selected')
        .data();
      const targetIsSelected = selectedNodes.some((selectedNode) => selectedNode.id === target.id);

      if (selectedNodes.length === 2 && targetIsSelected) {
        this.selectedNodesArray.next(selectedNodes);
      } else {
        // Clear any previous selection before showing the single-node context menu.
        svg.selectAll<SVGGElement, SelectableNode>('.node-wrapper.selected')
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
      .selectAll<SVGImageElement, SelectableNode>('image.node-image')
      .data((d) => d.imageUrl ? [d] : [])
      .join<SVGImageElement>('image')
      .attr('xlink:href', (d) => d.imageUrl)
      .attr('x', -15)
      .attr('y', -60)
      .attr('class', 'image node-image')
      .attr('id', (d) => d.id)
      .attr('width', 32)
      .attr('height', 32)
      .style('cursor', 'pointer');

    nodeEnter
      .selectAll<SVGTextElement, SelectableNode>('text.node-icon')
      .data((d) => d.icon ? [d] : [])
      .join<SVGTextElement>('text')
      .text((d) => d.icon)
      .attr('x', -18)
      .attr('y', -30)
      .attr('class', (d) => `${d.id}_icon fa node-icon`)
      .attr('id', (d) => d.id)
      .style('font-size', '35px')
      .style('fill', (d) => d.iconColor || DEFAULT_NODE_ICON_COLOR)
      .style('cursor', 'pointer');


    const nodeText = nodeEnter
      .selectAll<SVGTextElement, SelectableNode>('text.nodeText')
      .data((d) => [d], (d) => d.id)
      .join<SVGTextElement>('text')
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
      .selectAll<SVGTSpanElement, string>('tspan.nodeTextTspan')
      .data((d) => d.label)
      .join<SVGTSpanElement>('tspan')
      .attr('class', 'nodeTextTspan')
      .text((d) => d)
      .style('font-size', '14px')
      .attr('x', -10)
      .attr('dx', 10)
      .attr('dy', 15);

    nodeEnter
      .selectAll<SVGTextElement, SelectableNode>('text.additional-icon')
      .data((d) => d.additionalIcon ? [d] : [])
      .join<SVGTextElement>('text')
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
      .selectAll<SVGTitleElement, SelectableNode>('title')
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
      } else {
        this.ticked(linkEnter, nodeEnter, edgepathsEnter);
        tickCount++;
      }
    });

    linkForce.links(this.links);
    this.saveGraphData.next(data);
  }

  public resetGraph(initialData: Data, element: SVGSVGElement, zoom: boolean, zoomToFit: boolean): void {
    // To reset the search when we reset the data
    this.resetSearch = true;
    // Reset the data to its initial state
    this.nodes = [];
    this.links = [];
    // Call the update method again to re-simulate the graph with the new data
    this.update(initialData, element, zoom, zoomToFit);
  }
}
