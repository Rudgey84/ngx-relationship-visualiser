import { Component, ViewChild, Input, Output, EventEmitter } from '@angular/core';
import { ContextMenusComponent } from '../context-menus/context-menus.component';
import { ModalsComponent } from '../modals/modals.component';
import Swal from 'sweetalert2';
import * as i0 from "@angular/core";
import * as i1 from "../services/visualiser-graph.service";
import * as i2 from "@kreash/ngx-contextmenu";
import * as i3 from "../services/dagre-layout.service";
import * as i4 from "../../db/graphDatabase";
import * as i5 from "@angular/common";
import * as i6 from "../context-menus/context-menus.component";
import * as i7 from "../modals/modals.component";
export class VisualiserGraphComponent {
    visualiserGraphService;
    contextMenuService;
    dagreNodesOnlyLayout;
    dexieService;
    graphElement;
    contextMenu;
    saveGraphDataEvent = new EventEmitter();
    selectedNodesArray;
    selectedNodeId;
    selectedLinkArray;
    saveGraphData;
    width;
    showSearch = false;
    savedGraphData;
    dataId;
    showConfirmation = false;
    buttonBarRightPosition;
    editLinksData = null;
    editNodeData = null;
    readOnly = false;
    zoom = true;
    controls = true;
    zoomToFit = false;
    modalsComponent;
    constructor(visualiserGraphService, contextMenuService, dagreNodesOnlyLayout, dexieService) {
        this.visualiserGraphService = visualiserGraphService;
        this.contextMenuService = contextMenuService;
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
            this.selectedNodeId = dblClickNodePayload[0].id;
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
        this.width = document.getElementById('pageId').offsetWidth;
    }
    async visualiserContextMenus(event) {
        if (this.readOnly) {
            return;
        }
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        let contextMenu;
        let item;
        const targetEl = event.target;
        const localName = targetEl.localName;
        const parentNodeId = targetEl.parentNode.id;
        const data = targetEl.parentNode.__data__;
        this.selectedNodeId = targetEl.id || (data && data.id);
        if (this.selectedNodesArray?.length === 2) {
            contextMenu = this.contextMenu.createEditLinkContextMenu;
            item = {
                graphData: this.savedGraphData,
                selectedNodes: this.selectedNodesArray
            };
        }
        else {
            if (localName === 'text' || localName === 'image' || parentNodeId === 'nodeText') {
                contextMenu = this.contextMenu.editNodeContextMenu;
                item = this.selectedNodeId;
            }
            else if (localName === 'textPath') {
                contextMenu = this.contextMenu.editLinkLabelContextMenu;
                item = this.selectedLinkArray;
            }
            else if (localName === 'svg') {
                contextMenu = this.contextMenu.findCreateNodesContextMenu;
                item = 'item';
            }
        }
        this.contextMenuService.show.next({
            contextMenu,
            event,
            item,
        });
        event.stopPropagation();
        event.preventDefault();
        // Update context menu items based on data from Dexie
        const updatedData = await this.dexieService.getGraphData(this.dataId);
        if (this.selectedNodesArray?.length === 2) {
            item.graphData = updatedData;
        }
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
        // Ensure that exactly two nodes are selected
        if (this.selectedNodesArray.length === 2) {
            // Make sure that the source is always the smaller ID
            this.selectedNodesArray = this.selectedNodesArray.sort((a, b) => Number(a.id) - Number(b.id));
            const sourceNode = this.selectedNodesArray[0];
            const targetNode = this.selectedNodesArray[1];
            // Retrieve the saved graph data from Dexie
            const data = await this.dexieService.getGraphData(this.dataId);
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
        else {
            console.error('Please select exactly two nodes to create a link.');
        }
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
        const inputValue = this.selectedLinkArray[0].label;
        Swal.fire({
            title: "Editing a link label will save graph data, are you sure?",
            input: "text",
            inputValue,
            text: "You won't be able to revert this!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Update link label"
        }).then(async (result) => {
            if (result.isConfirmed) {
                // Update the label property with the result
                this.selectedLinkArray[0].label = result;
                // Retrieve the saved graph data from Dexie
                const data = await this.dexieService.getGraphData(this.dataId);
                // Find the link in the data using source and target IDs
                const link = data.links.find(link => (link.source === this.selectedLinkArray[0].source.id && link.target === this.selectedLinkArray[0].target.id) ||
                    (link.source === this.selectedLinkArray[0].target.id && link.target === this.selectedLinkArray[0].source.id));
                if (link) {
                    // Find the relationship with the same labelIndex
                    const relationship = link.relationships.find(rel => rel.labelIndex === this.selectedLinkArray[0].labelIndex);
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
            this.modalsComponent.openModal(this.modalsComponent.editLinksModal);
        }
    }
    handleCreateLinksEvent(event) {
        if (event.open) {
            // Make sure that the source is always the smaller ID
            const sortedData = event.data.sort((a, b) => Number(a.id) - Number(b.id));
            this.editLinksData = Object.assign(sortedData, { dataId: this.dataId });
            this.modalsComponent.openModal(this.modalsComponent.createLinkModal);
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
        saveBtn.removeAttribute('disabled');
        resetBtn.removeAttribute('disabled');
    }
    ngAfterViewInit() {
        this.registerDragElement();
    }
    registerDragElement() {
        const elmnt = document.getElementById('draggable');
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
        if (document.getElementById(elmnt.id + 'Handle')) {
            /* if present, the header is where you move the DIV from:*/
            document.getElementById(elmnt.id + 'Handle').onmousedown = dragMouseDown;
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
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: VisualiserGraphComponent, deps: [{ token: i1.VisualiserGraphService }, { token: i2.ContextMenuService }, { token: i3.DagreNodesOnlyLayout }, { token: i4.DexieService }], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "14.0.0", version: "17.3.12", type: VisualiserGraphComponent, selector: "visualiser-graph", inputs: { readOnly: "readOnly", zoom: "zoom", controls: "controls", zoomToFit: "zoomToFit", data: "data" }, outputs: { saveGraphDataEvent: "saveGraphDataEvent" }, viewQueries: [{ propertyName: "graphElement", first: true, predicate: ["svgId"], descendants: true }, { propertyName: "contextMenu", first: true, predicate: ContextMenusComponent, descendants: true }, { propertyName: "modalsComponent", first: true, predicate: ModalsComponent, descendants: true }], ngImport: i0, template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize()\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    <div *ngIf=\"controls\">\n      <div class=\"d-flex justify-content-end\">\n        <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n          <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Move toolbar\">\n            <i class=\"bi bi-grip-vertical\"></i>\n          </button>\n\n          <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Dagre layout\" (click)=\"applyLayout()\">\n            <i class=\"bi bi-diagram-3\"></i>\n          </button>\n          <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Save data\" (click)=\"onConfirmSave()\">\n            <i class=\"bi bi-save\"></i>\n          </button>\n          <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Reset data\" (click)=\"resetGraph()\">\n            <i class=\"bi bi-skip-backward\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom in\" id=\"zoom_in\">\n            <i class=\"bi bi-zoom-in\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom out\" id=\"zoom_out\">\n            <i class=\"bi bi-zoom-out\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n            <i class=\"bi bi-arrow-counterclockwise\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom to fit\" id=\"zoom_to_fit\">\n            <i class=\"bi bi-arrows-fullscreen\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Select all\" id=\"select_all\">\n            <i class=\"bi bi-grid-fill\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Invert selection\" id=\"toggle_selection\">\n            <i class=\"bi bi-ui-checks-grid\"></i>\n          </button>\n          <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Toggle search\" id=\"toggle_search\"\n            [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n            (click)=\"toggleSearch()\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n      </div>\n      <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n        <div class=\"input-group-prepend\">\n          <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Previous\" disabled>\n            <i class=\"bi bi-arrow-left-square\"></i>\n          </button>\n          <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Next\" disabled>\n            <i class=\"bi bi-arrow-right-square\"></i>\n          </button>\n        </div>\n        <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n          aria-describedby=\"search\" />\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Search\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Clear\" disabled>\n            clear\n          </button>\n        </div>\n      </div>\n    </div>\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  <div *ngIf=\"zoom\" class=\"zoomIndicator\">\n    <span id=\"zoom_level\"></span>\n  </div>\n\n  <app-context-menus\n  (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n  (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n  (createLinkContextMenuEvent)=\"handleCreateLinksEvent($event)\"\n  (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n  (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n  [editNodeData]=\"editNodeData\"\n  [editLinksData]=\"editLinksData\"\n  (createEditLinkEvent)=\"onCreateEditLink($event)\"\n  (createEditNodeEvent)=\"onCreateEditNode($event)\"\n  (deleteLinkEvent)=\"onDeleteLink($event)\"\n  (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"], dependencies: [{ kind: "directive", type: i5.NgClass, selector: "[ngClass]", inputs: ["class", "ngClass"] }, { kind: "directive", type: i5.NgIf, selector: "[ngIf]", inputs: ["ngIf", "ngIfThen", "ngIfElse"] }, { kind: "component", type: i6.ContextMenusComponent, selector: "app-context-menus", outputs: ["editNodeContextMenuEvent", "findCreateNodesContextMenuEvent", "createLinkContextMenuEvent", "editLinkLabelContextMenuEvent", "editLinksContextMenuEvent"] }, { kind: "component", type: i7.ModalsComponent, selector: "app-modals", inputs: ["editNodeData", "editLinksData"], outputs: ["closeModalEvent", "createEditLinkEvent", "createEditNodeEvent", "deleteLinkEvent", "deleteNodeEvent"] }] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: VisualiserGraphComponent, decorators: [{
            type: Component,
            args: [{ selector: 'visualiser-graph', template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize()\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    <div *ngIf=\"controls\">\n      <div class=\"d-flex justify-content-end\">\n        <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n          <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Move toolbar\">\n            <i class=\"bi bi-grip-vertical\"></i>\n          </button>\n\n          <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Dagre layout\" (click)=\"applyLayout()\">\n            <i class=\"bi bi-diagram-3\"></i>\n          </button>\n          <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Save data\" (click)=\"onConfirmSave()\">\n            <i class=\"bi bi-save\"></i>\n          </button>\n          <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Reset data\" (click)=\"resetGraph()\">\n            <i class=\"bi bi-skip-backward\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom in\" id=\"zoom_in\">\n            <i class=\"bi bi-zoom-in\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom out\" id=\"zoom_out\">\n            <i class=\"bi bi-zoom-out\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n            <i class=\"bi bi-arrow-counterclockwise\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom to fit\" id=\"zoom_to_fit\">\n            <i class=\"bi bi-arrows-fullscreen\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Select all\" id=\"select_all\">\n            <i class=\"bi bi-grid-fill\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Invert selection\" id=\"toggle_selection\">\n            <i class=\"bi bi-ui-checks-grid\"></i>\n          </button>\n          <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Toggle search\" id=\"toggle_search\"\n            [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n            (click)=\"toggleSearch()\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n      </div>\n      <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n        <div class=\"input-group-prepend\">\n          <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Previous\" disabled>\n            <i class=\"bi bi-arrow-left-square\"></i>\n          </button>\n          <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Next\" disabled>\n            <i class=\"bi bi-arrow-right-square\"></i>\n          </button>\n        </div>\n        <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n          aria-describedby=\"search\" />\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Search\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Clear\" disabled>\n            clear\n          </button>\n        </div>\n      </div>\n    </div>\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  <div *ngIf=\"zoom\" class=\"zoomIndicator\">\n    <span id=\"zoom_level\"></span>\n  </div>\n\n  <app-context-menus\n  (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n  (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n  (createLinkContextMenuEvent)=\"handleCreateLinksEvent($event)\"\n  (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n  (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n  [editNodeData]=\"editNodeData\"\n  [editLinksData]=\"editLinksData\"\n  (createEditLinkEvent)=\"onCreateEditLink($event)\"\n  (createEditNodeEvent)=\"onCreateEditNode($event)\"\n  (deleteLinkEvent)=\"onDeleteLink($event)\"\n  (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"] }]
        }], ctorParameters: () => [{ type: i1.VisualiserGraphService }, { type: i2.ContextMenuService }, { type: i3.DagreNodesOnlyLayout }, { type: i4.DexieService }], propDecorators: { graphElement: [{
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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL3Zpc3VhbGlzZXItZ3JhcGgvdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuaHRtbCJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSxPQUFPLEVBQ0wsU0FBUyxFQUNULFNBQVMsRUFFVCxLQUFLLEVBQ0wsTUFBTSxFQUNOLFlBQVksRUFJYixNQUFNLGVBQWUsQ0FBQztBQUl2QixPQUFPLEVBQUUscUJBQXFCLEVBQUUsTUFBTSwwQ0FBMEMsQ0FBQztBQUVqRixPQUFPLEVBQUUsZUFBZSxFQUFFLE1BQU0sNEJBQTRCLENBQUM7QUFFN0QsT0FBTyxJQUFJLE1BQU0sYUFBYSxDQUFBOzs7Ozs7Ozs7QUFPOUIsTUFBTSxPQUFPLHdCQUF3QjtJQXNCeEI7SUFDQTtJQUNBO0lBQ0Q7SUF4QlUsWUFBWSxDQUFhO0lBQ0osV0FBVyxDQUF3QjtJQUNsRSxrQkFBa0IsR0FBRyxJQUFJLFlBQVksRUFBUSxDQUFDO0lBQ2pELGtCQUFrQixDQUFDO0lBQ25CLGNBQWMsQ0FBQztJQUNmLGlCQUFpQixDQUFDO0lBQ2xCLGFBQWEsQ0FBQztJQUNkLEtBQUssQ0FBQztJQUNOLFVBQVUsR0FBWSxLQUFLLENBQUM7SUFDNUIsY0FBYyxDQUFPO0lBQ3JCLE1BQU0sQ0FBUztJQUNmLGdCQUFnQixHQUFZLEtBQUssQ0FBQztJQUNsQyxzQkFBc0IsQ0FBUztJQUMvQixhQUFhLEdBQXlCLElBQUksQ0FBQztJQUMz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QUcsUUFBUSxDQUFDLENBQUMsV0FBVyxHQUFHLGFBQWEsQ0FBQztRQUMzRSxDQUFDO2FBQU0sQ0FBQztZQUNOLDBEQUEwRDtZQUMxRCxLQUFLLENBQUMsV0FBVyxHQUFHLGFBQWEsQ0FBQztRQUNwQyxDQUFDO0lBQ0gsQ0FBQztJQUVELFNBQVMsQ0FBQyxLQUFhO1FBQ3JCLE1BQU0sYUFBYSxHQUFHLElBQUksQ0FBQyxlQUFlLENBQUMsS0FBSyxDQUF5QixDQUFDO1FBQzFFLElBQUksYUFBYSxFQUFFLENBQUM7WUFDbEIsSUFBSSxDQUFDLGVBQWUsQ0FBQyxTQUFTLENBQUMsYUFBYSxDQUFDLENBQUM7UUFDaEQsQ0FBQzthQUFNLENBQUM7WUFDTixPQUFPLENBQUMsS0FBSyxDQUFDLGtCQUFrQixLQUFLLG9CQUFvQixDQUFDLENBQUM7UUFDN0QsQ0FBQztJQUNILENBQUM7d0dBMW1CVSx3QkFBd0I7NEZBQXhCLHdCQUF3QixnV0FFeEIscUJBQXFCLGtGQWtCckIsZUFBZSxnREM3QzVCLDZpTEEwR007OzRGRGpGTyx3QkFBd0I7a0JBTHBDLFNBQVM7K0JBQ0Usa0JBQWtCOzBMQUtSLFlBQVk7c0JBQS9CLFNBQVM7dUJBQUMsT0FBTztnQkFDdUIsV0FBVztzQkFBbkQsU0FBUzt1QkFBQyxxQkFBcUI7Z0JBQ3RCLGtCQUFrQjtzQkFBM0IsTUFBTTtnQkFhRSxRQUFRO3NCQUFoQixLQUFLO2dCQUNHLElBQUk7c0JBQVosS0FBSztnQkFDRyxRQUFRO3NCQUFoQixLQUFLO2dCQUNHLFNBQVM7c0JBQWpCLEtBQUs7Z0JBQzZCLGVBQWU7c0JBQWpELFNBQVM7dUJBQUMsZUFBZTtnQkFTdEIsSUFBSTtzQkFEUCxLQUFLIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0IHtcbiAgQ29tcG9uZW50LFxuICBWaWV3Q2hpbGQsXG4gIEVsZW1lbnRSZWYsXG4gIElucHV0LFxuICBPdXRwdXQsXG4gIEV2ZW50RW1pdHRlcixcbiAgT25Jbml0LFxuICBBZnRlclZpZXdJbml0LFxuICBUZW1wbGF0ZVJlZlxufSBmcm9tICdAYW5ndWxhci9jb3JlJztcbmltcG9ydCB7IFZpc3VhbGlzZXJHcmFwaFNlcnZpY2UgfSBmcm9tICcuLi9zZXJ2aWNlcy92aXN1YWxpc2VyLWdyYXBoLnNlcnZpY2UnO1xuaW1wb3J0IHsgRGFncmVOb2Rlc09ubHlMYXlvdXQgfSBmcm9tICcuLi9zZXJ2aWNlcy9kYWdyZS1sYXlvdXQuc2VydmljZSc7XG5pbXBvcnQgeyBDb250ZXh0TWVudVNlcnZpY2UgfSBmcm9tICdAa3JlYXNoL25neC1jb250ZXh0bWVudSc7XG5pbXBvcnQgeyBDb250ZXh0TWVudXNDb21wb25lbnQgfSBmcm9tICcuLi9jb250ZXh0LW1lbnVzL2NvbnRleHQtbWVudXMuY29tcG9uZW50JztcbmltcG9ydCB7IERhdGEsIEVkaXRMaW5rc0RhdGEsIExpbmssIE5vZGUsIFJlbGF0aW9uc2hpcCB9IGZyb20gJy4uLy4uL21vZGVscy9kYXRhLmludGVyZmFjZSc7XG5pbXBvcnQgeyBNb2RhbHNDb21wb25lbnQgfSBmcm9tICcuLi9tb2RhbHMvbW9kYWxzLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBEZXhpZVNlcnZpY2UgfSBmcm9tICcuLi8uLi9kYi9ncmFwaERhdGFiYXNlJztcbmltcG9ydCBTd2FsIGZyb20gJ3N3ZWV0YWxlcnQyJ1xuXG5AQ29tcG9uZW50KHtcbiAgc2VsZWN0b3I6ICd2aXN1YWxpc2VyLWdyYXBoJyxcbiAgdGVtcGxhdGVVcmw6IFwiLi92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudC5odG1sXCIsXG4gIHN0eWxlVXJsczogW1wiLi92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudC5zY3NzXCJdLFxufSlcbmV4cG9ydCBjbGFzcyBWaXN1YWxpc2VyR3JhcGhDb21wb25lbnQgaW1wbGVtZW50cyBPbkluaXQsIEFmdGVyVmlld0luaXQge1xuICBAVmlld0NoaWxkKCdzdmdJZCcpIGdyYXBoRWxlbWVudDogRWxlbWVudFJlZjtcbiAgQFZpZXdDaGlsZChDb250ZXh0TWVudXNDb21wb25lbnQpIHB1YmxpYyBjb250ZXh0TWVudTogQ29udGV4dE1lbnVzQ29tcG9uZW50O1xuICBAT3V0cHV0KCkgc2F2ZUdyYXBoRGF0YUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjxEYXRhPigpO1xuICBwdWJsaWMgc2VsZWN0ZWROb2Rlc0FycmF5O1xuICBwdWJsaWMgc2VsZWN0ZWROb2RlSWQ7XG4gIHB1YmxpYyBzZWxlY3RlZExpbmtBcnJheTtcbiAgcHVibGljIHNhdmVHcmFwaERhdGE7XG4gIHB1YmxpYyB3aWR0aDtcbiAgcHVibGljIHNob3dTZWFyY2g6IGJvb2xlYW4gPSBmYWxzZTtcbiAgcHVibGljIHNhdmVkR3JhcGhEYXRhOiBEYXRhO1xuICBwdWJsaWMgZGF0YUlkOiBzdHJpbmc7XG4gIHB1YmxpYyBzaG93Q29uZmlybWF0aW9uOiBib29sZWFuID0gZmFsc2U7XG4gIHB1YmxpYyBidXR0b25CYXJSaWdodFBvc2l0aW9uOiBzdHJpbmc7XG4gIHB1YmxpYyBlZGl0TGlua3NEYXRhOiBFZGl0TGlua3NEYXRhIHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyBlZGl0Tm9kZURhdGE6IE5vZGUgfCBudWxsID0gbnVsbDtcbiAgQElucHV0KCkgcmVhZE9ubHk6IGJvb2xlYW4gPSBmYWxzZTtcbiAgQElucHV0KCkgem9vbTogYm9vbGVhbiA9IHRydWU7XG4gIEBJbnB1dCgpIGNvbnRyb2xzOiBib29sZWFuID0gdHJ1ZTtcbiAgQElucHV0KCkgem9vbVRvRml0OiBib29sZWFuID0gZmFsc2U7XG4gIEBWaWV3Q2hpbGQoTW9kYWxzQ29tcG9uZW50KSBwdWJsaWMgbW9kYWxzQ29tcG9uZW50OiBNb2RhbHNDb21wb25lbnQ7XG4gIGNvbnN0cnVjdG9yKFxuICAgIHJlYWRvbmx5IHZpc3VhbGlzZXJHcmFwaFNlcnZpY2U6IFZpc3VhbGlzZXJHcmFwaFNlcnZpY2UsXG4gICAgcmVhZG9ubHkgY29udGV4dE1lbnVTZXJ2aWNlOiBDb250ZXh0TWVudVNlcnZpY2UsXG4gICAgcmVhZG9ubHkgZGFncmVOb2Rlc09ubHlMYXlvdXQ6IERhZ3JlTm9kZXNPbmx5TGF5b3V0LFxuICAgIHByaXZhdGUgZGV4aWVTZXJ2aWNlOiBEZXhpZVNlcnZpY2VcbiAgKSB7IH1cblxuICBASW5wdXQoKVxuICBzZXQgZGF0YShkYXRhOiBEYXRhKSB7XG4gICAgaWYgKCFkYXRhIHx8ICFkYXRhLmRhdGFJZCkge1xuICAgICAgY29uc29sZS5lcnJvcignSW52YWxpZCBkYXRhIGlucHV0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5zYXZlZEdyYXBoRGF0YSA9IGRhdGE7XG4gICAgdGhpcy5kYXRhSWQgPSBkYXRhLmRhdGFJZDtcblxuICAgIC8vIFRpbWVvdXQ6IFRoZSBpbnB1dCBhcnJpdmVzIGJlZm9yZSB0aGUgc3ZnIGlzIHJlbmRlcmVkLCB0aGVyZWZvcmUgdGhlIG5hdGl2ZUVsZW1lbnQgZG9lcyBub3QgZXhpc3RcbiAgICBzZXRUaW1lb3V0KGFzeW5jICgpID0+IHtcbiAgICAgIHRoaXMuZGFncmVOb2Rlc09ubHlMYXlvdXQucmVuZGVyTGF5b3V0KGRhdGEpO1xuICAgICAgLy8gVGFrZSBhIGNvcHkgb2YgaW5wdXQgZm9yIHJlc2V0XG4gICAgICBhd2FpdCB0aGlzLmRleGllU2VydmljZS5zYXZlR3JhcGhEYXRhKGRhdGEpO1xuXG4gICAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UudXBkYXRlKFxuICAgICAgICBkYXRhLFxuICAgICAgICB0aGlzLmdyYXBoRWxlbWVudC5uYXRpdmVFbGVtZW50LFxuICAgICAgICB0aGlzLnpvb20sXG4gICAgICAgIHRoaXMuem9vbVRvRml0XG4gICAgICApO1xuICAgIH0sIDUwMCk7XG4gIH1cblxuICBwdWJsaWMgbmdPbkluaXQoKSB7XG4gICAgdGhpcy5idXR0b25CYXJSaWdodFBvc2l0aW9uID0gJzAnO1xuICAgIHRoaXMudXBkYXRlV2lkdGgoKTtcblxuICAgIC8vIEluaXRpYWxpemUgd2l0aCBkZWZhdWx0IGVtcHR5IGRhdGEgaWYgbm8gZGF0YSBpcyBwcm92aWRlZFxuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS53YXJuKCdObyBkYXRhIHByb3ZpZGVkLCB1c2luZyBlbXB0eSBkYXRhIHNldCcpO1xuICAgICAgdGhpcy5kYXRhID0ge1xuICAgICAgICBkYXRhSWQ6ICcxJyxcbiAgICAgICAgbm9kZXM6IFtdLFxuICAgICAgICBsaW5rczogW10sXG4gICAgICB9O1xuICAgIH1cblxuICAgIC8vIFN1YnNjcmliZSB0byB0aGUgbGluayBzZWxlY3Rpb25zIGluIGQzXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnNlbGVjdGVkTm9kZXNBcnJheS5zdWJzY3JpYmUoXG4gICAgICAoc2VsZWN0ZWROb2Rlc0FycmF5KSA9PiB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5ID0gc2VsZWN0ZWROb2Rlc0FycmF5O1xuICAgICAgfVxuICAgICk7XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGRvdWJsZS1jbGljayBub2RlIHBheWxvYWRcbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UuZGJsQ2xpY2tOb2RlUGF5bG9hZC5zdWJzY3JpYmUoXG4gICAgICAoZGJsQ2xpY2tOb2RlUGF5bG9hZCkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gZGJsQ2xpY2tOb2RlUGF5bG9hZFswXS5pZDtcbiAgICAgICAgaWYoIXRoaXMucmVhZE9ubHkpIHtcbiAgICAgICAgdGhpcy5oYW5kbGVFZGl0Tm9kZXNFdmVudCh0cnVlKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICk7XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGRvdWJsZS1jbGljayBMaW5rIHBheWxvYWRcbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UuZGJsQ2xpY2tMaW5rUGF5bG9hZC5zdWJzY3JpYmUoXG4gICAgICAoZGJsQ2xpY2tMaW5rUGF5bG9hZCkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTGlua0FycmF5ID0gZGJsQ2xpY2tMaW5rUGF5bG9hZDtcbiAgICAgICAgaWYoIXRoaXMucmVhZE9ubHkpIHtcbiAgICAgICAgdGhpcy5vbkVkaXRMaW5rTGFiZWwoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICk7XG5cbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2Uuc2VsZWN0ZWRMaW5rQXJyYXkuc3Vic2NyaWJlKFxuICAgICAgKHNlbGVjdGVkTGlua0FycmF5KSA9PiB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXkgPSBzZWxlY3RlZExpbmtBcnJheTtcbiAgICAgIH1cbiAgICApO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZVNlYXJjaCgpIHtcbiAgICB0aGlzLnNob3dTZWFyY2ggPSAhdGhpcy5zaG93U2VhcmNoO1xuXG4gICAgaWYgKHRoaXMuc2hvd1NlYXJjaCkge1xuICAgICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgIGNvbnN0IGZpZWxkID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3NlYXJjaElucHV0JykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICAgICAgaWYgKGZpZWxkKSB7XG4gICAgICAgICAgZmllbGQuZm9jdXMoKTtcbiAgICAgICAgICBmaWVsZC5zZXRTZWxlY3Rpb25SYW5nZSgwLCAwKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBjb25zb2xlLmVycm9yKCdTZWFyY2ggaW5wdXQgbm90IGZvdW5kLicpO1xuICAgICAgICB9XG4gICAgICB9LCAwKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgb25SZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy51cGRhdGVXaWR0aCgpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZVdpZHRoKCk6IHZvaWQge1xuICAgIHRoaXMud2lkdGggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGFnZUlkJykub2Zmc2V0V2lkdGg7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgdmlzdWFsaXNlckNvbnRleHRNZW51cyhldmVudCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLnJlYWRPbmx5KSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgbGV0IGNvbnRleHRNZW51O1xuICAgIGxldCBpdGVtO1xuICAgIGNvbnN0IHRhcmdldEVsID0gZXZlbnQudGFyZ2V0O1xuICAgIGNvbnN0IGxvY2FsTmFtZSA9IHRhcmdldEVsLmxvY2FsTmFtZTtcbiAgICBjb25zdCBwYXJlbnROb2RlSWQgPSB0YXJnZXRFbC5wYXJlbnROb2RlLmlkO1xuICAgIGNvbnN0IGRhdGEgPSB0YXJnZXRFbC5wYXJlbnROb2RlLl9fZGF0YV9fO1xuICAgIHRoaXMuc2VsZWN0ZWROb2RlSWQgPSB0YXJnZXRFbC5pZCB8fCAoZGF0YSAmJiBkYXRhLmlkKTtcblxuICAgIGlmICh0aGlzLnNlbGVjdGVkTm9kZXNBcnJheT8ubGVuZ3RoID09PSAyKSB7XG4gICAgICBjb250ZXh0TWVudSA9IHRoaXMuY29udGV4dE1lbnUuY3JlYXRlRWRpdExpbmtDb250ZXh0TWVudTtcbiAgICAgIGl0ZW0gPSB7XG4gICAgICAgIGdyYXBoRGF0YTogdGhpcy5zYXZlZEdyYXBoRGF0YSxcbiAgICAgICAgc2VsZWN0ZWROb2RlczogdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXlcbiAgICAgIH07XG4gICAgfSBlbHNlIHtcbiAgICAgIGlmIChsb2NhbE5hbWUgPT09ICd0ZXh0JyB8fCBsb2NhbE5hbWUgPT09ICdpbWFnZScgfHwgcGFyZW50Tm9kZUlkID09PSAnbm9kZVRleHQnKSB7XG4gICAgICAgIGNvbnRleHRNZW51ID0gdGhpcy5jb250ZXh0TWVudS5lZGl0Tm9kZUNvbnRleHRNZW51O1xuICAgICAgICBpdGVtID0gdGhpcy5zZWxlY3RlZE5vZGVJZDtcbiAgICAgIH0gZWxzZSBpZiAobG9jYWxOYW1lID09PSAndGV4dFBhdGgnKSB7XG4gICAgICAgIGNvbnRleHRNZW51ID0gdGhpcy5jb250ZXh0TWVudS5lZGl0TGlua0xhYmVsQ29udGV4dE1lbnU7XG4gICAgICAgIGl0ZW0gPSB0aGlzLnNlbGVjdGVkTGlua0FycmF5O1xuICAgICAgfSBlbHNlIGlmIChsb2NhbE5hbWUgPT09ICdzdmcnKSB7XG4gICAgICAgIGNvbnRleHRNZW51ID0gdGhpcy5jb250ZXh0TWVudS5maW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudTtcbiAgICAgICAgaXRlbSA9ICdpdGVtJztcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmNvbnRleHRNZW51U2VydmljZS5zaG93Lm5leHQoe1xuICAgICAgY29udGV4dE1lbnUsXG4gICAgICBldmVudCxcbiAgICAgIGl0ZW0sXG4gICAgfSk7XG5cbiAgICBldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuXG4gICAgLy8gVXBkYXRlIGNvbnRleHQgbWVudSBpdGVtcyBiYXNlZCBvbiBkYXRhIGZyb20gRGV4aWVcbiAgICBjb25zdCB1cGRhdGVkRGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgaWYgKHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Py5sZW5ndGggPT09IDIpIHtcbiAgICAgIGl0ZW0uZ3JhcGhEYXRhID0gdXBkYXRlZERhdGE7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGZpbmRDcmVhdGVOb2Rlc0V2ZW50KGFjdGlvbjogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKGFjdGlvbiA9PT0gJ2ZpbmROb2RlcycpIHtcbiAgICAgIHRoaXMudG9nZ2xlU2VhcmNoKCk7XG4gICAgfSBlbHNlIGlmIChhY3Rpb24gPT09ICdjcmVhdGVOb2RlJykge1xuICAgICAgdGhpcy5vcGVuY3JlYXRlTm9kZU1vZGFsKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBvcGVuY3JlYXRlTm9kZU1vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5jcmVhdGVOb2RlTW9kYWwpO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ29uZmlybVNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIlNhdmUgR3JhcGhcIixcbiAgICAgIHRleHQ6IFwiWW91IHdvbid0IGJlIGFibGUgdG8gcmV2ZXJ0IHRoaXMhXCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IFwiU2F2ZVwiXG4gICAgfSkudGhlbigocmVzdWx0KSA9PiB7XG4gICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG4gICAgICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5zYXZlR3JhcGhEYXRhLnN1YnNjcmliZSgoc2F2ZUdyYXBoRGF0YSkgPT4ge1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YSA9IHNhdmVHcmFwaERhdGE7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQodGhpcy5zYXZlR3JhcGhEYXRhKTtcblxuICAgICAgICB0aGlzLmRpc2FibGVCdXR0b25zKHRydWUpO1xuICAgICAgICB0aGlzLmRhdGEgPSB0aGlzLnNhdmVHcmFwaERhdGE7XG5cbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogXCJHcmFwaCBzYXZlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIllvdXIgZ3JhcGggaGFzIGJlZW4gc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25DcmVhdGVFZGl0Tm9kZShub2RlRGF0YTogeyBwYXlsb2FkLCBzb3VyY2U6IHN0cmluZyB9KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICBcbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICBjb25zdCB7IHBheWxvYWQsIHNvdXJjZSB9ID0gbm9kZURhdGE7XG4gIFxuICAgIC8vIENoZWNrIGlmIHRoZSBub2RlIGFscmVhZHkgZXhpc3RzXG4gICAgY29uc3QgZXhpc3RpbmdOb2RlSW5kZXggPSBkYXRhLm5vZGVzLmZpbmRJbmRleChub2RlID0+IG5vZGUuaWQgPT09IHBheWxvYWQuaWQpO1xuICBcbiAgICBpZiAoZXhpc3RpbmdOb2RlSW5kZXggPT09IC0xKSB7XG4gICAgICAvLyBHZW5lcmF0ZSBhIHVuaXF1ZSBudW1lcmljIElEIGZvciB0aGUgbmV3IG5vZGVcbiAgICAgIGxldCBuZXdJZDtcbiAgICAgIGRvIHtcbiAgICAgICAgbmV3SWQgPSBjcnlwdG8uZ2V0UmFuZG9tVmFsdWVzKG5ldyBVaW50MzJBcnJheSgxKSlbMF07XG4gICAgICB9IHdoaWxlIChkYXRhLm5vZGVzLnNvbWUobm9kZSA9PiBub2RlLmlkID09PSBuZXdJZC50b1N0cmluZygpKSk7XG4gIFxuICAgICAgcGF5bG9hZC5pZCA9IG5ld0lkLnRvU3RyaW5nKCk7XG4gICAgfVxuICBcbiAgICBjb25zdCBpc0VkaXRpbmcgPSBzb3VyY2UgPT09ICdlZGl0Tm9kZU1vZGFsJztcbiAgXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIkVkaXRpbmcgbm9kZVwiIDogXCJDcmVhdGluZyBub2RlXCIsXG4gICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBpc0VkaXRpbmcgPyBcIlVwZGF0ZSBub2RlXCIgOiBcIkNyZWF0ZSBub2RlXCJcbiAgICB9KS50aGVuKChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgaWYgKGV4aXN0aW5nTm9kZUluZGV4ICE9PSAtMSkge1xuICAgICAgICAgIC8vIFVwZGF0ZSB0aGUgZXhpc3Rpbmcgbm9kZVxuICAgICAgICAgIGRhdGEubm9kZXNbZXhpc3RpbmdOb2RlSW5kZXhdID0gcGF5bG9hZDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBBZGQgdGhlIG5ldyBub2RlXG4gICAgICAgICAgZGF0YS5ub2Rlcy5wdXNoKHBheWxvYWQpO1xuICAgICAgICB9XG4gIFxuICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGFFdmVudC5lbWl0KGRhdGEpO1xuICBcbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJOb2RlIGVkaXRlZCFcIiA6IFwiTm9kZSBjcmVhdGVkIVwiLFxuICAgICAgICAgIHRleHQ6IGBZb3VyIG5vZGUgaGFzIGJlZW4gJHtpc0VkaXRpbmcgPyBcImVkaXRlZFwiIDogXCJjcmVhdGVkXCJ9IGFuZCBncmFwaCBzYXZlZC5gLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ3JlYXRlRWRpdExpbmsobGlua0RhdGE6IHsgcGF5bG9hZCwgc291cmNlOiBzdHJpbmcgfSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB7IHBheWxvYWQsIHNvdXJjZSB9ID0gbGlua0RhdGE7XG4gICAgLy8gRW5zdXJlIHRoYXQgZXhhY3RseSB0d28gbm9kZXMgYXJlIHNlbGVjdGVkXG4gICAgaWYgKHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lmxlbmd0aCA9PT0gMikge1xuICAgICAgLy8gTWFrZSBzdXJlIHRoYXQgdGhlIHNvdXJjZSBpcyBhbHdheXMgdGhlIHNtYWxsZXIgSURcbiAgICAgIHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5ID0gdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXkuc29ydCgoYSwgYikgPT4gTnVtYmVyKGEuaWQpIC0gTnVtYmVyKGIuaWQpKTtcbiAgICAgIGNvbnN0IHNvdXJjZU5vZGUgPSB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheVswXTtcbiAgICAgIGNvbnN0IHRhcmdldE5vZGUgPSB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheVsxXTtcblxuICAgICAgLy8gUmV0cmlldmUgdGhlIHNhdmVkIGdyYXBoIGRhdGEgZnJvbSBEZXhpZVxuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG5cbiAgICAgIC8vIEZpbmQgdGhlIG5leHQgYXZhaWxhYmxlIGxhYmVsSW5kZXhcbiAgICAgIGNvbnN0IGFsbEluZGV4ZXMgPSBkYXRhLmxpbmtzLnJlZHVjZSgoYWNjLCBsaW5rKSA9PiB7XG4gICAgICAgIHJldHVybiBhY2MuY29uY2F0KGxpbmsucmVsYXRpb25zaGlwcy5tYXAocmVsID0+IHJlbC5sYWJlbEluZGV4KSk7XG4gICAgICB9LCBbXSk7XG4gICAgICBsZXQgbmV4dEluZGV4ID0gTWF0aC5tYXgoLi4uYWxsSW5kZXhlcywgMCkgKyAxO1xuXG4gICAgICAvLyBNYXAgb3ZlciB0aGUgbGFiZWxzIGFuZCBsaW5rSWNvbiB2YWx1ZXMsIGFzc3VtaW5nIGVhY2ggbGFiZWwgaGFzIGEgY29ycmVzcG9uZGluZyBsaW5rSWNvblxuICAgICAgY29uc3QgcmVsYXRpb25zaGlwczogUmVsYXRpb25zaGlwW10gPSBwYXlsb2FkLmxhYmVsLm1hcCgoaXRlbSkgPT4gKHtcbiAgICAgICAgbGFiZWxJbmRleDogaXRlbS5sYWJlbEluZGV4ICE9PSB1bmRlZmluZWQgPyBpdGVtLmxhYmVsSW5kZXggOiBuZXh0SW5kZXgrKyxcbiAgICAgICAgbGFiZWw6IGl0ZW0ubGFiZWwsXG4gICAgICAgIHNvdXJjZTogc291cmNlTm9kZS5pZCxcbiAgICAgICAgdGFyZ2V0OiB0YXJnZXROb2RlLmlkLFxuICAgICAgICBsaW5rSWNvbjogaXRlbS5saW5rSWNvblxuICAgICAgfSkpO1xuXG4gICAgICBjb25zdCBuZXdMaW5rOiBMaW5rID0ge1xuICAgICAgICBzb3VyY2U6IHNvdXJjZU5vZGUuaWQsXG4gICAgICAgIHRhcmdldDogdGFyZ2V0Tm9kZS5pZCxcbiAgICAgICAgbGluZVN0eWxlOiBwYXlsb2FkLmxpbmVTdHlsZSxcbiAgICAgICAgc291cmNlQXJyb3c6IHBheWxvYWQuc291cmNlQXJyb3csXG4gICAgICAgIHRhcmdldEFycm93OiBwYXlsb2FkLnRhcmdldEFycm93LFxuICAgICAgICBsaW5rSWQ6IGAke3NvdXJjZU5vZGUuaWR9XyR7dGFyZ2V0Tm9kZS5pZH1gLFxuICAgICAgICByZWxhdGlvbnNoaXBzLFxuICAgICAgfTtcbiAgICAgIGNvbnN0IGlzRWRpdGluZyA9IHNvdXJjZSA9PT0gJ2VkaXRMaW5rTW9kYWwnO1xuICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgdGl0bGU6IGlzRWRpdGluZyA/IFwiRWRpdGluZyBsaW5rXCIgOiBcIkNyZWF0aW5nIGxpbmtcIixcbiAgICAgICAgdGV4dDogXCJZb3Ugd29uJ3QgYmUgYWJsZSB0byByZXZlcnQgdGhpcyFcIixcbiAgICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICAgIGNvbmZpcm1CdXR0b25Db2xvcjogXCIjMzA4NWQ2XCIsXG4gICAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgICAgY29uZmlybUJ1dHRvblRleHQ6IGlzRWRpdGluZyA/IFwiVXBkYXRlIGxpbmtcIiA6IFwiQ3JlYXRlIGxpbmtcIixcbiAgICAgIH0pLnRoZW4oKHJlc3VsdCkgPT4ge1xuICAgICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG4gICAgICAgICAgY29uc3QgZXhpc3RpbmdMaW5rSW5kZXggPSBkYXRhLmxpbmtzLmZpbmRJbmRleChsaW5rID0+XG4gICAgICAgICAgICBsaW5rLmxpbmtJZCA9PT0gYCR7c291cmNlTm9kZS5pZH1fJHt0YXJnZXROb2RlLmlkfWAgfHwgbGluay5saW5rSWQgPT09IGAke3RhcmdldE5vZGUuaWR9XyR7c291cmNlTm9kZS5pZH1gXG4gICAgICAgICAgKTtcbiAgICAgICAgICBpZiAoZXhpc3RpbmdMaW5rSW5kZXggIT09IC0xKSB7XG4gICAgICAgICAgICBkYXRhLmxpbmtzW2V4aXN0aW5nTGlua0luZGV4XSA9IG5ld0xpbms7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGRhdGEubGlua3MucHVzaChuZXdMaW5rKTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gIFxuICAgICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJMaW5rIHVwZGF0ZWRcIiA6IFwiTGluayBjcmVhdGVkXCIsXG4gICAgICAgICAgICB0ZXh0OiBgWW91ciBsaW5rIGhhcyBiZWVuICR7aXNFZGl0aW5nID8gXCJlZGl0ZWRcIiA6IFwiY3JlYXRlZFwifSBhbmQgZ3JhcGggc2F2ZWQuYCxcbiAgICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdQbGVhc2Ugc2VsZWN0IGV4YWN0bHkgdHdvIG5vZGVzIHRvIGNyZWF0ZSBhIGxpbmsuJyk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uRGVsZXRlTm9kZSgpIHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBTd2FsLmZpcmUoe1xuICAgICAgdGl0bGU6IFwiRGVsZXRpbmcgbm9kZVwiLFxuICAgICAgdGV4dDogXCJEZWxldGluZyBhIG5vZGUgd2lsbCBzYXZlIGdyYXBoIGRhdGEsIGFyZSB5b3Ugc3VyZT8gVGhpcyB3aWxsIGFsc28gZGVsZXRlIGFsbCBsaW5rcyBhc3NvY2lhdGVkIHdpdGggdGhpcyBub2RlLlwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIkRlbGV0ZSBub2RlXCJcbiAgICB9KS50aGVuKGFzeW5jKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuICAgICAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcblxuICAgICAgICAvLyBSZW1vdmUgdGhlIG5vZGUgd2l0aCB0aGUgbWF0Y2hpbmcgaWRcbiAgICAgICAgZGF0YS5ub2RlcyA9IGRhdGEubm9kZXMuZmlsdGVyKG5vZGUgPT4gbm9kZS5pZCAhPT0gdGhpcy5zZWxlY3RlZE5vZGVJZCk7XG5cbiAgICAgICAgLy8gUmVtb3ZlIGxpbmtzIHdpdGggbWF0Y2hpbmcgc291cmNlIG9yIHRhcmdldFxuICAgICAgICBkYXRhLmxpbmtzID0gZGF0YS5saW5rcy5maWx0ZXIobGluayA9PiBsaW5rLnNvdXJjZSAhPT0gdGhpcy5zZWxlY3RlZE5vZGVJZCAmJiBsaW5rLnRhcmdldCAhPT0gdGhpcy5zZWxlY3RlZE5vZGVJZCk7XG5cbiAgICAgICAgdGhpcy5kYXRhID0gZGF0YTtcbiAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcblxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBcIk5vZGUgZGVsZXRlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIlRoaXMgbm9kZSBoYXMgYmVlbiBkZWxldGVkIGFuZCBncmFwaCBzYXZlZC5cIixcbiAgICAgICAgICBpY29uOiBcInN1Y2Nlc3NcIlxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgXG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25EZWxldGVMaW5rKGxpbmtJZCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIFN3YWwuZmlyZSh7XG4gICAgICB0aXRsZTogXCJEZWxldGluZyBsaW5rXCIsXG4gICAgICB0ZXh0OiBcIkRlbGV0aW5nIGEgbGluayB3aWxsIHNhdmUgZ3JhcGggZGF0YSwgYXJlIHlvdSBzdXJlP1wiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIkRlbGV0ZSBsaW5rXCJcbiAgICB9KS50aGVuKGFzeW5jKHJlc3VsdCkgPT4ge1xuICAgICAgaWYgKHJlc3VsdC5pc0NvbmZpcm1lZCkge1xuXG4gICAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuICAgICAgICBjb25zdCBleGlzdGluZ0xpbmtJbmRleCA9IGRhdGEubGlua3MuZmluZEluZGV4KGxpbmsgPT4gbGluay5saW5rSWQgPT09IGxpbmtJZCk7XG4gICAgICAgIGlmIChleGlzdGluZ0xpbmtJbmRleCAhPT0gLTEpIHtcbiAgICAgICAgICBkYXRhLmxpbmtzLnNwbGljZShleGlzdGluZ0xpbmtJbmRleCwgMSk7XG5cbiAgICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gICAgICAgIH1cblxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBcIkxpbmsgZGVsZXRlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIlRoZSBsaW5rIGhhcyBiZWVuIGRlbGV0ZWQgYW5kIGdyYXBoIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uRWRpdExpbmtMYWJlbCgpIHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgaW5wdXRWYWx1ZSA9IHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXlbMF0ubGFiZWw7XG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIkVkaXRpbmcgYSBsaW5rIGxhYmVsIHdpbGwgc2F2ZSBncmFwaCBkYXRhLCBhcmUgeW91IHN1cmU/XCIsXG4gICAgICBpbnB1dDogXCJ0ZXh0XCIsXG4gICAgICBpbnB1dFZhbHVlLFxuICAgICAgdGV4dDogXCJZb3Ugd29uJ3QgYmUgYWJsZSB0byByZXZlcnQgdGhpcyFcIixcbiAgICAgIGljb246IFwid2FybmluZ1wiLFxuICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgIGNvbmZpcm1CdXR0b25Db2xvcjogXCIjMzA4NWQ2XCIsXG4gICAgICBjYW5jZWxCdXR0b25Db2xvcjogXCIjZDMzXCIsXG4gICAgICBjb25maXJtQnV0dG9uVGV4dDogXCJVcGRhdGUgbGluayBsYWJlbFwiXG4gICAgfSkudGhlbihhc3luYyAocmVzdWx0KSA9PiB7XG4gICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG4gICAgICAgICAgLy8gVXBkYXRlIHRoZSBsYWJlbCBwcm9wZXJ0eSB3aXRoIHRoZSByZXN1bHRcbiAgICAgICAgICB0aGlzLnNlbGVjdGVkTGlua0FycmF5WzBdLmxhYmVsID0gcmVzdWx0O1xuXG4gICAgICAgICAgLy8gUmV0cmlldmUgdGhlIHNhdmVkIGdyYXBoIGRhdGEgZnJvbSBEZXhpZVxuICAgICAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5kYXRhSWQpO1xuXG4gICAgICAgICAgLy8gRmluZCB0aGUgbGluayBpbiB0aGUgZGF0YSB1c2luZyBzb3VyY2UgYW5kIHRhcmdldCBJRHNcbiAgICAgICAgICBjb25zdCBsaW5rID0gZGF0YS5saW5rcy5maW5kKGxpbmsgPT5cbiAgICAgICAgICAgIChsaW5rLnNvdXJjZSA9PT0gdGhpcy5zZWxlY3RlZExpbmtBcnJheVswXS5zb3VyY2UuaWQgJiYgbGluay50YXJnZXQgPT09IHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXlbMF0udGFyZ2V0LmlkKSB8fFxuICAgICAgICAgICAgKGxpbmsuc291cmNlID09PSB0aGlzLnNlbGVjdGVkTGlua0FycmF5WzBdLnRhcmdldC5pZCAmJiBsaW5rLnRhcmdldCA9PT0gdGhpcy5zZWxlY3RlZExpbmtBcnJheVswXS5zb3VyY2UuaWQpXG4gICAgICAgICAgKTtcblxuICAgICAgICAgIGlmIChsaW5rKSB7XG4gICAgICAgICAgICAvLyBGaW5kIHRoZSByZWxhdGlvbnNoaXAgd2l0aCB0aGUgc2FtZSBsYWJlbEluZGV4XG4gICAgICAgICAgICBjb25zdCByZWxhdGlvbnNoaXAgPSBsaW5rLnJlbGF0aW9uc2hpcHMuZmluZChyZWwgPT4gcmVsLmxhYmVsSW5kZXggPT09IHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXlbMF0ubGFiZWxJbmRleCk7XG4gICAgICAgICAgICBpZiAocmVsYXRpb25zaGlwKSB7XG4gICAgICAgICAgICAgIC8vIFVwZGF0ZSB0aGUgbGFiZWwgaW4gdGhlIG1hdGNoZWQgb2JqZWN0XG4gICAgICAgICAgICAgIHJlbGF0aW9uc2hpcC5sYWJlbCA9IHJlc3VsdC52YWx1ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGFFdmVudC5lbWl0KGRhdGEpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zb2xlLmVycm9yKCdMaW5rIG5vdCBmb3VuZC4nKTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogXCJMaW5rIGxhYmVsIHVwZGF0ZWQhXCIsXG4gICAgICAgICAgdGV4dDogXCJZb3VyIGxpbmsgbGFiZWwgaGFzIGJlZW4gdXBkYXRlZCBhbmQgZ3JhcGggc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgaGFuZGxlRWRpdExpbmtzRXZlbnQoZXZlbnQ6IHsgb3BlbjogYm9vbGVhbjsgZGF0YTogTGluayB9KSB7XG4gICAgaWYgKGV2ZW50Lm9wZW4pIHtcbiAgICAgIHRoaXMuZWRpdExpbmtzRGF0YSA9IHsgLi4uZXZlbnQuZGF0YSwgZGF0YUlkOiB0aGlzLmRhdGFJZCB9O1xuICAgICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKHRoaXMubW9kYWxzQ29tcG9uZW50LmVkaXRMaW5rc01vZGFsKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaGFuZGxlQ3JlYXRlTGlua3NFdmVudChldmVudDogeyBvcGVuOiBib29sZWFuOyBkYXRhOiBOb2RlW10gfSkge1xuICAgIGlmIChldmVudC5vcGVuKSB7XG4gICAgICAvLyBNYWtlIHN1cmUgdGhhdCB0aGUgc291cmNlIGlzIGFsd2F5cyB0aGUgc21hbGxlciBJRFxuICAgICAgY29uc3Qgc29ydGVkRGF0YSA9IGV2ZW50LmRhdGEuc29ydCgoYSwgYikgPT4gTnVtYmVyKGEuaWQpIC0gTnVtYmVyKGIuaWQpKTtcbiAgICAgIHRoaXMuZWRpdExpbmtzRGF0YSA9IE9iamVjdC5hc3NpZ24oc29ydGVkRGF0YSwgeyBkYXRhSWQ6IHRoaXMuZGF0YUlkIH0pO1xuICAgICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKHRoaXMubW9kYWxzQ29tcG9uZW50LmNyZWF0ZUxpbmtNb2RhbCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGFzeW5jIGhhbmRsZUVkaXROb2Rlc0V2ZW50KGV2ZW50KSB7XG4gICAgaWYgKGV2ZW50KSB7XG4gICAgICB0aGlzLm1vZGFsc0NvbXBvbmVudC5vcGVuTW9kYWwodGhpcy5tb2RhbHNDb21wb25lbnQuZWRpdE5vZGVNb2RhbCk7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICAgIHRoaXMuZWRpdE5vZGVEYXRhID0gZGF0YS5ub2Rlcy5maW5kKG5vZGUgPT4gbm9kZS5pZCA9PT0gdGhpcy5zZWxlY3RlZE5vZGVJZCkgfHwgbnVsbDtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgcmVzZXRHcmFwaCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuZGF0YUlkKTtcbiAgICB0aGlzLmRpc2FibGVCdXR0b25zKHRydWUpO1xuICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5yZXNldEdyYXBoKFxuICAgICAgZGF0YSxcbiAgICAgIHRoaXMuZ3JhcGhFbGVtZW50Lm5hdGl2ZUVsZW1lbnQsXG4gICAgICB0aGlzLnpvb20sXG4gICAgICB0aGlzLnpvb21Ub0ZpdFxuICAgICk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgYXBwbHlMYXlvdXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLmRhdGFJZCk7XG4gICAgY29uc3QgbmV3RGFncmVMYXlvdXQgPSB0aGlzLmRhZ3JlTm9kZXNPbmx5TGF5b3V0LmluaXRSZW5kZXJMYXlvdXQoZGF0YSk7XG5cbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UucmVzZXRHcmFwaChcbiAgICAgIG5ld0RhZ3JlTGF5b3V0LFxuICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgIHRoaXMuem9vbSxcbiAgICAgIHRoaXMuem9vbVRvRml0XG4gICAgKTtcbiAgICB0aGlzLmVuYWJsZUJ1dHRvbnMoKTtcbiAgfVxuXG4gIHByaXZhdGUgZGlzYWJsZUJ1dHRvbnMoZGlzYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjc2F2ZV9ncmFwaCwgI3Jlc2V0X2dyYXBoJykuZm9yRWFjaChidG4gPT4ge1xuICAgICAgYnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCBTdHJpbmcoZGlzYWJsZWQpKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZW5hYmxlQnV0dG9ucygpOiB2b2lkIHtcbiAgICBjb25zdCBzYXZlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NhdmVfZ3JhcGgnKTtcbiAgICBjb25zdCByZXNldEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXNldF9ncmFwaCcpO1xuICAgIHNhdmVCdG4ucmVtb3ZlQXR0cmlidXRlKCdkaXNhYmxlZCcpO1xuICAgIHJlc2V0QnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgfVxuXG4gIHB1YmxpYyBuZ0FmdGVyVmlld0luaXQoKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RlckRyYWdFbGVtZW50KCk7XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyRHJhZ0VsZW1lbnQoKTogdm9pZCB7XG4gICAgY29uc3QgZWxtbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZHJhZ2dhYmxlJyk7XG4gICAgbGV0IHBvczEgPSAwLFxuICAgICAgcG9zMiA9IDAsXG4gICAgICBwb3MzID0gMCxcbiAgICAgIHBvczQgPSAwO1xuXG4gICAgY29uc3QgZHJhZ01vdXNlRG93biA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB7XG4gICAgICAvLyBQcmV2ZW50IGFueSBkZWZhdWx0IGJlaGF2aW9yXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG5cbiAgICAgIC8vIEdldCB0aGUgbW91c2UgY3Vyc29yIHBvc2l0aW9uIGF0IHN0YXJ0dXBcbiAgICAgIHBvczMgPSBlLmNsaWVudFg7XG4gICAgICBwb3M0ID0gZS5jbGllbnRZO1xuXG4gICAgICAvLyBTZXQgdXAgbW91c2UgZXZlbnQgbGlzdGVuZXJzXG4gICAgICBkb2N1bWVudC5vbm1vdXNldXAgPSBjbG9zZURyYWdFbGVtZW50O1xuICAgICAgZG9jdW1lbnQub25tb3VzZW1vdmUgPSBlbGVtZW50RHJhZztcbiAgICB9O1xuXG4gICAgY29uc3QgZWxlbWVudERyYWcgPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgdGhpcy5idXR0b25CYXJSaWdodFBvc2l0aW9uID0gbnVsbDtcblxuICAgICAgLy8gQ2FsY3VsYXRlIHRoZSBuZXcgY3Vyc29yIHBvc2l0aW9uXG4gICAgICBwb3MxID0gcG9zMyAtIGUuY2xpZW50WDtcbiAgICAgIHBvczIgPSBwb3M0IC0gZS5jbGllbnRZO1xuICAgICAgcG9zMyA9IGUuY2xpZW50WDtcbiAgICAgIHBvczQgPSBlLmNsaWVudFk7XG5cbiAgICAgIC8vIExpbWl0IHRoZSBlbGVtZW50J3MgbW92ZW1lbnQgd2l0aGluIHRoZSBib3VuZGFyaWVzIG9mIHRoZSBwYWdlXG4gICAgICBjb25zdCBtYXhXaWR0aCA9IHRoaXMud2lkdGggLSBlbG1udC5vZmZzZXRXaWR0aDtcbiAgICAgIGNvbnN0IG1heEhlaWdodCA9IHdpbmRvdy5pbm5lckhlaWdodCAtIGVsbW50Lm9mZnNldEhlaWdodDtcblxuICAgICAgbGV0IG5ld0xlZnQgPSBlbG1udC5vZmZzZXRMZWZ0IC0gcG9zMTtcbiAgICAgIGxldCBuZXdUb3AgPSBlbG1udC5vZmZzZXRUb3AgLSBwb3MyO1xuXG4gICAgICBuZXdMZWZ0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4obmV3TGVmdCwgbWF4V2lkdGgpKTtcbiAgICAgIG5ld1RvcCA9IE1hdGgubWF4KDAsIE1hdGgubWluKG5ld1RvcCwgbWF4SGVpZ2h0KSk7XG5cbiAgICAgIC8vIFNldCB0aGUgZWxlbWVudCdzIG5ldyBwb3NpdGlvblxuICAgICAgZWxtbnQuc3R5bGUubGVmdCA9IGAke25ld0xlZnR9cHhgO1xuICAgICAgZWxtbnQuc3R5bGUudG9wID0gYCR7bmV3VG9wfXB4YDtcbiAgICB9O1xuXG4gICAgY29uc3QgY2xvc2VEcmFnRWxlbWVudCA9ICgpID0+IHtcbiAgICAgIC8qIHN0b3AgbW92aW5nIHdoZW4gbW91c2UgYnV0dG9uIGlzIHJlbGVhc2VkOiovXG4gICAgICBkb2N1bWVudC5vbm1vdXNldXAgPSBudWxsO1xuICAgICAgZG9jdW1lbnQub25tb3VzZW1vdmUgPSBudWxsO1xuICAgIH07XG5cbiAgICBpZiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoZWxtbnQuaWQgKyAnSGFuZGxlJykpIHtcbiAgICAgIC8qIGlmIHByZXNlbnQsIHRoZSBoZWFkZXIgaXMgd2hlcmUgeW91IG1vdmUgdGhlIERJViBmcm9tOiovXG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChlbG1udC5pZCArICdIYW5kbGUnKS5vbm1vdXNlZG93biA9IGRyYWdNb3VzZURvd247XG4gICAgfSBlbHNlIHtcbiAgICAgIC8qIG90aGVyd2lzZSwgbW92ZSB0aGUgRElWIGZyb20gYW55d2hlcmUgaW5zaWRlIHRoZSBESVY6Ki9cbiAgICAgIGVsbW50Lm9ubW91c2Vkb3duID0gZHJhZ01vdXNlRG93bjtcbiAgICB9XG4gIH1cblxuICBvcGVuTW9kYWwobW9kYWw6IHN0cmluZykge1xuICAgIGNvbnN0IG1vZGFsVGVtcGxhdGUgPSB0aGlzLm1vZGFsc0NvbXBvbmVudFttb2RhbF0gYXMgVGVtcGxhdGVSZWY8dW5rbm93bj47XG4gICAgaWYgKG1vZGFsVGVtcGxhdGUpIHtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbChtb2RhbFRlbXBsYXRlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc29sZS5lcnJvcihgTW9kYWwgdGVtcGxhdGUgJHttb2RhbH0gaXMgbm90IGF2YWlsYWJsZS5gKTtcbiAgICB9XG4gIH1cbn0iLCI8ZGl2IGNsYXNzPVwicGFnZVwiIGlkPVwicGFnZUlkXCIgKHdpbmRvdzpyZXNpemUpPVwib25SZXNpemUoKVwiPlxuICA8ZGl2IGlkPVwiZHJhZ2dhYmxlXCIgY2xhc3M9XCJidXR0b25CYXJcIiBbc3R5bGUucmlnaHRdPVwiYnV0dG9uQmFyUmlnaHRQb3NpdGlvblwiPlxuICAgIDxkaXYgKm5nSWY9XCJjb250cm9sc1wiPlxuICAgICAgPGRpdiBjbGFzcz1cImQtZmxleCBqdXN0aWZ5LWNvbnRlbnQtZW5kXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJidG4tZ3JvdXBcIiByb2xlPVwiZ3JvdXBcIiBhcmlhLWxhYmVsPVwiQ29udHJvbHNcIj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cImRyYWdnYWJsZUhhbmRsZVwiIGNsYXNzPVwiYnRuIGJ0bi1saWdodFwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiTW92ZSB0b29sYmFyXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWdyaXAtdmVydGljYWxcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cImRhZ3JlX2xheW91dFwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICB0aXRsZT1cIkRhZ3JlIGxheW91dFwiIChjbGljayk9XCJhcHBseUxheW91dCgpXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWRpYWdyYW0tM1wiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cInNhdmVfZ3JhcGhcIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJTYXZlIGRhdGFcIiAoY2xpY2spPVwib25Db25maXJtU2F2ZSgpXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXNhdmVcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJyZXNldF9ncmFwaFwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICB0aXRsZT1cIlJlc2V0IGRhdGFcIiAoY2xpY2spPVwicmVzZXRHcmFwaCgpXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXNraXAtYmFja3dhcmRcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgKm5nSWY9XCJ6b29tXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiWm9vbSBpblwiIGlkPVwiem9vbV9pblwiPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS16b29tLWluXCI+PC9pPlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiICpuZ0lmPVwiem9vbVwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICB0aXRsZT1cIlpvb20gb3V0XCIgaWQ9XCJ6b29tX291dFwiPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS16b29tLW91dFwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiAqbmdJZj1cInpvb21cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJab29tIHJlc2V0XCIgaWQ9XCJ6b29tX3Jlc2V0XCIgZGlzYWJsZWQ9XCJ0cnVlXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWFycm93LWNvdW50ZXJjbG9ja3dpc2VcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgKm5nSWY9XCJ6b29tXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiWm9vbSB0byBmaXRcIiBpZD1cInpvb21fdG9fZml0XCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWFycm93cy1mdWxsc2NyZWVuXCI+PC9pPlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiICpuZ0lmPVwiem9vbVwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICB0aXRsZT1cIlNlbGVjdCBhbGxcIiBpZD1cInNlbGVjdF9hbGxcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktZ3JpZC1maWxsXCI+PC9pPlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiICpuZ0lmPVwiem9vbVwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICB0aXRsZT1cIkludmVydCBzZWxlY3Rpb25cIiBpZD1cInRvZ2dsZV9zZWxlY3Rpb25cIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktdWktY2hlY2tzLWdyaWRcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiVG9nZ2xlIHNlYXJjaFwiIGlkPVwidG9nZ2xlX3NlYXJjaFwiXG4gICAgICAgICAgICBbbmdDbGFzc109XCJ7J3NlYXJjaEJ1dHRvbkFjdGl2ZSc6IHNob3dTZWFyY2gsICdzZWFyY2hCdXR0b25JbmFjdGl2ZSc6ICFzaG93U2VhcmNofVwiXG4gICAgICAgICAgICAoY2xpY2spPVwidG9nZ2xlU2VhcmNoKClcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2VhcmNoXCI+PC9pPlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInNlYXJjaCBmbG9hdC1yaWdodCBpbnB1dC1ncm91cCBtdC0zIHByLTBcIiBbaGlkZGVuXT1cIiFzaG93U2VhcmNoXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJpbnB1dC1ncm91cC1wcmVwZW5kXCI+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJwcmV2QnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiUHJldmlvdXNcIiBkaXNhYmxlZD5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktYXJyb3ctbGVmdC1zcXVhcmVcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJuZXh0QnV0dG9uXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiTmV4dFwiIGRpc2FibGVkPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvdy1yaWdodC1zcXVhcmVcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8aW5wdXQgdHlwZT1cInRleHRcIiBpZD1cInNlYXJjaElucHV0XCIgY2xhc3M9XCJmb3JtLWNvbnRyb2xcIiBwbGFjZWhvbGRlcj1cIlNlYXJjaFwiIGFyaWEtbGFiZWw9XCJTZWFyY2hcIlxuICAgICAgICAgIGFyaWEtZGVzY3JpYmVkYnk9XCJzZWFyY2hcIiAvPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaW5wdXQtZ3JvdXAtYXBwZW5kXCI+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tb3V0bGluZS1zZWNvbmRhcnlcIiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJzZWFyY2hCdXR0b25cIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIlxuICAgICAgICAgICAgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIiB0aXRsZT1cIlNlYXJjaFwiPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1zZWFyY2hcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaW5wdXQtZ3JvdXAtYXBwZW5kXCI+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0biBidG4tb3V0bGluZS1zZWNvbmRhcnlcIiB0eXBlPVwiYnV0dG9uXCIgaWQ9XCJjbGVhckJ1dHRvblwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiXG4gICAgICAgICAgICBkYXRhLXBsYWNlbWVudD1cInRvcFwiIHRpdGxlPVwiQ2xlYXJcIiBkaXNhYmxlZD5cbiAgICAgICAgICAgIGNsZWFyXG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgPC9kaXY+XG4gICAgPGRpdiBbaGlkZGVuXT1cIiFzaG93U2VhcmNoXCIgaWQ9XCJub01hdGNoZXNUZXh0XCIgY2xhc3M9XCJub01hdGNoZXNUZXh0IGZsb2F0LXJpZ2h0XCI+Tm8gbWF0Y2hlcyBmb3VuZDwvZGl2PlxuICA8L2Rpdj5cbiAgPCEtLSBab29tIGluZGljYXRvci0tPlxuICA8ZGl2ICpuZ0lmPVwiem9vbVwiIGNsYXNzPVwiem9vbUluZGljYXRvclwiPlxuICAgIDxzcGFuIGlkPVwiem9vbV9sZXZlbFwiPjwvc3Bhbj5cbiAgPC9kaXY+XG5cbiAgPGFwcC1jb250ZXh0LW1lbnVzXG4gIChlZGl0Tm9kZUNvbnRleHRNZW51RXZlbnQpPVwiaGFuZGxlRWRpdE5vZGVzRXZlbnQoJGV2ZW50KVwiXG4gIChmaW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudUV2ZW50KT1cImZpbmRDcmVhdGVOb2Rlc0V2ZW50KCRldmVudClcIlxuICAoY3JlYXRlTGlua0NvbnRleHRNZW51RXZlbnQpPVwiaGFuZGxlQ3JlYXRlTGlua3NFdmVudCgkZXZlbnQpXCJcbiAgKGVkaXRMaW5rTGFiZWxDb250ZXh0TWVudUV2ZW50KT1cIm9uRWRpdExpbmtMYWJlbCgpXCJcbiAgKGVkaXRMaW5rc0NvbnRleHRNZW51RXZlbnQpPVwiaGFuZGxlRWRpdExpbmtzRXZlbnQoJGV2ZW50KVwiPlxuICA8L2FwcC1jb250ZXh0LW1lbnVzPlxuXG4gIDxhcHAtbW9kYWxzXG4gIFtlZGl0Tm9kZURhdGFdPVwiZWRpdE5vZGVEYXRhXCJcbiAgW2VkaXRMaW5rc0RhdGFdPVwiZWRpdExpbmtzRGF0YVwiXG4gIChjcmVhdGVFZGl0TGlua0V2ZW50KT1cIm9uQ3JlYXRlRWRpdExpbmsoJGV2ZW50KVwiXG4gIChjcmVhdGVFZGl0Tm9kZUV2ZW50KT1cIm9uQ3JlYXRlRWRpdE5vZGUoJGV2ZW50KVwiXG4gIChkZWxldGVMaW5rRXZlbnQpPVwib25EZWxldGVMaW5rKCRldmVudClcIlxuICAoZGVsZXRlTm9kZUV2ZW50KT1cIm9uRGVsZXRlTm9kZSgpXCI+XG4gIDwvYXBwLW1vZGFscz5cblxuICA8c3ZnICNzdmdJZCBbYXR0ci53aWR0aF09XCJ3aWR0aFwiIGhlaWdodD1cIjc4MFwiIChjb250ZXh0bWVudSk9XCJ2aXN1YWxpc2VyQ29udGV4dE1lbnVzKCRldmVudClcIj48L3N2Zz5cbjwvZGl2PiJdfQ==