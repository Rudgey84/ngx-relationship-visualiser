import { Component, ViewChild, Input, Output, EventEmitter, } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { ContextMenusComponent } from '../context-menus/context-menus.component';
import { ModalsComponent } from '../modals/modals.component';
import Swal from 'sweetalert2';
import * as i0 from "@angular/core";
import * as i1 from "../services/visualiser-graph.service";
import * as i2 from "../services/dagre-layout.service";
import * as i3 from "../../db/graphDatabase";
import * as i4 from "@angular/common";
import * as i5 from "../context-menus/context-menus.component";
import * as i6 from "../modals/modals.component";
export class VisualiserGraphComponent {
    visualiserGraphService;
    dagreNodesOnlyLayout;
    dexieService;
    destroyRef;
    graphElement;
    contextMenu;
    saveGraphDataEvent = new EventEmitter();
    selectedNodesArray;
    selectedNodeId = null;
    selectedLinkArray;
    saveGraphData = null;
    width = 0;
    showSearch = false;
    savedGraphData = null;
    dataId = '';
    showConfirmation = false;
    buttonBarRightPosition = '0';
    editLinksData = null;
    editNodeData = null;
    readOnly = false;
    zoom = true;
    controls = true;
    zoomToFit = false;
    modalsComponent;
    constructor(visualiserGraphService, dagreNodesOnlyLayout, dexieService, destroyRef) {
        this.visualiserGraphService = visualiserGraphService;
        this.dagreNodesOnlyLayout = dagreNodesOnlyLayout;
        this.dexieService = dexieService;
        this.destroyRef = destroyRef;
        this.selectedNodesArray = toSignal(visualiserGraphService.selectedNodesArray, { initialValue: [] });
        this.selectedLinkArray = toSignal(merge(visualiserGraphService.selectedLinkArray, visualiserGraphService.dblClickLinkPayload), { initialValue: [] });
    }
    set data(data) {
        if (!data || !data.dataId) {
            console.error('Invalid data input');
            return;
        }
        this.savedGraphData = data;
        this.dataId = data.dataId;
        // Timeout: The input arrives before the svg is rendered, therefore the nativeElement does not exist
        setTimeout(async () => {
            this.dagreNodesOnlyLayout.renderLayout(data);
            // Take a copy of input for reset
            await this.dexieService.saveGraphData(data);
            this.visualiserGraphService.update(data, this.graphElement.nativeElement, this.zoom, this.zoomToFit);
        }, 500);
    }
    ngOnInit() {
        this.buttonBarRightPosition = '0';
        this.updateWidth();
        // Initialize with default empty data if no data is provided
        if (!this.savedGraphData) {
            console.warn('No data provided, using empty data set');
            this.data = {
                dataId: '1',
                nodes: [],
                links: [],
            };
        }
        // Subscribe to the double-click node payload
        this.visualiserGraphService.dblClickNodePayload.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((dblClickNodePayload) => {
            this.selectedNodeId = dblClickNodePayload[0]?.id ?? null;
            if (!this.readOnly) {
                this.handleEditNodesEvent(true);
            }
        });
        // Subscribe to the double-click Link payload
        this.visualiserGraphService.dblClickLinkPayload.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            if (!this.readOnly) {
                this.onEditLinkLabel();
            }
        });
    }
    toggleSearch() {
        this.showSearch = !this.showSearch;
        if (this.showSearch) {
            setTimeout(() => {
                const field = document.querySelector('#searchInput');
                if (field) {
                    field.focus();
                    field.setSelectionRange(0, 0);
                }
                else {
                    console.error('Search input not found.');
                }
            }, 0);
        }
    }
    onResize() {
        this.updateWidth();
    }
    updateWidth() {
        const page = document.getElementById('pageId');
        if (!page) {
            throw new Error('The graph page element is unavailable.');
        }
        this.width = page.offsetWidth;
    }
    async visualiserContextMenus(event) {
        if (this.readOnly) {
            return;
        }
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        let contextMenuType = null;
        let item;
        const targetEl = event.target;
        if (!(targetEl instanceof Element)) {
            return;
        }
        const localName = targetEl.localName;
        const parentElement = targetEl.parentElement;
        const parentNodeId = parentElement?.id ?? '';
        const data = parentElement?.__data__;
        this.selectedNodeId = targetEl.id || data?.id || null;
        let selectedNodesContext;
        if (this.selectedNodesArray().length === 2) {
            contextMenuType = 'links';
            selectedNodesContext = {
                graphData: this.savedGraphData,
                selectedNodes: this.selectedNodesArray()
            };
            item = selectedNodesContext;
        }
        else {
            if (localName === 'text' || localName === 'image' || parentNodeId === 'nodeText') {
                contextMenuType = 'node';
            }
            else if (localName === 'textPath') {
                contextMenuType = 'link-label';
            }
            else if (localName === 'svg') {
                contextMenuType = 'background';
            }
        }
        event.stopPropagation();
        event.preventDefault();
        if (contextMenuType) {
            this.contextMenu.openMenu(contextMenuType, event, item);
        }
        else {
            this.contextMenu.closeMenu();
        }
        // Update context menu items based on data from Dexie
        const updatedData = await this.dexieService.getGraphData(this.dataId);
        if (selectedNodesContext) {
            selectedNodesContext.graphData = updatedData;
        }
    }
    dismissContextMenu() {
        this.contextMenu.closeMenu();
    }
    findCreateNodesEvent(action) {
        if (action === 'findNodes') {
            this.toggleSearch();
        }
        else if (action === 'createNode') {
            this.opencreateNodeModal();
        }
    }
    opencreateNodeModal() {
        this.modalsComponent.openModal(this.modalsComponent.createNodeModal);
    }
    async onConfirmSave() {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        Swal.fire({
            title: "Save Graph",
            text: "You won't be able to revert this!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Save"
        }).then((result) => {
            if (result.isConfirmed) {
                this.visualiserGraphService.saveGraphData.subscribe((saveGraphData) => {
                    this.saveGraphData = saveGraphData;
                });
                if (!this.saveGraphData) {
                    console.error('Graph data is unavailable to save.');
                    return;
                }
                this.saveGraphDataEvent.emit(this.saveGraphData);
                this.disableButtons(true);
                this.data = this.saveGraphData;
                Swal.fire({
                    title: "Graph saved!",
                    text: "Your graph has been saved.",
                    icon: "success"
                });
            }
        });
    }
    async onCreateEditNode(nodeData) {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        const data = await this.dexieService.getGraphData(this.dataId);
        const { payload, source } = nodeData;
        // Check if the node already exists
        const existingNodeIndex = data.nodes.findIndex(node => node.id === payload.id);
        if (existingNodeIndex === -1) {
            // Generate a unique numeric ID for the new node
            let newId;
            do {
                newId = crypto.getRandomValues(new Uint32Array(1))[0];
            } while (data.nodes.some(node => node.id === newId.toString()));
            payload.id = newId.toString();
        }
        const isEditing = source === 'editNodeModal';
        Swal.fire({
            title: isEditing ? "Editing node" : "Creating node",
            text: "You won't be able to revert this!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: isEditing ? "Update node" : "Create node"
        }).then((result) => {
            if (result.isConfirmed) {
                if (existingNodeIndex !== -1) {
                    // Update the existing node
                    data.nodes[existingNodeIndex] = payload;
                }
                else {
                    // Add the new node
                    data.nodes.push(payload);
                }
                this.data = data;
                this.saveGraphDataEvent.emit(data);
                Swal.fire({
                    title: isEditing ? "Node edited!" : "Node created!",
                    text: `Your node has been ${isEditing ? "edited" : "created"} and graph saved.`,
                    icon: "success"
                });
            }
        });
    }
    async onCreateEditLink(linkData) {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        const { payload, source } = linkData;
        const data = await this.dexieService.getGraphData(this.dataId);
        const editLinksData = this.editLinksData;
        let sourceNode;
        let targetNode;
        if (Array.isArray(editLinksData) && editLinksData.length === 2) {
            // The create-link dialog retains the exact nodes it was opened for.
            [sourceNode, targetNode] = [...editLinksData].sort((a, b) => Number(a.id) - Number(b.id));
        }
        else if (editLinksData && !Array.isArray(editLinksData)) {
            sourceNode = data.nodes.find(node => node.id === editLinksData.source);
            targetNode = data.nodes.find(node => node.id === editLinksData.target);
        }
        if (!sourceNode || !targetNode) {
            console.error('Exactly two valid nodes are required to create or edit a link.');
            return;
        }
        // Find the next available labelIndex
        const allIndexes = data.links.reduce((acc, link) => {
            return acc.concat(link.relationships.map(rel => rel.labelIndex));
        }, []);
        let nextIndex = Math.max(...allIndexes, 0) + 1;
        // Map over the labels and linkIcon values, assuming each label has a corresponding linkIcon
        const relationships = payload.label.map((item) => ({
            labelIndex: item.labelIndex !== undefined ? item.labelIndex : nextIndex++,
            label: item.label,
            source: sourceNode.id,
            target: targetNode.id,
            linkIcon: item.linkIcon,
            linkIconColor: item.linkIconColor
        }));
        const newLink = {
            source: sourceNode.id,
            target: targetNode.id,
            lineStyle: payload.lineStyle,
            sourceArrow: payload.sourceArrow,
            targetArrow: payload.targetArrow,
            linkId: `${sourceNode.id}_${targetNode.id}`,
            relationships,
        };
        const isEditing = source === 'editLinkModal';
        Swal.fire({
            title: isEditing ? "Editing link" : "Creating link",
            text: "You won't be able to revert this!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: isEditing ? "Update link" : "Create link",
        }).then((result) => {
            if (result.isConfirmed) {
                const existingLinkIndex = data.links.findIndex(link => link.linkId === `${sourceNode.id}_${targetNode.id}` || link.linkId === `${targetNode.id}_${sourceNode.id}`);
                if (existingLinkIndex !== -1) {
                    data.links[existingLinkIndex] = newLink;
                }
                else {
                    data.links.push(newLink);
                }
                this.data = data;
                this.saveGraphDataEvent.emit(data);
                Swal.fire({
                    title: isEditing ? "Link updated" : "Link created",
                    text: `Your link has been ${isEditing ? "edited" : "created"} and graph saved.`,
                    icon: "success"
                });
            }
        });
    }
    async onDeleteNode() {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        Swal.fire({
            title: "Deleting node",
            text: "Deleting a node will save graph data, are you sure? This will also delete all links associated with this node.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Delete node"
        }).then(async (result) => {
            if (result.isConfirmed) {
                const data = await this.dexieService.getGraphData(this.dataId);
                // Remove the node with the matching id
                data.nodes = data.nodes.filter(node => node.id !== this.selectedNodeId);
                // Remove links with matching source or target
                data.links = data.links.filter(link => link.source !== this.selectedNodeId && link.target !== this.selectedNodeId);
                this.data = data;
                this.saveGraphDataEvent.emit(data);
                Swal.fire({
                    title: "Node deleted!",
                    text: "This node has been deleted and graph saved.",
                    icon: "success"
                });
            }
        });
    }
    async onDeleteLink(linkId) {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        Swal.fire({
            title: "Deleting link",
            text: "Deleting a link will save graph data, are you sure?",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Delete link"
        }).then(async (result) => {
            if (result.isConfirmed) {
                const data = await this.dexieService.getGraphData(this.dataId);
                const existingLinkIndex = data.links.findIndex(link => link.linkId === linkId);
                if (existingLinkIndex !== -1) {
                    data.links.splice(existingLinkIndex, 1);
                    this.data = data;
                    this.saveGraphDataEvent.emit(data);
                }
                Swal.fire({
                    title: "Link deleted!",
                    text: "The link has been deleted and graph saved.",
                    icon: "success"
                });
            }
        });
    }
    async onEditLinkLabel() {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        const selectedLink = this.selectedLinkArray()[0];
        if (!selectedLink) {
            console.error('Selected link data is unavailable.');
            return;
        }
        const inputValue = Array.isArray(selectedLink.label)
            ? selectedLink.label.join(', ')
            : selectedLink.label ?? '';
        const sourceId = typeof selectedLink.source === 'string'
            ? selectedLink.source
            : selectedLink.source.id;
        const targetId = typeof selectedLink.target === 'string'
            ? selectedLink.target
            : selectedLink.target.id;
        Swal.fire({
            title: "Editing a link label will save graph data, are you sure?",
            input: "text",
            inputValue,
            inputValidator: (value) => value.trim().length > 0 ? undefined : "A link label must contain at least one character.",
            text: "You won't be able to revert this!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Update link label"
        }).then(async (result) => {
            if (result.isConfirmed) {
                if (typeof result.value !== 'string') {
                    console.error('The updated link label is invalid.');
                    return;
                }
                selectedLink.label = result.value;
                // Retrieve the saved graph data from Dexie
                const data = await this.dexieService.getGraphData(this.dataId);
                // Find the link in the data using source and target IDs
                const link = data.links.find(link => (link.source === sourceId && link.target === targetId) ||
                    (link.source === targetId && link.target === sourceId));
                if (link) {
                    // Find the relationship with the same labelIndex
                    const relationship = link.relationships.find(rel => rel.labelIndex === selectedLink.labelIndex);
                    if (relationship) {
                        // Update the label in the matched object
                        relationship.label = result.value;
                    }
                    this.data = data;
                    this.saveGraphDataEvent.emit(data);
                }
                else {
                    console.error('Link not found.');
                }
                Swal.fire({
                    title: "Link label updated!",
                    text: "Your link label has been updated and graph saved.",
                    icon: "success"
                });
            }
        });
    }
    handleEditLinksEvent(event) {
        if (event.open) {
            this.editLinksData = { ...event.data, dataId: this.dataId };
            this.modalsComponent.openModal(this.modalsComponent.editLinksModal, this.editLinksData);
        }
    }
    handleCreateLinksEvent(event) {
        if (event.open) {
            // Make sure that the source is always the smaller ID
            const sortedData = event.data.sort((a, b) => Number(a.id) - Number(b.id));
            this.editLinksData = Object.assign(sortedData, { dataId: this.dataId });
            this.modalsComponent.openModal(this.modalsComponent.createLinkModal, this.editLinksData);
        }
    }
    async handleEditNodesEvent(event) {
        if (event) {
            this.modalsComponent.openModal(this.modalsComponent.editNodeModal);
            const data = await this.dexieService.getGraphData(this.dataId);
            this.editNodeData = data.nodes.find(node => node.id === this.selectedNodeId) || null;
        }
    }
    async resetGraph() {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        const data = await this.dexieService.getGraphData(this.dataId);
        this.disableButtons(true);
        this.visualiserGraphService.resetGraph(data, this.graphElement.nativeElement, this.zoom, this.zoomToFit);
    }
    async applyLayout() {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        const data = await this.dexieService.getGraphData(this.dataId);
        const newDagreLayout = this.dagreNodesOnlyLayout.initRenderLayout(data);
        this.visualiserGraphService.resetGraph(newDagreLayout, this.graphElement.nativeElement, this.zoom, this.zoomToFit);
        this.enableButtons();
    }
    disableButtons(disabled) {
        document.querySelectorAll('#save_graph, #reset_graph').forEach(btn => {
            btn.setAttribute('disabled', String(disabled));
        });
    }
    enableButtons() {
        const saveBtn = document.getElementById('save_graph');
        const resetBtn = document.getElementById('reset_graph');
        if (!saveBtn || !resetBtn) {
            console.error('Graph action buttons are unavailable.');
            return;
        }
        saveBtn.removeAttribute('disabled');
        resetBtn.removeAttribute('disabled');
    }
    ngAfterViewInit() {
        this.registerDragElement();
    }
    registerDragElement() {
        const elmnt = document.getElementById('draggable');
        if (!elmnt) {
            console.error('Draggable graph controls are unavailable.');
            return;
        }
        let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
        const dragMouseDown = (e) => {
            // Prevent any default behavior
            e.preventDefault();
            // Get the mouse cursor position at startup
            pos3 = e.clientX;
            pos4 = e.clientY;
            // Set up mouse event listeners
            document.onmouseup = closeDragElement;
            document.onmousemove = elementDrag;
        };
        const elementDrag = (e) => {
            this.buttonBarRightPosition = null;
            // Calculate the new cursor position
            pos1 = pos3 - e.clientX;
            pos2 = pos4 - e.clientY;
            pos3 = e.clientX;
            pos4 = e.clientY;
            // Limit the element's movement within the boundaries of the page
            const maxWidth = this.width - elmnt.offsetWidth;
            const maxHeight = window.innerHeight - elmnt.offsetHeight;
            let newLeft = elmnt.offsetLeft - pos1;
            let newTop = elmnt.offsetTop - pos2;
            newLeft = Math.max(0, Math.min(newLeft, maxWidth));
            newTop = Math.max(0, Math.min(newTop, maxHeight));
            // Set the element's new position
            elmnt.style.left = `${newLeft}px`;
            elmnt.style.top = `${newTop}px`;
        };
        const closeDragElement = () => {
            /* stop moving when mouse button is released:*/
            document.onmouseup = null;
            document.onmousemove = null;
        };
        const handle = document.getElementById(`${elmnt.id}Handle`);
        if (handle) {
            /* if present, the header is where you move the DIV from:*/
            handle.onmousedown = dragMouseDown;
        }
        else {
            /* otherwise, move the DIV from anywhere inside the DIV:*/
            elmnt.onmousedown = dragMouseDown;
        }
    }
    openModal(modal) {
        const modalTemplate = this.modalsComponent[modal];
        if (modalTemplate) {
            this.modalsComponent.openModal(modalTemplate);
        }
        else {
            console.error(`Modal template ${modal} is not available.`);
        }
    }
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: VisualiserGraphComponent, deps: [{ token: i1.VisualiserGraphService }, { token: i2.DagreNodesOnlyLayout }, { token: i3.DexieService }, { token: i0.DestroyRef }], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "17.0.0", version: "18.2.14", type: VisualiserGraphComponent, selector: "visualiser-graph", inputs: { readOnly: "readOnly", zoom: "zoom", controls: "controls", zoomToFit: "zoomToFit", data: "data" }, outputs: { saveGraphDataEvent: "saveGraphDataEvent" }, viewQueries: [{ propertyName: "graphElement", first: true, predicate: ["svgId"], descendants: true }, { propertyName: "contextMenu", first: true, predicate: ContextMenusComponent, descendants: true }, { propertyName: "modalsComponent", first: true, predicate: ModalsComponent, descendants: true }], ngImport: i0, template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize()\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    @if (controls) {\n      <div>\n        <div class=\"d-flex justify-content-end\">\n          <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n            <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Move toolbar\">\n              <i class=\"bi bi-grip-vertical\"></i>\n            </button>\n            <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Dagre layout\" (click)=\"applyLayout()\">\n              <i class=\"bi bi-diagram-3\"></i>\n            </button>\n            <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Save data\" (click)=\"onConfirmSave()\">\n              <i class=\"bi bi-save\"></i>\n            </button>\n            <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Reset data\" (click)=\"resetGraph()\">\n              <i class=\"bi bi-skip-backward\"></i>\n            </button>\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom in\" id=\"zoom_in\">\n                <i class=\"bi bi-zoom-in\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom out\" id=\"zoom_out\">\n                <i class=\"bi bi-zoom-out\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n                <i class=\"bi bi-arrow-counterclockwise\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom to fit\" id=\"zoom_to_fit\">\n                <i class=\"bi bi-arrows-fullscreen\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Select all\" id=\"select_all\">\n                <i class=\"bi bi-grid-fill\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Invert selection\" id=\"toggle_selection\">\n                <i class=\"bi bi-ui-checks-grid\"></i>\n              </button>\n            }\n            <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Toggle search\" id=\"toggle_search\"\n              [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n              (click)=\"toggleSearch()\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n        </div>\n        <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n          <div class=\"input-group-prepend\">\n            <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Previous\" disabled>\n              <i class=\"bi bi-arrow-left-square\"></i>\n            </button>\n            <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Next\" disabled>\n              <i class=\"bi bi-arrow-right-square\"></i>\n            </button>\n          </div>\n          <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n            aria-describedby=\"search\" />\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Search\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Clear\" disabled>\n              clear\n            </button>\n          </div>\n        </div>\n      </div>\n    }\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  @if (zoom) {\n    <div class=\"zoomIndicator\">\n      <span id=\"zoom_level\"></span>\n    </div>\n  }\n\n  <app-context-menus\n    (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n    (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n    (createLinkContextMenuEvent)=\"handleCreateLinksEvent($event)\"\n    (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n    (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n    [editNodeData]=\"editNodeData\"\n    [editLinksData]=\"editLinksData\"\n    (createEditLinkEvent)=\"onCreateEditLink($event)\"\n    (createEditNodeEvent)=\"onCreateEditNode($event)\"\n    (deleteLinkEvent)=\"onDeleteLink($event)\"\n    (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (click)=\"dismissContextMenu()\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"], dependencies: [{ kind: "directive", type: i4.NgClass, selector: "[ngClass]", inputs: ["class", "ngClass"] }, { kind: "component", type: i5.ContextMenusComponent, selector: "app-context-menus", outputs: ["editNodeContextMenuEvent", "findCreateNodesContextMenuEvent", "createLinkContextMenuEvent", "editLinkLabelContextMenuEvent", "editLinksContextMenuEvent"] }, { kind: "component", type: i6.ModalsComponent, selector: "app-modals", inputs: ["editNodeData", "editLinksData"], outputs: ["closeModalEvent", "createEditLinkEvent", "createEditNodeEvent", "deleteLinkEvent", "deleteNodeEvent"] }] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: VisualiserGraphComponent, decorators: [{
            type: Component,
            args: [{ selector: 'visualiser-graph', template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize()\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    @if (controls) {\n      <div>\n        <div class=\"d-flex justify-content-end\">\n          <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n            <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Move toolbar\">\n              <i class=\"bi bi-grip-vertical\"></i>\n            </button>\n            <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Dagre layout\" (click)=\"applyLayout()\">\n              <i class=\"bi bi-diagram-3\"></i>\n            </button>\n            <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Save data\" (click)=\"onConfirmSave()\">\n              <i class=\"bi bi-save\"></i>\n            </button>\n            <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Reset data\" (click)=\"resetGraph()\">\n              <i class=\"bi bi-skip-backward\"></i>\n            </button>\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom in\" id=\"zoom_in\">\n                <i class=\"bi bi-zoom-in\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom out\" id=\"zoom_out\">\n                <i class=\"bi bi-zoom-out\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n                <i class=\"bi bi-arrow-counterclockwise\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom to fit\" id=\"zoom_to_fit\">\n                <i class=\"bi bi-arrows-fullscreen\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Select all\" id=\"select_all\">\n                <i class=\"bi bi-grid-fill\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Invert selection\" id=\"toggle_selection\">\n                <i class=\"bi bi-ui-checks-grid\"></i>\n              </button>\n            }\n            <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Toggle search\" id=\"toggle_search\"\n              [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n              (click)=\"toggleSearch()\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n        </div>\n        <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n          <div class=\"input-group-prepend\">\n            <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Previous\" disabled>\n              <i class=\"bi bi-arrow-left-square\"></i>\n            </button>\n            <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Next\" disabled>\n              <i class=\"bi bi-arrow-right-square\"></i>\n            </button>\n          </div>\n          <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n            aria-describedby=\"search\" />\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Search\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Clear\" disabled>\n              clear\n            </button>\n          </div>\n        </div>\n      </div>\n    }\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  @if (zoom) {\n    <div class=\"zoomIndicator\">\n      <span id=\"zoom_level\"></span>\n    </div>\n  }\n\n  <app-context-menus\n    (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n    (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n    (createLinkContextMenuEvent)=\"handleCreateLinksEvent($event)\"\n    (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n    (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n    [editNodeData]=\"editNodeData\"\n    [editLinksData]=\"editLinksData\"\n    (createEditLinkEvent)=\"onCreateEditLink($event)\"\n    (createEditNodeEvent)=\"onCreateEditNode($event)\"\n    (deleteLinkEvent)=\"onDeleteLink($event)\"\n    (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (click)=\"dismissContextMenu()\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"] }]
        }], ctorParameters: () => [{ type: i1.VisualiserGraphService }, { type: i2.DagreNodesOnlyLayout }, { type: i3.DexieService }, { type: i0.DestroyRef }], propDecorators: { graphElement: [{
                type: ViewChild,
                args: ['svgId']
            }], contextMenu: [{
                type: ViewChild,
                args: [ContextMenusComponent]
            }], saveGraphDataEvent: [{
                type: Output
            }], readOnly: [{
                type: Input
            }], zoom: [{
                type: Input
            }], controls: [{
                type: Input
            }], zoomToFit: [{
                type: Input
            }], modalsComponent: [{
                type: ViewChild,
                args: [ModalsComponent]
            }], data: [{
                type: Input
            }] } });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuaHRtbCJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSxPQUFPLEVBQ0wsU0FBUyxFQUdULFNBQVMsRUFFVCxLQUFLLEVBQ0wsTUFBTSxFQUNOLFlBQVksR0FHYixNQUFNLGVBQWUsQ0FBQztBQUN2QixPQUFPLEVBQUUsa0JBQWtCLEVBQUUsUUFBUSxFQUFFLE1BQU0sNEJBQTRCLENBQUM7QUFDMUUsT0FBTyxFQUFFLEtBQUssRUFBRSxNQUFNLE1BQU0sQ0FBQztBQUc3QixPQUFPLEVBQUUscUJBQXFCLEVBQUUsTUFBTSwwQ0FBMEMsQ0FBQztBQUVqRixPQUFPLEVBQUUsZUFBZSxFQUFFLE1BQU0sNEJBQTRCLENBQUM7QUFHN0QsT0FBTyxJQUFJLE1BQU0sYUFBYSxDQUFBOzs7Ozs7OztBQWM5QixNQUFNLE9BQU8sd0JBQXdCO0lBc0J4QjtJQUNBO0lBQ0Q7SUFDQTtJQXhCVSxZQUFZLENBQTZCO0lBQ3BCLFdBQVcsQ0FBeUI7SUFDbkUsa0JBQWtCLEdBQUcsSUFBSSxZQUFZLEVBQVEsQ0FBQztJQUN4QyxrQkFBa0IsQ0FBaUI7SUFDNUMsY0FBYyxHQUFrQixJQUFJLENBQUM7SUFDNUIsaUJBQWlCLENBQW1DO0lBQzdELGFBQWEsR0FBZ0IsSUFBSSxDQUFDO0lBQ2xDLEtBQUssR0FBRyxDQUFDLENBQUM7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LENBQUMsU0FBUyxDQUFDLGFBQWEsQ0FBQyxDQUFDO1FBQ2hELENBQUM7YUFBTSxDQUFDO1lBQ04sT0FBTyxDQUFDLEtBQUssQ0FBQyxrQkFBa0IsS0FBSyxvQkFBb0IsQ0FBQyxDQUFDO1FBQzdELENBQUM7SUFDSCxDQUFDO3dHQWpwQlUsd0JBQXdCOzRGQUF4Qix3QkFBd0IsZ1dBRXhCLHFCQUFxQixrRkFrQnJCLGVBQWUsZ0RDdkQ1QixnK0xBeUhNOzs0RkR0Rk8sd0JBQXdCO2tCQUxwQyxTQUFTOytCQUNFLGtCQUFrQjtrTEFLUixZQUFZO3NCQUEvQixTQUFTO3VCQUFDLE9BQU87Z0JBQ3VCLFdBQVc7c0JBQW5ELFNBQVM7dUJBQUMscUJBQXFCO2dCQUN0QixrQkFBa0I7c0JBQTNCLE1BQU07Z0JBYUUsUUFBUTtzQkFBaEIsS0FBSztnQkFDRyxJQUFJO3NCQUFaLEtBQUs7Z0JBQ0csUUFBUTtzQkFBaEIsS0FBSztnQkFDRyxTQUFTO3NCQUFqQixLQUFLO2dCQUM2QixlQUFlO3NCQUFqRCxTQUFTO3VCQUFDLGVBQWU7Z0JBZXRCLElBQUk7c0JBRFAsS0FBSyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7XG4gIENvbXBvbmVudCxcbiAgRGVzdHJveVJlZixcbiAgU2lnbmFsLFxuICBWaWV3Q2hpbGQsXG4gIEVsZW1lbnRSZWYsXG4gIElucHV0LFxuICBPdXRwdXQsXG4gIEV2ZW50RW1pdHRlcixcbiAgT25Jbml0LFxuICBBZnRlclZpZXdJbml0LFxufSBmcm9tICdAYW5ndWxhci9jb3JlJztcbmltcG9ydCB7IHRha2VVbnRpbERlc3Ryb3llZCwgdG9TaWduYWwgfSBmcm9tICdAYW5ndWxhci9jb3JlL3J4anMtaW50ZXJvcCc7XG5pbXBvcnQgeyBtZXJnZSB9IGZyb20gJ3J4anMnO1xuaW1wb3J0IHsgVmlzdWFsaXNlckdyYXBoU2VydmljZSB9IGZyb20gJy4uL3NlcnZpY2VzL3Zpc3VhbGlzZXItZ3JhcGguc2VydmljZSc7XG5pbXBvcnQgeyBEYWdyZU5vZGVzT25seUxheW91dCB9IGZyb20gJy4uL3NlcnZpY2VzL2RhZ3JlLWxheW91dC5zZXJ2aWNlJztcbmltcG9ydCB7IENvbnRleHRNZW51c0NvbXBvbmVudCB9IGZyb20gJy4uL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQnO1xuaW1wb3J0IHsgRGF0YSwgRWRpdExpbmtzRGF0YSwgTGluaywgTm9kZSwgUmVsYXRpb25zaGlwIH0gZnJvbSAnLi4vLi4vbW9kZWxzL2RhdGEuaW50ZXJmYWNlJztcbmltcG9ydCB7IE1vZGFsc0NvbXBvbmVudCB9IGZyb20gJy4uL21vZGFscy9tb2RhbHMuY29tcG9uZW50JztcbmltcG9ydCB7IEVkaXRMaW5rRm9ybURhdGEgfSBmcm9tICcuLi9tb2RhbHMvbW9kYWxzLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBEZXhpZVNlcnZpY2UgfSBmcm9tICcuLi8uLi9kYi9ncmFwaERhdGFiYXNlJztcbmltcG9ydCBTd2FsIGZyb20gJ3N3ZWV0YWxlcnQyJ1xuXG5pbnRlcmZhY2UgU2VsZWN0ZWRWaXN1YWxpc2VyTGluayB7XG4gIGxhYmVsPzogc3RyaW5nIHwgc3RyaW5nW107XG4gIGxhYmVsSW5kZXg/OiBudW1iZXI7XG4gIHNvdXJjZTogc3RyaW5nIHwgTm9kZTtcbiAgdGFyZ2V0OiBzdHJpbmcgfCBOb2RlO1xufVxuXG5AQ29tcG9uZW50KHtcbiAgc2VsZWN0b3I6ICd2aXN1YWxpc2VyLWdyYXBoJyxcbiAgdGVtcGxhdGVVcmw6IFwiLi92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudC5odG1sXCIsXG4gIHN0eWxlVXJsczogW1wiLi92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudC5zY3NzXCJdLFxufSlcbmV4cG9ydCBjbGFzcyBWaXN1YWxpc2VyR3JhcGhDb21wb25lbnQgaW1wbGVtZW50cyBPbkluaXQsIEFmdGVyVmlld0luaXQge1xuICBAVmlld0NoaWxkKCdzdmdJZCcpIGdyYXBoRWxlbWVudCE6IEVsZW1lbnRSZWY8U1ZHU1ZHRWxlbWVudD47XG4gIEBWaWV3Q2hpbGQoQ29udGV4dE1lbnVzQ29tcG9uZW50KSBwdWJsaWMgY29udGV4dE1lbnUhOiBDb250ZXh0TWVudXNDb21wb25lbnQ7XG4gIEBPdXRwdXQoKSBzYXZlR3JhcGhEYXRhRXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPERhdGE+KCk7XG4gIHB1YmxpYyByZWFkb25seSBzZWxlY3RlZE5vZGVzQXJyYXk6IFNpZ25hbDxOb2RlW10+O1xuICBwdWJsaWMgc2VsZWN0ZWROb2RlSWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgcmVhZG9ubHkgc2VsZWN0ZWRMaW5rQXJyYXk6IFNpZ25hbDxTZWxlY3RlZFZpc3VhbGlzZXJMaW5rW10+O1xuICBwdWJsaWMgc2F2ZUdyYXBoRGF0YTogRGF0YSB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgd2lkdGggPSAwO1xuICBwdWJsaWMgc2hvd1NlYXJjaDogYm9vbGVhbiA9IGZhbHNlO1xuICBwdWJsaWMgc2F2ZWRHcmFwaERhdGE6IERhdGEgfCBudWxsID0gbnVsbDtcbiAgcHVibGljIGRhdGFJZCA9ICcnO1xuICBwdWJsaWMgc2hvd0NvbmZpcm1hdGlvbjogYm9vbGVhbiA9IGZhbHNlO1xuICBwdWJsaWMgYnV0dG9uQmFyUmlnaHRQb3NpdGlvbjogc3RyaW5nIHwgbnVsbCA9ICcwJztcbiAgcHVibGljIGVkaXRMaW5rc0RhdGE6IEVkaXRMaW5rc0RhdGEgfCBudWxsID0gbnVsbDtcbiAgcHVibGljIGVkaXROb2RlRGF0YTogTm9kZSB8IG51bGwgPSBudWxsO1xuICBASW5wdXQoKSByZWFkT25seTogYm9vbGVhbiA9IGZhbHNlO1xuICBASW5wdXQoKSB6b29tOiBib29sZWFuID0gdHJ1ZTtcbiAgQElucHV0KCkgY29udHJvbHM6IGJvb2xlYW4gPSB0cnVlO1xuICBASW5wdXQoKSB6b29tVG9GaXQ6IGJvb2xlYW4gPSBmYWxzZTtcbiAgQFZpZXdDaGlsZChNb2RhbHNDb21wb25lbnQpIHB1YmxpYyBtb2RhbHNDb21wb25lbnQhOiBNb2RhbHNDb21wb25lbnQ7XG4gIGNvbnN0cnVjdG9yKFxuICAgIHJlYWRvbmx5IHZpc3VhbGlzZXJHcmFwaFNlcnZpY2U6IFZpc3VhbGlzZXJHcmFwaFNlcnZpY2UsXG4gICAgcmVhZG9ubHkgZGFncmVOb2Rlc09ubHlMYXlvdXQ6IERhZ3JlTm9kZXNPbmx5TGF5b3V0LFxuICAgIHByaXZhdGUgZGV4aWVTZXJ2aWNlOiBEZXhpZVNlcnZpY2UsXG4gICAgcHJpdmF0ZSBkZXN0cm95UmVmOiBEZXN0cm95UmVmXG4gICkge1xuICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5ID0gdG9TaWduYWwodmlzdWFsaXNlckdyYXBoU2VydmljZS5zZWxlY3RlZE5vZGVzQXJyYXksIHsgaW5pdGlhbFZhbHVlOiBbXSB9KTtcbiAgICB0aGlzLnNlbGVjdGVkTGlua0FycmF5ID0gdG9TaWduYWwoXG4gICAgICBtZXJnZSh2aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnNlbGVjdGVkTGlua0FycmF5LCB2aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLmRibENsaWNrTGlua1BheWxvYWQpLFxuICAgICAgeyBpbml0aWFsVmFsdWU6IFtdIH1cbiAgICApO1xuICB9XG5cbiAgQElucHV0KClcbiAgc2V0IGRhdGEoZGF0YTogRGF0YSkge1xuICAgIGlmICghZGF0YSB8fCAhZGF0YS5kYXRhSWQpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0ludmFsaWQgZGF0YSBpbnB1dCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuc2F2ZWRHcmFwaERhdGEgPSBkYXRhO1xuICAgIHRoaXMuZGF0YUlkID0gZGF0YS5kYXRhSWQ7XG5cbiAgICAvLyBUaW1lb3V0OiBUaGUgaW5wdXQgYXJyaXZlcyBiZWZvcmUgdGhlIHN2ZyBpcyByZW5kZXJlZCwgdGhlcmVmb3JlIHRoZSBuYXRpdmVFbGVtZW50IGRvZXMgbm90IGV4aXN0XG4gICAgc2V0VGltZW91dChhc3luYyAoKSA9PiB7XG4gICAgICB0aGlzLmRhZ3JlTm9kZXNPbmx5TGF5b3V0LnJlbmRlckxheW91dChkYXRhKTtcbiAgICAgIC8vIFRha2UgYSBjb3B5IG9mIGlucHV0IGZvciByZXNldFxuICAgICAgYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2Uuc2F2ZUdyYXBoRGF0YShkYXRhKTtcblxuICAgICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnVwZGF0ZShcbiAgICAgICAgZGF0YSxcbiAgICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgICAgdGhpcy56b29tLFxuICAgICAgICB0aGlzLnpvb21Ub0ZpdFxuICAgICAgKTtcbiAgICB9LCA1MDApO1xuICB9XG5cbiAgcHVibGljIG5nT25Jbml0KCkge1xuICAgIHRoaXMuYnV0dG9uQmFyUmlnaHRQb3NpdGlvbiA9ICcwJztcbiAgICB0aGlzLnVwZGF0ZVdpZHRoKCk7XG5cbiAgICAvLyBJbml0aWFsaXplIHdpdGggZGVmYXVsdCBlbXB0eSBkYXRhIGlmIG5vIGRhdGEgaXMgcHJvdmlkZWRcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUud2FybignTm8gZGF0YSBwcm92aWRlZCwgdXNpbmcgZW1wdHkgZGF0YSBzZXQnKTtcbiAgICAgIHRoaXMuZGF0YSA9IHtcbiAgICAgICAgZGF0YUlkOiAnMScsXG4gICAgICAgIG5vZGVzOiBbXSxcbiAgICAgICAgbGlua3M6IFtdLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGRvdWJsZS1jbGljayBub2RlIHBheWxvYWRcbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UuZGJsQ2xpY2tOb2RlUGF5bG9hZC5waXBlKHRha2VVbnRpbERlc3Ryb3llZCh0aGlzLmRlc3Ryb3lSZWYpKS5zdWJzY3JpYmUoXG4gICAgICAoZGJsQ2xpY2tOb2RlUGF5bG9hZCkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gZGJsQ2xpY2tOb2RlUGF5bG9hZFswXT8uaWQgPz8gbnVsbDtcbiAgICAgICAgaWYoIXRoaXMucmVhZE9ubHkpIHtcbiAgICAgICAgdGhpcy5oYW5kbGVFZGl0Tm9kZXNFdmVudCh0cnVlKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICk7XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGRvdWJsZS1jbGljayBMaW5rIHBheWxvYWRcbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UuZGJsQ2xpY2tMaW5rUGF5bG9hZC5waXBlKHRha2VVbnRpbERlc3Ryb3llZCh0aGlzLmRlc3Ryb3lSZWYpKS5zdWJzY3JpYmUoXG4gICAgICAoKSA9PiB7XG4gICAgICAgIGlmKCF0aGlzLnJlYWRPbmx5KSB7XG4gICAgICAgIHRoaXMub25FZGl0TGlua0xhYmVsKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICApO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZVNlYXJjaCgpIHtcbiAgICB0aGlzLnNob3dTZWFyY2ggPSAhdGhpcy5zaG93U2VhcmNoO1xuXG4gICAgaWYgKHRoaXMuc2hvd1NlYXJjaCkge1xuICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgIGNvbnN0IGZpZWxkID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3NlYXJjaElucHV0JykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICAgICAgaWYgKGZpZWxkKSB7XG4gICAgICAgICAgZmllbGQuZm9jdXMoKTtcbiAgICAgICAgICBmaWVsZC5zZXRTZWxlY3Rpb25SYW5nZSgwLCAwKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKCdTZWFyY2ggaW5wdXQgbm90IGZvdW5kLicpO1xuICAgICAgICB9XG4gICAgICB9LCAwKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgb25SZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy51cGRhdGVXaWR0aCgpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZVdpZHRoKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGFnZUlkJyk7XG4gICAgaWYgKCFwYWdlKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBncmFwaCBwYWdlIGVsZW1lbnQgaXMgdW5hdmFpbGFibGUuJyk7XG4gICAgfVxuICAgIHRoaXMud2lkdGggPSBwYWdlLm9mZnNldFdpZHRoO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIHZpc3VhbGlzZXJDb250ZXh0TWVudXMoZXZlbnQ6IE1vdXNlRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5yZWFkT25seSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGxldCBjb250ZXh0TWVudVR5cGU6ICdsaW5rcycgfCAnbm9kZScgfCAnbGluay1sYWJlbCcgfCAnYmFja2dyb3VuZCcgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgaXRlbTogeyBncmFwaERhdGE6IERhdGE7IHNlbGVjdGVkTm9kZXM6IE5vZGVbXSB9IHwgdW5kZWZpbmVkO1xuICAgIGNvbnN0IHRhcmdldEVsID0gZXZlbnQudGFyZ2V0O1xuICAgIGlmICghKHRhcmdldEVsIGluc3RhbmNlb2YgRWxlbWVudCkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgbG9jYWxOYW1lID0gdGFyZ2V0RWwubG9jYWxOYW1lO1xuICAgIGNvbnN0IHBhcmVudEVsZW1lbnQgPSB0YXJnZXRFbC5wYXJlbnRFbGVtZW50IGFzIChFbGVtZW50ICYgeyBfX2RhdGFfXz86IE5vZGUgfSkgfCBudWxsO1xuICAgIGNvbnN0IHBhcmVudE5vZGVJZCA9IHBhcmVudEVsZW1lbnQ/LmlkID8/ICcnO1xuICAgIGNvbnN0IGRhdGEgPSBwYXJlbnRFbGVtZW50Py5fX2RhdGFfXztcbiAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gdGFyZ2V0RWwuaWQgfHwgZGF0YT8uaWQgfHwgbnVsbDtcblxuICAgIGxldCBzZWxlY3RlZE5vZGVzQ29udGV4dDogeyBncmFwaERhdGE6IERhdGE7IHNlbGVjdGVkTm9kZXM6IE5vZGVbXSB9IHwgdW5kZWZpbmVkO1xuICAgIGlmICh0aGlzLnNlbGVjdGVkTm9kZXNBcnJheSgpLmxlbmd0aCA9PT0gMikge1xuICAgICAgY29udGV4dE1lbnVUeXBlID0gJ2xpbmtzJztcbiAgICAgIHNlbGVjdGVkTm9kZXNDb250ZXh0ID0ge1xuICAgICAgICBncmFwaERhdGE6IHRoaXMuc2F2ZWRHcmFwaERhdGEsXG4gICAgICAgIHNlbGVjdGVkTm9kZXM6IHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5KClcbiAgICAgIH07XG4gICAgICBpdGVtID0gc2VsZWN0ZWROb2Rlc0NvbnRleHQ7XG4gICAgfSBlbHNlIHtcbiAgICAgIGlmIChsb2NhbE5hbWUgPT09ICd0ZXh0JyB8fCBsb2NhbE5hbWUgPT09ICdpbWFnZScgfHwgcGFyZW50Tm9kZUlkID09PSAnbm9kZVRleHQnKSB7XG4gICAgICAgIGNvbnRleHRNZW51VHlwZSA9ICdub2RlJztcbiAgICAgIH0gZWxzZSBpZiAobG9jYWxOYW1lID09PSAndGV4dFBhdGgnKSB7XG4gICAgICAgIGNvbnRleHRNZW51VHlwZSA9ICdsaW5rLWxhYmVsJztcbiAgICAgIH0gZWxzZSBpZiAobG9jYWxOYW1lID09PSAnc3ZnJykge1xuICAgICAgICBjb250ZXh0TWVudVR5cGUgPSAnYmFja2dyb3VuZCc7XG4gICAgICB9XG4gICAgfVxuXG4gICAgZXZlbnQuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcblxuICAgIGlmIChjb250ZXh0TWVudVR5cGUpIHtcbiAgICAgIHRoaXMuY29udGV4dE1lbnUub3Blbk1lbnUoY29udGV4dE1lbnVUeXBlLCBldmVudCwgaXRlbSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuY29udGV4dE1lbnUuY2xvc2VNZW51KCk7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGNvbnRleHQgbWVudSBpdGVtcyBiYXNlZCBvbiBkYXRhIGZyb20gRGV4aWVcbiAgICBjb25zdCB1cGRhdGVkRGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgaWYgKHNlbGVjdGVkTm9kZXNDb250ZXh0KSB7XG4gICAgICBzZWxlY3RlZE5vZGVzQ29udGV4dC5ncmFwaERhdGEgPSB1cGRhdGVkRGF0YTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgZGlzbWlzc0NvbnRleHRNZW51KCk6IHZvaWQge1xuICAgIHRoaXMuY29udGV4dE1lbnUuY2xvc2VNZW51KCk7XG4gIH1cblxuICBwdWJsaWMgZmluZENyZWF0ZU5vZGVzRXZlbnQoYWN0aW9uOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAoYWN0aW9uID09PSAnZmluZE5vZGVzJykge1xuICAgICAgdGhpcy50b2dnbGVTZWFyY2goKTtcbiAgICB9IGVsc2UgaWYgKGFjdGlvbiA9PT0gJ2NyZWF0ZU5vZGUnKSB7XG4gICAgICB0aGlzLm9wZW5jcmVhdGVOb2RlTW9kYWwoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9wZW5jcmVhdGVOb2RlTW9kYWwoKTogdm9pZCB7XG4gICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKHRoaXMubW9kYWxzQ29tcG9uZW50LmNyZWF0ZU5vZGVNb2RhbCk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25Db25maXJtU2F2ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBTd2FsLmZpcmUoe1xuICAgICAgdGl0bGU6IFwiU2F2ZSBHcmFwaFwiLFxuICAgICAgdGV4dDogXCJZb3Ugd29uJ3QgYmUgYWJsZSB0byByZXZlcnQgdGhpcyFcIixcbiAgICAgIGljb246IFwid2FybmluZ1wiLFxuICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgIGNvbmZpcm1CdXR0b25Db2xvcjogXCIjMzA4NWQ2XCIsXG4gICAgICBjYW5jZWxCdXR0b25Db2xvcjogXCIjZDMzXCIsXG4gICAgICBjb25maXJtQnV0dG9uVGV4dDogXCJTYXZlXCJcbiAgICB9KS50aGVuKChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnNhdmVHcmFwaERhdGEuc3Vic2NyaWJlKChzYXZlR3JhcGhEYXRhKSA9PiB7XG4gICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhID0gc2F2ZUdyYXBoRGF0YTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgaWYgKCF0aGlzLnNhdmVHcmFwaERhdGEpIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKCdHcmFwaCBkYXRhIGlzIHVuYXZhaWxhYmxlIHRvIHNhdmUuJyk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQodGhpcy5zYXZlR3JhcGhEYXRhKTtcbiAgICAgICAgdGhpcy5kaXNhYmxlQnV0dG9ucyh0cnVlKTtcbiAgICAgICAgdGhpcy5kYXRhID0gdGhpcy5zYXZlR3JhcGhEYXRhO1xuXG4gICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgdGl0bGU6IFwiR3JhcGggc2F2ZWQhXCIsXG4gICAgICAgICAgdGV4dDogXCJZb3VyIGdyYXBoIGhhcyBiZWVuIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ3JlYXRlRWRpdE5vZGUobm9kZURhdGE6IHsgcGF5bG9hZDogTm9kZTsgc291cmNlOiBzdHJpbmcgfSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgXG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgY29uc3QgeyBwYXlsb2FkLCBzb3VyY2UgfSA9IG5vZGVEYXRhO1xuICBcbiAgICAvLyBDaGVjayBpZiB0aGUgbm9kZSBhbHJlYWR5IGV4aXN0c1xuICAgIGNvbnN0IGV4aXN0aW5nTm9kZUluZGV4ID0gZGF0YS5ub2Rlcy5maW5kSW5kZXgobm9kZSA9PiBub2RlLmlkID09PSBwYXlsb2FkLmlkKTtcbiAgXG4gICAgaWYgKGV4aXN0aW5nTm9kZUluZGV4ID09PSAtMSkge1xuICAgICAgLy8gR2VuZXJhdGUgYSB1bmlxdWUgbnVtZXJpYyBJRCBmb3IgdGhlIG5ldyBub2RlXG4gICAgICBsZXQgbmV3SWQ6IG51bWJlcjtcbiAgICAgIGRvIHtcbiAgICAgICAgbmV3SWQgPSBjcnlwdG8uZ2V0UmFuZG9tVmFsdWVzKG5ldyBVaW50MzJBcnJheSgxKSlbMF07XG4gICAgICB9IHdoaWxlIChkYXRhLm5vZGVzLnNvbWUobm9kZSA9PiBub2RlLmlkID09PSBuZXdJZC50b1N0cmluZygpKSk7XG4gIFxuICAgICAgcGF5bG9hZC5pZCA9IG5ld0lkLnRvU3RyaW5nKCk7XG4gICAgfVxuICBcbiAgICBjb25zdCBpc0VkaXRpbmcgPSBzb3VyY2UgPT09ICdlZGl0Tm9kZU1vZGFsJztcbiAgXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIkVkaXRpbmcgbm9kZVwiIDogXCJDcmVhdGluZyBub2RlXCIsXG4gICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBpc0VkaXRpbmcgPyBcIlVwZGF0ZSBub2RlXCIgOiBcIkNyZWF0ZSBub2RlXCJcbiAgICB9KS50aGVuKChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgaWYgKGV4aXN0aW5nTm9kZUluZGV4ICE9PSAtMSkge1xuICAgICAgICAgIC8vIFVwZGF0ZSB0aGUgZXhpc3Rpbmcgbm9kZVxuICAgICAgICAgIGRhdGEubm9kZXNbZXhpc3RpbmdOb2RlSW5kZXhdID0gcGF5bG9hZDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBBZGQgdGhlIG5ldyBub2RlXG4gICAgICAgICAgZGF0YS5ub2Rlcy5wdXNoKHBheWxvYWQpO1xuICAgICAgICB9XG4gIFxuICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGFFdmVudC5lbWl0KGRhdGEpO1xuICBcbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJOb2RlIGVkaXRlZCFcIiA6IFwiTm9kZSBjcmVhdGVkIVwiLFxuICAgICAgICAgIHRleHQ6IGBZb3VyIG5vZGUgaGFzIGJlZW4gJHtpc0VkaXRpbmcgPyBcImVkaXRlZFwiIDogXCJjcmVhdGVkXCJ9IGFuZCBncmFwaCBzYXZlZC5gLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ3JlYXRlRWRpdExpbmsobGlua0RhdGE6IHsgcGF5bG9hZDogRWRpdExpbmtGb3JtRGF0YTsgc291cmNlOiBzdHJpbmcgfSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB7IHBheWxvYWQsIHNvdXJjZSB9ID0gbGlua0RhdGE7XG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgY29uc3QgZWRpdExpbmtzRGF0YSA9IHRoaXMuZWRpdExpbmtzRGF0YTtcbiAgICBsZXQgc291cmNlTm9kZTogTm9kZSB8IHVuZGVmaW5lZDtcbiAgICBsZXQgdGFyZ2V0Tm9kZTogTm9kZSB8IHVuZGVmaW5lZDtcblxuICAgIGlmIChBcnJheS5pc0FycmF5KGVkaXRMaW5rc0RhdGEpICYmIGVkaXRMaW5rc0RhdGEubGVuZ3RoID09PSAyKSB7XG4gICAgICAvLyBUaGUgY3JlYXRlLWxpbmsgZGlhbG9nIHJldGFpbnMgdGhlIGV4YWN0IG5vZGVzIGl0IHdhcyBvcGVuZWQgZm9yLlxuICAgICAgW3NvdXJjZU5vZGUsIHRhcmdldE5vZGVdID0gWy4uLmVkaXRMaW5rc0RhdGFdLnNvcnQoKGEsIGIpID0+IE51bWJlcihhLmlkKSAtIE51bWJlcihiLmlkKSk7XG4gICAgfSBlbHNlIGlmIChlZGl0TGlua3NEYXRhICYmICFBcnJheS5pc0FycmF5KGVkaXRMaW5rc0RhdGEpKSB7XG4gICAgICBzb3VyY2VOb2RlID0gZGF0YS5ub2Rlcy5maW5kKG5vZGUgPT4gbm9kZS5pZCA9PT0gZWRpdExpbmtzRGF0YS5zb3VyY2UpO1xuICAgICAgdGFyZ2V0Tm9kZSA9IGRhdGEubm9kZXMuZmluZChub2RlID0+IG5vZGUuaWQgPT09IGVkaXRMaW5rc0RhdGEudGFyZ2V0KTtcbiAgICB9XG5cbiAgICBpZiAoIXNvdXJjZU5vZGUgfHwgIXRhcmdldE5vZGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0V4YWN0bHkgdHdvIHZhbGlkIG5vZGVzIGFyZSByZXF1aXJlZCB0byBjcmVhdGUgb3IgZWRpdCBhIGxpbmsuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gRmluZCB0aGUgbmV4dCBhdmFpbGFibGUgbGFiZWxJbmRleFxuICAgIGNvbnN0IGFsbEluZGV4ZXMgPSBkYXRhLmxpbmtzLnJlZHVjZTxudW1iZXJbXT4oKGFjYywgbGluaykgPT4ge1xuICAgICAgcmV0dXJuIGFjYy5jb25jYXQobGluay5yZWxhdGlvbnNoaXBzLm1hcChyZWwgPT4gcmVsLmxhYmVsSW5kZXgpKTtcbiAgICB9LCBbXSk7XG4gICAgbGV0IG5leHRJbmRleCA9IE1hdGgubWF4KC4uLmFsbEluZGV4ZXMsIDApICsgMTtcblxuICAgIC8vIE1hcCBvdmVyIHRoZSBsYWJlbHMgYW5kIGxpbmtJY29uIHZhbHVlcywgYXNzdW1pbmcgZWFjaCBsYWJlbCBoYXMgYSBjb3JyZXNwb25kaW5nIGxpbmtJY29uXG4gICAgY29uc3QgcmVsYXRpb25zaGlwczogUmVsYXRpb25zaGlwW10gPSBwYXlsb2FkLmxhYmVsLm1hcCgoaXRlbSkgPT4gKHtcbiAgICAgIGxhYmVsSW5kZXg6IGl0ZW0ubGFiZWxJbmRleCAhPT0gdW5kZWZpbmVkID8gaXRlbS5sYWJlbEluZGV4IDogbmV4dEluZGV4KyssXG4gICAgICBsYWJlbDogaXRlbS5sYWJlbCxcbiAgICAgIHNvdXJjZTogc291cmNlTm9kZS5pZCxcbiAgICAgIHRhcmdldDogdGFyZ2V0Tm9kZS5pZCxcbiAgICAgIGxpbmtJY29uOiBpdGVtLmxpbmtJY29uLFxuICAgICAgbGlua0ljb25Db2xvcjogaXRlbS5saW5rSWNvbkNvbG9yXG4gICAgfSkpO1xuXG4gICAgY29uc3QgbmV3TGluazogTGluayA9IHtcbiAgICAgIHNvdXJjZTogc291cmNlTm9kZS5pZCxcbiAgICAgIHRhcmdldDogdGFyZ2V0Tm9kZS5pZCxcbiAgICAgIGxpbmVTdHlsZTogcGF5bG9hZC5saW5lU3R5bGUsXG4gICAgICBzb3VyY2VBcnJvdzogcGF5bG9hZC5zb3VyY2VBcnJvdyxcbiAgICAgIHRhcmdldEFycm93OiBwYXlsb2FkLnRhcmdldEFycm93LFxuICAgICAgbGlua0lkOiBgJHtzb3VyY2VOb2RlLmlkfV8ke3RhcmdldE5vZGUuaWR9YCxcbiAgICAgIHJlbGF0aW9uc2hpcHMsXG4gICAgfTtcbiAgICBjb25zdCBpc0VkaXRpbmcgPSBzb3VyY2UgPT09ICdlZGl0TGlua01vZGFsJztcbiAgICBTd2FsLmZpcmUoe1xuICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJFZGl0aW5nIGxpbmtcIiA6IFwiQ3JlYXRpbmcgbGlua1wiLFxuICAgICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgICBjb25maXJtQnV0dG9uVGV4dDogaXNFZGl0aW5nID8gXCJVcGRhdGUgbGlua1wiIDogXCJDcmVhdGUgbGlua1wiLFxuICAgIH0pLnRoZW4oKHJlc3VsdCkgPT4ge1xuICAgICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG4gICAgICAgICAgY29uc3QgZXhpc3RpbmdMaW5rSW5kZXggPSBkYXRhLmxpbmtzLmZpbmRJbmRleChsaW5rID0+XG4gICAgICAgICAgICBsaW5rLmxpbmtJZCA9PT0gYCR7c291cmNlTm9kZS5pZH1fJHt0YXJnZXROb2RlLmlkfWAgfHwgbGluay5saW5rSWQgPT09IGAke3RhcmdldE5vZGUuaWR9XyR7c291cmNlTm9kZS5pZH1gXG4gICAgICAgICAgKTtcbiAgICAgICAgICBpZiAoZXhpc3RpbmdMaW5rSW5kZXggIT09IC0xKSB7XG4gICAgICAgICAgICBkYXRhLmxpbmtzW2V4aXN0aW5nTGlua0luZGV4XSA9IG5ld0xpbms7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGRhdGEubGlua3MucHVzaChuZXdMaW5rKTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gIFxuICAgICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJMaW5rIHVwZGF0ZWRcIiA6IFwiTGluayBjcmVhdGVkXCIsXG4gICAgICAgICAgICB0ZXh0OiBgWW91ciBsaW5rIGhhcyBiZWVuICR7aXNFZGl0aW5nID8gXCJlZGl0ZWRcIiA6IFwiY3JlYXRlZFwifSBhbmQgZ3JhcGggc2F2ZWQuYCxcbiAgICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBvbkRlbGV0ZU5vZGUoKSB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIkRlbGV0aW5nIG5vZGVcIixcbiAgICAgIHRleHQ6IFwiRGVsZXRpbmcgYSBub2RlIHdpbGwgc2F2ZSBncmFwaCBkYXRhLCBhcmUgeW91IHN1cmU/IFRoaXMgd2lsbCBhbHNvIGRlbGV0ZSBhbGwgbGlua3MgYXNzb2NpYXRlZCB3aXRoIHRoaXMgbm9kZS5cIixcbiAgICAgIGljb246IFwid2FybmluZ1wiLFxuICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgIGNvbmZpcm1CdXR0b25Db2xvcjogXCIjMzA4NWQ2XCIsXG4gICAgICBjYW5jZWxCdXR0b25Db2xvcjogXCIjZDMzXCIsXG4gICAgICBjb25maXJtQnV0dG9uVGV4dDogXCJEZWxldGUgbm9kZVwiXG4gICAgfSkudGhlbihhc3luYyhyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG5cbiAgICAgICAgLy8gUmVtb3ZlIHRoZSBub2RlIHdpdGggdGhlIG1hdGNoaW5nIGlkXG4gICAgICAgIGRhdGEubm9kZXMgPSBkYXRhLm5vZGVzLmZpbHRlcihub2RlID0+IG5vZGUuaWQgIT09IHRoaXMuc2VsZWN0ZWROb2RlSWQpO1xuXG4gICAgICAgIC8vIFJlbW92ZSBsaW5rcyB3aXRoIG1hdGNoaW5nIHNvdXJjZSBvciB0YXJnZXRcbiAgICAgICAgZGF0YS5saW5rcyA9IGRhdGEubGlua3MuZmlsdGVyKGxpbmsgPT4gbGluay5zb3VyY2UgIT09IHRoaXMuc2VsZWN0ZWROb2RlSWQgJiYgbGluay50YXJnZXQgIT09IHRoaXMuc2VsZWN0ZWROb2RlSWQpO1xuXG4gICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG5cbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogXCJOb2RlIGRlbGV0ZWQhXCIsXG4gICAgICAgICAgdGV4dDogXCJUaGlzIG5vZGUgaGFzIGJlZW4gZGVsZXRlZCBhbmQgZ3JhcGggc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIFxuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uRGVsZXRlTGluayhsaW5rSWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIFN3YWwuZmlyZSh7XG4gICAgICB0aXRsZTogXCJEZWxldGluZyBsaW5rXCIsXG4gICAgICB0ZXh0OiBcIkRlbGV0aW5nIGEgbGluayB3aWxsIHNhdmUgZ3JhcGggZGF0YSwgYXJlIHlvdSBzdXJlP1wiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIkRlbGV0ZSBsaW5rXCJcbiAgICB9KS50aGVuKGFzeW5jKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuXG4gICAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuICAgICAgICBjb25zdCBleGlzdGluZ0xpbmtJbmRleCA9IGRhdGEubGlua3MuZmluZEluZGV4KGxpbmsgPT4gbGluay5saW5rSWQgPT09IGxpbmtJZCk7XG4gICAgICAgIGlmIChleGlzdGluZ0xpbmtJbmRleCAhPT0gLTEpIHtcbiAgICAgICAgICBkYXRhLmxpbmtzLnNwbGljZShleGlzdGluZ0xpbmtJbmRleCwgMSk7XG5cbiAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gICAgICAgIH1cblxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBcIkxpbmsgZGVsZXRlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIlRoZSBsaW5rIGhhcyBiZWVuIGRlbGV0ZWQgYW5kIGdyYXBoIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uRWRpdExpbmtMYWJlbCgpIHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VsZWN0ZWRMaW5rID0gdGhpcy5zZWxlY3RlZExpbmtBcnJheSgpWzBdO1xuICAgIGlmICghc2VsZWN0ZWRMaW5rKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdTZWxlY3RlZCBsaW5rIGRhdGEgaXMgdW5hdmFpbGFibGUuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGlucHV0VmFsdWUgPSBBcnJheS5pc0FycmF5KHNlbGVjdGVkTGluay5sYWJlbClcbiAgICAgID8gc2VsZWN0ZWRMaW5rLmxhYmVsLmpvaW4oJywgJylcbiAgICAgIDogc2VsZWN0ZWRMaW5rLmxhYmVsID8/ICcnO1xuICAgIGNvbnN0IHNvdXJjZUlkID0gdHlwZW9mIHNlbGVjdGVkTGluay5zb3VyY2UgPT09ICdzdHJpbmcnXG4gICAgICA/IHNlbGVjdGVkTGluay5zb3VyY2VcbiAgICAgIDogc2VsZWN0ZWRMaW5rLnNvdXJjZS5pZDtcbiAgICBjb25zdCB0YXJnZXRJZCA9IHR5cGVvZiBzZWxlY3RlZExpbmsudGFyZ2V0ID09PSAnc3RyaW5nJ1xuICAgICAgPyBzZWxlY3RlZExpbmsudGFyZ2V0XG4gICAgICA6IHNlbGVjdGVkTGluay50YXJnZXQuaWQ7XG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIkVkaXRpbmcgYSBsaW5rIGxhYmVsIHdpbGwgc2F2ZSBncmFwaCBkYXRhLCBhcmUgeW91IHN1cmU/XCIsXG4gICAgICBpbnB1dDogXCJ0ZXh0XCIsXG4gICAgICBpbnB1dFZhbHVlLFxuICAgICAgaW5wdXRWYWxpZGF0b3I6ICh2YWx1ZSkgPT5cbiAgICAgICAgdmFsdWUudHJpbSgpLmxlbmd0aCA+IDAgPyB1bmRlZmluZWQgOiBcIkEgbGluayBsYWJlbCBtdXN0IGNvbnRhaW4gYXQgbGVhc3Qgb25lIGNoYXJhY3Rlci5cIixcbiAgICAgIHRleHQ6IFwiWW91IHdvbid0IGJlIGFibGUgdG8gcmV2ZXJ0IHRoaXMhXCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IFwiVXBkYXRlIGxpbmsgbGFiZWxcIlxuICAgIH0pLnRoZW4oYXN5bmMgKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuICAgICAgICAgIGlmICh0eXBlb2YgcmVzdWx0LnZhbHVlICE9PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcignVGhlIHVwZGF0ZWQgbGluayBsYWJlbCBpcyBpbnZhbGlkLicpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgIH1cbiAgICAgICAgICBzZWxlY3RlZExpbmsubGFiZWwgPSByZXN1bHQudmFsdWU7XG5cbiAgICAgICAgICAvLyBSZXRyaWV2ZSB0aGUgc2F2ZWQgZ3JhcGggZGF0YSBmcm9tIERleGllXG4gICAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG5cbiAgICAgICAgICAvLyBGaW5kIHRoZSBsaW5rIGluIHRoZSBkYXRhIHVzaW5nIHNvdXJjZSBhbmQgdGFyZ2V0IElEc1xuICAgICAgICAgIGNvbnN0IGxpbmsgPSBkYXRhLmxpbmtzLmZpbmQobGluayA9PlxuICAgICAgICAgICAgKGxpbmsuc291cmNlID09PSBzb3VyY2VJZCAmJiBsaW5rLnRhcmdldCA9PT0gdGFyZ2V0SWQpIHx8XG4gICAgICAgICAgICAobGluay5zb3VyY2UgPT09IHRhcmdldElkICYmIGxpbmsudGFyZ2V0ID09PSBzb3VyY2VJZClcbiAgICAgICAgICApO1xuXG4gICAgICAgICAgaWYgKGxpbmspIHtcbiAgICAgICAgICAgIC8vIEZpbmQgdGhlIHJlbGF0aW9uc2hpcCB3aXRoIHRoZSBzYW1lIGxhYmVsSW5kZXhcbiAgICAgICAgICAgIGNvbnN0IHJlbGF0aW9uc2hpcCA9IGxpbmsucmVsYXRpb25zaGlwcy5maW5kKHJlbCA9PiByZWwubGFiZWxJbmRleCA9PT0gc2VsZWN0ZWRMaW5rLmxhYmVsSW5kZXgpO1xuICAgICAgICAgICAgaWYgKHJlbGF0aW9uc2hpcCkge1xuICAgICAgICAgICAgICAvLyBVcGRhdGUgdGhlIGxhYmVsIGluIHRoZSBtYXRjaGVkIG9iamVjdFxuICAgICAgICAgICAgICByZWxhdGlvbnNoaXAubGFiZWwgPSByZXN1bHQudmFsdWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcignTGluayBub3QgZm91bmQuJyk7XG4gICAgICAgICAgfVxuXG4gICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgdGl0bGU6IFwiTGluayBsYWJlbCB1cGRhdGVkIVwiLFxuICAgICAgICAgIHRleHQ6IFwiWW91ciBsaW5rIGxhYmVsIGhhcyBiZWVuIHVwZGF0ZWQgYW5kIGdyYXBoIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGhhbmRsZUVkaXRMaW5rc0V2ZW50KGV2ZW50OiB7IG9wZW46IGJvb2xlYW47IGRhdGE6IExpbmsgfSkge1xuICAgIGlmIChldmVudC5vcGVuKSB7XG4gICAgICB0aGlzLmVkaXRMaW5rc0RhdGEgPSB7IC4uLmV2ZW50LmRhdGEsIGRhdGFJZDogdGhpcy5kYXRhSWQgfTtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5lZGl0TGlua3NNb2RhbCwgdGhpcy5lZGl0TGlua3NEYXRhKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaGFuZGxlQ3JlYXRlTGlua3NFdmVudChldmVudDogeyBvcGVuOiBib29sZWFuOyBkYXRhOiBOb2RlW10gfSkge1xuICAgIGlmIChldmVudC5vcGVuKSB7XG4gICAgICAvLyBNYWtlIHN1cmUgdGhhdCB0aGUgc291cmNlIGlzIGFsd2F5cyB0aGUgc21hbGxlciBJRFxuICAgICAgY29uc3Qgc29ydGVkRGF0YSA9IGV2ZW50LmRhdGEuc29ydCgoYSwgYikgPT4gTnVtYmVyKGEuaWQpIC0gTnVtYmVyKGIuaWQpKTtcbiAgICAgIHRoaXMuZWRpdExpbmtzRGF0YSA9IE9iamVjdC5hc3NpZ24oc29ydGVkRGF0YSwgeyBkYXRhSWQ6IHRoaXMuZGF0YUlkIH0pO1xuICAgICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKHRoaXMubW9kYWxzQ29tcG9uZW50LmNyZWF0ZUxpbmtNb2RhbCwgdGhpcy5lZGl0TGlua3NEYXRhKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgaGFuZGxlRWRpdE5vZGVzRXZlbnQoZXZlbnQ6IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZXZlbnQpIHtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5lZGl0Tm9kZU1vZGFsKTtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuICAgICAgdGhpcy5lZGl0Tm9kZURhdGEgPSBkYXRhLm5vZGVzLmZpbmQobm9kZSA9PiBub2RlLmlkID09PSB0aGlzLnNlbGVjdGVkTm9kZUlkKSB8fCBudWxsO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBhc3luYyByZXNldEdyYXBoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuICAgIHRoaXMuZGlzYWJsZUJ1dHRvbnModHJ1ZSk7XG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnJlc2V0R3JhcGgoXG4gICAgICBkYXRhLFxuICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgIHRoaXMuem9vbSxcbiAgICAgIHRoaXMuem9vbVRvRml0XG4gICAgKTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBhcHBseUxheW91dCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICBjb25zdCBuZXdEYWdyZUxheW91dCA9IHRoaXMuZGFncmVOb2Rlc09ubHlMYXlvdXQuaW5pdFJlbmRlckxheW91dChkYXRhKTtcblxuICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5yZXNldEdyYXBoKFxuICAgICAgbmV3RGFncmVMYXlvdXQsXG4gICAgICB0aGlzLmdyYXBoRWxlbWVudC5uYXRpdmVFbGVtZW50LFxuICAgICAgdGhpcy56b29tLFxuICAgICAgdGhpcy56b29tVG9GaXRcbiAgICApO1xuICAgIHRoaXMuZW5hYmxlQnV0dG9ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSBkaXNhYmxlQnV0dG9ucyhkaXNhYmxlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJyNzYXZlX2dyYXBoLCAjcmVzZXRfZ3JhcGgnKS5mb3JFYWNoKGJ0biA9PiB7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdkaXNhYmxlZCcsIFN0cmluZyhkaXNhYmxlZCkpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBlbmFibGVCdXR0b25zKCk6IHZvaWQge1xuICAgIGNvbnN0IHNhdmVCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2F2ZV9ncmFwaCcpO1xuICAgIGNvbnN0IHJlc2V0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc2V0X2dyYXBoJyk7XG4gICAgaWYgKCFzYXZlQnRuIHx8ICFyZXNldEJ0bikge1xuICAgICAgY29uc29sZS5lcnJvcignR3JhcGggYWN0aW9uIGJ1dHRvbnMgYXJlIHVuYXZhaWxhYmxlLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzYXZlQnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgICByZXNldEJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gIH1cblxuICBwdWJsaWMgbmdBZnRlclZpZXdJbml0KCk6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0ZXJEcmFnRWxlbWVudCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlckRyYWdFbGVtZW50KCk6IHZvaWQge1xuICAgIGNvbnN0IGVsbW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RyYWdnYWJsZScpO1xuICAgIGlmICghZWxtbnQpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0RyYWdnYWJsZSBncmFwaCBjb250cm9scyBhcmUgdW5hdmFpbGFibGUuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGxldCBwb3MxID0gMCxcbiAgICAgIHBvczIgPSAwLFxuICAgICAgcG9zMyA9IDAsXG4gICAgICBwb3M0ID0gMDtcblxuICAgIGNvbnN0IGRyYWdNb3VzZURvd24gPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgLy8gUHJldmVudCBhbnkgZGVmYXVsdCBiZWhhdmlvclxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuXG4gICAgICAvLyBHZXQgdGhlIG1vdXNlIGN1cnNvciBwb3NpdGlvbiBhdCBzdGFydHVwXG4gICAgICBwb3MzID0gZS5jbGllbnRYO1xuICAgICAgcG9zNCA9IGUuY2xpZW50WTtcblxuICAgICAgLy8gU2V0IHVwIG1vdXNlIGV2ZW50IGxpc3RlbmVyc1xuICAgICAgZG9jdW1lbnQub25tb3VzZXVwID0gY2xvc2VEcmFnRWxlbWVudDtcbiAgICAgIGRvY3VtZW50Lm9ubW91c2Vtb3ZlID0gZWxlbWVudERyYWc7XG4gICAgfTtcblxuICAgIGNvbnN0IGVsZW1lbnREcmFnID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIHRoaXMuYnV0dG9uQmFyUmlnaHRQb3NpdGlvbiA9IG51bGw7XG5cbiAgICAgIC8vIENhbGN1bGF0ZSB0aGUgbmV3IGN1cnNvciBwb3NpdGlvblxuICAgICAgcG9zMSA9IHBvczMgLSBlLmNsaWVudFg7XG4gICAgICBwb3MyID0gcG9zNCAtIGUuY2xpZW50WTtcbiAgICAgIHBvczMgPSBlLmNsaWVudFg7XG4gICAgICBwb3M0ID0gZS5jbGllbnRZO1xuXG4gICAgICAvLyBMaW1pdCB0aGUgZWxlbWVudCdzIG1vdmVtZW50IHdpdGhpbiB0aGUgYm91bmRhcmllcyBvZiB0aGUgcGFnZVxuICAgICAgY29uc3QgbWF4V2lkdGggPSB0aGlzLndpZHRoIC0gZWxtbnQub2Zmc2V0V2lkdGg7XG4gICAgICBjb25zdCBtYXhIZWlnaHQgPSB3aW5kb3cuaW5uZXJIZWlnaHQgLSBlbG1udC5vZmZzZXRIZWlnaHQ7XG5cbiAgICAgIGxldCBuZXdMZWZ0ID0gZWxtbnQub2Zmc2V0TGVmdCAtIHBvczE7XG4gICAgICBsZXQgbmV3VG9wID0gZWxtbnQub2Zmc2V0VG9wIC0gcG9zMjtcblxuICAgICAgbmV3TGVmdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKG5ld0xlZnQsIG1heFdpZHRoKSk7XG4gICAgICBuZXdUb3AgPSBNYXRoLm1heCgwLCBNYXRoLm1pbihuZXdUb3AsIG1heEhlaWdodCkpO1xuXG4gICAgICAvLyBTZXQgdGhlIGVsZW1lbnQncyBuZXcgcG9zaXRpb25cbiAgICAgIGVsbW50LnN0eWxlLmxlZnQgPSBgJHtuZXdMZWZ0fXB4YDtcbiAgICAgIGVsbW50LnN0eWxlLnRvcCA9IGAke25ld1RvcH1weGA7XG4gICAgfTtcblxuICAgIGNvbnN0IGNsb3NlRHJhZ0VsZW1lbnQgPSAoKSA9PiB7XG4gICAgICAvKiBzdG9wIG1vdmluZyB3aGVuIG1vdXNlIGJ1dHRvbiBpcyByZWxlYXNlZDoqL1xuICAgICAgZG9jdW1lbnQub25tb3VzZXVwID0gbnVsbDtcbiAgICAgIGRvY3VtZW50Lm9ubW91c2Vtb3ZlID0gbnVsbDtcbiAgICB9O1xuXG4gICAgY29uc3QgaGFuZGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoYCR7ZWxtbnQuaWR9SGFuZGxlYCk7XG4gICAgaWYgKGhhbmRsZSkge1xuICAgICAgLyogaWYgcHJlc2VudCwgdGhlIGhlYWRlciBpcyB3aGVyZSB5b3UgbW92ZSB0aGUgRElWIGZyb206Ki9cbiAgICAgIGhhbmRsZS5vbm1vdXNlZG93biA9IGRyYWdNb3VzZURvd247XG4gICAgfSBlbHNlIHtcbiAgICAgIC8qIG90aGVyd2lzZSwgbW92ZSB0aGUgRElWIGZyb20gYW55d2hlcmUgaW5zaWRlIHRoZSBESVY6Ki9cbiAgICAgIGVsbW50Lm9ubW91c2Vkb3duID0gZHJhZ01vdXNlRG93bjtcbiAgICB9XG4gIH1cblxuICBvcGVuTW9kYWwobW9kYWw6ICdlZGl0Tm9kZU1vZGFsJyB8ICdjcmVhdGVOb2RlTW9kYWwnIHwgJ2NyZWF0ZUxpbmtNb2RhbCcgfCAnZWRpdExpbmtzTW9kYWwnKTogdm9pZCB7XG4gICAgY29uc3QgbW9kYWxUZW1wbGF0ZSA9IHRoaXMubW9kYWxzQ29tcG9uZW50W21vZGFsXTtcbiAgICBpZiAobW9kYWxUZW1wbGF0ZSkge1xuICAgICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKG1vZGFsVGVtcGxhdGUpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zb2xlLmVycm9yKGBNb2RhbCB0ZW1wbGF0ZSAke21vZGFsfSBpcyBub3QgYXZhaWxhYmxlLmApO1xuICAgIH1cbiAgfVxufSIsIjxkaXYgY2xhc3M9XCJwYWdlXCIgaWQ9XCJwYWdlSWRcIiAod2luZG93OnJlc2l6ZSk9XCJvblJlc2l6ZSgpXCI+XG4gIDxkaXYgaWQ9XCJkcmFnZ2FibGVcIiBjbGFzcz1cImJ1dHRvbkJhclwiIFtzdHlsZS5yaWdodF09XCJidXR0b25CYXJSaWdodFBvc2l0aW9uXCI+XG4gICAgQGlmIChjb250cm9scykge1xuICAgICAgPGRpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImQtZmxleCBqdXN0aWZ5LWNvbnRlbnQtZW5kXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ0bi1ncm91cFwiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCJDb250cm9sc1wiPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJkcmFnZ2FibGVIYW5kbGVcIiBjbGFzcz1cImJ0biBidG4tbGlnaHRcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgIHRpdGxlPVwiTW92ZSB0b29sYmFyXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktZ3JpcC12ZXJ0aWNhbFwiPjwvaT5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJkYWdyZV9sYXlvdXRcIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIkRhZ3JlIGxheW91dFwiIChjbGljayk9XCJhcHBseUxheW91dCgpXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktZGlhZ3JhbS0zXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cInNhdmVfZ3JhcGhcIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIlNhdmUgZGF0YVwiIChjbGljayk9XCJvbkNvbmZpcm1TYXZlKClcIj5cbiAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1zYXZlXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cInJlc2V0X2dyYXBoXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgdGl0bGU9XCJSZXNldCBkYXRhXCIgKGNsaWNrKT1cInJlc2V0R3JhcGgoKVwiPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXNraXAtYmFja3dhcmRcIj48L2k+XG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIEBpZiAoem9vbSkge1xuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICAgIHRpdGxlPVwiWm9vbSBpblwiIGlkPVwiem9vbV9pblwiPlxuICAgICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktem9vbS1pblwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIlpvb20gb3V0XCIgaWQ9XCJ6b29tX291dFwiPlxuICAgICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktem9vbS1vdXRcIj48L2k+XG4gICAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgQGlmICh6b29tKSB7XG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgICAgdGl0bGU9XCJab29tIHJlc2V0XCIgaWQ9XCJ6b29tX3Jlc2V0XCIgZGlzYWJsZWQ9XCJ0cnVlXCI+XG4gICAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvdy1jb3VudGVyY2xvY2t3aXNlXCI+PC9pPlxuICAgICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIEBpZiAoem9vbSkge1xuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICAgIHRpdGxlPVwiWm9vbSB0byBmaXRcIiBpZD1cInpvb21fdG9fZml0XCI+XG4gICAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvd3MtZnVsbHNjcmVlblwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIlNlbGVjdCBhbGxcIiBpZD1cInNlbGVjdF9hbGxcIj5cbiAgICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWdyaWQtZmlsbFwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIkludmVydCBzZWxlY3Rpb25cIiBpZD1cInRvZ2dsZV9zZWxlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXVpLWNoZWNrcy1ncmlkXCI+PC9pPlxuICAgICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgIHRpdGxlPVwiVG9nZ2xlIHNlYXJjaFwiIGlkPVwidG9nZ2xlX3NlYXJjaFwiXG4gICAgICAgICAgICAgIFtuZ0NsYXNzXT1cInsnc2VhcmNoQnV0dG9uQWN0aXZlJzogc2hvd1NlYXJjaCwgJ3NlYXJjaEJ1dHRvbkluYWN0aXZlJzogIXNob3dTZWFyY2h9XCJcbiAgICAgICAgICAgICAgKGNsaWNrKT1cInRvZ2dsZVNlYXJjaCgpXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2VhcmNoXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2VhcmNoIGZsb2F0LXJpZ2h0IGlucHV0LWdyb3VwIG10LTMgcHItMFwiIFtoaWRkZW5dPVwiIXNob3dTZWFyY2hcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiaW5wdXQtZ3JvdXAtcHJlcGVuZFwiPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJwcmV2QnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgdGl0bGU9XCJQcmV2aW91c1wiIGRpc2FibGVkPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWFycm93LWxlZnQtc3F1YXJlXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cIm5leHRCdXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIk5leHRcIiBkaXNhYmxlZD5cbiAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvdy1yaWdodC1zcXVhcmVcIj48L2k+XG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8aW5wdXQgdHlwZT1cInRleHRcIiBpZD1cInNlYXJjaElucHV0XCIgY2xhc3M9XCJmb3JtLWNvbnRyb2xcIiBwbGFjZWhvbGRlcj1cIlNlYXJjaFwiIGFyaWEtbGFiZWw9XCJTZWFyY2hcIlxuICAgICAgICAgICAgYXJpYS1kZXNjcmliZWRieT1cInNlYXJjaFwiIC8+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImlucHV0LWdyb3VwLWFwcGVuZFwiPlxuICAgICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tb3V0bGluZS1zZWNvbmRhcnlcIiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJzZWFyY2hCdXR0b25cIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIlxuICAgICAgICAgICAgICBkYXRhLXBsYWNlbWVudD1cInRvcFwiIHRpdGxlPVwiU2VhcmNoXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2VhcmNoXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImlucHV0LWdyb3VwLWFwcGVuZFwiPlxuICAgICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tb3V0bGluZS1zZWNvbmRhcnlcIiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJjbGVhckJ1dHRvblwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiXG4gICAgICAgICAgICAgIGRhdGEtcGxhY2VtZW50PVwidG9wXCIgdGl0bGU9XCJDbGVhclwiIGRpc2FibGVkPlxuICAgICAgICAgICAgICBjbGVhclxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgfVxuICAgIDxkaXYgW2hpZGRlbl09XCIhc2hvd1NlYXJjaFwiIGlkPVwibm9NYXRjaGVzVGV4dFwiIGNsYXNzPVwibm9NYXRjaGVzVGV4dCBmbG9hdC1yaWdodFwiPk5vIG1hdGNoZXMgZm91bmQ8L2Rpdj5cbiAgPC9kaXY+XG4gIDwhLS0gWm9vbSBpbmRpY2F0b3ItLT5cbiAgQGlmICh6b29tKSB7XG4gICAgPGRpdiBjbGFzcz1cInpvb21JbmRpY2F0b3JcIj5cbiAgICAgIDxzcGFuIGlkPVwiem9vbV9sZXZlbFwiPjwvc3Bhbj5cbiAgICA8L2Rpdj5cbiAgfVxuXG4gIDxhcHAtY29udGV4dC1tZW51c1xuICAgIChlZGl0Tm9kZUNvbnRleHRNZW51RXZlbnQpPVwiaGFuZGxlRWRpdE5vZGVzRXZlbnQoJGV2ZW50KVwiXG4gICAgKGZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQpPVwiZmluZENyZWF0ZU5vZGVzRXZlbnQoJGV2ZW50KVwiXG4gICAgKGNyZWF0ZUxpbmtDb250ZXh0TWVudUV2ZW50KT1cImhhbmRsZUNyZWF0ZUxpbmtzRXZlbnQoJGV2ZW50KVwiXG4gICAgKGVkaXRMaW5rTGFiZWxDb250ZXh0TWVudUV2ZW50KT1cIm9uRWRpdExpbmtMYWJlbCgpXCJcbiAgICAoZWRpdExpbmtzQ29udGV4dE1lbnVFdmVudCk9XCJoYW5kbGVFZGl0TGlua3NFdmVudCgkZXZlbnQpXCI+XG4gIDwvYXBwLWNvbnRleHQtbWVudXM+XG5cbiAgPGFwcC1tb2RhbHNcbiAgICBbZWRpdE5vZGVEYXRhXT1cImVkaXROb2RlRGF0YVwiXG4gICAgW2VkaXRMaW5rc0RhdGFdPVwiZWRpdExpbmtzRGF0YVwiXG4gICAgKGNyZWF0ZUVkaXRMaW5rRXZlbnQpPVwib25DcmVhdGVFZGl0TGluaygkZXZlbnQpXCJcbiAgICAoY3JlYXRlRWRpdE5vZGVFdmVudCk9XCJvbkNyZWF0ZUVkaXROb2RlKCRldmVudClcIlxuICAgIChkZWxldGVMaW5rRXZlbnQpPVwib25EZWxldGVMaW5rKCRldmVudClcIlxuICAgIChkZWxldGVOb2RlRXZlbnQpPVwib25EZWxldGVOb2RlKClcIj5cbiAgPC9hcHAtbW9kYWxzPlxuXG4gIDxzdmcgI3N2Z0lkIFthdHRyLndpZHRoXT1cIndpZHRoXCIgaGVpZ2h0PVwiNzgwXCIgKGNsaWNrKT1cImRpc21pc3NDb250ZXh0TWVudSgpXCIgKGNvbnRleHRtZW51KT1cInZpc3VhbGlzZXJDb250ZXh0TWVudXMoJGV2ZW50KVwiPjwvc3ZnPlxuPC9kaXY+Il19