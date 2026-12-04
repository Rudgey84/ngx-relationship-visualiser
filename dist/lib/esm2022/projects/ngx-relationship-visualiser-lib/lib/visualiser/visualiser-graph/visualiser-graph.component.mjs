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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuaHRtbCJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSxPQUFPLEVBQ0wsU0FBUyxFQUNULFNBQVMsRUFFVCxLQUFLLEVBQ0wsTUFBTSxFQUNOLFlBQVksR0FHYixNQUFNLGVBQWUsQ0FBQztBQUd2QixPQUFPLEVBQUUscUJBQXFCLEVBQUUsTUFBTSwwQ0FBMEMsQ0FBQztBQUVqRixPQUFPLEVBQUUsZUFBZSxFQUFFLE1BQU0sNEJBQTRCLENBQUM7QUFHN0QsT0FBTyxJQUFJLE1BQU0sYUFBYSxDQUFBOzs7Ozs7OztBQWM5QixNQUFNLE9BQU8sd0JBQXdCO0lBc0J4QjtJQUNBO0lBQ0Q7SUF2QlUsWUFBWSxDQUE2QjtJQUNwQixXQUFXLENBQXlCO0lBQ25FLGtCQUFrQixHQUFHLElBQUksWUFBWSxFQUFRLENBQUM7SUFDakQsa0JBQWtCLEdBQVcsRUFBRSxDQUFDO0lBQ2hDLGNBQWMsR0FBa0IsSUFBSSxDQUFDO0lBQ3JDLGlCQUFpQixHQUE2QixFQUFFLENBQUM7SUFDakQsYUFBYSxHQUFnQixJQUFJLENBQUM7SUFDbEMsS0FBSyxHQUFHLENBQUMsQ0FBQztJQUNWLFVBQVUsR0FBWSxLQUFLLENBQUM7SUFDNUIsY0FBYyxHQUFnQixJQUFJLENBQUM7SUFDbkMsTUFBTSxHQUFHLEVBQUUsQ0FBQztJQUNaLGdCQUFnQixHQUFZLEtBQUssQ0FBQztJQUNsQyxzQkFBc0IsR0FBa0IsR0FBRyxDQUFDO0lBQzVDLGFBQWEsR0FBeUIsSUFBSSxDQUFDO0lBQzNDLFlBQVksR0FBZ0IsSUFBSSxDQUFDO0lBQy9CLFFBQVEsR0FBWSxLQUFLLENBQUM7SUFDMUIsSUFBSSxHQUFZLElBQUksQ0FBQztJQUNyQixRQUFRLEdBQVksSUFBSSxDQUFDO0lBQ3pCLFNBQVMsR0FBWSxLQUFLLENBQUM7SUFDRCxlQUFlLENBQW1CO0lBQ3JFLFlBQ1csc0JBQThDLEVBQzlDLG9CQUEwQyxFQUMzQyxZQUEwQjtRQUZ6QiwyQkFBc0IsR0FBdEIsc0JBQXNCLENBQXdCO1FBQzlDLHlCQUFvQixHQUFwQixvQkFBb0IsQ0FBc0I7UUFDM0MsaUJBQVksR0FBWixZQUFZLENBQWM7SUFDaEMsQ0FBQztJQUVMLElBQ0ksSUFBSSxDQUFDLElBQVU7UUFDakIsSUFBSSxDQUFDLElBQUksSUFBSSxDQUFDLElBQUksQ0FBQyxNQUFNLEVBQUUsQ0FBQztZQUMxQixPQUFPLENBQUMsS0FBSyxDQUFDLG9CQUFvQixDQUFDLENBQUM7WUFDcEMsT0FBTztRQUNULENBQUM7UUFFRCxJQUFJLENBQUMsY0FBYyxHQUFHLElBQUksQ0FBQztRQUMzQixJQUFJLENBQUMsTUFBTSxHQUFHLElBQUksQ0FBQyxNQUFNLENBQUM7UUFFMUIsb0dBQW9HO1FBQ3BHLFVBQVUsQ0FBQyxLQUFLLElBQUksRUFBRTtZQUNwQixJQUFJLENBQUMsb0JBQW9CLENBQUMsWUFBWSxDQUFDLElBQUksQ0FBQyxDQUFDO1lBQzdDLGlDQUFpQztZQUNqQyxNQUFNLElBQUksQ0FBQyxZQUFZLENBQUMsYUFBYSxDQUFDLElBQUksQ0FBQyxDQUFDO1lBRTVDLElBQUksQ0FBQyxzQkFBc0IsQ0FBQyxNQUFNLENBQ2hDLElBQUksRUFDSixJQUFJLENBQUMsWUFBWSxDQUFDLGFBQWEsRUFDL0IsSUFBSSxDQUFDLElBQUksRUFDVCxJQUFJLENBQUMsU0FBUyxDQUNmLENBQUM7UUFDSixDQUFDLEVBQUUsR0FBRyxDQUFDLENBQUM7SUFDVixDQUFDO0lBRU0sUUFBUTtRQUNiLElBQUksQ0FBQyxzQkFBc0IsR0FBRyxHQUFHLENBQUM7UUFDbEMsSUFBSSxDQUFDLFdBQVcsRUFBRSxDQUFDO1FBRW5CLDREQUE0RDtRQUM1RCxJQUFJLENBQUMsSUFBSSxDQUFDLGNBQWMsRUFBRSxDQUFDO1lBQ3pCLE9BQU8sQ0FBQyxJQUFJLENBQUMsd0NBQXdDLENBQUMsQ0FBQztZQUN2RCxJQUFJLENBQUMsSUFBSSxHQUFHO2dCQUNWLE1BQU0sRUFBRSxHQUFHO2dCQUNYLEtBQUssRUFBRSxFQUFFO2dCQUNULEtBQUssRUFBRSxFQUFFO2FBQ1YsQ0FBQztRQUNKLENBQUM7UUFFRCx5Q0FBeUM7UUFDekMsSUFBSSxDQUFDLHNCQUFzQixDQUFDLGtCQUFrQixDQUFDLFNBQVMsQ0FDdEQsQ0FBQyxrQkFBa0IsRUFBRSxFQUFFO1lBQ3JCLElBQUksQ0FBQyxrQkFBa0IsR0FBRyxrQkFBa0IsQ0FBQztRQUMvQyxDQUFDLENBQ0YsQ0FBQztRQUVGLDZDQUE2QztRQUM3QyxJQUFJLENBQUMsc0JBQXNCLENBQUMsbUJBQW1CLENBQUMsU0FBUyxDQUN2RCxDQUFDLG1CQUFtQixFQUFFLEVBQUU7WUFDdEIsSUFBSSxDQUFDLGNBQWMsR0FBRyxtQkFBbUIsQ0FBQyxDQUFDLENBQUMsRUFBRSxFQUFFLElBQUksSUFBSSxDQUFDO1lBQ3pELElBQUcsQ0FBQyxJQUFJLENBQUMsUUFBUSxFQUFFLENBQUM7Z0JBQ3BCLElBQUksQ0FBQyxvQkFBb0IsQ0FBQyxJQUFJLENBQUMsQ0FBQztZQUNoQyxDQUFDO1FBQ0gsQ0FBQyxDQUNGLENBQUM7UUFFRiw2Q0FBNkM7UUFDN0MsSUFBSSxDQUFDLHNCQUFzQixDQUFDLG1CQUFtQixDQUFDLFNBQVMsQ0FDdkQsQ0FBQyxtQkFBbUIsRUFBRSxFQUFFO1lBQ3RCLElBQUksQ0FBQyxpQkFBaUIsR0FBRyxtQkFBbUIsQ0FBQztZQUM3QyxJQUFHLENBQUMsSUFBSSxDQUFDLFFBQVEsRUFBRSxDQUFDO2dCQUNwQixJQUFJLENBQUMsZUFBZSxFQUFFLENBQUM7WUFDdkIsQ0FBQztRQUNILENBQUMsQ0FDRixDQUFDO1FBRUYsSUFBSSxDQUFDLHNCQUFzQixDQUFDLGlCQUFpQixDQUFDLFNBQVMsQ0FDckQsQ0FBQyxpQkFBaUIsRUFBRSxFQUFFO1lBQ3BCLElBQUksQ0FBQyxpQkFBaUIsR0FBRyxpQkFBaUIsQ0FBQztRQUM3QyxDQUFDLENBQ0YsQ0FBQztJQUNKLENBQUM7SUFFTSxZQUFZO1FBQ2pCLElBQUksQ0FBQyxVQUFVLEdBQUcsQ0FBQyxJQUFJLENBQUMsVUFBVSxDQUFDO1FBRW5DLElBQUksSUFBSSxDQUFDLFVBQVUsRUFBRSxDQUFDO1lBQ3BCLFVBQVUsQ0FBQyxHQUFHLEVBQUU7Z0JBQ2QsTUFBTSxLQUFLLEdBQUcsUUFBUSxDQUFDLGFBQWEsQ0FBQyxjQUFjLENBQXFCLENBQUM7Z0JBQ3pFLElBQUksS0FBSyxFQUFFLENBQUM7b0JBQ1YsS0FBSyxDQUFDLEtBQUssRUFBRSxDQUFDO29CQUNkLEtBQUssQ0FBQyxpQkFBaUIsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUM7Z0JBQ2hDLENBQUM7cUJBQU0sQ0FBQztvQkFDTixPQUFPLENBQUMsS0FBSyxDQUFDLHlCQUF5QixDQUFDLENBQUM7Z0JBQzNDLENBQUM7WUFDSCxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUM7UUFDUixDQUFDO0lBQ0gsQ0FBQztJQUVNLFFBQVE7UUFDYixJQUFJLENBQUMsV0FBVyxFQUFFLENBQUM7SUFDckIsQ0FBQztJQUVNLFdBQVc7UUFDaEIsTUFBTSxJQUFJLEdBQUcsUUFBUSxDQUFDLGNBQWMsQ0FBQyxRQUFRLENBQUMsQ0FBQztRQUMvQyxJQUFJLENBQUMsSUFBSSxFQUFFLENBQUM7WUFDVixNQUFNLElBQUksS0FBSyxDQUFDLHdDQUF3QyxDQUFDLENBQUM7UUFDNUQsQ0FBQztRQUNELElBQUksQ0FBQyxLQUFLLEdBQUcsSUFBSSxDQUFDLFdBQVcsQ0FBQztJQUNoQyxDQUFDO0lBRU0sS0FBSyxDQUFDLHNCQUFzQixDQUFDLEtBQWlCO1FBQ25ELElBQUksSUFBSSxDQUFDLFFBQVEsRUFBRSxDQUFDO1lBQ2xCLE9BQU87UUFDVCxDQUFDO1FBRUQsSUFBSSxDQUFDLElBQUksQ0FBQyxjQUFjLEVBQUUsQ0FBQztZQUN6QixPQUFPLENBQUMsS0FBSyxDQUFDLDJCQUEyQixDQUFDLENBQUM7WUFDM0MsT0FBTztRQUNULENBQUM7UUFFRCxJQUFJLGVBQWUsR0FBMEQsSUFBSSxDQUFDO1FBQ2xGLElBQUksSUFBNEQsQ0FBQztRQUNqRSxNQUFNLFFBQVEsR0FBRyxLQUFLLENBQUMsTUFBTSxDQUFDO1FBQzlCLElBQUksQ0FBQyxDQUFDLFFBQVEsWUFBWSxPQUFPLENBQUMsRUFBRSxDQUFDO1lBQ25DLE9BQU87UUFDVCxDQUFDO1FBQ0QsTUFBTSxTQUFTLEdBQUcsUUFBUSxDQUFDLFNBQVMsQ0FBQztRQUNyQyxNQUFNLGFBQWEsR0FBRyxRQUFRLENBQUMsYUFBdUQsQ0FBQztRQUN2RixNQUFNLFlBQVksR0FBRyxhQUFhLEVBQUUsRUFBRSxJQUFJLEVBQUUsQ0FBQztRQUM3QyxNQUFNLElBQUksR0FBRyxhQUFhLEVBQUUsUUFBUSxDQUFDO1FBQ3JDLElBQUksQ0FBQyxjQUFjLEdBQUcsUUFBUSxDQUFDLEVBQUUsSUFBSSxJQUFJLEVBQUUsRUFBRSxJQUFJLElBQUksQ0FBQztRQUV0RCxJQUFJLG9CQUE0RSxDQUFDO1FBQ2pGLElBQUksSUFBSSxDQUFDLGtCQUFrQixDQUFDLE1BQU0sS0FBSyxDQUFDLEVBQUUsQ0FBQztZQUN6QyxlQUFlLEdBQUcsT0FBTyxDQUFDO1lBQzFCLG9CQUFvQixHQUFHO2dCQUNyQixTQUFTLEVBQUUsSUFBSSxDQUFDLGNBQWM7Z0JBQzlCLGFBQWEsRUFBRSxJQUFJLENBQUMsa0JBQWtCO2FBQ3ZDLENBQUM7WUFDRixJQUFJLEdBQUcsb0JBQW9CLENBQUM7UUFDOUIsQ0FBQzthQUFNLENBQUM7WUFDTixJQUFJLFNBQVMsS0FBSyxNQUFNLElBQUksU0FBUyxLQUFLLE9BQU8sSUFBSSxZQUFZLEtBQUssVUFBVSxFQUFFLENBQUM7Z0JBQ2pGLGVBQWUsR0FBRyxNQUFNLENBQUM7WUFDM0IsQ0FBQztpQkFBTSxJQUFJLFNBQVMsS0FBSyxVQUFVLEVBQUUsQ0FBQztnQkFDcEMsZUFBZSxHQUFHLFlBQVksQ0FBQztZQUNqQyxDQUFDO2lCQUFNLElBQUksU0FBUyxLQUFLLEtBQUssRUFBRSxDQUFDO2dCQUMvQixlQUFlLEdBQUcsWUFBWSxDQUFDO1lBQ2pDLENBQUM7UUFDSCxDQUFDO1FBRUQsS0FBSyxDQUFDLGVBQWUsRUFBRSxDQUFDO1FBQ3hCLEtBQUssQ0FBQyxjQUFjLEVBQUUsQ0FBQztRQUV2QixJQUFJLGVBQWUsRUFBRSxDQUFDO1lBQ3BCLElBQUksQ0FBQyxXQUFXLENBQUMsUUFBUSxDQUFDLGVBQWUsRUFBRSxLQUFLLEVBQUUsSUFBSSxDQUFDLENBQUM7UUFDMUQsQ0FBQzthQUFNLENBQUM7WUFDTixJQUFJLENBQUMsV0FBVyxDQUFDLFNBQVMsRUFBRSxDQUFDO1FBQy9CLENBQUM7UUFFRCxxREFBcUQ7UUFDckQsTUFBTSxXQUFXLEdBQUcsTUFBTSxJQUFJLENBQUMsWUFBWSxDQUFDLFlBQVksQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDLENBQUM7UUFDdEUsSUFBSSxvQkFBb0IsRUFBRSxDQUFDO1lBQ3pCLG9CQUFvQixDQUFDLFNBQVMsR0FBRyxXQUFXLENBQUM7UUFDL0MsQ0FBQztJQUNILENBQUM7SUFFTSxrQkFBa0I7UUFDdkIsSUFBSSxDQUFDLFdBQVcsQ0FBQyxTQUFTLEVBQUUsQ0FBQztJQUMvQixDQUFDO0lBRU0sb0JBQW9CLENBQUMsTUFBYztRQUN4QyxJQUFJLE1BQU0sS0FBSyxXQUFXLEVBQUUsQ0FBQztZQUMzQixJQUFJLENBQUMsWUFBWSxFQUFFLENBQUM7UUFDdEIsQ0FBQzthQUFNLElBQUksTUFBTSxLQUFLLFlBQVksRUFBRSxDQUFDO1lBQ25DLElBQUksQ0FBQyxtQkFBbUIsRUFBRSxDQUFDO1FBQzdCLENBQUM7SUFDSCxDQUFDO0lBRU8sbUJBQW1CO1FBQ3pCLElBQUksQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLElBQUksQ0FBQyxlQUFlLENBQUMsZUFBZSxDQUFDLENBQUM7SUFDdkUsQ0FBQztJQUVNLEtBQUssQ0FBQyxhQUFhO1FBQ3hCLElBQUksQ0FBQyxJQUFJLENBQUMsY0FBYyxFQUFFLENBQUM7WUFDekIsT0FBTyxDQUFDLEtBQUssQ0FBQywyQkFBMkIsQ0FBQyxDQUFDO1lBQzNDLE9BQU87UUFDVCxDQUFDO1FBRUQsSUFBSSxDQUFDLElBQUksQ0FBQztZQUNSLEtBQUssRUFBRSxZQUFZO1lBQ25CLElBQUksRUFBRSxtQ0FBbUM7WUFDekMsSUFBSSxFQUFFLFNBQVM7WUFDZixnQkFBZ0IsRUFBRSxJQUFJO1lBQ3RCLGtCQUFrQixFQUFFLFNBQVM7WUFDN0IsaUJBQWlCLEVBQUUsTUFBTTtZQUN6QixpQkFBaUIsRUFBRSxNQUFNO1NBQzFCLENBQUMsQ0FBQyxJQUFJLENBQUMsQ0FBQyxNQUFNLEVBQUUsRUFBRTtZQUNqQixJQUFJLE1BQU0sQ0FBQyxXQUFXLEVBQUUsQ0FBQztnQkFDdkIsSUFBSSxDQUFDLHNCQUFzQixDQUFDLGFBQWEsQ0FBQyxTQUFTLENBQUMsQ0FBQyxhQUFhLEVBQUUsRUFBRTtvQkFDcEUsSUFBSSxDQUFDLGFBQWEsR0FBRyxhQUFhLENBQUM7Z0JBQ3JDLENBQUMsQ0FBQyxDQUFDO2dCQUVILElBQUksQ0FBQyxJQUFJLENBQUMsYUFBYSxFQUFFLENBQUM7b0JBQ3hCLE9BQU8sQ0FBQyxLQUFLLENBQUMsb0NBQW9DLENBQUMsQ0FBQztvQkFDcEQsT0FBTztnQkFDVCxDQUFDO2dCQUNELElBQUksQ0FBQyxrQkFBa0IsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLGFBQWEsQ0FBQyxDQUFDO2dCQUNqRCxJQUFJLENBQUMsY0FBYyxDQUFDLElBQUksQ0FBQyxDQUFDO2dCQUMxQixJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQyxhQUFhLENBQUM7Z0JBRS9CLElBQUksQ0FBQyxJQUFJLENBQUM7b0JBQ1IsS0FBSyxFQUFFLGNBQWM7b0JBQ3JCLElBQUksRUFBRSw0QkFBNEI7b0JBQ2xDLElBQUksRUFBRSxTQUFTO2lCQUNoQixDQUFDLENBQUM7WUFDTCxDQUFDO1FBQ0gsQ0FBQyxDQUFDLENBQUM7SUFDTCxDQUFDO0lBRU0sS0FBSyxDQUFDLGdCQUFnQixDQUFDLFFBQTJDO1FBQ3ZFLElBQUksQ0FBQyxJQUFJLENBQUMsY0FBYyxFQUFFLENBQUM7WUFDekIsT0FBTyxDQUFDLEtBQUssQ0FBQywyQkFBMkIsQ0FBQyxDQUFDO1lBQzNDLE9BQU87UUFDVCxDQUFDO1FBRUQsTUFBTSxJQUFJLEdBQUcsTUFBTSxJQUFJLENBQUMsWUFBWSxDQUFDLFlBQVksQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDLENBQUM7UUFDL0QsTUFBTSxFQUFFLE9BQU8sRUFBRSxNQUFNLEVBQUUsR0FBRyxRQUFRLENBQUM7UUFFckMsbUNBQW1DO1FBQ25DLE1BQU0saUJBQWlCLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxTQUFTLENBQUMsSUFBSSxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsRUFBRSxLQUFLLE9BQU8sQ0FBQyxFQUFFLENBQUMsQ0FBQztRQUUvRSxJQUFJLGlCQUFpQixLQUFLLENBQUMsQ0FBQyxFQUFFLENBQUM7WUFDN0IsZ0RBQWdEO1lBQ2hELElBQUksS0FBYSxDQUFDO1lBQ2xCLEdBQUcsQ0FBQztnQkFDRixLQUFLLEdBQUcsTUFBTSxDQUFDLGVBQWUsQ0FBQyxJQUFJLFdBQVcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFDLENBQUMsQ0FBQyxDQUFDO1lBQ3hELENBQUMsUUFBUSxJQUFJLENBQUMsS0FBSyxDQUFDLElBQUksQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksQ0FBQyxFQUFFLEtBQUssS0FBSyxDQUFDLFFBQVEsRUFBRSxDQUFDLEVBQUU7WUFFaEUsT0FBTyxDQUFDLEVBQUUsR0FBRyxLQUFLLENBQUMsUUFBUSxFQUFFLENBQUM7UUFDaEMsQ0FBQztRQUVELE1BQU0sU0FBUyxHQUFHLE1BQU0sS0FBSyxlQUFlLENBQUM7UUFFN0MsSUFBSSxDQUFDLElBQUksQ0FBQztZQUNSLEtBQUssRUFBRSxTQUFTLENBQUMsQ0FBQyxDQUFDLGNBQWMsQ0FBQyxDQUFDLENBQUMsZUFBZTtZQUNuRCxJQUFJLEVBQUUsbUNBQW1DO1lBQ3pDLElBQUksRUFBRSxTQUFTO1lBQ2YsZ0JBQWdCLEVBQUUsSUFBSTtZQUN0QixrQkFBa0IsRUFBRSxTQUFTO1lBQzdCLGlCQUFpQixFQUFFLE1BQU07WUFDekIsaUJBQWlCLEVBQUUsU0FBUyxDQUFDLENBQUMsQ0FBQyxhQUFhLENBQUMsQ0FBQyxDQUFDLGFBQWE7U0FDN0QsQ0FBQyxDQUFDLElBQUksQ0FBQyxDQUFDLE1BQU0sRUFBRSxFQUFFO1lBQ2pCLElBQUksTUFBTSxDQUFDLFdBQVcsRUFBRSxDQUFDO2dCQUN2QixJQUFJLGlCQUFpQixLQUFLLENBQUMsQ0FBQyxFQUFFLENBQUM7b0JBQzdCLDJCQUEyQjtvQkFDM0IsSUFBSSxDQUFDLEtBQUssQ0FBQyxpQkFBaUIsQ0FBQyxHQUFHLE9BQU8sQ0FBQztnQkFDMUMsQ0FBQztxQkFBTSxDQUFDO29CQUNOLG1CQUFtQjtvQkFDbkIsSUFBSSxDQUFDLEtBQUssQ0FBQyxJQUFJLENBQUMsT0FBTyxDQUFDLENBQUM7Z0JBQzNCLENBQUM7Z0JBRUQsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUM7Z0JBQ2pCLElBQUksQ0FBQyxrQkFBa0IsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUM7Z0JBRW5DLElBQUksQ0FBQyxJQUFJLENBQUM7b0JBQ1IsS0FBSyxFQUFFLFNBQVMsQ0FBQyxDQUFDLENBQUMsY0FBYyxDQUFDLENBQUMsQ0FBQyxlQUFlO29CQUNuRCxJQUFJLEVBQUUsc0JBQXNCLFNBQVMsQ0FBQyxDQUFDLENBQUMsUUFBUSxDQUFDLENBQUMsQ0FBQyxTQUFTLG1CQUFtQjtvQkFDL0UsSUFBSSxFQUFFLFNBQVM7aUJBQ2hCLENBQUMsQ0FBQztZQUNMLENBQUM7UUFDSCxDQUFDLENBQUMsQ0FBQztJQUNMLENBQUM7SUFFTSxLQUFLLENBQUMsZ0JBQWdCLENBQUMsUUFBdUQ7UUFDbkYsSUFBSSxDQUFDLElBQUksQ0FBQyxjQUFjLEVBQUUsQ0FBQztZQUN6QixPQUFPLENBQUMsS0FBSyxDQUFDLDJCQUEyQixDQUFDLENBQUM7WUFDM0MsT0FBTztRQUNULENBQUM7UUFDRCxNQUFNLEVBQUUsT0FBTyxFQUFFLE1BQU0sRUFBRSxHQUFHLFFBQVEsQ0FBQztRQUNyQyxNQUFNLElBQUksR0FBRyxNQUFNLElBQUksQ0FBQyxZQUFZLENBQUMsWUFBWSxDQUFDLElBQUksQ0FBQyxNQUFNLENBQUMsQ0FBQztRQUMvRCxNQUFNLGFBQWEsR0FBRyxJQUFJLENBQUMsYUFBYSxDQUFDO1FBQ3pDLElBQUksVUFBNEIsQ0FBQztRQUNqQyxJQUFJLFVBQTRCLENBQUM7UUFFakMsSUFBSSxLQUFLLENBQUMsT0FBTyxDQUFDLGFBQWEsQ0FBQyxJQUFJLGFBQWEsQ0FBQyxNQUFNLEtBQUssQ0FBQyxFQUFFLENBQUM7WUFDL0Qsb0VBQW9FO1lBQ3BFLENBQUMsVUFBVSxFQUFFLFVBQVUsQ0FBQyxHQUFHLENBQUMsR0FBRyxhQUFhLENBQUMsQ0FBQyxJQUFJLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxFQUFFLEVBQUUsQ0FBQyxNQUFNLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxDQUFDLENBQUMsRUFBRSxDQUFDLENBQUMsQ0FBQztRQUM1RixDQUFDO2FBQU0sSUFBSSxhQUFhLElBQUksQ0FBQyxLQUFLLENBQUMsT0FBTyxDQUFDLGFBQWEsQ0FBQyxFQUFFLENBQUM7WUFDMUQsVUFBVSxHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUMsSUFBSSxDQUFDLEVBQUUsS0FBSyxhQUFhLENBQUMsTUFBTSxDQUFDLENBQUM7WUFDdkUsVUFBVSxHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUMsSUFBSSxDQUFDLEVBQUUsS0FBSyxhQUFhLENBQUMsTUFBTSxDQUFDLENBQUM7UUFDekUsQ0FBQztRQUVELElBQUksQ0FBQyxVQUFVLElBQUksQ0FBQyxVQUFVLEVBQUUsQ0FBQztZQUMvQixPQUFPLENBQUMsS0FBSyxDQUFDLGdFQUFnRSxDQUFDLENBQUM7WUFDaEYsT0FBTztRQUNULENBQUM7UUFFRCxxQ0FBcUM7UUFDckMsTUFBTSxVQUFVLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxNQUFNLENBQVcsQ0FBQyxHQUFHLEVBQUUsSUFBSSxFQUFFLEVBQUU7WUFDM0QsT0FBTyxHQUFHLENBQUMsTUFBTSxDQUFDLElBQUksQ0FBQyxhQUFhLENBQUMsR0FBRyxDQUFDLEdBQUcsQ0FBQyxFQUFFLENBQUMsR0FBRyxDQUFDLFVBQVUsQ0FBQyxDQUFDLENBQUM7UUFDbkUsQ0FBQyxFQUFFLEVBQUUsQ0FBQyxDQUFDO1FBQ1AsSUFBSSxTQUFTLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxHQUFHLFVBQVUsRUFBRSxDQUFDLENBQUMsR0FBRyxDQUFDLENBQUM7UUFFL0MsNEZBQTRGO1FBQzVGLE1BQU0sYUFBYSxHQUFtQixPQUFPLENBQUMsS0FBSyxDQUFDLEdBQUcsQ0FBQyxDQUFDLElBQUksRUFBRSxFQUFFLENBQUMsQ0FBQztZQUNqRSxVQUFVLEVBQUUsSUFBSSxDQUFDLFVBQVUsS0FBSyxTQUFTLENBQUMsQ0FBQyxDQUFDLElBQUksQ0FBQyxVQUFVLENBQUMsQ0FBQyxDQUFDLFNBQVMsRUFBRTtZQUN6RSxLQUFLLEVBQUUsSUFBSSxDQUFDLEtBQUs7WUFDakIsTUFBTSxFQUFFLFVBQVUsQ0FBQyxFQUFFO1lBQ3JCLE1BQU0sRUFBRSxVQUFVLENBQUMsRUFBRTtZQUNyQixRQUFRLEVBQUUsSUFBSSxDQUFDLFFBQVE7WUFDdkIsYUFBYSxFQUFFLElBQUksQ0FBQyxhQUFhO1NBQ2xDLENBQUMsQ0FBQyxDQUFDO1FBRUosTUFBTSxPQUFPLEdBQVM7WUFDcEIsTUFBTSxFQUFFLFVBQVUsQ0FBQyxFQUFFO1lBQ3JCLE1BQU0sRUFBRSxVQUFVLENBQUMsRUFBRTtZQUNyQixTQUFTLEVBQUUsT0FBTyxDQUFDLFNBQVM7WUFDNUIsV0FBVyxFQUFFLE9BQU8sQ0FBQyxXQUFXO1lBQ2hDLFdBQVcsRUFBRSxPQUFPLENBQUMsV0FBVztZQUNoQyxNQUFNLEVBQUUsR0FBRyxVQUFVLENBQUMsRUFBRSxJQUFJLFVBQVUsQ0FBQyxFQUFFLEVBQUU7WUFDM0MsYUFBYTtTQUNkLENBQUM7UUFDRixNQUFNLFNBQVMsR0FBRyxNQUFNLEtBQUssZUFBZSxDQUFDO1FBQzdDLElBQUksQ0FBQyxJQUFJLENBQUM7WUFDTixLQUFLLEVBQUUsU0FBUyxDQUFDLENBQUMsQ0FBQyxjQUFjLENBQUMsQ0FBQyxDQUFDLGVBQWU7WUFDbkQsSUFBSSxFQUFFLG1DQUFtQztZQUN6QyxJQUFJLEVBQUUsU0FBUztZQUNmLGdCQUFnQixFQUFFLElBQUk7WUFDdEIsa0JBQWtCLEVBQUUsU0FBUztZQUM3QixpQkFBaUIsRUFBRSxNQUFNO1lBQ3pCLGlCQUFpQixFQUFFLFNBQVMsQ0FBQyxDQUFDLENBQUMsYUFBYSxDQUFDLENBQUMsQ0FBQyxhQUFhO1NBQy9ELENBQUMsQ0FBQyxJQUFJLENBQUMsQ0FBQyxNQUFNLEVBQUUsRUFBRTtZQUNmLElBQUksTUFBTSxDQUFDLFdBQVcsRUFBRSxDQUFDO2dCQUN2QixNQUFNLGlCQUFpQixHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsU0FBUyxDQUFDLElBQUksQ0FBQyxFQUFFLENBQ3BELElBQUksQ0FBQyxNQUFNLEtBQUssR0FBRyxVQUFVLENBQUMsRUFBRSxJQUFJLFVBQVUsQ0FBQyxFQUFFLEVBQUUsSUFBSSxJQUFJLENBQUMsTUFBTSxLQUFLLEdBQUcsVUFBVSxDQUFDLEVBQUUsSUFBSSxVQUFVLENBQUMsRUFBRSxFQUFFLENBQzNHLENBQUM7Z0JBQ0YsSUFBSSxpQkFBaUIsS0FBSyxDQUFDLENBQUMsRUFBRSxDQUFDO29CQUM3QixJQUFJLENBQUMsS0FBSyxDQUFDLGlCQUFpQixDQUFDLEdBQUcsT0FBTyxDQUFDO2dCQUMxQyxDQUFDO3FCQUFNLENBQUM7b0JBQ04sSUFBSSxDQUFDLEtBQUssQ0FBQyxJQUFJLENBQUMsT0FBTyxDQUFDLENBQUM7Z0JBQzNCLENBQUM7Z0JBRUQsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUM7Z0JBQ2pCLElBQUksQ0FBQyxrQkFBa0IsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUM7Z0JBRW5DLElBQUksQ0FBQyxJQUFJLENBQUM7b0JBQ1IsS0FBSyxFQUFFLFNBQVMsQ0FBQyxDQUFDLENBQUMsY0FBYyxDQUFDLENBQUMsQ0FBQyxjQUFjO29CQUNsRCxJQUFJLEVBQUUsc0JBQXNCLFNBQVMsQ0FBQyxDQUFDLENBQUMsUUFBUSxDQUFDLENBQUMsQ0FBQyxTQUFTLG1CQUFtQjtvQkFDL0UsSUFBSSxFQUFFLFNBQVM7aUJBQ2hCLENBQUMsQ0FBQztZQUNMLENBQUM7UUFDTCxDQUFDLENBQUMsQ0FBQztJQUNMLENBQUM7SUFFTSxLQUFLLENBQUMsWUFBWTtRQUN2QixJQUFJLENBQUMsSUFBSSxDQUFDLGNBQWMsRUFBRSxDQUFDO1lBQ3pCLE9BQU8sQ0FBQyxLQUFLLENBQUMsMkJBQTJCLENBQUMsQ0FBQztZQUMzQyxPQUFPO1FBQ1QsQ0FBQztRQUVELElBQUksQ0FBQyxJQUFJLENBQUM7WUFDUixLQUFLLEVBQUUsZUFBZTtZQUN0QixJQUFJLEVBQUUsZ0hBQWdIO1lBQ3RILElBQUksRUFBRSxTQUFTO1lBQ2YsZ0JBQWdCLEVBQUUsSUFBSTtZQUN0QixrQkFBa0IsRUFBRSxTQUFTO1lBQzdCLGlCQUFpQixFQUFFLE1BQU07WUFDekIsaUJBQWlCLEVBQUUsYUFBYTtTQUNqQyxDQUFDLENBQUMsSUFBSSxDQUFDLEtBQUssRUFBQyxNQUFNLEVBQUUsRUFBRTtZQUN0QixJQUFJLE1BQU0sQ0FBQyxXQUFXLEVBQUUsQ0FBQztnQkFDdkIsTUFBTSxJQUFJLEdBQUcsTUFBTSxJQUFJLENBQUMsWUFBWSxDQUFDLFlBQVksQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDLENBQUM7Z0JBRS9ELHVDQUF1QztnQkFDdkMsSUFBSSxDQUFDLEtBQUssR0FBRyxJQUFJLENBQUMsS0FBSyxDQUFDLE1BQU0sQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksQ0FBQyxFQUFFLEtBQUssSUFBSSxDQUFDLGNBQWMsQ0FBQyxDQUFDO2dCQUV4RSw4Q0FBOEM7Z0JBQzlDLElBQUksQ0FBQyxLQUFLLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxNQUFNLENBQUMsSUFBSSxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQyxjQUFjLElBQUksSUFBSSxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUMsY0FBYyxDQUFDLENBQUM7Z0JBRW5ILElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSSxDQUFDO2dCQUNqQixJQUFJLENBQUMsa0JBQWtCLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQyxDQUFDO2dCQUVuQyxJQUFJLENBQUMsSUFBSSxDQUFDO29CQUNSLEtBQUssRUFBRSxlQUFlO29CQUN0QixJQUFJLEVBQUUsNkNBQTZDO29CQUNuRCxJQUFJLEVBQUUsU0FBUztpQkFDaEIsQ0FBQyxDQUFDO1lBQ0wsQ0FBQztRQUNILENBQUMsQ0FBQyxDQUFDO0lBRUwsQ0FBQztJQUVNLEtBQUssQ0FBQyxZQUFZLENBQUMsTUFBYztRQUN0QyxJQUFJLENBQUMsSUFBSSxDQUFDLGNBQWMsRUFBRSxDQUFDO1lBQ3pCLE9BQU8sQ0FBQyxLQUFLLENBQUMsMkJBQTJCLENBQUMsQ0FBQztZQUMzQyxPQUFPO1FBQ1QsQ0FBQztRQUVELElBQUksQ0FBQyxJQUFJLENBQUM7WUFDUixLQUFLLEVBQUUsZUFBZTtZQUN0QixJQUFJLEVBQUUscURBQXFEO1lBQzNELElBQUksRUFBRSxTQUFTO1lBQ2YsZ0JBQWdCLEVBQUUsSUFBSTtZQUN0QixrQkFBa0IsRUFBRSxTQUFTO1lBQzdCLGlCQUFpQixFQUFFLE1BQU07WUFDekIsaUJBQWlCLEVBQUUsYUFBYTtTQUNqQyxDQUFDLENBQUMsSUFBSSxDQUFDLEtBQUssRUFBQyxNQUFNLEVBQUUsRUFBRTtZQUN0QixJQUFJLE1BQU0sQ0FBQyxXQUFXLEVBQUUsQ0FBQztnQkFFdkIsTUFBTSxJQUFJLEdBQUcsTUFBTSxJQUFJLENBQUMsWUFBWSxDQUFDLFlBQVksQ0FBQyxJQUFJLENBQUMsTUFBTSxDQUFDLENBQUM7Z0JBQy9ELE1BQU0saUJBQWlCLEdBQUcsSUFBSSxDQUFDLEtBQUssQ0FBQyxTQUFTLENBQUMsSUFBSSxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsTUFBTSxLQUFLLE1BQU0sQ0FBQyxDQUFDO2dCQUMvRSxJQUFJLGlCQUFpQixLQUFLLENBQUMsQ0FBQyxFQUFFLENBQUM7b0JBQzdCLElBQUksQ0FBQyxLQUFLLENBQUMsTUFBTSxDQUFDLGlCQUFpQixFQUFFLENBQUMsQ0FBQyxDQUFDO29CQUV4QyxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQztvQkFDakIsSUFBSSxDQUFDLGtCQUFrQixDQUFDLElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQztnQkFDckMsQ0FBQztnQkFFRCxJQUFJLENBQUMsSUFBSSxDQUFDO29CQUNSLEtBQUssRUFBRSxlQUFlO29CQUN0QixJQUFJLEVBQUUsNENBQTRDO29CQUNsRCxJQUFJLEVBQUUsU0FBUztpQkFDaEIsQ0FBQyxDQUFDO1lBQ0wsQ0FBQztRQUNILENBQUMsQ0FBQyxDQUFDO0lBQ0wsQ0FBQztJQUVNLEtBQUssQ0FBQyxlQUFlO1FBQzFCLElBQUksQ0FBQyxJQUFJLENBQUMsY0FBYyxFQUFFLENBQUM7WUFDekIsT0FBTyxDQUFDLEtBQUssQ0FBQywyQkFBMkIsQ0FBQyxDQUFDO1lBQzNDLE9BQU87UUFDVCxDQUFDO1FBQ0QsTUFBTSxZQUFZLEdBQUcsSUFBSSxDQUFDLGlCQUFpQixDQUFDLENBQUMsQ0FBQyxDQUFDO1FBQy9DLElBQUksQ0FBQyxZQUFZLEVBQUUsQ0FBQztZQUNsQixPQUFPLENBQUMsS0FBSyxDQUFDLG9DQUFvQyxDQUFDLENBQUM7WUFDcEQsT0FBTztRQUNULENBQUM7UUFDRCxNQUFNLFVBQVUsR0FBRyxLQUFLLENBQUMsT0FBTyxDQUFDLFlBQVksQ0FBQyxLQUFLLENBQUM7WUFDbEQsQ0FBQyxDQUFDLFlBQVksQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQztZQUMvQixDQUFDLENBQUMsWUFBWSxDQUFDLEtBQUssSUFBSSxFQUFFLENBQUM7UUFDN0IsTUFBTSxRQUFRLEdBQUcsT0FBTyxZQUFZLENBQUMsTUFBTSxLQUFLLFFBQVE7WUFDdEQsQ0FBQyxDQUFDLFlBQVksQ0FBQyxNQUFNO1lBQ3JCLENBQUMsQ0FBQyxZQUFZLENBQUMsTUFBTSxDQUFDLEVBQUUsQ0FBQztRQUMzQixNQUFNLFFBQVEsR0FBRyxPQUFPLFlBQVksQ0FBQyxNQUFNLEtBQUssUUFBUTtZQUN0RCxDQUFDLENBQUMsWUFBWSxDQUFDLE1BQU07WUFDckIsQ0FBQyxDQUFDLFlBQVksQ0FBQyxNQUFNLENBQUMsRUFBRSxDQUFDO1FBQzNCLElBQUksQ0FBQyxJQUFJLENBQUM7WUFDUixLQUFLLEVBQUUsMERBQTBEO1lBQ2pFLEtBQUssRUFBRSxNQUFNO1lBQ2IsVUFBVTtZQUNWLGNBQWMsRUFBRSxDQUFDLEtBQUssRUFBRSxFQUFFLENBQ3hCLEtBQUssQ0FBQyxJQUFJLEVBQUUsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxDQUFDLENBQUMsQ0FBQyxTQUFTLENBQUMsQ0FBQyxDQUFDLG1EQUFtRDtZQUMzRixJQUFJLEVBQUUsbUNBQW1DO1lBQ3pDLElBQUksRUFBRSxTQUFTO1lBQ2YsZ0JBQWdCLEVBQUUsSUFBSTtZQUN0QixrQkFBa0IsRUFBRSxTQUFTO1lBQzdCLGlCQUFpQixFQUFFLE1BQU07WUFDekIsaUJBQWlCLEVBQUUsbUJBQW1CO1NBQ3ZDLENBQUMsQ0FBQyxJQUFJLENBQUMsS0FBSyxFQUFFLE1BQU0sRUFBRSxFQUFFO1lBQ3ZCLElBQUksTUFBTSxDQUFDLFdBQVcsRUFBRSxDQUFDO2dCQUNyQixJQUFJLE9BQU8sTUFBTSxDQUFDLEtBQUssS0FBSyxRQUFRLEVBQUUsQ0FBQztvQkFDckMsT0FBTyxDQUFDLEtBQUssQ0FBQyxvQ0FBb0MsQ0FBQyxDQUFDO29CQUNwRCxPQUFPO2dCQUNULENBQUM7Z0JBQ0QsWUFBWSxDQUFDLEtBQUssR0FBRyxNQUFNLENBQUMsS0FBSyxDQUFDO2dCQUVsQywyQ0FBMkM7Z0JBQzNDLE1BQU0sSUFBSSxHQUFHLE1BQU0sSUFBSSxDQUFDLFlBQVksQ0FBQyxZQUFZLENBQUMsSUFBSSxDQUFDLE1BQU0sQ0FBQyxDQUFDO2dCQUUvRCx3REFBd0Q7Z0JBQ3hELE1BQU0sSUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQyxFQUFFLENBQ2xDLENBQUMsSUFBSSxDQUFDLE1BQU0sS0FBSyxRQUFRLElBQUksSUFBSSxDQUFDLE1BQU0sS0FBSyxRQUFRLENBQUM7b0JBQ3RELENBQUMsSUFBSSxDQUFDLE1BQU0sS0FBSyxRQUFRLElBQUksSUFBSSxDQUFDLE1BQU0sS0FBSyxRQUFRLENBQUMsQ0FDdkQsQ0FBQztnQkFFRixJQUFJLElBQUksRUFBRSxDQUFDO29CQUNULGlEQUFpRDtvQkFDakQsTUFBTSxZQUFZLEdBQUcsSUFBSSxDQUFDLGFBQWEsQ0FBQyxJQUFJLENBQUMsR0FBRyxDQUFDLEVBQUUsQ0FBQyxHQUFHLENBQUMsVUFBVSxLQUFLLFlBQVksQ0FBQyxVQUFVLENBQUMsQ0FBQztvQkFDaEcsSUFBSSxZQUFZLEVBQUUsQ0FBQzt3QkFDakIseUNBQXlDO3dCQUN6QyxZQUFZLENBQUMsS0FBSyxHQUFHLE1BQU0sQ0FBQyxLQUFLLENBQUM7b0JBQ3BDLENBQUM7b0JBQ0QsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUM7b0JBQ2pCLElBQUksQ0FBQyxrQkFBa0IsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUM7Z0JBQ3JDLENBQUM7cUJBQU0sQ0FBQztvQkFDTixPQUFPLENBQUMsS0FBSyxDQUFDLGlCQUFpQixDQUFDLENBQUM7Z0JBQ25DLENBQUM7Z0JBRUgsSUFBSSxDQUFDLElBQUksQ0FBQztvQkFDUixLQUFLLEVBQUUscUJBQXFCO29CQUM1QixJQUFJLEVBQUUsbURBQW1EO29CQUN6RCxJQUFJLEVBQUUsU0FBUztpQkFDaEIsQ0FBQyxDQUFDO1lBQ0wsQ0FBQztRQUNILENBQUMsQ0FBQyxDQUFDO0lBQ0wsQ0FBQztJQUVNLG9CQUFvQixDQUFDLEtBQW9DO1FBQzlELElBQUksS0FBSyxDQUFDLElBQUksRUFBRSxDQUFDO1lBQ2YsSUFBSSxDQUFDLGFBQWEsR0FBRyxFQUFFLEdBQUcsS0FBSyxDQUFDLElBQUksRUFBRSxNQUFNLEVBQUUsSUFBSSxDQUFDLE1BQU0sRUFBRSxDQUFDO1lBQzVELElBQUksQ0FBQyxlQUFlLENBQUMsU0FBUyxDQUFDLElBQUksQ0FBQyxlQUFlLENBQUMsY0FBYyxFQUFFLElBQUksQ0FBQyxhQUFhLENBQUMsQ0FBQztRQUMxRixDQUFDO0lBQ0gsQ0FBQztJQUVNLHNCQUFzQixDQUFDLEtBQXNDO1FBQ2xFLElBQUksS0FBSyxDQUFDLElBQUksRUFBRSxDQUFDO1lBQ2YscURBQXFEO1lBQ3JELE1BQU0sVUFBVSxHQUFHLEtBQUssQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUMsQ0FBQyxFQUFFLENBQUMsRUFBRSxFQUFFLENBQUMsTUFBTSxDQUFDLENBQUMsQ0FBQyxFQUFFLENBQUMsR0FBRyxNQUFNLENBQUMsQ0FBQyxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUM7WUFDMUUsSUFBSSxDQUFDLGFBQWEsR0FBRyxNQUFNLENBQUMsTUFBTSxDQUFDLFVBQVUsRUFBRSxFQUFFLE1BQU0sRUFBRSxJQUFJLENBQUMsTUFBTSxFQUFFLENBQUMsQ0FBQztZQUN4RSxJQUFJLENBQUMsZUFBZSxDQUFDLFNBQVMsQ0FBQyxJQUFJLENBQUMsZUFBZSxDQUFDLGVBQWUsRUFBRSxJQUFJLENBQUMsYUFBYSxDQUFDLENBQUM7UUFDM0YsQ0FBQztJQUNILENBQUM7SUFFTSxLQUFLLENBQUMsb0JBQW9CLENBQUMsS0FBYztRQUM5QyxJQUFJLEtBQUssRUFBRSxDQUFDO1lBQ1YsSUFBSSxDQUFDLGVBQWUsQ0FBQyxTQUFTLENBQUMsSUFBSSxDQUFDLGVBQWUsQ0FBQyxhQUFhLENBQUMsQ0FBQztZQUNuRSxNQUFNLElBQUksR0FBRyxNQUFNLElBQUksQ0FBQyxZQUFZLENBQUMsWUFBWSxDQUFDLElBQUksQ0FBQyxNQUFNLENBQUMsQ0FBQztZQUMvRCxJQUFJLENBQUMsWUFBWSxHQUFHLElBQUksQ0FBQyxLQUFLLENBQUMsSUFBSSxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUMsSUFBSSxDQUFDLEVBQUUsS0FBSyxJQUFJLENBQUMsY0FBYyxDQUFDLElBQUksSUFBSSxDQUFDO1FBQ3ZGLENBQUM7SUFDSCxDQUFDO0lBRU0sS0FBSyxDQUFDLFVBQVU7UUFDckIsSUFBSSxDQUFDLElBQUksQ0FBQyxjQUFjLEVBQUUsQ0FBQztZQUN6QixPQUFPLENBQUMsS0FBSyxDQUFDLDJCQUEyQixDQUFDLENBQUM7WUFDM0MsT0FBTztRQUNULENBQUM7UUFFRCxNQUFNLElBQUksR0FBRyxNQUFNLElBQUksQ0FBQyxZQUFZLENBQUMsWUFBWSxDQUFDLElBQUksQ0FBQyxNQUFNLENBQUMsQ0FBQztRQUMvRCxJQUFJLENBQUMsY0FBYyxDQUFDLElBQUksQ0FBQyxDQUFDO1FBQzFCLElBQUksQ0FBQyxzQkFBc0IsQ0FBQyxVQUFVLENBQ3BDLElBQUksRUFDSixJQUFJLENBQUMsWUFBWSxDQUFDLGFBQWEsRUFDL0IsSUFBSSxDQUFDLElBQUksRUFDVCxJQUFJLENBQUMsU0FBUyxDQUNmLENBQUM7SUFDSixDQUFDO0lBRU0sS0FBSyxDQUFDLFdBQVc7UUFDdEIsSUFBSSxDQUFDLElBQUksQ0FBQyxjQUFjLEVBQUUsQ0FBQztZQUN6QixPQUFPLENBQUMsS0FBSyxDQUFDLDJCQUEyQixDQUFDLENBQUM7WUFDM0MsT0FBTztRQUNULENBQUM7UUFFRCxNQUFNLElBQUksR0FBRyxNQUFNLElBQUksQ0FBQyxZQUFZLENBQUMsWUFBWSxDQUFDLElBQUksQ0FBQyxNQUFNLENBQUMsQ0FBQztRQUMvRCxNQUFNLGNBQWMsR0FBRyxJQUFJLENBQUMsb0JBQW9CLENBQUMsZ0JBQWdCLENBQUMsSUFBSSxDQUFDLENBQUM7UUFFeEUsSUFBSSxDQUFDLHNCQUFzQixDQUFDLFVBQVUsQ0FDcEMsY0FBYyxFQUNkLElBQUksQ0FBQyxZQUFZLENBQUMsYUFBYSxFQUMvQixJQUFJLENBQUMsSUFBSSxFQUNULElBQUksQ0FBQyxTQUFTLENBQ2YsQ0FBQztRQUNGLElBQUksQ0FBQyxhQUFhLEVBQUUsQ0FBQztJQUN2QixDQUFDO0lBRU8sY0FBYyxDQUFDLFFBQWlCO1FBQ3RDLFFBQVEsQ0FBQyxnQkFBZ0IsQ0FBQywyQkFBMkIsQ0FBQyxDQUFDLE9BQU8sQ0FBQyxHQUFHLENBQUMsRUFBRTtZQUNuRSxHQUFHLENBQUMsWUFBWSxDQUFDLFVBQVUsRUFBRSxNQUFNLENBQUMsUUFBUSxDQUFDLENBQUMsQ0FBQztRQUNqRCxDQUFDLENBQUMsQ0FBQztJQUNMLENBQUM7SUFFTyxhQUFhO1FBQ25CLE1BQU0sT0FBTyxHQUFHLFFBQVEsQ0FBQyxjQUFjLENBQUMsWUFBWSxDQUFDLENBQUM7UUFDdEQsTUFBTSxRQUFRLEdBQUcsUUFBUSxDQUFDLGNBQWMsQ0FBQyxhQUFhLENBQUMsQ0FBQztRQUN4RCxJQUFJLENBQUMsT0FBTyxJQUFJLENBQUMsUUFBUSxFQUFFLENBQUM7WUFDMUIsT0FBTyxDQUFDLEtBQUssQ0FBQyx1Q0FBdUMsQ0FBQyxDQUFDO1lBQ3ZELE9BQU87UUFDVCxDQUFDO1FBQ0QsT0FBTyxDQUFDLGVBQWUsQ0FBQyxVQUFVLENBQUMsQ0FBQztRQUNwQyxRQUFRLENBQUMsZUFBZSxDQUFDLFVBQVUsQ0FBQyxDQUFDO0lBQ3ZDLENBQUM7SUFFTSxlQUFlO1FBQ3BCLElBQUksQ0FBQyxtQkFBbUIsRUFBRSxDQUFDO0lBQzdCLENBQUM7SUFFTyxtQkFBbUI7UUFDekIsTUFBTSxLQUFLLEdBQUcsUUFBUSxDQUFDLGNBQWMsQ0FBQyxXQUFXLENBQUMsQ0FBQztRQUNuRCxJQUFJLENBQUMsS0FBSyxFQUFFLENBQUM7WUFDWCxPQUFPLENBQUMsS0FBSyxDQUFDLDJDQUEyQyxDQUFDLENBQUM7WUFDM0QsT0FBTztRQUNULENBQUM7UUFDRCxJQUFJLElBQUksR0FBRyxDQUFDLEVBQ1YsSUFBSSxHQUFHLENBQUMsRUFDUixJQUFJLEdBQUcsQ0FBQyxFQUNSLElBQUksR0FBRyxDQUFDLENBQUM7UUFFWCxNQUFNLGFBQWEsR0FBRyxDQUFDLENBQWEsRUFBUSxFQUFFO1lBQzVDLCtCQUErQjtZQUMvQixDQUFDLENBQUMsY0FBYyxFQUFFLENBQUM7WUFFbkIsMkNBQTJDO1lBQzNDLElBQUksR0FBRyxDQUFDLENBQUMsT0FBTyxDQUFDO1lBQ2pCLElBQUksR0FBRyxDQUFDLENBQUMsT0FBTyxDQUFDO1lBRWpCLCtCQUErQjtZQUMvQixRQUFRLENBQUMsU0FBUyxHQUFHLGdCQUFnQixDQUFDO1lBQ3RDLFFBQVEsQ0FBQyxXQUFXLEdBQUcsV0FBVyxDQUFDO1FBQ3JDLENBQUMsQ0FBQztRQUVGLE1BQU0sV0FBVyxHQUFHLENBQUMsQ0FBYSxFQUFRLEVBQUU7WUFDMUMsSUFBSSxDQUFDLHNCQUFzQixHQUFHLElBQUksQ0FBQztZQUVuQyxvQ0FBb0M7WUFDcEMsSUFBSSxHQUFHLElBQUksR0FBRyxDQUFDLENBQUMsT0FBTyxDQUFDO1lBQ3hCLElBQUksR0FBRyxJQUFJLEdBQUcsQ0FBQyxDQUFDLE9BQU8sQ0FBQztZQUN4QixJQUFJLEdBQUcsQ0FBQyxDQUFDLE9BQU8sQ0FBQztZQUNqQixJQUFJLEdBQUcsQ0FBQyxDQUFDLE9BQU8sQ0FBQztZQUVqQixpRUFBaUU7WUFDakUsTUFBTSxRQUFRLEdBQUcsSUFBSSxDQUFDLEtBQUssR0FBRyxLQUFLLENBQUMsV0FBVyxDQUFDO1lBQ2hELE1BQU0sU0FBUyxHQUFHLE1BQU0sQ0FBQyxXQUFXLEdBQUcsS0FBSyxDQUFDLFlBQVksQ0FBQztZQUUxRCxJQUFJLE9BQU8sR0FBRyxLQUFLLENBQUMsVUFBVSxHQUFHLElBQUksQ0FBQztZQUN0QyxJQUFJLE1BQU0sR0FBRyxLQUFLLENBQUMsU0FBUyxHQUFHLElBQUksQ0FBQztZQUVwQyxPQUFPLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLEdBQUcsQ0FBQyxPQUFPLEVBQUUsUUFBUSxDQUFDLENBQUMsQ0FBQztZQUNuRCxNQUFNLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLEdBQUcsQ0FBQyxNQUFNLEVBQUUsU0FBUyxDQUFDLENBQUMsQ0FBQztZQUVsRCxpQ0FBaUM7WUFDakMsS0FBSyxDQUFDLEtBQUssQ0FBQyxJQUFJLEdBQUcsR0FBRyxPQUFPLElBQUksQ0FBQztZQUNsQyxLQUFLLENBQUMsS0FBSyxDQUFDLEdBQUcsR0FBRyxHQUFHLE1BQU0sSUFBSSxDQUFDO1FBQ2xDLENBQUMsQ0FBQztRQUVGLE1BQU0sZ0JBQWdCLEdBQUcsR0FBRyxFQUFFO1lBQzVCLCtDQUErQztZQUMvQyxRQUFRLENBQUMsU0FBUyxHQUFHLElBQUksQ0FBQztZQUMxQixRQUFRLENBQUMsV0FBVyxHQUFHLElBQUksQ0FBQztRQUM5QixDQUFDLENBQUM7UUFFRixNQUFNLE1BQU0sR0FBRyxRQUFRLENBQUMsY0FBYyxDQUFDLEdBQUcsS0FBSyxDQUFDLEVBQUUsUUFBUSxDQUFDLENBQUM7UUFDNUQsSUFBSSxNQUFNLEVBQUUsQ0FBQztZQUNYLDJEQUEyRDtZQUMzRCxNQUFNLENBQUMsV0FBVyxHQUFHLGFBQWEsQ0FBQztRQUNyQyxDQUFDO2FBQU0sQ0FBQztZQUNOLDBEQUEwRDtZQUMxRCxLQUFLLENBQUMsV0FBVyxHQUFHLGFBQWEsQ0FBQztRQUNwQyxDQUFDO0lBQ0gsQ0FBQztJQUVELFNBQVMsQ0FBQyxLQUFpRjtRQUN6RixNQUFNLGFBQWEsR0FBRyxJQUFJLENBQUMsZUFBZSxDQUFDLEtBQUssQ0FBQyxDQUFDO1FBQ2xELElBQUksYUFBYSxFQUFFLENBQUM7WUFDbEIsSUFBSSxDQUFDLGVBQWUsQ0FBQyxTQUFTLENBQUMsYUFBYSxDQUFDLENBQUM7UUFDaEQsQ0FBQzthQUFNLENBQUM7WUFDTixPQUFPLENBQUMsS0FBSyxDQUFDLGtCQUFrQixLQUFLLG9CQUFvQixDQUFDLENBQUM7UUFDN0QsQ0FBQztJQUNILENBQUM7d0dBeHBCVSx3QkFBd0I7NEZBQXhCLHdCQUF3QixnV0FFeEIscUJBQXFCLGtGQWtCckIsZUFBZSxnRENuRDVCLGcrTEF5SE07OzRGRDFGTyx3QkFBd0I7a0JBTHBDLFNBQVM7K0JBQ0Usa0JBQWtCO3lKQUtSLFlBQVk7c0JBQS9CLFNBQVM7dUJBQUMsT0FBTztnQkFDdUIsV0FBVztzQkFBbkQsU0FBUzt1QkFBQyxxQkFBcUI7Z0JBQ3RCLGtCQUFrQjtzQkFBM0IsTUFBTTtnQkFhRSxRQUFRO3NCQUFoQixLQUFLO2dCQUNHLElBQUk7c0JBQVosS0FBSztnQkFDRyxRQUFRO3NCQUFoQixLQUFLO2dCQUNHLFNBQVM7c0JBQWpCLEtBQUs7Z0JBQzZCLGVBQWU7c0JBQWpELFNBQVM7dUJBQUMsZUFBZTtnQkFRdEIsSUFBSTtzQkFEUCxLQUFLIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0IHtcbiAgQ29tcG9uZW50LFxuICBWaWV3Q2hpbGQsXG4gIEVsZW1lbnRSZWYsXG4gIElucHV0LFxuICBPdXRwdXQsXG4gIEV2ZW50RW1pdHRlcixcbiAgT25Jbml0LFxuICBBZnRlclZpZXdJbml0LFxufSBmcm9tICdAYW5ndWxhci9jb3JlJztcbmltcG9ydCB7IFZpc3VhbGlzZXJHcmFwaFNlcnZpY2UgfSBmcm9tICcuLi9zZXJ2aWNlcy92aXN1YWxpc2VyLWdyYXBoLnNlcnZpY2UnO1xuaW1wb3J0IHsgRGFncmVOb2Rlc09ubHlMYXlvdXQgfSBmcm9tICcuLi9zZXJ2aWNlcy9kYWdyZS1sYXlvdXQuc2VydmljZSc7XG5pbXBvcnQgeyBDb250ZXh0TWVudXNDb21wb25lbnQgfSBmcm9tICcuLi9jb250ZXh0LW1lbnVzL2NvbnRleHQtbWVudXMuY29tcG9uZW50JztcbmltcG9ydCB7IERhdGEsIEVkaXRMaW5rc0RhdGEsIExpbmssIE5vZGUsIFJlbGF0aW9uc2hpcCB9IGZyb20gJy4uLy4uL21vZGVscy9kYXRhLmludGVyZmFjZSc7XG5pbXBvcnQgeyBNb2RhbHNDb21wb25lbnQgfSBmcm9tICcuLi9tb2RhbHMvbW9kYWxzLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBFZGl0TGlua0Zvcm1EYXRhIH0gZnJvbSAnLi4vbW9kYWxzL21vZGFscy5jb21wb25lbnQnO1xuaW1wb3J0IHsgRGV4aWVTZXJ2aWNlIH0gZnJvbSAnLi4vLi4vZGIvZ3JhcGhEYXRhYmFzZSc7XG5pbXBvcnQgU3dhbCBmcm9tICdzd2VldGFsZXJ0MidcblxuaW50ZXJmYWNlIFNlbGVjdGVkVmlzdWFsaXNlckxpbmsge1xuICBsYWJlbD86IHN0cmluZyB8IHN0cmluZ1tdO1xuICBsYWJlbEluZGV4PzogbnVtYmVyO1xuICBzb3VyY2U6IHN0cmluZyB8IE5vZGU7XG4gIHRhcmdldDogc3RyaW5nIHwgTm9kZTtcbn1cblxuQENvbXBvbmVudCh7XG4gIHNlbGVjdG9yOiAndmlzdWFsaXNlci1ncmFwaCcsXG4gIHRlbXBsYXRlVXJsOiBcIi4vdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuaHRtbFwiLFxuICBzdHlsZVVybHM6IFtcIi4vdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuc2Nzc1wiXSxcbn0pXG5leHBvcnQgY2xhc3MgVmlzdWFsaXNlckdyYXBoQ29tcG9uZW50IGltcGxlbWVudHMgT25Jbml0LCBBZnRlclZpZXdJbml0IHtcbiAgQFZpZXdDaGlsZCgnc3ZnSWQnKSBncmFwaEVsZW1lbnQhOiBFbGVtZW50UmVmPFNWR1NWR0VsZW1lbnQ+O1xuICBAVmlld0NoaWxkKENvbnRleHRNZW51c0NvbXBvbmVudCkgcHVibGljIGNvbnRleHRNZW51ITogQ29udGV4dE1lbnVzQ29tcG9uZW50O1xuICBAT3V0cHV0KCkgc2F2ZUdyYXBoRGF0YUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjxEYXRhPigpO1xuICBwdWJsaWMgc2VsZWN0ZWROb2Rlc0FycmF5OiBOb2RlW10gPSBbXTtcbiAgcHVibGljIHNlbGVjdGVkTm9kZUlkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHVibGljIHNlbGVjdGVkTGlua0FycmF5OiBTZWxlY3RlZFZpc3VhbGlzZXJMaW5rW10gPSBbXTtcbiAgcHVibGljIHNhdmVHcmFwaERhdGE6IERhdGEgfCBudWxsID0gbnVsbDtcbiAgcHVibGljIHdpZHRoID0gMDtcbiAgcHVibGljIHNob3dTZWFyY2g6IGJvb2xlYW4gPSBmYWxzZTtcbiAgcHVibGljIHNhdmVkR3JhcGhEYXRhOiBEYXRhIHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyBkYXRhSWQgPSAnJztcbiAgcHVibGljIHNob3dDb25maXJtYXRpb246IGJvb2xlYW4gPSBmYWxzZTtcbiAgcHVibGljIGJ1dHRvbkJhclJpZ2h0UG9zaXRpb246IHN0cmluZyB8IG51bGwgPSAnMCc7XG4gIHB1YmxpYyBlZGl0TGlua3NEYXRhOiBFZGl0TGlua3NEYXRhIHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyBlZGl0Tm9kZURhdGE6IE5vZGUgfCBudWxsID0gbnVsbDtcbiAgQElucHV0KCkgcmVhZE9ubHk6IGJvb2xlYW4gPSBmYWxzZTtcbiAgQElucHV0KCkgem9vbTogYm9vbGVhbiA9IHRydWU7XG4gIEBJbnB1dCgpIGNvbnRyb2xzOiBib29sZWFuID0gdHJ1ZTtcbiAgQElucHV0KCkgem9vbVRvRml0OiBib29sZWFuID0gZmFsc2U7XG4gIEBWaWV3Q2hpbGQoTW9kYWxzQ29tcG9uZW50KSBwdWJsaWMgbW9kYWxzQ29tcG9uZW50ITogTW9kYWxzQ29tcG9uZW50O1xuICBjb25zdHJ1Y3RvcihcbiAgICByZWFkb25seSB2aXN1YWxpc2VyR3JhcGhTZXJ2aWNlOiBWaXN1YWxpc2VyR3JhcGhTZXJ2aWNlLFxuICAgIHJlYWRvbmx5IGRhZ3JlTm9kZXNPbmx5TGF5b3V0OiBEYWdyZU5vZGVzT25seUxheW91dCxcbiAgICBwcml2YXRlIGRleGllU2VydmljZTogRGV4aWVTZXJ2aWNlXG4gICkgeyB9XG5cbiAgQElucHV0KClcbiAgc2V0IGRhdGEoZGF0YTogRGF0YSkge1xuICAgIGlmICghZGF0YSB8fCAhZGF0YS5kYXRhSWQpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0ludmFsaWQgZGF0YSBpbnB1dCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuc2F2ZWRHcmFwaERhdGEgPSBkYXRhO1xuICAgIHRoaXMuZGF0YUlkID0gZGF0YS5kYXRhSWQ7XG5cbiAgICAvLyBUaW1lb3V0OiBUaGUgaW5wdXQgYXJyaXZlcyBiZWZvcmUgdGhlIHN2ZyBpcyByZW5kZXJlZCwgdGhlcmVmb3JlIHRoZSBuYXRpdmVFbGVtZW50IGRvZXMgbm90IGV4aXN0XG4gICAgc2V0VGltZW91dChhc3luYyAoKSA9PiB7XG4gICAgICB0aGlzLmRhZ3JlTm9kZXNPbmx5TGF5b3V0LnJlbmRlckxheW91dChkYXRhKTtcbiAgICAgIC8vIFRha2UgYSBjb3B5IG9mIGlucHV0IGZvciByZXNldFxuICAgICAgYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2Uuc2F2ZUdyYXBoRGF0YShkYXRhKTtcblxuICAgICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnVwZGF0ZShcbiAgICAgICAgZGF0YSxcbiAgICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgICAgdGhpcy56b29tLFxuICAgICAgICB0aGlzLnpvb21Ub0ZpdFxuICAgICAgKTtcbiAgICB9LCA1MDApO1xuICB9XG5cbiAgcHVibGljIG5nT25Jbml0KCkge1xuICAgIHRoaXMuYnV0dG9uQmFyUmlnaHRQb3NpdGlvbiA9ICcwJztcbiAgICB0aGlzLnVwZGF0ZVdpZHRoKCk7XG5cbiAgICAvLyBJbml0aWFsaXplIHdpdGggZGVmYXVsdCBlbXB0eSBkYXRhIGlmIG5vIGRhdGEgaXMgcHJvdmlkZWRcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUud2FybignTm8gZGF0YSBwcm92aWRlZCwgdXNpbmcgZW1wdHkgZGF0YSBzZXQnKTtcbiAgICAgIHRoaXMuZGF0YSA9IHtcbiAgICAgICAgZGF0YUlkOiAnMScsXG4gICAgICAgIG5vZGVzOiBbXSxcbiAgICAgICAgbGlua3M6IFtdLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGxpbmsgc2VsZWN0aW9ucyBpbiBkM1xuICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5zZWxlY3RlZE5vZGVzQXJyYXkuc3Vic2NyaWJlKFxuICAgICAgKHNlbGVjdGVkTm9kZXNBcnJheSkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheSA9IHNlbGVjdGVkTm9kZXNBcnJheTtcbiAgICAgIH1cbiAgICApO1xuXG4gICAgLy8gU3Vic2NyaWJlIHRvIHRoZSBkb3VibGUtY2xpY2sgbm9kZSBwYXlsb2FkXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLmRibENsaWNrTm9kZVBheWxvYWQuc3Vic2NyaWJlKFxuICAgICAgKGRibENsaWNrTm9kZVBheWxvYWQpID0+IHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVJZCA9IGRibENsaWNrTm9kZVBheWxvYWRbMF0/LmlkID8/IG51bGw7XG4gICAgICAgIGlmKCF0aGlzLnJlYWRPbmx5KSB7XG4gICAgICAgIHRoaXMuaGFuZGxlRWRpdE5vZGVzRXZlbnQodHJ1ZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICApO1xuXG4gICAgLy8gU3Vic2NyaWJlIHRvIHRoZSBkb3VibGUtY2xpY2sgTGluayBwYXlsb2FkXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLmRibENsaWNrTGlua1BheWxvYWQuc3Vic2NyaWJlKFxuICAgICAgKGRibENsaWNrTGlua1BheWxvYWQpID0+IHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZExpbmtBcnJheSA9IGRibENsaWNrTGlua1BheWxvYWQ7XG4gICAgICAgIGlmKCF0aGlzLnJlYWRPbmx5KSB7XG4gICAgICAgIHRoaXMub25FZGl0TGlua0xhYmVsKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICApO1xuXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnNlbGVjdGVkTGlua0FycmF5LnN1YnNjcmliZShcbiAgICAgIChzZWxlY3RlZExpbmtBcnJheSkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTGlua0FycmF5ID0gc2VsZWN0ZWRMaW5rQXJyYXk7XG4gICAgICB9XG4gICAgKTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVTZWFyY2goKSB7XG4gICAgdGhpcy5zaG93U2VhcmNoID0gIXRoaXMuc2hvd1NlYXJjaDtcblxuICAgIGlmICh0aGlzLnNob3dTZWFyY2gpIHtcbiAgICAgIHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgICBjb25zdCBmaWVsZCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNzZWFyY2hJbnB1dCcpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgIGlmIChmaWVsZCkge1xuICAgICAgICAgIGZpZWxkLmZvY3VzKCk7XG4gICAgICAgICAgZmllbGQuc2V0U2VsZWN0aW9uUmFuZ2UoMCwgMCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY29uc29sZS5lcnJvcignU2VhcmNoIGlucHV0IG5vdCBmb3VuZC4nKTtcbiAgICAgICAgfVxuICAgICAgfSwgMCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIG9uUmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMudXBkYXRlV2lkdGgoKTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVXaWR0aCgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BhZ2VJZCcpO1xuICAgIGlmICghcGFnZSkge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKCdUaGUgZ3JhcGggcGFnZSBlbGVtZW50IGlzIHVuYXZhaWxhYmxlLicpO1xuICAgIH1cbiAgICB0aGlzLndpZHRoID0gcGFnZS5vZmZzZXRXaWR0aDtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyB2aXN1YWxpc2VyQ29udGV4dE1lbnVzKGV2ZW50OiBNb3VzZUV2ZW50KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMucmVhZE9ubHkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBsZXQgY29udGV4dE1lbnVUeXBlOiAnbGlua3MnIHwgJ25vZGUnIHwgJ2xpbmstbGFiZWwnIHwgJ2JhY2tncm91bmQnIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGl0ZW06IHsgZ3JhcGhEYXRhOiBEYXRhOyBzZWxlY3RlZE5vZGVzOiBOb2RlW10gfSB8IHVuZGVmaW5lZDtcbiAgICBjb25zdCB0YXJnZXRFbCA9IGV2ZW50LnRhcmdldDtcbiAgICBpZiAoISh0YXJnZXRFbCBpbnN0YW5jZW9mIEVsZW1lbnQpKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGxvY2FsTmFtZSA9IHRhcmdldEVsLmxvY2FsTmFtZTtcbiAgICBjb25zdCBwYXJlbnRFbGVtZW50ID0gdGFyZ2V0RWwucGFyZW50RWxlbWVudCBhcyAoRWxlbWVudCAmIHsgX19kYXRhX18/OiBOb2RlIH0pIHwgbnVsbDtcbiAgICBjb25zdCBwYXJlbnROb2RlSWQgPSBwYXJlbnRFbGVtZW50Py5pZCA/PyAnJztcbiAgICBjb25zdCBkYXRhID0gcGFyZW50RWxlbWVudD8uX19kYXRhX187XG4gICAgdGhpcy5zZWxlY3RlZE5vZGVJZCA9IHRhcmdldEVsLmlkIHx8IGRhdGE/LmlkIHx8IG51bGw7XG5cbiAgICBsZXQgc2VsZWN0ZWROb2Rlc0NvbnRleHQ6IHsgZ3JhcGhEYXRhOiBEYXRhOyBzZWxlY3RlZE5vZGVzOiBOb2RlW10gfSB8IHVuZGVmaW5lZDtcbiAgICBpZiAodGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkubGVuZ3RoID09PSAyKSB7XG4gICAgICBjb250ZXh0TWVudVR5cGUgPSAnbGlua3MnO1xuICAgICAgc2VsZWN0ZWROb2Rlc0NvbnRleHQgPSB7XG4gICAgICAgIGdyYXBoRGF0YTogdGhpcy5zYXZlZEdyYXBoRGF0YSxcbiAgICAgICAgc2VsZWN0ZWROb2RlczogdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXlcbiAgICAgIH07XG4gICAgICBpdGVtID0gc2VsZWN0ZWROb2Rlc0NvbnRleHQ7XG4gICAgfSBlbHNlIHtcbiAgICAgIGlmIChsb2NhbE5hbWUgPT09ICd0ZXh0JyB8fCBsb2NhbE5hbWUgPT09ICdpbWFnZScgfHwgcGFyZW50Tm9kZUlkID09PSAnbm9kZVRleHQnKSB7XG4gICAgICAgIGNvbnRleHRNZW51VHlwZSA9ICdub2RlJztcbiAgICAgIH0gZWxzZSBpZiAobG9jYWxOYW1lID09PSAndGV4dFBhdGgnKSB7XG4gICAgICAgIGNvbnRleHRNZW51VHlwZSA9ICdsaW5rLWxhYmVsJztcbiAgICAgIH0gZWxzZSBpZiAobG9jYWxOYW1lID09PSAnc3ZnJykge1xuICAgICAgICBjb250ZXh0TWVudVR5cGUgPSAnYmFja2dyb3VuZCc7XG4gICAgICB9XG4gICAgfVxuXG4gICAgZXZlbnQuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcblxuICAgIGlmIChjb250ZXh0TWVudVR5cGUpIHtcbiAgICAgIHRoaXMuY29udGV4dE1lbnUub3Blbk1lbnUoY29udGV4dE1lbnVUeXBlLCBldmVudCwgaXRlbSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuY29udGV4dE1lbnUuY2xvc2VNZW51KCk7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGNvbnRleHQgbWVudSBpdGVtcyBiYXNlZCBvbiBkYXRhIGZyb20gRGV4aWVcbiAgICBjb25zdCB1cGRhdGVkRGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgaWYgKHNlbGVjdGVkTm9kZXNDb250ZXh0KSB7XG4gICAgICBzZWxlY3RlZE5vZGVzQ29udGV4dC5ncmFwaERhdGEgPSB1cGRhdGVkRGF0YTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgZGlzbWlzc0NvbnRleHRNZW51KCk6IHZvaWQge1xuICAgIHRoaXMuY29udGV4dE1lbnUuY2xvc2VNZW51KCk7XG4gIH1cblxuICBwdWJsaWMgZmluZENyZWF0ZU5vZGVzRXZlbnQoYWN0aW9uOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAoYWN0aW9uID09PSAnZmluZE5vZGVzJykge1xuICAgICAgdGhpcy50b2dnbGVTZWFyY2goKTtcbiAgICB9IGVsc2UgaWYgKGFjdGlvbiA9PT0gJ2NyZWF0ZU5vZGUnKSB7XG4gICAgICB0aGlzLm9wZW5jcmVhdGVOb2RlTW9kYWwoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9wZW5jcmVhdGVOb2RlTW9kYWwoKTogdm9pZCB7XG4gICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKHRoaXMubW9kYWxzQ29tcG9uZW50LmNyZWF0ZU5vZGVNb2RhbCk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25Db25maXJtU2F2ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBTd2FsLmZpcmUoe1xuICAgICAgdGl0bGU6IFwiU2F2ZSBHcmFwaFwiLFxuICAgICAgdGV4dDogXCJZb3Ugd29uJ3QgYmUgYWJsZSB0byByZXZlcnQgdGhpcyFcIixcbiAgICAgIGljb246IFwid2FybmluZ1wiLFxuICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgIGNvbmZpcm1CdXR0b25Db2xvcjogXCIjMzA4NWQ2XCIsXG4gICAgICBjYW5jZWxCdXR0b25Db2xvcjogXCIjZDMzXCIsXG4gICAgICBjb25maXJtQnV0dG9uVGV4dDogXCJTYXZlXCJcbiAgICB9KS50aGVuKChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnNhdmVHcmFwaERhdGEuc3Vic2NyaWJlKChzYXZlR3JhcGhEYXRhKSA9PiB7XG4gICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhID0gc2F2ZUdyYXBoRGF0YTtcbiAgICAgICAgfSk7XG5cbiAgICAgICAgaWYgKCF0aGlzLnNhdmVHcmFwaERhdGEpIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKCdHcmFwaCBkYXRhIGlzIHVuYXZhaWxhYmxlIHRvIHNhdmUuJyk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQodGhpcy5zYXZlR3JhcGhEYXRhKTtcbiAgICAgICAgdGhpcy5kaXNhYmxlQnV0dG9ucyh0cnVlKTtcbiAgICAgICAgdGhpcy5kYXRhID0gdGhpcy5zYXZlR3JhcGhEYXRhO1xuXG4gICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgdGl0bGU6IFwiR3JhcGggc2F2ZWQhXCIsXG4gICAgICAgICAgdGV4dDogXCJZb3VyIGdyYXBoIGhhcyBiZWVuIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ3JlYXRlRWRpdE5vZGUobm9kZURhdGE6IHsgcGF5bG9hZDogTm9kZTsgc291cmNlOiBzdHJpbmcgfSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgXG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgY29uc3QgeyBwYXlsb2FkLCBzb3VyY2UgfSA9IG5vZGVEYXRhO1xuICBcbiAgICAvLyBDaGVjayBpZiB0aGUgbm9kZSBhbHJlYWR5IGV4aXN0c1xuICAgIGNvbnN0IGV4aXN0aW5nTm9kZUluZGV4ID0gZGF0YS5ub2Rlcy5maW5kSW5kZXgobm9kZSA9PiBub2RlLmlkID09PSBwYXlsb2FkLmlkKTtcbiAgXG4gICAgaWYgKGV4aXN0aW5nTm9kZUluZGV4ID09PSAtMSkge1xuICAgICAgLy8gR2VuZXJhdGUgYSB1bmlxdWUgbnVtZXJpYyBJRCBmb3IgdGhlIG5ldyBub2RlXG4gICAgICBsZXQgbmV3SWQ6IG51bWJlcjtcbiAgICAgIGRvIHtcbiAgICAgICAgbmV3SWQgPSBjcnlwdG8uZ2V0UmFuZG9tVmFsdWVzKG5ldyBVaW50MzJBcnJheSgxKSlbMF07XG4gICAgICB9IHdoaWxlIChkYXRhLm5vZGVzLnNvbWUobm9kZSA9PiBub2RlLmlkID09PSBuZXdJZC50b1N0cmluZygpKSk7XG4gIFxuICAgICAgcGF5bG9hZC5pZCA9IG5ld0lkLnRvU3RyaW5nKCk7XG4gICAgfVxuICBcbiAgICBjb25zdCBpc0VkaXRpbmcgPSBzb3VyY2UgPT09ICdlZGl0Tm9kZU1vZGFsJztcbiAgXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIkVkaXRpbmcgbm9kZVwiIDogXCJDcmVhdGluZyBub2RlXCIsXG4gICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBpc0VkaXRpbmcgPyBcIlVwZGF0ZSBub2RlXCIgOiBcIkNyZWF0ZSBub2RlXCJcbiAgICB9KS50aGVuKChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgaWYgKGV4aXN0aW5nTm9kZUluZGV4ICE9PSAtMSkge1xuICAgICAgICAgIC8vIFVwZGF0ZSB0aGUgZXhpc3Rpbmcgbm9kZVxuICAgICAgICAgIGRhdGEubm9kZXNbZXhpc3RpbmdOb2RlSW5kZXhdID0gcGF5bG9hZDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBBZGQgdGhlIG5ldyBub2RlXG4gICAgICAgICAgZGF0YS5ub2Rlcy5wdXNoKHBheWxvYWQpO1xuICAgICAgICB9XG4gIFxuICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGFFdmVudC5lbWl0KGRhdGEpO1xuICBcbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJOb2RlIGVkaXRlZCFcIiA6IFwiTm9kZSBjcmVhdGVkIVwiLFxuICAgICAgICAgIHRleHQ6IGBZb3VyIG5vZGUgaGFzIGJlZW4gJHtpc0VkaXRpbmcgPyBcImVkaXRlZFwiIDogXCJjcmVhdGVkXCJ9IGFuZCBncmFwaCBzYXZlZC5gLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ3JlYXRlRWRpdExpbmsobGlua0RhdGE6IHsgcGF5bG9hZDogRWRpdExpbmtGb3JtRGF0YTsgc291cmNlOiBzdHJpbmcgfSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB7IHBheWxvYWQsIHNvdXJjZSB9ID0gbGlua0RhdGE7XG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgY29uc3QgZWRpdExpbmtzRGF0YSA9IHRoaXMuZWRpdExpbmtzRGF0YTtcbiAgICBsZXQgc291cmNlTm9kZTogTm9kZSB8IHVuZGVmaW5lZDtcbiAgICBsZXQgdGFyZ2V0Tm9kZTogTm9kZSB8IHVuZGVmaW5lZDtcblxuICAgIGlmIChBcnJheS5pc0FycmF5KGVkaXRMaW5rc0RhdGEpICYmIGVkaXRMaW5rc0RhdGEubGVuZ3RoID09PSAyKSB7XG4gICAgICAvLyBUaGUgY3JlYXRlLWxpbmsgZGlhbG9nIHJldGFpbnMgdGhlIGV4YWN0IG5vZGVzIGl0IHdhcyBvcGVuZWQgZm9yLlxuICAgICAgW3NvdXJjZU5vZGUsIHRhcmdldE5vZGVdID0gWy4uLmVkaXRMaW5rc0RhdGFdLnNvcnQoKGEsIGIpID0+IE51bWJlcihhLmlkKSAtIE51bWJlcihiLmlkKSk7XG4gICAgfSBlbHNlIGlmIChlZGl0TGlua3NEYXRhICYmICFBcnJheS5pc0FycmF5KGVkaXRMaW5rc0RhdGEpKSB7XG4gICAgICBzb3VyY2VOb2RlID0gZGF0YS5ub2Rlcy5maW5kKG5vZGUgPT4gbm9kZS5pZCA9PT0gZWRpdExpbmtzRGF0YS5zb3VyY2UpO1xuICAgICAgdGFyZ2V0Tm9kZSA9IGRhdGEubm9kZXMuZmluZChub2RlID0+IG5vZGUuaWQgPT09IGVkaXRMaW5rc0RhdGEudGFyZ2V0KTtcbiAgICB9XG5cbiAgICBpZiAoIXNvdXJjZU5vZGUgfHwgIXRhcmdldE5vZGUpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0V4YWN0bHkgdHdvIHZhbGlkIG5vZGVzIGFyZSByZXF1aXJlZCB0byBjcmVhdGUgb3IgZWRpdCBhIGxpbmsuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gRmluZCB0aGUgbmV4dCBhdmFpbGFibGUgbGFiZWxJbmRleFxuICAgIGNvbnN0IGFsbEluZGV4ZXMgPSBkYXRhLmxpbmtzLnJlZHVjZTxudW1iZXJbXT4oKGFjYywgbGluaykgPT4ge1xuICAgICAgcmV0dXJuIGFjYy5jb25jYXQobGluay5yZWxhdGlvbnNoaXBzLm1hcChyZWwgPT4gcmVsLmxhYmVsSW5kZXgpKTtcbiAgICB9LCBbXSk7XG4gICAgbGV0IG5leHRJbmRleCA9IE1hdGgubWF4KC4uLmFsbEluZGV4ZXMsIDApICsgMTtcblxuICAgIC8vIE1hcCBvdmVyIHRoZSBsYWJlbHMgYW5kIGxpbmtJY29uIHZhbHVlcywgYXNzdW1pbmcgZWFjaCBsYWJlbCBoYXMgYSBjb3JyZXNwb25kaW5nIGxpbmtJY29uXG4gICAgY29uc3QgcmVsYXRpb25zaGlwczogUmVsYXRpb25zaGlwW10gPSBwYXlsb2FkLmxhYmVsLm1hcCgoaXRlbSkgPT4gKHtcbiAgICAgIGxhYmVsSW5kZXg6IGl0ZW0ubGFiZWxJbmRleCAhPT0gdW5kZWZpbmVkID8gaXRlbS5sYWJlbEluZGV4IDogbmV4dEluZGV4KyssXG4gICAgICBsYWJlbDogaXRlbS5sYWJlbCxcbiAgICAgIHNvdXJjZTogc291cmNlTm9kZS5pZCxcbiAgICAgIHRhcmdldDogdGFyZ2V0Tm9kZS5pZCxcbiAgICAgIGxpbmtJY29uOiBpdGVtLmxpbmtJY29uLFxuICAgICAgbGlua0ljb25Db2xvcjogaXRlbS5saW5rSWNvbkNvbG9yXG4gICAgfSkpO1xuXG4gICAgY29uc3QgbmV3TGluazogTGluayA9IHtcbiAgICAgIHNvdXJjZTogc291cmNlTm9kZS5pZCxcbiAgICAgIHRhcmdldDogdGFyZ2V0Tm9kZS5pZCxcbiAgICAgIGxpbmVTdHlsZTogcGF5bG9hZC5saW5lU3R5bGUsXG4gICAgICBzb3VyY2VBcnJvdzogcGF5bG9hZC5zb3VyY2VBcnJvdyxcbiAgICAgIHRhcmdldEFycm93OiBwYXlsb2FkLnRhcmdldEFycm93LFxuICAgICAgbGlua0lkOiBgJHtzb3VyY2VOb2RlLmlkfV8ke3RhcmdldE5vZGUuaWR9YCxcbiAgICAgIHJlbGF0aW9uc2hpcHMsXG4gICAgfTtcbiAgICBjb25zdCBpc0VkaXRpbmcgPSBzb3VyY2UgPT09ICdlZGl0TGlua01vZGFsJztcbiAgICBTd2FsLmZpcmUoe1xuICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJFZGl0aW5nIGxpbmtcIiA6IFwiQ3JlYXRpbmcgbGlua1wiLFxuICAgICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgICBjb25maXJtQnV0dG9uVGV4dDogaXNFZGl0aW5nID8gXCJVcGRhdGUgbGlua1wiIDogXCJDcmVhdGUgbGlua1wiLFxuICAgIH0pLnRoZW4oKHJlc3VsdCkgPT4ge1xuICAgICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG4gICAgICAgICAgY29uc3QgZXhpc3RpbmdMaW5rSW5kZXggPSBkYXRhLmxpbmtzLmZpbmRJbmRleChsaW5rID0+XG4gICAgICAgICAgICBsaW5rLmxpbmtJZCA9PT0gYCR7c291cmNlTm9kZS5pZH1fJHt0YXJnZXROb2RlLmlkfWAgfHwgbGluay5saW5rSWQgPT09IGAke3RhcmdldE5vZGUuaWR9XyR7c291cmNlTm9kZS5pZH1gXG4gICAgICAgICAgKTtcbiAgICAgICAgICBpZiAoZXhpc3RpbmdMaW5rSW5kZXggIT09IC0xKSB7XG4gICAgICAgICAgICBkYXRhLmxpbmtzW2V4aXN0aW5nTGlua0luZGV4XSA9IG5ld0xpbms7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGRhdGEubGlua3MucHVzaChuZXdMaW5rKTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gIFxuICAgICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJMaW5rIHVwZGF0ZWRcIiA6IFwiTGluayBjcmVhdGVkXCIsXG4gICAgICAgICAgICB0ZXh0OiBgWW91ciBsaW5rIGhhcyBiZWVuICR7aXNFZGl0aW5nID8gXCJlZGl0ZWRcIiA6IFwiY3JlYXRlZFwifSBhbmQgZ3JhcGggc2F2ZWQuYCxcbiAgICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBvbkRlbGV0ZU5vZGUoKSB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIkRlbGV0aW5nIG5vZGVcIixcbiAgICAgIHRleHQ6IFwiRGVsZXRpbmcgYSBub2RlIHdpbGwgc2F2ZSBncmFwaCBkYXRhLCBhcmUgeW91IHN1cmU/IFRoaXMgd2lsbCBhbHNvIGRlbGV0ZSBhbGwgbGlua3MgYXNzb2NpYXRlZCB3aXRoIHRoaXMgbm9kZS5cIixcbiAgICAgIGljb246IFwid2FybmluZ1wiLFxuICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgIGNvbmZpcm1CdXR0b25Db2xvcjogXCIjMzA4NWQ2XCIsXG4gICAgICBjYW5jZWxCdXR0b25Db2xvcjogXCIjZDMzXCIsXG4gICAgICBjb25maXJtQnV0dG9uVGV4dDogXCJEZWxldGUgbm9kZVwiXG4gICAgfSkudGhlbihhc3luYyhyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG5cbiAgICAgICAgLy8gUmVtb3ZlIHRoZSBub2RlIHdpdGggdGhlIG1hdGNoaW5nIGlkXG4gICAgICAgIGRhdGEubm9kZXMgPSBkYXRhLm5vZGVzLmZpbHRlcihub2RlID0+IG5vZGUuaWQgIT09IHRoaXMuc2VsZWN0ZWROb2RlSWQpO1xuXG4gICAgICAgIC8vIFJlbW92ZSBsaW5rcyB3aXRoIG1hdGNoaW5nIHNvdXJjZSBvciB0YXJnZXRcbiAgICAgICAgZGF0YS5saW5rcyA9IGRhdGEubGlua3MuZmlsdGVyKGxpbmsgPT4gbGluay5zb3VyY2UgIT09IHRoaXMuc2VsZWN0ZWROb2RlSWQgJiYgbGluay50YXJnZXQgIT09IHRoaXMuc2VsZWN0ZWROb2RlSWQpO1xuXG4gICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG5cbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogXCJOb2RlIGRlbGV0ZWQhXCIsXG4gICAgICAgICAgdGV4dDogXCJUaGlzIG5vZGUgaGFzIGJlZW4gZGVsZXRlZCBhbmQgZ3JhcGggc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIFxuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uRGVsZXRlTGluayhsaW5rSWQ6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIFN3YWwuZmlyZSh7XG4gICAgICB0aXRsZTogXCJEZWxldGluZyBsaW5rXCIsXG4gICAgICB0ZXh0OiBcIkRlbGV0aW5nIGEgbGluayB3aWxsIHNhdmUgZ3JhcGggZGF0YSwgYXJlIHlvdSBzdXJlP1wiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIkRlbGV0ZSBsaW5rXCJcbiAgICB9KS50aGVuKGFzeW5jKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuXG4gICAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuICAgICAgICBjb25zdCBleGlzdGluZ0xpbmtJbmRleCA9IGRhdGEubGlua3MuZmluZEluZGV4KGxpbmsgPT4gbGluay5saW5rSWQgPT09IGxpbmtJZCk7XG4gICAgICAgIGlmIChleGlzdGluZ0xpbmtJbmRleCAhPT0gLTEpIHtcbiAgICAgICAgICBkYXRhLmxpbmtzLnNwbGljZShleGlzdGluZ0xpbmtJbmRleCwgMSk7XG5cbiAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gICAgICAgIH1cblxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBcIkxpbmsgZGVsZXRlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIlRoZSBsaW5rIGhhcyBiZWVuIGRlbGV0ZWQgYW5kIGdyYXBoIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uRWRpdExpbmtMYWJlbCgpIHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VsZWN0ZWRMaW5rID0gdGhpcy5zZWxlY3RlZExpbmtBcnJheVswXTtcbiAgICBpZiAoIXNlbGVjdGVkTGluaykge1xuICAgICAgY29uc29sZS5lcnJvcignU2VsZWN0ZWQgbGluayBkYXRhIGlzIHVuYXZhaWxhYmxlLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBpbnB1dFZhbHVlID0gQXJyYXkuaXNBcnJheShzZWxlY3RlZExpbmsubGFiZWwpXG4gICAgICA/IHNlbGVjdGVkTGluay5sYWJlbC5qb2luKCcsICcpXG4gICAgICA6IHNlbGVjdGVkTGluay5sYWJlbCA/PyAnJztcbiAgICBjb25zdCBzb3VyY2VJZCA9IHR5cGVvZiBzZWxlY3RlZExpbmsuc291cmNlID09PSAnc3RyaW5nJ1xuICAgICAgPyBzZWxlY3RlZExpbmsuc291cmNlXG4gICAgICA6IHNlbGVjdGVkTGluay5zb3VyY2UuaWQ7XG4gICAgY29uc3QgdGFyZ2V0SWQgPSB0eXBlb2Ygc2VsZWN0ZWRMaW5rLnRhcmdldCA9PT0gJ3N0cmluZydcbiAgICAgID8gc2VsZWN0ZWRMaW5rLnRhcmdldFxuICAgICAgOiBzZWxlY3RlZExpbmsudGFyZ2V0LmlkO1xuICAgIFN3YWwuZmlyZSh7XG4gICAgICB0aXRsZTogXCJFZGl0aW5nIGEgbGluayBsYWJlbCB3aWxsIHNhdmUgZ3JhcGggZGF0YSwgYXJlIHlvdSBzdXJlP1wiLFxuICAgICAgaW5wdXQ6IFwidGV4dFwiLFxuICAgICAgaW5wdXRWYWx1ZSxcbiAgICAgIGlucHV0VmFsaWRhdG9yOiAodmFsdWUpID0+XG4gICAgICAgIHZhbHVlLnRyaW0oKS5sZW5ndGggPiAwID8gdW5kZWZpbmVkIDogXCJBIGxpbmsgbGFiZWwgbXVzdCBjb250YWluIGF0IGxlYXN0IG9uZSBjaGFyYWN0ZXIuXCIsXG4gICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIlVwZGF0ZSBsaW5rIGxhYmVsXCJcbiAgICB9KS50aGVuKGFzeW5jIChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgICBpZiAodHlwZW9mIHJlc3VsdC52YWx1ZSAhPT0gJ3N0cmluZycpIHtcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoJ1RoZSB1cGRhdGVkIGxpbmsgbGFiZWwgaXMgaW52YWxpZC4nKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICB9XG4gICAgICAgICAgc2VsZWN0ZWRMaW5rLmxhYmVsID0gcmVzdWx0LnZhbHVlO1xuXG4gICAgICAgICAgLy8gUmV0cmlldmUgdGhlIHNhdmVkIGdyYXBoIGRhdGEgZnJvbSBEZXhpZVxuICAgICAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuXG4gICAgICAgICAgLy8gRmluZCB0aGUgbGluayBpbiB0aGUgZGF0YSB1c2luZyBzb3VyY2UgYW5kIHRhcmdldCBJRHNcbiAgICAgICAgICBjb25zdCBsaW5rID0gZGF0YS5saW5rcy5maW5kKGxpbmsgPT5cbiAgICAgICAgICAgIChsaW5rLnNvdXJjZSA9PT0gc291cmNlSWQgJiYgbGluay50YXJnZXQgPT09IHRhcmdldElkKSB8fFxuICAgICAgICAgICAgKGxpbmsuc291cmNlID09PSB0YXJnZXRJZCAmJiBsaW5rLnRhcmdldCA9PT0gc291cmNlSWQpXG4gICAgICAgICAgKTtcblxuICAgICAgICAgIGlmIChsaW5rKSB7XG4gICAgICAgICAgICAvLyBGaW5kIHRoZSByZWxhdGlvbnNoaXAgd2l0aCB0aGUgc2FtZSBsYWJlbEluZGV4XG4gICAgICAgICAgICBjb25zdCByZWxhdGlvbnNoaXAgPSBsaW5rLnJlbGF0aW9uc2hpcHMuZmluZChyZWwgPT4gcmVsLmxhYmVsSW5kZXggPT09IHNlbGVjdGVkTGluay5sYWJlbEluZGV4KTtcbiAgICAgICAgICAgIGlmIChyZWxhdGlvbnNoaXApIHtcbiAgICAgICAgICAgICAgLy8gVXBkYXRlIHRoZSBsYWJlbCBpbiB0aGUgbWF0Y2hlZCBvYmplY3RcbiAgICAgICAgICAgICAgcmVsYXRpb25zaGlwLmxhYmVsID0gcmVzdWx0LnZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdGhpcy5kYXRhID0gZGF0YTtcbiAgICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoJ0xpbmsgbm90IGZvdW5kLicpO1xuICAgICAgICAgIH1cblxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBcIkxpbmsgbGFiZWwgdXBkYXRlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIllvdXIgbGluayBsYWJlbCBoYXMgYmVlbiB1cGRhdGVkIGFuZCBncmFwaCBzYXZlZC5cIixcbiAgICAgICAgICBpY29uOiBcInN1Y2Nlc3NcIlxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBoYW5kbGVFZGl0TGlua3NFdmVudChldmVudDogeyBvcGVuOiBib29sZWFuOyBkYXRhOiBMaW5rIH0pIHtcbiAgICBpZiAoZXZlbnQub3Blbikge1xuICAgICAgdGhpcy5lZGl0TGlua3NEYXRhID0geyAuLi5ldmVudC5kYXRhLCBkYXRhSWQ6IHRoaXMuZGF0YUlkIH07XG4gICAgICB0aGlzLm1vZGFsc0NvbXBvbmVudC5vcGVuTW9kYWwodGhpcy5tb2RhbHNDb21wb25lbnQuZWRpdExpbmtzTW9kYWwsIHRoaXMuZWRpdExpbmtzRGF0YSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGhhbmRsZUNyZWF0ZUxpbmtzRXZlbnQoZXZlbnQ6IHsgb3BlbjogYm9vbGVhbjsgZGF0YTogTm9kZVtdIH0pIHtcbiAgICBpZiAoZXZlbnQub3Blbikge1xuICAgICAgLy8gTWFrZSBzdXJlIHRoYXQgdGhlIHNvdXJjZSBpcyBhbHdheXMgdGhlIHNtYWxsZXIgSURcbiAgICAgIGNvbnN0IHNvcnRlZERhdGEgPSBldmVudC5kYXRhLnNvcnQoKGEsIGIpID0+IE51bWJlcihhLmlkKSAtIE51bWJlcihiLmlkKSk7XG4gICAgICB0aGlzLmVkaXRMaW5rc0RhdGEgPSBPYmplY3QuYXNzaWduKHNvcnRlZERhdGEsIHsgZGF0YUlkOiB0aGlzLmRhdGFJZCB9KTtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5jcmVhdGVMaW5rTW9kYWwsIHRoaXMuZWRpdExpbmtzRGF0YSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGFzeW5jIGhhbmRsZUVkaXROb2Rlc0V2ZW50KGV2ZW50OiBib29sZWFuKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGV2ZW50KSB7XG4gICAgICB0aGlzLm1vZGFsc0NvbXBvbmVudC5vcGVuTW9kYWwodGhpcy5tb2RhbHNDb21wb25lbnQuZWRpdE5vZGVNb2RhbCk7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICAgIHRoaXMuZWRpdE5vZGVEYXRhID0gZGF0YS5ub2Rlcy5maW5kKG5vZGUgPT4gbm9kZS5pZCA9PT0gdGhpcy5zZWxlY3RlZE5vZGVJZCkgfHwgbnVsbDtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgcmVzZXRHcmFwaCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICB0aGlzLmRpc2FibGVCdXR0b25zKHRydWUpO1xuICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5yZXNldEdyYXBoKFxuICAgICAgZGF0YSxcbiAgICAgIHRoaXMuZ3JhcGhFbGVtZW50Lm5hdGl2ZUVsZW1lbnQsXG4gICAgICB0aGlzLnpvb20sXG4gICAgICB0aGlzLnpvb21Ub0ZpdFxuICAgICk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgYXBwbHlMYXlvdXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgY29uc3QgbmV3RGFncmVMYXlvdXQgPSB0aGlzLmRhZ3JlTm9kZXNPbmx5TGF5b3V0LmluaXRSZW5kZXJMYXlvdXQoZGF0YSk7XG5cbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UucmVzZXRHcmFwaChcbiAgICAgIG5ld0RhZ3JlTGF5b3V0LFxuICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgIHRoaXMuem9vbSxcbiAgICAgIHRoaXMuem9vbVRvRml0XG4gICAgKTtcbiAgICB0aGlzLmVuYWJsZUJ1dHRvbnMoKTtcbiAgfVxuXG4gIHByaXZhdGUgZGlzYWJsZUJ1dHRvbnMoZGlzYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjc2F2ZV9ncmFwaCwgI3Jlc2V0X2dyYXBoJykuZm9yRWFjaChidG4gPT4ge1xuICAgICAgYnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCBTdHJpbmcoZGlzYWJsZWQpKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZW5hYmxlQnV0dG9ucygpOiB2b2lkIHtcbiAgICBjb25zdCBzYXZlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NhdmVfZ3JhcGgnKTtcbiAgICBjb25zdCByZXNldEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXNldF9ncmFwaCcpO1xuICAgIGlmICghc2F2ZUJ0biB8fCAhcmVzZXRCdG4pIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ0dyYXBoIGFjdGlvbiBidXR0b25zIGFyZSB1bmF2YWlsYWJsZS4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc2F2ZUJ0bi5yZW1vdmVBdHRyaWJ1dGUoJ2Rpc2FibGVkJyk7XG4gICAgcmVzZXRCdG4ucmVtb3ZlQXR0cmlidXRlKCdkaXNhYmxlZCcpO1xuICB9XG5cbiAgcHVibGljIG5nQWZ0ZXJWaWV3SW5pdCgpOiB2b2lkIHtcbiAgICB0aGlzLnJlZ2lzdGVyRHJhZ0VsZW1lbnQoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJEcmFnRWxlbWVudCgpOiB2b2lkIHtcbiAgICBjb25zdCBlbG1udCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkcmFnZ2FibGUnKTtcbiAgICBpZiAoIWVsbW50KSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdEcmFnZ2FibGUgZ3JhcGggY29udHJvbHMgYXJlIHVuYXZhaWxhYmxlLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBsZXQgcG9zMSA9IDAsXG4gICAgICBwb3MyID0gMCxcbiAgICAgIHBvczMgPSAwLFxuICAgICAgcG9zNCA9IDA7XG5cbiAgICBjb25zdCBkcmFnTW91c2VEb3duID0gKGU6IE1vdXNlRXZlbnQpOiB2b2lkID0+IHtcbiAgICAgIC8vIFByZXZlbnQgYW55IGRlZmF1bHQgYmVoYXZpb3JcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcblxuICAgICAgLy8gR2V0IHRoZSBtb3VzZSBjdXJzb3IgcG9zaXRpb24gYXQgc3RhcnR1cFxuICAgICAgcG9zMyA9IGUuY2xpZW50WDtcbiAgICAgIHBvczQgPSBlLmNsaWVudFk7XG5cbiAgICAgIC8vIFNldCB1cCBtb3VzZSBldmVudCBsaXN0ZW5lcnNcbiAgICAgIGRvY3VtZW50Lm9ubW91c2V1cCA9IGNsb3NlRHJhZ0VsZW1lbnQ7XG4gICAgICBkb2N1bWVudC5vbm1vdXNlbW92ZSA9IGVsZW1lbnREcmFnO1xuICAgIH07XG5cbiAgICBjb25zdCBlbGVtZW50RHJhZyA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB7XG4gICAgICB0aGlzLmJ1dHRvbkJhclJpZ2h0UG9zaXRpb24gPSBudWxsO1xuXG4gICAgICAvLyBDYWxjdWxhdGUgdGhlIG5ldyBjdXJzb3IgcG9zaXRpb25cbiAgICAgIHBvczEgPSBwb3MzIC0gZS5jbGllbnRYO1xuICAgICAgcG9zMiA9IHBvczQgLSBlLmNsaWVudFk7XG4gICAgICBwb3MzID0gZS5jbGllbnRYO1xuICAgICAgcG9zNCA9IGUuY2xpZW50WTtcblxuICAgICAgLy8gTGltaXQgdGhlIGVsZW1lbnQncyBtb3ZlbWVudCB3aXRoaW4gdGhlIGJvdW5kYXJpZXMgb2YgdGhlIHBhZ2VcbiAgICAgIGNvbnN0IG1heFdpZHRoID0gdGhpcy53aWR0aCAtIGVsbW50Lm9mZnNldFdpZHRoO1xuICAgICAgY29uc3QgbWF4SGVpZ2h0ID0gd2luZG93LmlubmVySGVpZ2h0IC0gZWxtbnQub2Zmc2V0SGVpZ2h0O1xuXG4gICAgICBsZXQgbmV3TGVmdCA9IGVsbW50Lm9mZnNldExlZnQgLSBwb3MxO1xuICAgICAgbGV0IG5ld1RvcCA9IGVsbW50Lm9mZnNldFRvcCAtIHBvczI7XG5cbiAgICAgIG5ld0xlZnQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbihuZXdMZWZ0LCBtYXhXaWR0aCkpO1xuICAgICAgbmV3VG9wID0gTWF0aC5tYXgoMCwgTWF0aC5taW4obmV3VG9wLCBtYXhIZWlnaHQpKTtcblxuICAgICAgLy8gU2V0IHRoZSBlbGVtZW50J3MgbmV3IHBvc2l0aW9uXG4gICAgICBlbG1udC5zdHlsZS5sZWZ0ID0gYCR7bmV3TGVmdH1weGA7XG4gICAgICBlbG1udC5zdHlsZS50b3AgPSBgJHtuZXdUb3B9cHhgO1xuICAgIH07XG5cbiAgICBjb25zdCBjbG9zZURyYWdFbGVtZW50ID0gKCkgPT4ge1xuICAgICAgLyogc3RvcCBtb3Zpbmcgd2hlbiBtb3VzZSBidXR0b24gaXMgcmVsZWFzZWQ6Ki9cbiAgICAgIGRvY3VtZW50Lm9ubW91c2V1cCA9IG51bGw7XG4gICAgICBkb2N1bWVudC5vbm1vdXNlbW92ZSA9IG51bGw7XG4gICAgfTtcblxuICAgIGNvbnN0IGhhbmRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGAke2VsbW50LmlkfUhhbmRsZWApO1xuICAgIGlmIChoYW5kbGUpIHtcbiAgICAgIC8qIGlmIHByZXNlbnQsIHRoZSBoZWFkZXIgaXMgd2hlcmUgeW91IG1vdmUgdGhlIERJViBmcm9tOiovXG4gICAgICBoYW5kbGUub25tb3VzZWRvd24gPSBkcmFnTW91c2VEb3duO1xuICAgIH0gZWxzZSB7XG4gICAgICAvKiBvdGhlcndpc2UsIG1vdmUgdGhlIERJViBmcm9tIGFueXdoZXJlIGluc2lkZSB0aGUgRElWOiovXG4gICAgICBlbG1udC5vbm1vdXNlZG93biA9IGRyYWdNb3VzZURvd247XG4gICAgfVxuICB9XG5cbiAgb3Blbk1vZGFsKG1vZGFsOiAnZWRpdE5vZGVNb2RhbCcgfCAnY3JlYXRlTm9kZU1vZGFsJyB8ICdjcmVhdGVMaW5rTW9kYWwnIHwgJ2VkaXRMaW5rc01vZGFsJyk6IHZvaWQge1xuICAgIGNvbnN0IG1vZGFsVGVtcGxhdGUgPSB0aGlzLm1vZGFsc0NvbXBvbmVudFttb2RhbF07XG4gICAgaWYgKG1vZGFsVGVtcGxhdGUpIHtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbChtb2RhbFRlbXBsYXRlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc29sZS5lcnJvcihgTW9kYWwgdGVtcGxhdGUgJHttb2RhbH0gaXMgbm90IGF2YWlsYWJsZS5gKTtcbiAgICB9XG4gIH1cbn0iLCI8ZGl2IGNsYXNzPVwicGFnZVwiIGlkPVwicGFnZUlkXCIgKHdpbmRvdzpyZXNpemUpPVwib25SZXNpemUoKVwiPlxuICA8ZGl2IGlkPVwiZHJhZ2dhYmxlXCIgY2xhc3M9XCJidXR0b25CYXJcIiBbc3R5bGUucmlnaHRdPVwiYnV0dG9uQmFyUmlnaHRQb3NpdGlvblwiPlxuICAgIEBpZiAoY29udHJvbHMpIHtcbiAgICAgIDxkaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJkLWZsZXgganVzdGlmeS1jb250ZW50LWVuZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJidG4tZ3JvdXBcIiByb2xlPVwiZ3JvdXBcIiBhcmlhLWxhYmVsPVwiQ29udHJvbHNcIj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwiZHJhZ2dhYmxlSGFuZGxlXCIgY2xhc3M9XCJidG4gYnRuLWxpZ2h0XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIk1vdmUgdG9vbGJhclwiPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWdyaXAtdmVydGljYWxcIj48L2k+XG4gICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwiZGFncmVfbGF5b3V0XCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgdGl0bGU9XCJEYWdyZSBsYXlvdXRcIiAoY2xpY2spPVwiYXBwbHlMYXlvdXQoKVwiPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWRpYWdyYW0tM1wiPjwvaT5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJzYXZlX2dyYXBoXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgdGl0bGU9XCJTYXZlIGRhdGFcIiAoY2xpY2spPVwib25Db25maXJtU2F2ZSgpXCI+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2F2ZVwiPjwvaT5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJyZXNldF9ncmFwaFwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgIHRpdGxlPVwiUmVzZXQgZGF0YVwiIChjbGljayk9XCJyZXNldEdyYXBoKClcIj5cbiAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1za2lwLWJhY2t3YXJkXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIlpvb20gaW5cIiBpZD1cInpvb21faW5cIj5cbiAgICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXpvb20taW5cIj48L2k+XG4gICAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgQGlmICh6b29tKSB7XG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgICAgdGl0bGU9XCJab29tIG91dFwiIGlkPVwiem9vbV9vdXRcIj5cbiAgICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXpvb20tb3V0XCI+PC9pPlxuICAgICAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIEBpZiAoem9vbSkge1xuICAgICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICAgIHRpdGxlPVwiWm9vbSByZXNldFwiIGlkPVwiem9vbV9yZXNldFwiIGRpc2FibGVkPVwidHJ1ZVwiPlxuICAgICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktYXJyb3ctY291bnRlcmNsb2Nrd2lzZVwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBAaWYgKHpvb20pIHtcbiAgICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgICB0aXRsZT1cIlpvb20gdG8gZml0XCIgaWQ9XCJ6b29tX3RvX2ZpdFwiPlxuICAgICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktYXJyb3dzLWZ1bGxzY3JlZW5cIj48L2k+XG4gICAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgQGlmICh6b29tKSB7XG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgICAgdGl0bGU9XCJTZWxlY3QgYWxsXCIgaWQ9XCJzZWxlY3RfYWxsXCI+XG4gICAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+XG4gICAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgQGlmICh6b29tKSB7XG4gICAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgICAgdGl0bGU9XCJJbnZlcnQgc2VsZWN0aW9uXCIgaWQ9XCJ0b2dnbGVfc2VsZWN0aW9uXCI+XG4gICAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS11aS1jaGVja3MtZ3JpZFwiPjwvaT5cbiAgICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgICB0aXRsZT1cIlRvZ2dsZSBzZWFyY2hcIiBpZD1cInRvZ2dsZV9zZWFyY2hcIlxuICAgICAgICAgICAgICBbbmdDbGFzc109XCJ7J3NlYXJjaEJ1dHRvbkFjdGl2ZSc6IHNob3dTZWFyY2gsICdzZWFyY2hCdXR0b25JbmFjdGl2ZSc6ICFzaG93U2VhcmNofVwiXG4gICAgICAgICAgICAgIChjbGljayk9XCJ0b2dnbGVTZWFyY2goKVwiPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXNlYXJjaFwiPjwvaT5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInNlYXJjaCBmbG9hdC1yaWdodCBpbnB1dC1ncm91cCBtdC0zIHByLTBcIiBbaGlkZGVuXT1cIiFzaG93U2VhcmNoXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImlucHV0LWdyb3VwLXByZXBlbmRcIj5cbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwicHJldkJ1dHRvblwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICAgIHRpdGxlPVwiUHJldmlvdXNcIiBkaXNhYmxlZD5cbiAgICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvdy1sZWZ0LXNxdWFyZVwiPjwvaT5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJuZXh0QnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgICAgdGl0bGU9XCJOZXh0XCIgZGlzYWJsZWQ+XG4gICAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktYXJyb3ctcmlnaHQtc3F1YXJlXCI+PC9pPlxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGlucHV0IHR5cGU9XCJ0ZXh0XCIgaWQ9XCJzZWFyY2hJbnB1dFwiIGNsYXNzPVwiZm9ybS1jb250cm9sXCIgcGxhY2Vob2xkZXI9XCJTZWFyY2hcIiBhcmlhLWxhYmVsPVwiU2VhcmNoXCJcbiAgICAgICAgICAgIGFyaWEtZGVzY3JpYmVkYnk9XCJzZWFyY2hcIiAvPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJpbnB1dC1ncm91cC1hcHBlbmRcIj5cbiAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4gYnRuLW91dGxpbmUtc2Vjb25kYXJ5XCIgdHlwZT1cImJ1dHRvblwiIGlkPVwic2VhcmNoQnV0dG9uXCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCJcbiAgICAgICAgICAgICAgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIiB0aXRsZT1cIlNlYXJjaFwiPlxuICAgICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXNlYXJjaFwiPjwvaT5cbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJpbnB1dC1ncm91cC1hcHBlbmRcIj5cbiAgICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJidG4gYnRuLW91dGxpbmUtc2Vjb25kYXJ5XCIgdHlwZT1cImJ1dHRvblwiIGlkPVwiY2xlYXJCdXR0b25cIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIlxuICAgICAgICAgICAgICBkYXRhLXBsYWNlbWVudD1cInRvcFwiIHRpdGxlPVwiQ2xlYXJcIiBkaXNhYmxlZD5cbiAgICAgICAgICAgICAgY2xlYXJcbiAgICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIH1cbiAgICA8ZGl2IFtoaWRkZW5dPVwiIXNob3dTZWFyY2hcIiBpZD1cIm5vTWF0Y2hlc1RleHRcIiBjbGFzcz1cIm5vTWF0Y2hlc1RleHQgZmxvYXQtcmlnaHRcIj5ObyBtYXRjaGVzIGZvdW5kPC9kaXY+XG4gIDwvZGl2PlxuICA8IS0tIFpvb20gaW5kaWNhdG9yLS0+XG4gIEBpZiAoem9vbSkge1xuICAgIDxkaXYgY2xhc3M9XCJ6b29tSW5kaWNhdG9yXCI+XG4gICAgICA8c3BhbiBpZD1cInpvb21fbGV2ZWxcIj48L3NwYW4+XG4gICAgPC9kaXY+XG4gIH1cblxuICA8YXBwLWNvbnRleHQtbWVudXNcbiAgICAoZWRpdE5vZGVDb250ZXh0TWVudUV2ZW50KT1cImhhbmRsZUVkaXROb2Rlc0V2ZW50KCRldmVudClcIlxuICAgIChmaW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudUV2ZW50KT1cImZpbmRDcmVhdGVOb2Rlc0V2ZW50KCRldmVudClcIlxuICAgIChjcmVhdGVMaW5rQ29udGV4dE1lbnVFdmVudCk9XCJoYW5kbGVDcmVhdGVMaW5rc0V2ZW50KCRldmVudClcIlxuICAgIChlZGl0TGlua0xhYmVsQ29udGV4dE1lbnVFdmVudCk9XCJvbkVkaXRMaW5rTGFiZWwoKVwiXG4gICAgKGVkaXRMaW5rc0NvbnRleHRNZW51RXZlbnQpPVwiaGFuZGxlRWRpdExpbmtzRXZlbnQoJGV2ZW50KVwiPlxuICA8L2FwcC1jb250ZXh0LW1lbnVzPlxuXG4gIDxhcHAtbW9kYWxzXG4gICAgW2VkaXROb2RlRGF0YV09XCJlZGl0Tm9kZURhdGFcIlxuICAgIFtlZGl0TGlua3NEYXRhXT1cImVkaXRMaW5rc0RhdGFcIlxuICAgIChjcmVhdGVFZGl0TGlua0V2ZW50KT1cIm9uQ3JlYXRlRWRpdExpbmsoJGV2ZW50KVwiXG4gICAgKGNyZWF0ZUVkaXROb2RlRXZlbnQpPVwib25DcmVhdGVFZGl0Tm9kZSgkZXZlbnQpXCJcbiAgICAoZGVsZXRlTGlua0V2ZW50KT1cIm9uRGVsZXRlTGluaygkZXZlbnQpXCJcbiAgICAoZGVsZXRlTm9kZUV2ZW50KT1cIm9uRGVsZXRlTm9kZSgpXCI+XG4gIDwvYXBwLW1vZGFscz5cblxuICA8c3ZnICNzdmdJZCBbYXR0ci53aWR0aF09XCJ3aWR0aFwiIGhlaWdodD1cIjc4MFwiIChjbGljayk9XCJkaXNtaXNzQ29udGV4dE1lbnUoKVwiIChjb250ZXh0bWVudSk9XCJ2aXN1YWxpc2VyQ29udGV4dE1lbnVzKCRldmVudClcIj48L3N2Zz5cbjwvZGl2PiJdfQ==