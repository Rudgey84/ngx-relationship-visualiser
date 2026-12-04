import { Component, ViewChild, Input, Output, EventEmitter, } from '@angular/core';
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
    graphElement;
    contextMenu;
    saveGraphDataEvent = new EventEmitter();
    selectedNodesArray = [];
    selectedNodeId = null;
    selectedLinkArray = [];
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
    constructor(visualiserGraphService, dagreNodesOnlyLayout, dexieService) {
        this.visualiserGraphService = visualiserGraphService;
        this.dagreNodesOnlyLayout = dagreNodesOnlyLayout;
        this.dexieService = dexieService;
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
        // Subscribe to the link selections in d3
        this.visualiserGraphService.selectedNodesArray.subscribe((selectedNodesArray) => {
            this.selectedNodesArray = selectedNodesArray;
        });
        // Subscribe to the double-click node payload
        this.visualiserGraphService.dblClickNodePayload.subscribe((dblClickNodePayload) => {
            this.selectedNodeId = dblClickNodePayload[0]?.id ?? null;
            if (!this.readOnly) {
                this.handleEditNodesEvent(true);
            }
        });
        // Subscribe to the double-click Link payload
        this.visualiserGraphService.dblClickLinkPayload.subscribe((dblClickLinkPayload) => {
            this.selectedLinkArray = dblClickLinkPayload;
            if (!this.readOnly) {
                this.onEditLinkLabel();
            }
        });
        this.visualiserGraphService.selectedLinkArray.subscribe((selectedLinkArray) => {
            this.selectedLinkArray = selectedLinkArray;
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
        if (this.selectedNodesArray.length === 2) {
            contextMenuType = 'links';
            selectedNodesContext = {
                graphData: this.savedGraphData,
                selectedNodes: this.selectedNodesArray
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
            linkIcon: item.linkIcon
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
        const selectedLink = this.selectedLinkArray[0];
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
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: VisualiserGraphComponent, deps: [{ token: i1.VisualiserGraphService }, { token: i2.DagreNodesOnlyLayout }, { token: i3.DexieService }], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "17.0.0", version: "18.2.14", type: VisualiserGraphComponent, selector: "visualiser-graph", inputs: { readOnly: "readOnly", zoom: "zoom", controls: "controls", zoomToFit: "zoomToFit", data: "data" }, outputs: { saveGraphDataEvent: "saveGraphDataEvent" }, viewQueries: [{ propertyName: "graphElement", first: true, predicate: ["svgId"], descendants: true }, { propertyName: "contextMenu", first: true, predicate: ContextMenusComponent, descendants: true }, { propertyName: "modalsComponent", first: true, predicate: ModalsComponent, descendants: true }], ngImport: i0, template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize()\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    @if (controls) {\n      <div>\n        <div class=\"d-flex justify-content-end\">\n          <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n            <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Move toolbar\">\n              <i class=\"bi bi-grip-vertical\"></i>\n            </button>\n            <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Dagre layout\" (click)=\"applyLayout()\">\n              <i class=\"bi bi-diagram-3\"></i>\n            </button>\n            <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Save data\" (click)=\"onConfirmSave()\">\n              <i class=\"bi bi-save\"></i>\n            </button>\n            <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Reset data\" (click)=\"resetGraph()\">\n              <i class=\"bi bi-skip-backward\"></i>\n            </button>\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom in\" id=\"zoom_in\">\n                <i class=\"bi bi-zoom-in\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom out\" id=\"zoom_out\">\n                <i class=\"bi bi-zoom-out\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n                <i class=\"bi bi-arrow-counterclockwise\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom to fit\" id=\"zoom_to_fit\">\n                <i class=\"bi bi-arrows-fullscreen\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Select all\" id=\"select_all\">\n                <i class=\"bi bi-grid-fill\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Invert selection\" id=\"toggle_selection\">\n                <i class=\"bi bi-ui-checks-grid\"></i>\n              </button>\n            }\n            <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Toggle search\" id=\"toggle_search\"\n              [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n              (click)=\"toggleSearch()\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n        </div>\n        <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n          <div class=\"input-group-prepend\">\n            <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Previous\" disabled>\n              <i class=\"bi bi-arrow-left-square\"></i>\n            </button>\n            <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Next\" disabled>\n              <i class=\"bi bi-arrow-right-square\"></i>\n            </button>\n          </div>\n          <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n            aria-describedby=\"search\" />\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Search\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Clear\" disabled>\n              clear\n            </button>\n          </div>\n        </div>\n      </div>\n    }\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  @if (zoom) {\n    <div class=\"zoomIndicator\">\n      <span id=\"zoom_level\"></span>\n    </div>\n  }\n\n  <app-context-menus\n    (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n    (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n    (createLinkContextMenuEvent)=\"handleCreateLinksEvent($event)\"\n    (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n    (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n    [editNodeData]=\"editNodeData\"\n    [editLinksData]=\"editLinksData\"\n    (createEditLinkEvent)=\"onCreateEditLink($event)\"\n    (createEditNodeEvent)=\"onCreateEditNode($event)\"\n    (deleteLinkEvent)=\"onDeleteLink($event)\"\n    (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (click)=\"dismissContextMenu()\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"], dependencies: [{ kind: "directive", type: i4.NgClass, selector: "[ngClass]", inputs: ["class", "ngClass"] }, { kind: "component", type: i5.ContextMenusComponent, selector: "app-context-menus", outputs: ["editNodeContextMenuEvent", "findCreateNodesContextMenuEvent", "createLinkContextMenuEvent", "editLinkLabelContextMenuEvent", "editLinksContextMenuEvent"] }, { kind: "component", type: i6.ModalsComponent, selector: "app-modals", inputs: ["editNodeData", "editLinksData"], outputs: ["closeModalEvent", "createEditLinkEvent", "createEditNodeEvent", "deleteLinkEvent", "deleteNodeEvent"] }] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: VisualiserGraphComponent, decorators: [{
            type: Component,
            args: [{ selector: 'visualiser-graph', template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize()\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    @if (controls) {\n      <div>\n        <div class=\"d-flex justify-content-end\">\n          <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n            <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Move toolbar\">\n              <i class=\"bi bi-grip-vertical\"></i>\n            </button>\n            <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Dagre layout\" (click)=\"applyLayout()\">\n              <i class=\"bi bi-diagram-3\"></i>\n            </button>\n            <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Save data\" (click)=\"onConfirmSave()\">\n              <i class=\"bi bi-save\"></i>\n            </button>\n            <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Reset data\" (click)=\"resetGraph()\">\n              <i class=\"bi bi-skip-backward\"></i>\n            </button>\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom in\" id=\"zoom_in\">\n                <i class=\"bi bi-zoom-in\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom out\" id=\"zoom_out\">\n                <i class=\"bi bi-zoom-out\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n                <i class=\"bi bi-arrow-counterclockwise\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Zoom to fit\" id=\"zoom_to_fit\">\n                <i class=\"bi bi-arrows-fullscreen\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Select all\" id=\"select_all\">\n                <i class=\"bi bi-grid-fill\"></i>\n              </button>\n            }\n            @if (zoom) {\n              <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n                title=\"Invert selection\" id=\"toggle_selection\">\n                <i class=\"bi bi-ui-checks-grid\"></i>\n              </button>\n            }\n            <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Toggle search\" id=\"toggle_search\"\n              [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n              (click)=\"toggleSearch()\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n        </div>\n        <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n          <div class=\"input-group-prepend\">\n            <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Previous\" disabled>\n              <i class=\"bi bi-arrow-left-square\"></i>\n            </button>\n            <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n              title=\"Next\" disabled>\n              <i class=\"bi bi-arrow-right-square\"></i>\n            </button>\n          </div>\n          <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n            aria-describedby=\"search\" />\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Search\">\n              <i class=\"bi bi-search\"></i>\n            </button>\n          </div>\n          <div class=\"input-group-append\">\n            <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n              data-placement=\"top\" title=\"Clear\" disabled>\n              clear\n            </button>\n          </div>\n        </div>\n      </div>\n    }\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  @if (zoom) {\n    <div class=\"zoomIndicator\">\n      <span id=\"zoom_level\"></span>\n    </div>\n  }\n\n  <app-context-menus\n    (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n    (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n    (createLinkContextMenuEvent)=\"handleCreateLinksEvent($event)\"\n    (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n    (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n    [editNodeData]=\"editNodeData\"\n    [editLinksData]=\"editLinksData\"\n    (createEditLinkEvent)=\"onCreateEditLink($event)\"\n    (createEditNodeEvent)=\"onCreateEditNode($event)\"\n    (deleteLinkEvent)=\"onDeleteLink($event)\"\n    (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (click)=\"dismissContextMenu()\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"] }]
        }], ctorParameters: () => [{ type: i1.VisualiserGraphService }, { type: i2.DagreNodesOnlyLayout }, { type: i3.DexieService }], propDecorators: { graphElement: [{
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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuaHRtbCJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSxPQUFPLEVBQ0wsU0FBUyxFQUNULFNBQVMsRUFFVCxLQUFLLEVBQ0wsTUFBTSxFQUNOLFlBQVksR0FHYixNQUFNLGVBQWUsQ0FBQztBQUd2QixPQUFPLEVBQUUscUJBQXFCLEVBQUUsTUFBTSwwQ0FBMEMsQ0FBQztBQUVqRixPQUFPLEVBQUUsZUFBZSxFQUFFLE1BQU0sNEJBQTRCLENBQUM7QUFHN0QsT0FBTyxJQUFJLE1BQU0sYUFBYSxDQUFBOzs7Ozs7OztBQWM5QixNQUFNLE9BQU8sd0JBQXdCO0lBc0J4QjtJQUNBO0lBQ0Q7SUF2QlUsWUFBWSxDQUE2QjtJQUNwQixXQUFXLENBQXlCO0lBQ25FLGtCQUFrQixHQUFHLElBQUksWUFBWSxFQUFRLENBQUM7SUFDakQsa0JBQWtCLEdBQVcsRUFBRSxDQUFDO0lBQ2hDLGNBQWMsR0FBa0IsSUFBSSxDQUFDO0lBQ3JDLGlCQUFpQixHQUE2QixFQUFFLENBQUM7SUFDakQsYUFBYSxHQUFnQixJQUFJLENBQUM7SUFDbEMsS0FBSyxHQUFHLENBQUMsQ0FBQztJQUNWLFVBQVUsR0FBWSxLQUFLLENBQUM7SUFDNUIsY0FBYyxHQUFnQixJQUFJLENBQUM7SUFDbkMsTUFBTSxHQUFHLEVBQUUsQ0FBQztJQUNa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a0JyQixlQUFlLGdEQ25ENUIsZytMQXlITTs7NEZEMUZPLHdCQUF3QjtrQkFMcEMsU0FBUzsrQkFDRSxrQkFBa0I7eUpBS1IsWUFBWTtzQkFBL0IsU0FBUzt1QkFBQyxPQUFPO2dCQUN1QixXQUFXO3NCQUFuRCxTQUFTO3VCQUFDLHFCQUFxQjtnQkFDdEIsa0JBQWtCO3NCQUEzQixNQUFNO2dCQWFFLFFBQVE7c0JBQWhCLEtBQUs7Z0JBQ0csSUFBSTtzQkFBWixLQUFLO2dCQUNHLFFBQVE7c0JBQWhCLEtBQUs7Z0JBQ0csU0FBUztzQkFBakIsS0FBSztnQkFDNkIsZUFBZTtzQkFBakQsU0FBUzt1QkFBQyxlQUFlO2dCQVF0QixJQUFJO3NCQURQLEtBQUsiLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQge1xuICBDb21wb25lbnQsXG4gIFZpZXdDaGlsZCxcbiAgRWxlbWVudFJlZixcbiAgSW5wdXQsXG4gIE91dHB1dCxcbiAgRXZlbnRFbWl0dGVyLFxuICBPbkluaXQsXG4gIEFmdGVyVmlld0luaXQsXG59IGZyb20gJ0Bhbmd1bGFyL2NvcmUnO1xuaW1wb3J0IHsgVmlzdWFsaXNlckdyYXBoU2VydmljZSB9IGZyb20gJy4uL3NlcnZpY2VzL3Zpc3VhbGlzZXItZ3JhcGguc2VydmljZSc7XG5pbXBvcnQgeyBEYWdyZU5vZGVzT25seUxheW91dCB9IGZyb20gJy4uL3NlcnZpY2VzL2RhZ3JlLWxheW91dC5zZXJ2aWNlJztcbmltcG9ydCB7IENvbnRleHRNZW51c0NvbXBvbmVudCB9IGZyb20gJy4uL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQnO1xuaW1wb3J0IHsgRGF0YSwgRWRpdExpbmtzRGF0YSwgTGluaywgTm9kZSwgUmVsYXRpb25zaGlwIH0gZnJvbSAnLi4vLi4vbW9kZWxzL2RhdGEuaW50ZXJmYWNlJztcbmltcG9ydCB7IE1vZGFsc0NvbXBvbmVudCB9IGZyb20gJy4uL21vZGFscy9tb2RhbHMuY29tcG9uZW50JztcbmltcG9ydCB7IEVkaXRMaW5rRm9ybURhdGEgfSBmcm9tICcuLi9tb2RhbHMvbW9kYWxzLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBEZXhpZVNlcnZpY2UgfSBmcm9tICcuLi8uLi9kYi9ncmFwaERhdGFiYXNlJztcbmltcG9ydCBTd2FsIGZyb20gJ3N3ZWV0YWxlcnQyJ1xuXG5pbnRlcmZhY2UgU2VsZWN0ZWRWaXN1YWxpc2VyTGluayB7XG4gIGxhYmVsPzogc3RyaW5nIHwgc3RyaW5nW107XG4gIGxhYmVsSW5kZXg/OiBudW1iZXI7XG4gIHNvdXJjZTogc3RyaW5nIHwgTm9kZTtcbiAgdGFyZ2V0OiBzdHJpbmcgfCBOb2RlO1xufVxuXG5AQ29tcG9uZW50KHtcbiAgc2VsZWN0b3I6ICd2aXN1YWxpc2VyLWdyYXBoJyxcbiAgdGVtcGxhdGVVcmw6IFwiLi92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudC5odG1sXCIsXG4gIHN0eWxlVXJsczogW1wiLi92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudC5zY3NzXCJdLFxufSlcbmV4cG9ydCBjbGFzcyBWaXN1YWxpc2VyR3JhcGhDb21wb25lbnQgaW1wbGVtZW50cyBPbkluaXQsIEFmdGVyVmlld0luaXQge1xuICBAVmlld0NoaWxkKCdzdmdJZCcpIGdyYXBoRWxlbWVudCE6IEVsZW1lbnRSZWY8U1ZHU1ZHRWxlbWVudD47XG4gIEBWaWV3Q2hpbGQoQ29udGV4dE1lbnVzQ29tcG9uZW50KSBwdWJsaWMgY29udGV4dE1lbnUhOiBDb250ZXh0TWVudXNDb21wb25lbnQ7XG4gIEBPdXRwdXQoKSBzYXZlR3JhcGhEYXRhRXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPERhdGE+KCk7XG4gIHB1YmxpYyBzZWxlY3RlZE5vZGVzQXJyYXk6IE5vZGVbXSA9IFtdO1xuICBwdWJsaWMgc2VsZWN0ZWROb2RlSWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgc2VsZWN0ZWRMaW5rQXJyYXk6IFNlbGVjdGVkVmlzdWFsaXNlckxpbmtbXSA9IFtdO1xuICBwdWJsaWMgc2F2ZUdyYXBoRGF0YTogRGF0YSB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgd2lkdGggPSAwO1xuICBwdWJsaWMgc2hvd1NlYXJjaDogYm9vbGVhbiA9IGZhbHNlO1xuICBwdWJsaWMgc2F2ZWRHcmFwaERhdGE6IERhdGEgfCBudWxsID0gbnVsbDtcbiAgcHVibGljIGRhdGFJZCA9ICcnO1xuICBwdWJsaWMgc2hvd0NvbmZpcm1hdGlvbjogYm9vbGVhbiA9IGZhbHNlO1xuICBwdWJsaWMgYnV0dG9uQmFyUmlnaHRQb3NpdGlvbjogc3RyaW5nIHwgbnVsbCA9ICcwJztcbiAgcHVibGljIGVkaXRMaW5rc0RhdGE6IEVkaXRMaW5rc0RhdGEgfCBudWxsID0gbnVsbDtcbiAgcHVibGljIGVkaXROb2RlRGF0YTogTm9kZSB8IG51bGwgPSBudWxsO1xuICBASW5wdXQoKSByZWFkT25seTogYm9vbGVhbiA9IGZhbHNlO1xuICBASW5wdXQoKSB6b29tOiBib29sZWFuID0gdHJ1ZTtcbiAgQElucHV0KCkgY29udHJvbHM6IGJvb2xlYW4gPSB0cnVlO1xuICBASW5wdXQoKSB6b29tVG9GaXQ6IGJvb2xlYW4gPSBmYWxzZTtcbiAgQFZpZXdDaGlsZChNb2RhbHNDb21wb25lbnQpIHB1YmxpYyBtb2RhbHNDb21wb25lbnQhOiBNb2RhbHNDb21wb25lbnQ7XG4gIGNvbnN0cnVjdG9yKFxuICAgIHJlYWRvbmx5IHZpc3VhbGlzZXJHcmFwaFNlcnZpY2U6IFZpc3VhbGlzZXJHcmFwaFNlcnZpY2UsXG4gICAgcmVhZG9ubHkgZGFncmVOb2Rlc09ubHlMYXlvdXQ6IERhZ3JlTm9kZXNPbmx5TGF5b3V0LFxuICAgIHByaXZhdGUgZGV4aWVTZXJ2aWNlOiBEZXhpZVNlcnZpY2VcbiAgKSB7IH1cblxuICBASW5wdXQoKVxuICBzZXQgZGF0YShkYXRhOiBEYXRhKSB7XG4gICAgaWYgKCFkYXRhIHx8ICFkYXRhLmRhdGFJZCkge1xuICAgICAgY29uc29sZS5lcnJvcignSW52YWxpZCBkYXRhIGlucHV0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5zYXZlZEdyYXBoRGF0YSA9IGRhdGE7XG4gICAgdGhpcy5kYXRhSWQgPSBkYXRhLmRhdGFJZDtcblxuICAgIC8vIFRpbWVvdXQ6IFRoZSBpbnB1dCBhcnJpdmVzIGJlZm9yZSB0aGUgc3ZnIGlzIHJlbmRlcmVkLCB0aGVyZWZvcmUgdGhlIG5hdGl2ZUVsZW1lbnQgZG9lcyBub3QgZXhpc3RcbiAgICBzZXRUaW1lb3V0KGFzeW5jICgpID0+IHtcbiAgICAgIHRoaXMuZGFncmVOb2Rlc09ubHlMYXlvdXQucmVuZGVyTGF5b3V0KGRhdGEpO1xuICAgICAgLy8gVGFrZSBhIGNvcHkgb2YgaW5wdXQgZm9yIHJlc2V0XG4gICAgICBhd2FpdCB0aGlzLmRleGllU2VydmljZS5zYXZlR3JhcGhEYXRhKGRhdGEpO1xuXG4gICAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UudXBkYXRlKFxuICAgICAgICBkYXRhLFxuICAgICAgICB0aGlzLmdyYXBoRWxlbWVudC5uYXRpdmVFbGVtZW50LFxuICAgICAgICB0aGlzLnpvb20sXG4gICAgICAgIHRoaXMuem9vbVRvRml0XG4gICAgICApO1xuICAgIH0sIDUwMCk7XG4gIH1cblxuICBwdWJsaWMgbmdPbkluaXQoKSB7XG4gICAgdGhpcy5idXR0b25CYXJSaWdodFBvc2l0aW9uID0gJzAnO1xuICAgIHRoaXMudXBkYXRlV2lkdGgoKTtcblxuICAgIC8vIEluaXRpYWxpemUgd2l0aCBkZWZhdWx0IGVtcHR5IGRhdGEgaWYgbm8gZGF0YSBpcyBwcm92aWRlZFxuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS53YXJuKCdObyBkYXRhIHByb3ZpZGVkLCB1c2luZyBlbXB0eSBkYXRhIHNldCcpO1xuICAgICAgdGhpcy5kYXRhID0ge1xuICAgICAgICBkYXRhSWQ6ICcxJyxcbiAgICAgICAgbm9kZXM6IFtdLFxuICAgICAgICBsaW5rczogW10sXG4gICAgICB9O1xuICAgIH1cblxuICAgIC8vIFN1YnNjcmliZSB0byB0aGUgbGluayBzZWxlY3Rpb25zIGluIGQzXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnNlbGVjdGVkTm9kZXNBcnJheS5zdWJzY3JpYmUoXG4gICAgICAoc2VsZWN0ZWROb2Rlc0FycmF5KSA9PiB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5ID0gc2VsZWN0ZWROb2Rlc0FycmF5O1xuICAgICAgfVxuICAgICk7XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGRvdWJsZS1jbGljayBub2RlIHBheWxvYWRcbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UuZGJsQ2xpY2tOb2RlUGF5bG9hZC5zdWJzY3JpYmUoXG4gICAgICAoZGJsQ2xpY2tOb2RlUGF5bG9hZCkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gZGJsQ2xpY2tOb2RlUGF5bG9hZFswXT8uaWQgPz8gbnVsbDtcbiAgICAgICAgaWYoIXRoaXMucmVhZE9ubHkpIHtcbiAgICAgICAgdGhpcy5oYW5kbGVFZGl0Tm9kZXNFdmVudCh0cnVlKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICk7XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGRvdWJsZS1jbGljayBMaW5rIHBheWxvYWRcbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UuZGJsQ2xpY2tMaW5rUGF5bG9hZC5zdWJzY3JpYmUoXG4gICAgICAoZGJsQ2xpY2tMaW5rUGF5bG9hZCkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTGlua0FycmF5ID0gZGJsQ2xpY2tMaW5rUGF5bG9hZDtcbiAgICAgICAgaWYoIXRoaXMucmVhZE9ubHkpIHtcbiAgICAgICAgdGhpcy5vbkVkaXRMaW5rTGFiZWwoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICk7XG5cbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2Uuc2VsZWN0ZWRMaW5rQXJyYXkuc3Vic2NyaWJlKFxuICAgICAgKHNlbGVjdGVkTGlua0FycmF5KSA9PiB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXkgPSBzZWxlY3RlZExpbmtBcnJheTtcbiAgICAgIH1cbiAgICApO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZVNlYXJjaCgpIHtcbiAgICB0aGlzLnNob3dTZWFyY2ggPSAhdGhpcy5zaG93U2VhcmNoO1xuXG4gICAgaWYgKHRoaXMuc2hvd1NlYXJjaCkge1xuICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgIGNvbnN0IGZpZWxkID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3NlYXJjaElucHV0JykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICAgICAgaWYgKGZpZWxkKSB7XG4gICAgICAgICAgZmllbGQuZm9jdXMoKTtcbiAgICAgICAgICBmaWVsZC5zZXRTZWxlY3Rpb25SYW5nZSgwLCAwKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKCdTZWFyY2ggaW5wdXQgbm90IGZvdW5kLicpO1xuICAgICAgICB9XG4gICAgICB9LCAwKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgb25SZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy51cGRhdGVXaWR0aCgpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZVdpZHRoKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhZ2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGFnZUlkJyk7XG4gICAgaWYgKCFwYWdlKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ1RoZSBncmFwaCBwYWdlIGVsZW1lbnQgaXMgdW5hdmFpbGFibGUuJyk7XG4gICAgfVxuICAgIHRoaXMud2lkdGggPSBwYWdlLm9mZnNldFdpZHRoO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIHZpc3VhbGlzZXJDb250ZXh0TWVudXMoZXZlbnQ6IE1vdXNlRXZlbnQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5yZWFkT25seSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGxldCBjb250ZXh0TWVudVR5cGU6ICdsaW5rcycgfCAnbm9kZScgfCAnbGluay1sYWJlbCcgfCAnYmFja2dyb3VuZCcgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgaXRlbTogeyBncmFwaERhdGE6IERhdGE7IHNlbGVjdGVkTm9kZXM6IE5vZGVbXSB9IHwgdW5kZWZpbmVkO1xuICAgIGNvbnN0IHRhcmdldEVsID0gZXZlbnQudGFyZ2V0O1xuICAgIGlmICghKHRhcmdldEVsIGluc3RhbmNlb2YgRWxlbWVudCkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgbG9jYWxOYW1lID0gdGFyZ2V0RWwubG9jYWxOYW1lO1xuICAgIGNvbnN0IHBhcmVudEVsZW1lbnQgPSB0YXJnZXRFbC5wYXJlbnRFbGVtZW50IGFzIChFbGVtZW50ICYgeyBfX2RhdGFfXz86IE5vZGUgfSkgfCBudWxsO1xuICAgIGNvbnN0IHBhcmVudE5vZGVJZCA9IHBhcmVudEVsZW1lbnQ/LmlkID8/ICcnO1xuICAgIGNvbnN0IGRhdGEgPSBwYXJlbnRFbGVtZW50Py5fX2RhdGFfXztcbiAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gdGFyZ2V0RWwuaWQgfHwgZGF0YT8uaWQgfHwgbnVsbDtcblxuICAgIGxldCBzZWxlY3RlZE5vZGVzQ29udGV4dDogeyBncmFwaERhdGE6IERhdGE7IHNlbGVjdGVkTm9kZXM6IE5vZGVbXSB9IHwgdW5kZWZpbmVkO1xuICAgIGlmICh0aGlzLnNlbGVjdGVkTm9kZXNBcnJheS5sZW5ndGggPT09IDIpIHtcbiAgICAgIGNvbnRleHRNZW51VHlwZSA9ICdsaW5rcyc7XG4gICAgICBzZWxlY3RlZE5vZGVzQ29udGV4dCA9IHtcbiAgICAgICAgZ3JhcGhEYXRhOiB0aGlzLnNhdmVkR3JhcGhEYXRhLFxuICAgICAgICBzZWxlY3RlZE5vZGVzOiB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheVxuICAgICAgfTtcbiAgICAgIGl0ZW0gPSBzZWxlY3RlZE5vZGVzQ29udGV4dDtcbiAgICB9IGVsc2Uge1xuICAgICAgaWYgKGxvY2FsTmFtZSA9PT0gJ3RleHQnIHx8IGxvY2FsTmFtZSA9PT0gJ2ltYWdlJyB8fCBwYXJlbnROb2RlSWQgPT09ICdub2RlVGV4dCcpIHtcbiAgICAgICAgY29udGV4dE1lbnVUeXBlID0gJ25vZGUnO1xuICAgICAgfSBlbHNlIGlmIChsb2NhbE5hbWUgPT09ICd0ZXh0UGF0aCcpIHtcbiAgICAgICAgY29udGV4dE1lbnVUeXBlID0gJ2xpbmstbGFiZWwnO1xuICAgICAgfSBlbHNlIGlmIChsb2NhbE5hbWUgPT09ICdzdmcnKSB7XG4gICAgICAgIGNvbnRleHRNZW51VHlwZSA9ICdiYWNrZ3JvdW5kJztcbiAgICAgIH1cbiAgICB9XG5cbiAgICBldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuXG4gICAgaWYgKGNvbnRleHRNZW51VHlwZSkge1xuICAgICAgdGhpcy5jb250ZXh0TWVudS5vcGVuTWVudShjb250ZXh0TWVudVR5cGUsIGV2ZW50LCBpdGVtKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jb250ZXh0TWVudS5jbG9zZU1lbnUoKTtcbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgY29udGV4dCBtZW51IGl0ZW1zIGJhc2VkIG9uIGRhdGEgZnJvbSBEZXhpZVxuICAgIGNvbnN0IHVwZGF0ZWREYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICBpZiAoc2VsZWN0ZWROb2Rlc0NvbnRleHQpIHtcbiAgICAgIHNlbGVjdGVkTm9kZXNDb250ZXh0LmdyYXBoRGF0YSA9IHVwZGF0ZWREYXRhO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBkaXNtaXNzQ29udGV4dE1lbnUoKTogdm9pZCB7XG4gICAgdGhpcy5jb250ZXh0TWVudS5jbG9zZU1lbnUoKTtcbiAgfVxuXG4gIHB1YmxpYyBmaW5kQ3JlYXRlTm9kZXNFdmVudChhY3Rpb246IHN0cmluZyk6IHZvaWQge1xuICAgIGlmIChhY3Rpb24gPT09ICdmaW5kTm9kZXMnKSB7XG4gICAgICB0aGlzLnRvZ2dsZVNlYXJjaCgpO1xuICAgIH0gZWxzZSBpZiAoYWN0aW9uID09PSAnY3JlYXRlTm9kZScpIHtcbiAgICAgIHRoaXMub3BlbmNyZWF0ZU5vZGVNb2RhbCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgb3BlbmNyZWF0ZU5vZGVNb2RhbCgpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGFsc0NvbXBvbmVudC5vcGVuTW9kYWwodGhpcy5tb2RhbHNDb21wb25lbnQuY3JlYXRlTm9kZU1vZGFsKTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBvbkNvbmZpcm1TYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIFN3YWwuZmlyZSh7XG4gICAgICB0aXRsZTogXCJTYXZlIEdyYXBoXCIsXG4gICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIlNhdmVcIlxuICAgIH0pLnRoZW4oKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuICAgICAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2Uuc2F2ZUdyYXBoRGF0YS5zdWJzY3JpYmUoKHNhdmVHcmFwaERhdGEpID0+IHtcbiAgICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGEgPSBzYXZlR3JhcGhEYXRhO1xuICAgICAgICB9KTtcblxuICAgICAgICBpZiAoIXRoaXMuc2F2ZUdyYXBoRGF0YSkge1xuICAgICAgICAgIGNvbnNvbGUuZXJyb3IoJ0dyYXBoIGRhdGEgaXMgdW5hdmFpbGFibGUgdG8gc2F2ZS4nKTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdCh0aGlzLnNhdmVHcmFwaERhdGEpO1xuICAgICAgICB0aGlzLmRpc2FibGVCdXR0b25zKHRydWUpO1xuICAgICAgICB0aGlzLmRhdGEgPSB0aGlzLnNhdmVHcmFwaERhdGE7XG5cbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogXCJHcmFwaCBzYXZlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIllvdXIgZ3JhcGggaGFzIGJlZW4gc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25DcmVhdGVFZGl0Tm9kZShub2RlRGF0YTogeyBwYXlsb2FkOiBOb2RlOyBzb3VyY2U6IHN0cmluZyB9KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICBcbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICBjb25zdCB7IHBheWxvYWQsIHNvdXJjZSB9ID0gbm9kZURhdGE7XG4gIFxuICAgIC8vIENoZWNrIGlmIHRoZSBub2RlIGFscmVhZHkgZXhpc3RzXG4gICAgY29uc3QgZXhpc3RpbmdOb2RlSW5kZXggPSBkYXRhLm5vZGVzLmZpbmRJbmRleChub2RlID0+IG5vZGUuaWQgPT09IHBheWxvYWQuaWQpO1xuICBcbiAgICBpZiAoZXhpc3RpbmdOb2RlSW5kZXggPT09IC0xKSB7XG4gICAgICAvLyBHZW5lcmF0ZSBhIHVuaXF1ZSBudW1lcmljIElEIGZvciB0aGUgbmV3IG5vZGVcbiAgICAgIGxldCBuZXdJZDogbnVtYmVyO1xuICAgICAgZG8ge1xuICAgICAgICBuZXdJZCA9IGNyeXB0by5nZXRSYW5kb21WYWx1ZXMobmV3IFVpbnQzMkFycmF5KDEpKVswXTtcbiAgICAgIH0gd2hpbGUgKGRhdGEubm9kZXMuc29tZShub2RlID0+IG5vZGUuaWQgPT09IG5ld0lkLnRvU3RyaW5nKCkpKTtcbiAgXG4gICAgICBwYXlsb2FkLmlkID0gbmV3SWQudG9TdHJpbmcoKTtcbiAgICB9XG4gIFxuICAgIGNvbnN0IGlzRWRpdGluZyA9IHNvdXJjZSA9PT0gJ2VkaXROb2RlTW9kYWwnO1xuICBcbiAgICBTd2FsLmZpcmUoe1xuICAgICAgdGl0bGU6IGlzRWRpdGluZyA/IFwiRWRpdGluZyBub2RlXCIgOiBcIkNyZWF0aW5nIG5vZGVcIixcbiAgICAgIHRleHQ6IFwiWW91IHdvbid0IGJlIGFibGUgdG8gcmV2ZXJ0IHRoaXMhXCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IGlzRWRpdGluZyA/IFwiVXBkYXRlIG5vZGVcIiA6IFwiQ3JlYXRlIG5vZGVcIlxuICAgIH0pLnRoZW4oKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuICAgICAgICBpZiAoZXhpc3RpbmdOb2RlSW5kZXggIT09IC0xKSB7XG4gICAgICAgICAgLy8gVXBkYXRlIHRoZSBleGlzdGluZyBub2RlXG4gICAgICAgICAgZGF0YS5ub2Rlc1tleGlzdGluZ05vZGVJbmRleF0gPSBwYXlsb2FkO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIC8vIEFkZCB0aGUgbmV3IG5vZGVcbiAgICAgICAgICBkYXRhLm5vZGVzLnB1c2gocGF5bG9hZCk7XG4gICAgICAgIH1cbiAgXG4gICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gIFxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIk5vZGUgZWRpdGVkIVwiIDogXCJOb2RlIGNyZWF0ZWQhXCIsXG4gICAgICAgICAgdGV4dDogYFlvdXIgbm9kZSBoYXMgYmVlbiAke2lzRWRpdGluZyA/IFwiZWRpdGVkXCIgOiBcImNyZWF0ZWRcIn0gYW5kIGdyYXBoIHNhdmVkLmAsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25DcmVhdGVFZGl0TGluayhsaW5rRGF0YTogeyBwYXlsb2FkOiBFZGl0TGlua0Zvcm1EYXRhOyBzb3VyY2U6IHN0cmluZyB9KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHsgcGF5bG9hZCwgc291cmNlIH0gPSBsaW5rRGF0YTtcbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICBjb25zdCBlZGl0TGlua3NEYXRhID0gdGhpcy5lZGl0TGlua3NEYXRhO1xuICAgIGxldCBzb3VyY2VOb2RlOiBOb2RlIHwgdW5kZWZpbmVkO1xuICAgIGxldCB0YXJnZXROb2RlOiBOb2RlIHwgdW5kZWZpbmVkO1xuXG4gICAgaWYgKEFycmF5LmlzQXJyYXkoZWRpdExpbmtzRGF0YSkgJiYgZWRpdExpbmtzRGF0YS5sZW5ndGggPT09IDIpIHtcbiAgICAgIC8vIFRoZSBjcmVhdGUtbGluayBkaWFsb2cgcmV0YWlucyB0aGUgZXhhY3Qgbm9kZXMgaXQgd2FzIG9wZW5lZCBmb3IuXG4gICAgICBbc291cmNlTm9kZSwgdGFyZ2V0Tm9kZV0gPSBbLi4uZWRpdExpbmtzRGF0YV0uc29ydCgoYSwgYikgPT4gTnVtYmVyKGEuaWQpIC0gTnVtYmVyKGIuaWQpKTtcbiAgICB9IGVsc2UgaWYgKGVkaXRMaW5rc0RhdGEgJiYgIUFycmF5LmlzQXJyYXkoZWRpdExpbmtzRGF0YSkpIHtcbiAgICAgIHNvdXJjZU5vZGUgPSBkYXRhLm5vZGVzLmZpbmQobm9kZSA9PiBub2RlLmlkID09PSBlZGl0TGlua3NEYXRhLnNvdXJjZSk7XG4gICAgICB0YXJnZXROb2RlID0gZGF0YS5ub2Rlcy5maW5kKG5vZGUgPT4gbm9kZS5pZCA9PT0gZWRpdExpbmtzRGF0YS50YXJnZXQpO1xuICAgIH1cblxuICAgIGlmICghc291cmNlTm9kZSB8fCAhdGFyZ2V0Tm9kZSkge1xuICAgICAgY29uc29sZS5lcnJvcignRXhhY3RseSB0d28gdmFsaWQgbm9kZXMgYXJlIHJlcXVpcmVkIHRvIGNyZWF0ZSBvciBlZGl0IGEgbGluay4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBGaW5kIHRoZSBuZXh0IGF2YWlsYWJsZSBsYWJlbEluZGV4XG4gICAgY29uc3QgYWxsSW5kZXhlcyA9IGRhdGEubGlua3MucmVkdWNlPG51bWJlcltdPigoYWNjLCBsaW5rKSA9PiB7XG4gICAgICByZXR1cm4gYWNjLmNvbmNhdChsaW5rLnJlbGF0aW9uc2hpcHMubWFwKHJlbCA9PiByZWwubGFiZWxJbmRleCkpO1xuICAgIH0sIFtdKTtcbiAgICBsZXQgbmV4dEluZGV4ID0gTWF0aC5tYXgoLi4uYWxsSW5kZXhlcywgMCkgKyAxO1xuXG4gICAgLy8gTWFwIG92ZXIgdGhlIGxhYmVscyBhbmQgbGlua0ljb24gdmFsdWVzLCBhc3N1bWluZyBlYWNoIGxhYmVsIGhhcyBhIGNvcnJlc3BvbmRpbmcgbGlua0ljb25cbiAgICBjb25zdCByZWxhdGlvbnNoaXBzOiBSZWxhdGlvbnNoaXBbXSA9IHBheWxvYWQubGFiZWwubWFwKChpdGVtKSA9PiAoe1xuICAgICAgbGFiZWxJbmRleDogaXRlbS5sYWJlbEluZGV4ICE9PSB1bmRlZmluZWQgPyBpdGVtLmxhYmVsSW5kZXggOiBuZXh0SW5kZXgrKyxcbiAgICAgIGxhYmVsOiBpdGVtLmxhYmVsLFxuICAgICAgc291cmNlOiBzb3VyY2VOb2RlLmlkLFxuICAgICAgdGFyZ2V0OiB0YXJnZXROb2RlLmlkLFxuICAgICAgbGlua0ljb246IGl0ZW0ubGlua0ljb25cbiAgICB9KSk7XG5cbiAgICBjb25zdCBuZXdMaW5rOiBMaW5rID0ge1xuICAgICAgc291cmNlOiBzb3VyY2VOb2RlLmlkLFxuICAgICAgdGFyZ2V0OiB0YXJnZXROb2RlLmlkLFxuICAgICAgbGluZVN0eWxlOiBwYXlsb2FkLmxpbmVTdHlsZSxcbiAgICAgIHNvdXJjZUFycm93OiBwYXlsb2FkLnNvdXJjZUFycm93LFxuICAgICAgdGFyZ2V0QXJyb3c6IHBheWxvYWQudGFyZ2V0QXJyb3csXG4gICAgICBsaW5rSWQ6IGAke3NvdXJjZU5vZGUuaWR9XyR7dGFyZ2V0Tm9kZS5pZH1gLFxuICAgICAgcmVsYXRpb25zaGlwcyxcbiAgICB9O1xuICAgIGNvbnN0IGlzRWRpdGluZyA9IHNvdXJjZSA9PT0gJ2VkaXRMaW5rTW9kYWwnO1xuICAgIFN3YWwuZmlyZSh7XG4gICAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIkVkaXRpbmcgbGlua1wiIDogXCJDcmVhdGluZyBsaW5rXCIsXG4gICAgICAgIHRleHQ6IFwiWW91IHdvbid0IGJlIGFibGUgdG8gcmV2ZXJ0IHRoaXMhXCIsXG4gICAgICAgIGljb246IFwid2FybmluZ1wiLFxuICAgICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgICBjYW5jZWxCdXR0b25Db2xvcjogXCIjZDMzXCIsXG4gICAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBpc0VkaXRpbmcgPyBcIlVwZGF0ZSBsaW5rXCIgOiBcIkNyZWF0ZSBsaW5rXCIsXG4gICAgfSkudGhlbigocmVzdWx0KSA9PiB7XG4gICAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgICBjb25zdCBleGlzdGluZ0xpbmtJbmRleCA9IGRhdGEubGlua3MuZmluZEluZGV4KGxpbmsgPT5cbiAgICAgICAgICAgIGxpbmsubGlua0lkID09PSBgJHtzb3VyY2VOb2RlLmlkfV8ke3RhcmdldE5vZGUuaWR9YCB8fCBsaW5rLmxpbmtJZCA9PT0gYCR7dGFyZ2V0Tm9kZS5pZH1fJHtzb3VyY2VOb2RlLmlkfWBcbiAgICAgICAgICApO1xuICAgICAgICAgIGlmIChleGlzdGluZ0xpbmtJbmRleCAhPT0gLTEpIHtcbiAgICAgICAgICAgIGRhdGEubGlua3NbZXhpc3RpbmdMaW5rSW5kZXhdID0gbmV3TGluaztcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZGF0YS5saW5rcy5wdXNoKG5ld0xpbmspO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcbiAgXG4gICAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIkxpbmsgdXBkYXRlZFwiIDogXCJMaW5rIGNyZWF0ZWRcIixcbiAgICAgICAgICAgIHRleHQ6IGBZb3VyIGxpbmsgaGFzIGJlZW4gJHtpc0VkaXRpbmcgPyBcImVkaXRlZFwiIDogXCJjcmVhdGVkXCJ9IGFuZCBncmFwaCBzYXZlZC5gLFxuICAgICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uRGVsZXRlTm9kZSgpIHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBTd2FsLmZpcmUoe1xuICAgICAgdGl0bGU6IFwiRGVsZXRpbmcgbm9kZVwiLFxuICAgICAgdGV4dDogXCJEZWxldGluZyBhIG5vZGUgd2lsbCBzYXZlIGdyYXBoIGRhdGEsIGFyZSB5b3Ugc3VyZT8gVGhpcyB3aWxsIGFsc28gZGVsZXRlIGFsbCBsaW5rcyBhc3NvY2lhdGVkIHdpdGggdGhpcyBub2RlLlwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIkRlbGV0ZSBub2RlXCJcbiAgICB9KS50aGVuKGFzeW5jKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuICAgICAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcblxuICAgICAgICAvLyBSZW1vdmUgdGhlIG5vZGUgd2l0aCB0aGUgbWF0Y2hpbmcgaWRcbiAgICAgICAgZGF0YS5ub2RlcyA9IGRhdGEubm9kZXMuZmlsdGVyKG5vZGUgPT4gbm9kZS5pZCAhPT0gdGhpcy5zZWxlY3RlZE5vZGVJZCk7XG5cbiAgICAgICAgLy8gUmVtb3ZlIGxpbmtzIHdpdGggbWF0Y2hpbmcgc291cmNlIG9yIHRhcmdldFxuICAgICAgICBkYXRhLmxpbmtzID0gZGF0YS5saW5rcy5maWx0ZXIobGluayA9PiBsaW5rLnNvdXJjZSAhPT0gdGhpcy5zZWxlY3RlZE5vZGVJZCAmJiBsaW5rLnRhcmdldCAhPT0gdGhpcy5zZWxlY3RlZE5vZGVJZCk7XG5cbiAgICAgICAgdGhpcy5kYXRhID0gZGF0YTtcbiAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcblxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBcIk5vZGUgZGVsZXRlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIlRoaXMgbm9kZSBoYXMgYmVlbiBkZWxldGVkIGFuZCBncmFwaCBzYXZlZC5cIixcbiAgICAgICAgICBpY29uOiBcInN1Y2Nlc3NcIlxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgXG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25EZWxldGVMaW5rKGxpbmtJZDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIkRlbGV0aW5nIGxpbmtcIixcbiAgICAgIHRleHQ6IFwiRGVsZXRpbmcgYSBsaW5rIHdpbGwgc2F2ZSBncmFwaCBkYXRhLCBhcmUgeW91IHN1cmU/XCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IFwiRGVsZXRlIGxpbmtcIlxuICAgIH0pLnRoZW4oYXN5bmMocmVzdWx0KSA9PiB7XG4gICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG5cbiAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nTGlua0luZGV4ID0gZGF0YS5saW5rcy5maW5kSW5kZXgobGluayA9PiBsaW5rLmxpbmtJZCA9PT0gbGlua0lkKTtcbiAgICAgICAgaWYgKGV4aXN0aW5nTGlua0luZGV4ICE9PSAtMSkge1xuICAgICAgICAgIGRhdGEubGlua3Muc3BsaWNlKGV4aXN0aW5nTGlua0luZGV4LCAxKTtcblxuICAgICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcbiAgICAgICAgfVxuXG4gICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgdGl0bGU6IFwiTGluayBkZWxldGVkIVwiLFxuICAgICAgICAgIHRleHQ6IFwiVGhlIGxpbmsgaGFzIGJlZW4gZGVsZXRlZCBhbmQgZ3JhcGggc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25FZGl0TGlua0xhYmVsKCkge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZWxlY3RlZExpbmsgPSB0aGlzLnNlbGVjdGVkTGlua0FycmF5WzBdO1xuICAgIGlmICghc2VsZWN0ZWRMaW5rKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdTZWxlY3RlZCBsaW5rIGRhdGEgaXMgdW5hdmFpbGFibGUuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGlucHV0VmFsdWUgPSBBcnJheS5pc0FycmF5KHNlbGVjdGVkTGluay5sYWJlbClcbiAgICAgID8gc2VsZWN0ZWRMaW5rLmxhYmVsLmpvaW4oJywgJylcbiAgICAgIDogc2VsZWN0ZWRMaW5rLmxhYmVsID8/ICcnO1xuICAgIGNvbnN0IHNvdXJjZUlkID0gdHlwZW9mIHNlbGVjdGVkTGluay5zb3VyY2UgPT09ICdzdHJpbmcnXG4gICAgICA/IHNlbGVjdGVkTGluay5zb3VyY2VcbiAgICAgIDogc2VsZWN0ZWRMaW5rLnNvdXJjZS5pZDtcbiAgICBjb25zdCB0YXJnZXRJZCA9IHR5cGVvZiBzZWxlY3RlZExpbmsudGFyZ2V0ID09PSAnc3RyaW5nJ1xuICAgICAgPyBzZWxlY3RlZExpbmsudGFyZ2V0XG4gICAgICA6IHNlbGVjdGVkTGluay50YXJnZXQuaWQ7XG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIkVkaXRpbmcgYSBsaW5rIGxhYmVsIHdpbGwgc2F2ZSBncmFwaCBkYXRhLCBhcmUgeW91IHN1cmU/XCIsXG4gICAgICBpbnB1dDogXCJ0ZXh0XCIsXG4gICAgICBpbnB1dFZhbHVlLFxuICAgICAgaW5wdXRWYWxpZGF0b3I6ICh2YWx1ZSkgPT5cbiAgICAgICAgdmFsdWUudHJpbSgpLmxlbmd0aCA+IDAgPyB1bmRlZmluZWQgOiBcIkEgbGluayBsYWJlbCBtdXN0IGNvbnRhaW4gYXQgbGVhc3Qgb25lIGNoYXJhY3Rlci5cIixcbiAgICAgIHRleHQ6IFwiWW91IHdvbid0IGJlIGFibGUgdG8gcmV2ZXJ0IHRoaXMhXCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IFwiVXBkYXRlIGxpbmsgbGFiZWxcIlxuICAgIH0pLnRoZW4oYXN5bmMgKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuICAgICAgICAgIGlmICh0eXBlb2YgcmVzdWx0LnZhbHVlICE9PSAnc3RyaW5nJykge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcignVGhlIHVwZGF0ZWQgbGluayBsYWJlbCBpcyBpbnZhbGlkLicpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgIH1cbiAgICAgICAgICBzZWxlY3RlZExpbmsubGFiZWwgPSByZXN1bHQudmFsdWU7XG5cbiAgICAgICAgICAvLyBSZXRyaWV2ZSB0aGUgc2F2ZWQgZ3JhcGggZGF0YSBmcm9tIERleGllXG4gICAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG5cbiAgICAgICAgICAvLyBGaW5kIHRoZSBsaW5rIGluIHRoZSBkYXRhIHVzaW5nIHNvdXJjZSBhbmQgdGFyZ2V0IElEc1xuICAgICAgICAgIGNvbnN0IGxpbmsgPSBkYXRhLmxpbmtzLmZpbmQobGluayA9PlxuICAgICAgICAgICAgKGxpbmsuc291cmNlID09PSBzb3VyY2VJZCAmJiBsaW5rLnRhcmdldCA9PT0gdGFyZ2V0SWQpIHx8XG4gICAgICAgICAgICAobGluay5zb3VyY2UgPT09IHRhcmdldElkICYmIGxpbmsudGFyZ2V0ID09PSBzb3VyY2VJZClcbiAgICAgICAgICApO1xuXG4gICAgICAgICAgaWYgKGxpbmspIHtcbiAgICAgICAgICAgIC8vIEZpbmQgdGhlIHJlbGF0aW9uc2hpcCB3aXRoIHRoZSBzYW1lIGxhYmVsSW5kZXhcbiAgICAgICAgICAgIGNvbnN0IHJlbGF0aW9uc2hpcCA9IGxpbmsucmVsYXRpb25zaGlwcy5maW5kKHJlbCA9PiByZWwubGFiZWxJbmRleCA9PT0gc2VsZWN0ZWRMaW5rLmxhYmVsSW5kZXgpO1xuICAgICAgICAgICAgaWYgKHJlbGF0aW9uc2hpcCkge1xuICAgICAgICAgICAgICAvLyBVcGRhdGUgdGhlIGxhYmVsIGluIHRoZSBtYXRjaGVkIG9iamVjdFxuICAgICAgICAgICAgICByZWxhdGlvbnNoaXAubGFiZWwgPSByZXN1bHQudmFsdWU7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc29sZS5lcnJvcignTGluayBub3QgZm91bmQuJyk7XG4gICAgICAgICAgfVxuXG4gICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgdGl0bGU6IFwiTGluayBsYWJlbCB1cGRhdGVkIVwiLFxuICAgICAgICAgIHRleHQ6IFwiWW91ciBsaW5rIGxhYmVsIGhhcyBiZWVuIHVwZGF0ZWQgYW5kIGdyYXBoIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGhhbmRsZUVkaXRMaW5rc0V2ZW50KGV2ZW50OiB7IG9wZW46IGJvb2xlYW47IGRhdGE6IExpbmsgfSkge1xuICAgIGlmIChldmVudC5vcGVuKSB7XG4gICAgICB0aGlzLmVkaXRMaW5rc0RhdGEgPSB7IC4uLmV2ZW50LmRhdGEsIGRhdGFJZDogdGhpcy5kYXRhSWQgfTtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5lZGl0TGlua3NNb2RhbCwgdGhpcy5lZGl0TGlua3NEYXRhKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaGFuZGxlQ3JlYXRlTGlua3NFdmVudChldmVudDogeyBvcGVuOiBib29sZWFuOyBkYXRhOiBOb2RlW10gfSkge1xuICAgIGlmIChldmVudC5vcGVuKSB7XG4gICAgICAvLyBNYWtlIHN1cmUgdGhhdCB0aGUgc291cmNlIGlzIGFsd2F5cyB0aGUgc21hbGxlciBJRFxuICAgICAgY29uc3Qgc29ydGVkRGF0YSA9IGV2ZW50LmRhdGEuc29ydCgoYSwgYikgPT4gTnVtYmVyKGEuaWQpIC0gTnVtYmVyKGIuaWQpKTtcbiAgICAgIHRoaXMuZWRpdExpbmtzRGF0YSA9IE9iamVjdC5hc3NpZ24oc29ydGVkRGF0YSwgeyBkYXRhSWQ6IHRoaXMuZGF0YUlkIH0pO1xuICAgICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKHRoaXMubW9kYWxzQ29tcG9uZW50LmNyZWF0ZUxpbmtNb2RhbCwgdGhpcy5lZGl0TGlua3NEYXRhKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgaGFuZGxlRWRpdE5vZGVzRXZlbnQoZXZlbnQ6IGJvb2xlYW4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZXZlbnQpIHtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5lZGl0Tm9kZU1vZGFsKTtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuICAgICAgdGhpcy5lZGl0Tm9kZURhdGEgPSBkYXRhLm5vZGVzLmZpbmQobm9kZSA9PiBub2RlLmlkID09PSB0aGlzLnNlbGVjdGVkTm9kZUlkKSB8fCBudWxsO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBhc3luYyByZXNldEdyYXBoKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuICAgIHRoaXMuZGlzYWJsZUJ1dHRvbnModHJ1ZSk7XG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnJlc2V0R3JhcGgoXG4gICAgICBkYXRhLFxuICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgIHRoaXMuem9vbSxcbiAgICAgIHRoaXMuem9vbVRvRml0XG4gICAgKTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBhcHBseUxheW91dCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICBjb25zdCBuZXdEYWdyZUxheW91dCA9IHRoaXMuZGFncmVOb2Rlc09ubHlMYXlvdXQuaW5pdFJlbmRlckxheW91dChkYXRhKTtcblxuICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5yZXNldEdyYXBoKFxuICAgICAgbmV3RGFncmVMYXlvdXQsXG4gICAgICB0aGlzLmdyYXBoRWxlbWVudC5uYXRpdmVFbGVtZW50LFxuICAgICAgdGhpcy56b29tLFxuICAgICAgdGhpcy56b29tVG9GaXRcbiAgICApO1xuICAgIHRoaXMuZW5hYmxlQnV0dG9ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSBkaXNhYmxlQnV0dG9ucyhkaXNhYmxlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJyNzYXZlX2dyYXBoLCAjcmVzZXRfZ3JhcGgnKS5mb3JFYWNoKGJ0biA9PiB7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdkaXNhYmxlZCcsIFN0cmluZyhkaXNhYmxlZCkpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBlbmFibGVCdXR0b25zKCk6IHZvaWQge1xuICAgIGNvbnN0IHNhdmVCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2F2ZV9ncmFwaCcpO1xuICAgIGNvbnN0IHJlc2V0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc2V0X2dyYXBoJyk7XG4gICAgaWYgKCFzYXZlQnRuIHx8ICFyZXNldEJ0bikge1xuICAgICAgY29uc29sZS5lcnJvcignR3JhcGggYWN0aW9uIGJ1dHRvbnMgYXJlIHVuYXZhaWxhYmxlLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzYXZlQnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgICByZXNldEJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gIH1cblxuICBwdWJsaWMgbmdBZnRlclZpZXdJbml0KCk6IHZvaWQge1xuICAgIHRoaXMucmVnaXN0ZXJEcmFnRWxlbWVudCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlckRyYWdFbGVtZW50KCk6IHZvaWQge1xuICAgIGNvbnN0IGVsbW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RyYWdnYWJsZScpO1xuICAgIGlmICghZWxtbnQpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0RyYWdnYWJsZSBncmFwaCBjb250cm9scyBhcmUgdW5hdmFpbGFibGUuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGxldCBwb3MxID0gMCxcbiAgICAgIHBvczIgPSAwLFxuICAgICAgcG9zMyA9IDAsXG4gICAgICBwb3M0ID0gMDtcblxuICAgIGNvbnN0IGRyYWdNb3VzZURvd24gPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgLy8gUHJldmVudCBhbnkgZGVmYXVsdCBiZWhhdmlvclxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuXG4gICAgICAvLyBHZXQgdGhlIG1vdXNlIGN1cnNvciBwb3NpdGlvbiBhdCBzdGFydHVwXG4gICAgICBwb3MzID0gZS5jbGllbnRYO1xuICAgICAgcG9zNCA9IGUuY2xpZW50WTtcblxuICAgICAgLy8gU2V0IHVwIG1vdXNlIGV2ZW50IGxpc3RlbmVyc1xuICAgICAgZG9jdW1lbnQub25tb3VzZXVwID0gY2xvc2VEcmFnRWxlbWVudDtcbiAgICAgIGRvY3VtZW50Lm9ubW91c2Vtb3ZlID0gZWxlbWVudERyYWc7XG4gICAgfTtcblxuICAgIGNvbnN0IGVsZW1lbnREcmFnID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIHRoaXMuYnV0dG9uQmFyUmlnaHRQb3NpdGlvbiA9IG51bGw7XG5cbiAgICAgIC8vIENhbGN1bGF0ZSB0aGUgbmV3IGN1cnNvciBwb3NpdGlvblxuICAgICAgcG9zMSA9IHBvczMgLSBlLmNsaWVudFg7XG4gICAgICBwb3MyID0gcG9zNCAtIGUuY2xpZW50WTtcbiAgICAgIHBvczMgPSBlLmNsaWVudFg7XG4gICAgICBwb3M0ID0gZS5jbGllbnRZO1xuXG4gICAgICAvLyBMaW1pdCB0aGUgZWxlbWVudCdzIG1vdmVtZW50IHdpdGhpbiB0aGUgYm91bmRhcmllcyBvZiB0aGUgcGFnZVxuICAgICAgY29uc3QgbWF4V2lkdGggPSB0aGlzLndpZHRoIC0gZWxtbnQub2Zmc2V0V2lkdGg7XG4gICAgICBjb25zdCBtYXhIZWlnaHQgPSB3aW5kb3cuaW5uZXJIZWlnaHQgLSBlbG1udC5vZmZzZXRIZWlnaHQ7XG5cbiAgICAgIGxldCBuZXdMZWZ0ID0gZWxtbnQub2Zmc2V0TGVmdCAtIHBvczE7XG4gICAgICBsZXQgbmV3VG9wID0gZWxtbnQub2Zmc2V0VG9wIC0gcG9zMjtcblxuICAgICAgbmV3TGVmdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKG5ld0xlZnQsIG1heFdpZHRoKSk7XG4gICAgICBuZXdUb3AgPSBNYXRoLm1heCgwLCBNYXRoLm1pbihuZXdUb3AsIG1heEhlaWdodCkpO1xuXG4gICAgICAvLyBTZXQgdGhlIGVsZW1lbnQncyBuZXcgcG9zaXRpb25cbiAgICAgIGVsbW50LnN0eWxlLmxlZnQgPSBgJHtuZXdMZWZ0fXB4YDtcbiAgICAgIGVsbW50LnN0eWxlLnRvcCA9IGAke25ld1RvcH1weGA7XG4gICAgfTtcblxuICAgIGNvbnN0IGNsb3NlRHJhZ0VsZW1lbnQgPSAoKSA9PiB7XG4gICAgICAvKiBzdG9wIG1vdmluZyB3aGVuIG1vdXNlIGJ1dHRvbiBpcyByZWxlYXNlZDoqL1xuICAgICAgZG9jdW1lbnQub25tb3VzZXVwID0gbnVsbDtcbiAgICAgIGRvY3VtZW50Lm9ubW91c2Vtb3ZlID0gbnVsbDtcbiAgICB9O1xuXG4gICAgY29uc3QgaGFuZGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoYCR7ZWxtbnQuaWR9SGFuZGxlYCk7XG4gICAgaWYgKGhhbmRsZSkge1xuICAgICAgLyogaWYgcHJlc2VudCwgdGhlIGhlYWRlciBpcyB3aGVyZSB5b3UgbW92ZSB0aGUgRElWIGZyb206Ki9cbiAgICAgIGhhbmRsZS5vbm1vdXNlZG93biA9IGRyYWdNb3VzZURvd247XG4gICAgfSBlbHNlIHtcbiAgICAgIC8qIG90aGVyd2lzZSwgbW92ZSB0aGUgRElWIGZyb20gYW55d2hlcmUgaW5zaWRlIHRoZSBESVY6Ki9cbiAgICAgIGVsbW50Lm9ubW91c2Vkb3duID0gZHJhZ01vdXNlRG93bjtcbiAgICB9XG4gIH1cblxuICBvcGVuTW9kYWwobW9kYWw6ICdlZGl0Tm9kZU1vZGFsJyB8ICdjcmVhdGVOb2RlTW9kYWwnIHwgJ2NyZWF0ZUxpbmtNb2RhbCcgfCAnZWRpdExpbmtzTW9kYWwnKTogdm9pZCB7XG4gICAgY29uc3QgbW9kYWxUZW1wbGF0ZSA9IHRoaXMubW9kYWxzQ29tcG9uZW50W21vZGFsXTtcbiAgICBpZiAobW9kYWxUZW1wbGF0ZSkge1xuICAgICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKG1vZGFsVGVtcGxhdGUpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zb2xlLmVycm9yKGBNb2RhbCB0ZW1wbGF0ZSAke21vZGFsfSBpcyBub3QgYXZhaWxhYmxlLmApO1xuICAgIH1cbiAgfVxufSIsIjxkaXYgY2xhc3M9XCJwYWdlXCIgaWQ9XCJwYWdlSWRcIiAod2luZG93OnJlc2l6ZSk9XCJvblJlc2l6ZSgpXCI+XG4gIDxkaXYgaWQ9XCJkcmFnZ2FibGVcIiBjbGFzcz1cImJ1dHRvbkJhclwiIFtzdHlsZS5yaWdodF09XCJidXR0b25CYXJSaWdodFBvc2l0aW9uXCI+XG4gICAgQGlmIChjb250cm9scykge1xuICAgICAgPGRpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImQtZmxleCBqdXN0aWZ5LWNvbnRlbnQtZW5kXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImJ0bi1ncm91cFwiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCJDb250cm9sc1wiPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJkcmFnZ2FibGVIYW5kbGVcIiBjbGFzcz1cImJ0biBidG4tbGlnaHRcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgIHRpdGxlPVwiTW92ZSB0b29sYmFyXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktZ3JpcC12ZXJ0aWNhbFwiPjwvaT5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJkYWdyZV9sYXlvdXRcIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIkRhZ3JlIGxheW91dFwiIChjbGljayk9XCJhcHBseUxheW91dCgpXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktZGlhZ3JhbS0zXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cInNhdmVfZ3JhcGhcIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIlNhdmUgZGF0YVwiIChjbGljayk9XCJvbkNvbmZpcm1TYXZlKClcIj5cbiAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1zYXZlXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cInJlc2V0X2dyYXBoXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgdGl0bGU9XCJSZXNldCBkYXRhXCIgKGNsaWNrKT1cInJlc2V0R3JhcGgoKVwiPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXNraXAtYmFja3dhcmRcIj48L2k+XG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIEBpZiAoem9vbSkge1xuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICAgIHRpdGxlPVwiWm9vbSBpblwiIGlkPVwiem9vbV9pblwiPlxuICAgICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktem9vbS1pblwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIlpvb20gb3V0XCIgaWQ9XCJ6b29tX291dFwiPlxuICAgICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktem9vbS1vdXRcIj48L2k+XG4gICAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgQGlmICh6b29tKSB7XG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgICAgdGl0bGU9XCJab29tIHJlc2V0XCIgaWQ9XCJ6b29tX3Jlc2V0XCIgZGlzYWJsZWQ9XCJ0cnVlXCI+XG4gICAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvdy1jb3VudGVyY2xvY2t3aXNlXCI+PC9pPlxuICAgICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIEBpZiAoem9vbSkge1xuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICAgIHRpdGxlPVwiWm9vbSB0byBmaXRcIiBpZD1cInpvb21fdG9fZml0XCI+XG4gICAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvd3MtZnVsbHNjcmVlblwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIlNlbGVjdCBhbGxcIiBpZD1cInNlbGVjdF9hbGxcIj5cbiAgICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWdyaWQtZmlsbFwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIkludmVydCBzZWxlY3Rpb25cIiBpZD1cInRvZ2dsZV9zZWxlY3Rpb25cIj5cbiAgICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXVpLWNoZWNrcy1ncmlkXCI+PC9pPlxuICAgICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgIHRpdGxlPVwiVG9nZ2xlIHNlYXJjaFwiIGlkPVwidG9nZ2xlX3NlYXJjaFwiXG4gICAgICAgICAgICAgIFtuZ0NsYXNzXT1cInsnc2VhcmNoQnV0dG9uQWN0aXZlJzogc2hvd1NlYXJjaCwgJ3NlYXJjaEJ1dHRvbkluYWN0aXZlJzogIXNob3dTZWFyY2h9XCJcbiAgICAgICAgICAgICAgKGNsaWNrKT1cInRvZ2dsZVNlYXJjaCgpXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2VhcmNoXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2VhcmNoIGZsb2F0LXJpZ2h0IGlucHV0LWdyb3VwIG10LTMgcHItMFwiIFtoaWRkZW5dPVwiIXNob3dTZWFyY2hcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiaW5wdXQtZ3JvdXAtcHJlcGVuZFwiPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJwcmV2QnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgdGl0bGU9XCJQcmV2aW91c1wiIGRpc2FibGVkPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWFycm93LWxlZnQtc3F1YXJlXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cIm5leHRCdXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIk5leHRcIiBkaXNhYmxlZD5cbiAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvdy1yaWdodC1zcXVhcmVcIj48L2k+XG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICA8aW5wdXQgdHlwZT1cInRleHRcIiBpZD1cInNlYXJjaElucHV0XCIgY2xhc3M9XCJmb3JtLWNvbnRyb2xcIiBwbGFjZWhvbGRlcj1cIlNlYXJjaFwiIGFyaWEtbGFiZWw9XCJTZWFyY2hcIlxuICAgICAgICAgICAgYXJpYS1kZXNjcmliZWRieT1cInNlYXJjaFwiIC8+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImlucHV0LWdyb3VwLWFwcGVuZFwiPlxuICAgICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tb3V0bGluZS1zZWNvbmRhcnlcIiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJzZWFyY2hCdXR0b25cIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIlxuICAgICAgICAgICAgICBkYXRhLXBsYWNlbWVudD1cInRvcFwiIHRpdGxlPVwiU2VhcmNoXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2VhcmNoXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImlucHV0LWdyb3VwLWFwcGVuZFwiPlxuICAgICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tb3V0bGluZS1zZWNvbmRhcnlcIiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJjbGVhckJ1dHRvblwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiXG4gICAgICAgICAgICAgIGRhdGEtcGxhY2VtZW50PVwidG9wXCIgdGl0bGU9XCJDbGVhclwiIGRpc2FibGVkPlxuICAgICAgICAgICAgICBjbGVhclxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgfVxuICAgIDxkaXYgW2hpZGRlbl09XCIhc2hvd1NlYXJjaFwiIGlkPVwibm9NYXRjaGVzVGV4dFwiIGNsYXNzPVwibm9NYXRjaGVzVGV4dCBmbG9hdC1yaWdodFwiPk5vIG1hdGNoZXMgZm91bmQ8L2Rpdj5cbiAgPC9kaXY+XG4gIDwhLS0gWm9vbSBpbmRpY2F0b3ItLT5cbiAgQGlmICh6b29tKSB7XG4gICAgPGRpdiBjbGFzcz1cInpvb21JbmRpY2F0b3JcIj5cbiAgICAgIDxzcGFuIGlkPVwiem9vbV9sZXZlbFwiPjwvc3Bhbj5cbiAgICA8L2Rpdj5cbiAgfVxuXG4gIDxhcHAtY29udGV4dC1tZW51c1xuICAgIChlZGl0Tm9kZUNvbnRleHRNZW51RXZlbnQpPVwiaGFuZGxlRWRpdE5vZGVzRXZlbnQoJGV2ZW50KVwiXG4gICAgKGZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQpPVwiZmluZENyZWF0ZU5vZGVzRXZlbnQoJGV2ZW50KVwiXG4gICAgKGNyZWF0ZUxpbmtDb250ZXh0TWVudUV2ZW50KT1cImhhbmRsZUNyZWF0ZUxpbmtzRXZlbnQoJGV2ZW50KVwiXG4gICAgKGVkaXRMaW5rTGFiZWxDb250ZXh0TWVudUV2ZW50KT1cIm9uRWRpdExpbmtMYWJlbCgpXCJcbiAgICAoZWRpdExpbmtzQ29udGV4dE1lbnVFdmVudCk9XCJoYW5kbGVFZGl0TGlua3NFdmVudCgkZXZlbnQpXCI+XG4gIDwvYXBwLWNvbnRleHQtbWVudXM+XG5cbiAgPGFwcC1tb2RhbHNcbiAgICBbZWRpdE5vZGVEYXRhXT1cImVkaXROb2RlRGF0YVwiXG4gICAgW2VkaXRMaW5rc0RhdGFdPVwiZWRpdExpbmtzRGF0YVwiXG4gICAgKGNyZWF0ZUVkaXRMaW5rRXZlbnQpPVwib25DcmVhdGVFZGl0TGluaygkZXZlbnQpXCJcbiAgICAoY3JlYXRlRWRpdE5vZGVFdmVudCk9XCJvbkNyZWF0ZUVkaXROb2RlKCRldmVudClcIlxuICAgIChkZWxldGVMaW5rRXZlbnQpPVwib25EZWxldGVMaW5rKCRldmVudClcIlxuICAgIChkZWxldGVOb2RlRXZlbnQpPVwib25EZWxldGVOb2RlKClcIj5cbiAgPC9hcHAtbW9kYWxzPlxuXG4gIDxzdmcgI3N2Z0lkIFthdHRyLndpZHRoXT1cIndpZHRoXCIgaGVpZ2h0PVwiNzgwXCIgKGNsaWNrKT1cImRpc21pc3NDb250ZXh0TWVudSgpXCIgKGNvbnRleHRtZW51KT1cInZpc3VhbGlzZXJDb250ZXh0TWVudXMoJGV2ZW50KVwiPjwvc3ZnPlxuPC9kaXY+Il19