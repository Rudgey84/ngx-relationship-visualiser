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
    onResize(event) {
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
        const updatedData = await this.dexieService.getGraphData(this.savedGraphData.dataId);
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
        const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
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
            const sourceNode = this.selectedNodesArray[0];
            const targetNode = this.selectedNodesArray[1];
            // Retrieve the saved graph data from Dexie
            const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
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
                const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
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
                const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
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
                console.log(result.value);
                // Update the label property with the result
                this.selectedLinkArray[0].label = result;
                // Retrieve the saved graph data from Dexie
                const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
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
            this.modalsComponent.openModal(this.modalsComponent.editLinksModal);
            this.editLinksData = event.data;
        }
    }
    async handleEditNodesEvent(event) {
        if (event) {
            this.modalsComponent.openModal(this.modalsComponent.editNodeModal);
            const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
            this.editNodeData = data.nodes.find(node => node.id === this.selectedNodeId);
        }
    }
    async resetGraph() {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
        this.disableButtons(true);
        this.visualiserGraphService.resetGraph(data, this.graphElement.nativeElement, this.zoom, this.zoomToFit);
    }
    async applyLayout() {
        if (!this.savedGraphData) {
            console.error('savedGraphData is not set');
            return;
        }
        const data = await this.dexieService.getGraphData(this.savedGraphData.dataId);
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
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "14.0.0", version: "17.3.12", type: VisualiserGraphComponent, selector: "visualiser-graph", inputs: { readOnly: "readOnly", zoom: "zoom", controls: "controls", zoomToFit: "zoomToFit", data: "data" }, outputs: { saveGraphDataEvent: "saveGraphDataEvent" }, viewQueries: [{ propertyName: "graphElement", first: true, predicate: ["svgId"], descendants: true }, { propertyName: "contextMenu", first: true, predicate: ContextMenusComponent, descendants: true }, { propertyName: "modalsComponent", first: true, predicate: ModalsComponent, descendants: true }], ngImport: i0, template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize($event)\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    <div *ngIf=\"controls\">\n      <div class=\"d-flex justify-content-end\">\n        <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n          <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Move toolbar\">\n            <i class=\"bi bi-grip-vertical\"></i>\n          </button>\n\n          <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Dagre layout\" (click)=\"applyLayout()\">\n            <i class=\"bi bi-diagram-3\"></i>\n          </button>\n          <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Save data\" (click)=\"onConfirmSave()\">\n            <i class=\"bi bi-save\"></i>\n          </button>\n          <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Reset data\" (click)=\"resetGraph()\">\n            <i class=\"bi bi-skip-backward\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom in\" id=\"zoom_in\">\n            <i class=\"bi bi-zoom-in\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom out\" id=\"zoom_out\">\n            <i class=\"bi bi-zoom-out\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n            <i class=\"bi bi-arrow-counterclockwise\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom to fit\" id=\"zoom_to_fit\">\n            <i class=\"bi bi-arrows-fullscreen\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Select all\" id=\"select_all\">\n            <i class=\"bi bi-grid-fill\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Invert selection\" id=\"toggle_selection\">\n            <i class=\"bi bi-ui-checks-grid\"></i>\n          </button>\n          <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Toggle search\" id=\"toggle_search\"\n            [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n            (click)=\"toggleSearch()\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n      </div>\n      <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n        <div class=\"input-group-prepend\">\n          <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Previous\" disabled>\n            <i class=\"bi bi-arrow-left-square\"></i>\n          </button>\n          <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Next\" disabled>\n            <i class=\"bi bi-arrow-right-square\"></i>\n          </button>\n        </div>\n        <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n          aria-describedby=\"search\" />\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Search\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Clear\" disabled>\n            clear\n          </button>\n        </div>\n      </div>\n    </div>\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  <div *ngIf=\"zoom\" class=\"zoomIndicator\">\n    <span id=\"zoom_level\"></span>\n  </div>\n\n  <app-context-menus\n  (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n  (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n  (createLinkContextMenuEvent)=\"openModal('createLinkModal')\"\n  (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n  (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n  [editNodeData]=\"editNodeData\"\n  [editLinksData]=\"editLinksData\"\n  (createEditLinkEvent)=\"onCreateEditLink($event)\"\n  (createEditNodeEvent)=\"onCreateEditNode($event)\"\n  (deleteLinkEvent)=\"onDeleteLink($event)\"\n  (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"], dependencies: [{ kind: "directive", type: i5.NgClass, selector: "[ngClass]", inputs: ["class", "ngClass"] }, { kind: "directive", type: i5.NgIf, selector: "[ngIf]", inputs: ["ngIf", "ngIfThen", "ngIfElse"] }, { kind: "component", type: i6.ContextMenusComponent, selector: "app-context-menus", outputs: ["editNodeContextMenuEvent", "findCreateNodesContextMenuEvent", "createLinkContextMenuEvent", "editLinkLabelContextMenuEvent", "editLinksContextMenuEvent"] }, { kind: "component", type: i7.ModalsComponent, selector: "app-modals", inputs: ["editNodeData", "editLinksData"], outputs: ["closeModalEvent", "createEditLinkEvent", "createEditNodeEvent", "deleteLinkEvent", "deleteNodeEvent"] }] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: VisualiserGraphComponent, decorators: [{
            type: Component,
            args: [{ selector: 'visualiser-graph', template: "<div class=\"page\" id=\"pageId\" (window:resize)=\"onResize($event)\">\n  <div id=\"draggable\" class=\"buttonBar\" [style.right]=\"buttonBarRightPosition\">\n    <div *ngIf=\"controls\">\n      <div class=\"d-flex justify-content-end\">\n        <div class=\"btn-group\" role=\"group\" aria-label=\"Controls\">\n          <button type=\"button\" id=\"draggableHandle\" class=\"btn btn-light\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Move toolbar\">\n            <i class=\"bi bi-grip-vertical\"></i>\n          </button>\n\n          <button type=\"button\" id=\"dagre_layout\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Dagre layout\" (click)=\"applyLayout()\">\n            <i class=\"bi bi-diagram-3\"></i>\n          </button>\n          <button type=\"button\" id=\"save_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Save data\" (click)=\"onConfirmSave()\">\n            <i class=\"bi bi-save\"></i>\n          </button>\n          <button type=\"button\" id=\"reset_graph\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Reset data\" (click)=\"resetGraph()\">\n            <i class=\"bi bi-skip-backward\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom in\" id=\"zoom_in\">\n            <i class=\"bi bi-zoom-in\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom out\" id=\"zoom_out\">\n            <i class=\"bi bi-zoom-out\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom reset\" id=\"zoom_reset\" disabled=\"true\">\n            <i class=\"bi bi-arrow-counterclockwise\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Zoom to fit\" id=\"zoom_to_fit\">\n            <i class=\"bi bi-arrows-fullscreen\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Select all\" id=\"select_all\">\n            <i class=\"bi bi-grid-fill\"></i>\n          </button>\n          <button type=\"button\" *ngIf=\"zoom\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Invert selection\" id=\"toggle_selection\">\n            <i class=\"bi bi-ui-checks-grid\"></i>\n          </button>\n          <button type=\"button\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Toggle search\" id=\"toggle_search\"\n            [ngClass]=\"{'searchButtonActive': showSearch, 'searchButtonInactive': !showSearch}\"\n            (click)=\"toggleSearch()\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n      </div>\n      <div class=\"search float-right input-group mt-3 pr-0\" [hidden]=\"!showSearch\">\n        <div class=\"input-group-prepend\">\n          <button type=\"button\" id=\"prevButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Previous\" disabled>\n            <i class=\"bi bi-arrow-left-square\"></i>\n          </button>\n          <button type=\"button\" id=\"nextButton\" class=\"btn btn-secondary\" data-toggle=\"tooltip\" data-placement=\"top\"\n            title=\"Next\" disabled>\n            <i class=\"bi bi-arrow-right-square\"></i>\n          </button>\n        </div>\n        <input type=\"text\" id=\"searchInput\" class=\"form-control\" placeholder=\"Search\" aria-label=\"Search\"\n          aria-describedby=\"search\" />\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"searchButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Search\">\n            <i class=\"bi bi-search\"></i>\n          </button>\n        </div>\n        <div class=\"input-group-append\">\n          <button class=\"btn btn-outline-secondary\" type=\"button\" id=\"clearButton\" data-toggle=\"tooltip\"\n            data-placement=\"top\" title=\"Clear\" disabled>\n            clear\n          </button>\n        </div>\n      </div>\n    </div>\n    <div [hidden]=\"!showSearch\" id=\"noMatchesText\" class=\"noMatchesText float-right\">No matches found</div>\n  </div>\n  <!-- Zoom indicator-->\n  <div *ngIf=\"zoom\" class=\"zoomIndicator\">\n    <span id=\"zoom_level\"></span>\n  </div>\n\n  <app-context-menus\n  (editNodeContextMenuEvent)=\"handleEditNodesEvent($event)\"\n  (findCreateNodesContextMenuEvent)=\"findCreateNodesEvent($event)\"\n  (createLinkContextMenuEvent)=\"openModal('createLinkModal')\"\n  (editLinkLabelContextMenuEvent)=\"onEditLinkLabel()\"\n  (editLinksContextMenuEvent)=\"handleEditLinksEvent($event)\">\n  </app-context-menus>\n\n  <app-modals\n  [editNodeData]=\"editNodeData\"\n  [editLinksData]=\"editLinksData\"\n  (createEditLinkEvent)=\"onCreateEditLink($event)\"\n  (createEditNodeEvent)=\"onCreateEditNode($event)\"\n  (deleteLinkEvent)=\"onDeleteLink($event)\"\n  (deleteNodeEvent)=\"onDeleteNode()\">\n  </app-modals>\n\n  <svg #svgId [attr.width]=\"width\" height=\"780\" (contextmenu)=\"visualiserContextMenus($event)\"></svg>\n</div>", styles: ["@import\"https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css\";@import\"https://cdnjs.cloudflare.com/ajax/libs/bootstrap/4.6.2/css/bootstrap.min.css\";@import\"https://cdn.jsdelivr.net/npm/bootstrap-icons@1.3.0/font/bootstrap-icons.css\";#zoom_level{position:relative;background-color:#000c;color:#fff;padding:5px;border-radius:5px;opacity:0;transition:opacity 1s ease-in-out}.buttonBar{position:absolute;padding:10px}.zoomIndicator{position:absolute;left:0;padding:10px}.noMatchesText{opacity:0;transition:opacity .5s;color:red}.noMatchesText.show{opacity:1}@keyframes floatInFromTop{0%{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}.input-group{animation-name:floatInFromTop;animation-duration:.3s;animation-fill-mode:forwards;position:relative;width:407px}.searchButtonActive{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonActive:focus,.searchButtonActive:active{outline:none;-webkit-box-shadow:inset 0px 0px 5px #323232;-moz-box-shadow:inset 0px 0px 5px #323232;box-shadow:inset 0 0 5px #323232}.searchButtonInactive{opacity:1;outline:none;box-shadow:none;background-color:#6c757d!important;border-color:#6c757d!important}#draggableHandle{cursor:move}@media (max-width: 768px){.buttonBar{flex-direction:column;align-items:flex-start}.btn-group{flex-direction:column}.btn-group .btn{width:100%;margin-bottom:5px}}\n"] }]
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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItcHJlbWl1bS1saWIvbGliL3Zpc3VhbGlzZXIvdmlzdWFsaXNlci1ncmFwaC92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3Byb2plY3RzL25neC1yZWxhdGlvbnNoaXAtdmlzdWFsaXNlci1wcmVtaXVtLWxpYi9saWIvdmlzdWFsaXNlci92aXN1YWxpc2VyLWdyYXBoL3Zpc3VhbGlzZXItZ3JhcGguY29tcG9uZW50Lmh0bWwiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUNMLFNBQVMsRUFDVCxTQUFTLEVBRVQsS0FBSyxFQUNMLE1BQU0sRUFDTixZQUFZLEVBSWIsTUFBTSxlQUFlLENBQUM7QUFJdkIsT0FBTyxFQUFFLHFCQUFxQixFQUFFLE1BQU0sMENBQTBDLENBQUM7QUFFakYsT0FBTyxFQUFFLGVBQWUsRUFBRSxNQUFNLDRCQUE0QixDQUFDO0FBRTdELE9BQU8sSUFBSSxNQUFNLGFBQWEsQ0FBQTs7Ozs7Ozs7O0FBTzlCLE1BQU0sT0FBTyx3QkFBd0I7SUFxQnhCO0lBQ0E7SUFDQTtJQUNEO0lBdkJVLFlBQVksQ0FBYTtJQUNKLFdBQVcsQ0FBd0I7SUFDbEUsa0JBQWtCLEdBQUcsSUFBSSxZQUFZLEVBQU8sQ0FBQztJQUNoRCxrQkFBa0IsQ0FBQztJQUNuQixjQUFjLENBQUM7SUFDZixpQkFBaUIsQ0FBQztJQUNsQixhQUFhLENBQUM7SUFDZCxLQUFLLENBQUM7SUFDTixVQUFVLEdBQVksS0FBSyxDQUFDO0lBQzVCLGNBQWMsQ0FBTztJQUNyQixnQkFBZ0IsR0FBWSxLQUFLLENBQUM7SUFDbEMsc0JBQXNCLENBQVM7SUFDL0IsYUFBYSxHQUFRLElBQUksQ0FBQztJQUMxQixZQUFZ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QUN0QixrQkFBa0I7c0JBQTNCLE1BQU07Z0JBWUUsUUFBUTtzQkFBaEIsS0FBSztnQkFDRyxJQUFJO3NCQUFaLEtBQUs7Z0JBQ0csUUFBUTtzQkFBaEIsS0FBSztnQkFDRyxTQUFTO3NCQUFqQixLQUFLO2dCQUM2QixlQUFlO3NCQUFqRCxTQUFTO3VCQUFDLGVBQWU7Z0JBU3RCLElBQUk7c0JBRFAsS0FBSyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7XG4gIENvbXBvbmVudCxcbiAgVmlld0NoaWxkLFxuICBFbGVtZW50UmVmLFxuICBJbnB1dCxcbiAgT3V0cHV0LFxuICBFdmVudEVtaXR0ZXIsXG4gIE9uSW5pdCxcbiAgQWZ0ZXJWaWV3SW5pdCxcbiAgVGVtcGxhdGVSZWZcbn0gZnJvbSAnQGFuZ3VsYXIvY29yZSc7XG5pbXBvcnQgeyBWaXN1YWxpc2VyR3JhcGhTZXJ2aWNlIH0gZnJvbSAnLi4vc2VydmljZXMvdmlzdWFsaXNlci1ncmFwaC5zZXJ2aWNlJztcbmltcG9ydCB7IERhZ3JlTm9kZXNPbmx5TGF5b3V0IH0gZnJvbSAnLi4vc2VydmljZXMvZGFncmUtbGF5b3V0LnNlcnZpY2UnO1xuaW1wb3J0IHsgQ29udGV4dE1lbnVTZXJ2aWNlIH0gZnJvbSAnQGtyZWFzaC9uZ3gtY29udGV4dG1lbnUnO1xuaW1wb3J0IHsgQ29udGV4dE1lbnVzQ29tcG9uZW50IH0gZnJvbSAnLi4vY29udGV4dC1tZW51cy9jb250ZXh0LW1lbnVzLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBEYXRhLCBMaW5rLCBSZWxhdGlvbnNoaXAgfSBmcm9tICcuLi8uLi9tb2RlbHMvZGF0YS5pbnRlcmZhY2UnO1xuaW1wb3J0IHsgTW9kYWxzQ29tcG9uZW50IH0gZnJvbSAnLi4vbW9kYWxzL21vZGFscy5jb21wb25lbnQnO1xuaW1wb3J0IHsgRGV4aWVTZXJ2aWNlIH0gZnJvbSAnLi4vLi4vZGIvZ3JhcGhEYXRhYmFzZSc7XG5pbXBvcnQgU3dhbCBmcm9tICdzd2VldGFsZXJ0MidcblxuQENvbXBvbmVudCh7XG4gIHNlbGVjdG9yOiAndmlzdWFsaXNlci1ncmFwaCcsXG4gIHRlbXBsYXRlVXJsOiBcIi4vdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuaHRtbFwiLFxuICBzdHlsZVVybHM6IFtcIi4vdmlzdWFsaXNlci1ncmFwaC5jb21wb25lbnQuc2Nzc1wiXSxcbn0pXG5leHBvcnQgY2xhc3MgVmlzdWFsaXNlckdyYXBoQ29tcG9uZW50IGltcGxlbWVudHMgT25Jbml0LCBBZnRlclZpZXdJbml0IHtcbiAgQFZpZXdDaGlsZCgnc3ZnSWQnKSBncmFwaEVsZW1lbnQ6IEVsZW1lbnRSZWY7XG4gIEBWaWV3Q2hpbGQoQ29udGV4dE1lbnVzQ29tcG9uZW50KSBwdWJsaWMgY29udGV4dE1lbnU6IENvbnRleHRNZW51c0NvbXBvbmVudDtcbiAgQE91dHB1dCgpIHNhdmVHcmFwaERhdGFFdmVudCA9IG5ldyBFdmVudEVtaXR0ZXI8YW55PigpO1xuICBwdWJsaWMgc2VsZWN0ZWROb2Rlc0FycmF5O1xuICBwdWJsaWMgc2VsZWN0ZWROb2RlSWQ7XG4gIHB1YmxpYyBzZWxlY3RlZExpbmtBcnJheTtcbiAgcHVibGljIHNhdmVHcmFwaERhdGE7XG4gIHB1YmxpYyB3aWR0aDtcbiAgcHVibGljIHNob3dTZWFyY2g6IGJvb2xlYW4gPSBmYWxzZTtcbiAgcHVibGljIHNhdmVkR3JhcGhEYXRhOiBEYXRhO1xuICBwdWJsaWMgc2hvd0NvbmZpcm1hdGlvbjogYm9vbGVhbiA9IGZhbHNlO1xuICBwdWJsaWMgYnV0dG9uQmFyUmlnaHRQb3NpdGlvbjogc3RyaW5nO1xuICBwdWJsaWMgZWRpdExpbmtzRGF0YTogYW55ID0gbnVsbDtcbiAgcHVibGljIGVkaXROb2RlRGF0YTogYW55ID0gbnVsbDtcbiAgQElucHV0KCkgcmVhZE9ubHk6IGJvb2xlYW4gPSBmYWxzZTtcbiAgQElucHV0KCkgem9vbTogYm9vbGVhbiA9IHRydWU7XG4gIEBJbnB1dCgpIGNvbnRyb2xzOiBib29sZWFuID0gdHJ1ZTtcbiAgQElucHV0KCkgem9vbVRvRml0OiBib29sZWFuID0gZmFsc2U7XG4gIEBWaWV3Q2hpbGQoTW9kYWxzQ29tcG9uZW50KSBwdWJsaWMgbW9kYWxzQ29tcG9uZW50OiBNb2RhbHNDb21wb25lbnQ7XG4gIGNvbnN0cnVjdG9yKFxuICAgIHJlYWRvbmx5IHZpc3VhbGlzZXJHcmFwaFNlcnZpY2U6IFZpc3VhbGlzZXJHcmFwaFNlcnZpY2UsXG4gICAgcmVhZG9ubHkgY29udGV4dE1lbnVTZXJ2aWNlOiBDb250ZXh0TWVudVNlcnZpY2UsXG4gICAgcmVhZG9ubHkgZGFncmVOb2Rlc09ubHlMYXlvdXQ6IERhZ3JlTm9kZXNPbmx5TGF5b3V0LFxuICAgIHByaXZhdGUgZGV4aWVTZXJ2aWNlOiBEZXhpZVNlcnZpY2VcbiAgKSB7IH1cblxuICBASW5wdXQoKVxuICBzZXQgZGF0YShkYXRhOiBEYXRhKSB7XG4gICAgaWYgKCFkYXRhIHx8ICFkYXRhLmRhdGFJZCkge1xuICAgICAgY29uc29sZS5lcnJvcignSW52YWxpZCBkYXRhIGlucHV0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5zYXZlZEdyYXBoRGF0YSA9IGRhdGE7XG5cbiAgICAvLyBUaW1lb3V0OiBUaGUgaW5wdXQgYXJyaXZlcyBiZWZvcmUgdGhlIHN2ZyBpcyByZW5kZXJlZCwgdGhlcmVmb3JlIHRoZSBuYXRpdmVFbGVtZW50IGRvZXMgbm90IGV4aXN0XG4gICAgc2V0VGltZW91dChhc3luYyAoKSA9PiB7XG4gICAgICB0aGlzLmRhZ3JlTm9kZXNPbmx5TGF5b3V0LnJlbmRlckxheW91dChkYXRhKTtcbiAgICAgIC8vIFRha2UgYSBjb3B5IG9mIGlucHV0IGZvciByZXNldFxuICAgICAgYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2Uuc2F2ZUdyYXBoRGF0YShkYXRhKTtcblxuICAgICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnVwZGF0ZShcbiAgICAgICAgZGF0YSxcbiAgICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgICAgdGhpcy56b29tLFxuICAgICAgICB0aGlzLnpvb21Ub0ZpdFxuICAgICAgKTtcbiAgICB9LCA1MDApO1xuICB9XG5cbiAgcHVibGljIG5nT25Jbml0KCkge1xuICAgIHRoaXMuYnV0dG9uQmFyUmlnaHRQb3NpdGlvbiA9ICcwJztcbiAgICB0aGlzLnVwZGF0ZVdpZHRoKCk7XG5cbiAgICAvLyBJbml0aWFsaXplIHdpdGggZGVmYXVsdCBlbXB0eSBkYXRhIGlmIG5vIGRhdGEgaXMgcHJvdmlkZWRcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUud2FybignTm8gZGF0YSBwcm92aWRlZCwgdXNpbmcgZW1wdHkgZGF0YSBzZXQnKTtcbiAgICAgIHRoaXMuZGF0YSA9IHtcbiAgICAgICAgZGF0YUlkOiAnMScsXG4gICAgICAgIG5vZGVzOiBbXSxcbiAgICAgICAgbGlua3M6IFtdLFxuICAgICAgfTtcbiAgICB9XG5cbiAgICAvLyBTdWJzY3JpYmUgdG8gdGhlIGxpbmsgc2VsZWN0aW9ucyBpbiBkM1xuICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5zZWxlY3RlZE5vZGVzQXJyYXkuc3Vic2NyaWJlKFxuICAgICAgKHNlbGVjdGVkTm9kZXNBcnJheSkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZXNBcnJheSA9IHNlbGVjdGVkTm9kZXNBcnJheTtcbiAgICAgIH1cbiAgICApO1xuXG4gICAgLy8gU3Vic2NyaWJlIHRvIHRoZSBkb3VibGUtY2xpY2sgbm9kZSBwYXlsb2FkXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLmRibENsaWNrTm9kZVBheWxvYWQuc3Vic2NyaWJlKFxuICAgICAgKGRibENsaWNrTm9kZVBheWxvYWQpID0+IHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVJZCA9IGRibENsaWNrTm9kZVBheWxvYWRbMF0uaWQ7XG4gICAgICAgIGlmKCF0aGlzLnJlYWRPbmx5KSB7XG4gICAgICAgIHRoaXMuaGFuZGxlRWRpdE5vZGVzRXZlbnQodHJ1ZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICApO1xuXG4gICAgLy8gU3Vic2NyaWJlIHRvIHRoZSBkb3VibGUtY2xpY2sgTGluayBwYXlsb2FkXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLmRibENsaWNrTGlua1BheWxvYWQuc3Vic2NyaWJlKFxuICAgICAgKGRibENsaWNrTGlua1BheWxvYWQpID0+IHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZExpbmtBcnJheSA9IGRibENsaWNrTGlua1BheWxvYWQ7XG4gICAgICAgIGlmKCF0aGlzLnJlYWRPbmx5KSB7XG4gICAgICAgIHRoaXMub25FZGl0TGlua0xhYmVsKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICApO1xuXG4gICAgdGhpcy52aXN1YWxpc2VyR3JhcGhTZXJ2aWNlLnNlbGVjdGVkTGlua0FycmF5LnN1YnNjcmliZShcbiAgICAgIChzZWxlY3RlZExpbmtBcnJheSkgPT4ge1xuICAgICAgICB0aGlzLnNlbGVjdGVkTGlua0FycmF5ID0gc2VsZWN0ZWRMaW5rQXJyYXk7XG4gICAgICB9XG4gICAgKTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVTZWFyY2goKSB7XG4gICAgdGhpcy5zaG93U2VhcmNoID0gIXRoaXMuc2hvd1NlYXJjaDtcblxuICAgIGlmICh0aGlzLnNob3dTZWFyY2gpIHtcbiAgICAgIHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgICBjb25zdCBmaWVsZCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNzZWFyY2hJbnB1dCcpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gICAgICAgIGlmIChmaWVsZCkge1xuICAgICAgICAgIGZpZWxkLmZvY3VzKCk7XG4gICAgICAgICAgZmllbGQuc2V0U2VsZWN0aW9uUmFuZ2UoMCwgMCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY29uc29sZS5lcnJvcignU2VhcmNoIGlucHV0IG5vdCBmb3VuZC4nKTtcbiAgICAgICAgfVxuICAgICAgfSwgMCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIG9uUmVzaXplKGV2ZW50KTogdm9pZCB7XG4gICAgdGhpcy51cGRhdGVXaWR0aCgpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZVdpZHRoKCk6IHZvaWQge1xuICAgIHRoaXMud2lkdGggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGFnZUlkJykub2Zmc2V0V2lkdGg7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgdmlzdWFsaXNlckNvbnRleHRNZW51cyhldmVudCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLnJlYWRPbmx5KSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgbGV0IGNvbnRleHRNZW51O1xuICAgIGxldCBpdGVtO1xuICAgIGNvbnN0IHRhcmdldEVsID0gZXZlbnQudGFyZ2V0O1xuICAgIGNvbnN0IGxvY2FsTmFtZSA9IHRhcmdldEVsLmxvY2FsTmFtZTtcbiAgICBjb25zdCBwYXJlbnROb2RlSWQgPSB0YXJnZXRFbC5wYXJlbnROb2RlLmlkO1xuICAgIGNvbnN0IGRhdGEgPSB0YXJnZXRFbC5wYXJlbnROb2RlLl9fZGF0YV9fO1xuICAgIHRoaXMuc2VsZWN0ZWROb2RlSWQgPSB0YXJnZXRFbC5pZCB8fCAoZGF0YSAmJiBkYXRhLmlkKTtcblxuICAgIGlmICh0aGlzLnNlbGVjdGVkTm9kZXNBcnJheT8ubGVuZ3RoID09PSAyKSB7XG4gICAgICBjb250ZXh0TWVudSA9IHRoaXMuY29udGV4dE1lbnUuY3JlYXRlRWRpdExpbmtDb250ZXh0TWVudTtcbiAgICAgIGl0ZW0gPSB7XG4gICAgICAgIGdyYXBoRGF0YTogdGhpcy5zYXZlZEdyYXBoRGF0YSxcbiAgICAgICAgc2VsZWN0ZWROb2RlczogdGhpcy5zZWxlY3RlZE5vZGVzQXJyYXlcbiAgICAgIH07XG4gICAgfSBlbHNlIHtcbiAgICAgIGlmIChsb2NhbE5hbWUgPT09ICd0ZXh0JyB8fCBsb2NhbE5hbWUgPT09ICdpbWFnZScgfHwgcGFyZW50Tm9kZUlkID09PSAnbm9kZVRleHQnKSB7XG4gICAgICAgIGNvbnRleHRNZW51ID0gdGhpcy5jb250ZXh0TWVudS5lZGl0Tm9kZUNvbnRleHRNZW51O1xuICAgICAgICBpdGVtID0gdGhpcy5zZWxlY3RlZE5vZGVJZDtcbiAgICAgIH0gZWxzZSBpZiAobG9jYWxOYW1lID09PSAndGV4dFBhdGgnKSB7XG4gICAgICAgIGNvbnRleHRNZW51ID0gdGhpcy5jb250ZXh0TWVudS5lZGl0TGlua0xhYmVsQ29udGV4dE1lbnU7XG4gICAgICAgIGl0ZW0gPSB0aGlzLnNlbGVjdGVkTGlua0FycmF5O1xuICAgICAgfSBlbHNlIGlmIChsb2NhbE5hbWUgPT09ICdzdmcnKSB7XG4gICAgICAgIGNvbnRleHRNZW51ID0gdGhpcy5jb250ZXh0TWVudS5maW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudTtcbiAgICAgICAgaXRlbSA9ICdpdGVtJztcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmNvbnRleHRNZW51U2VydmljZS5zaG93Lm5leHQoe1xuICAgICAgY29udGV4dE1lbnUsXG4gICAgICBldmVudCxcbiAgICAgIGl0ZW0sXG4gICAgfSk7XG5cbiAgICBldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuXG4gICAgLy8gVXBkYXRlIGNvbnRleHQgbWVudSBpdGVtcyBiYXNlZCBvbiBkYXRhIGZyb20gRGV4aWVcbiAgICBjb25zdCB1cGRhdGVkRGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLnNhdmVkR3JhcGhEYXRhLmRhdGFJZCk7XG4gICAgaWYgKHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Py5sZW5ndGggPT09IDIpIHtcbiAgICAgIGl0ZW0uZ3JhcGhEYXRhID0gdXBkYXRlZERhdGE7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGZpbmRDcmVhdGVOb2Rlc0V2ZW50KGFjdGlvbjogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKGFjdGlvbiA9PT0gJ2ZpbmROb2RlcycpIHtcbiAgICAgIHRoaXMudG9nZ2xlU2VhcmNoKCk7XG4gICAgfSBlbHNlIGlmIChhY3Rpb24gPT09ICdjcmVhdGVOb2RlJykge1xuICAgICAgdGhpcy5vcGVuY3JlYXRlTm9kZU1vZGFsKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBvcGVuY3JlYXRlTm9kZU1vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5jcmVhdGVOb2RlTW9kYWwpO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ29uZmlybVNhdmUoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIlNhdmUgR3JhcGhcIixcbiAgICAgIHRleHQ6IFwiWW91IHdvbid0IGJlIGFibGUgdG8gcmV2ZXJ0IHRoaXMhXCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IFwiU2F2ZVwiXG4gICAgfSkudGhlbigocmVzdWx0KSA9PiB7XG4gICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG4gICAgICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5zYXZlR3JhcGhEYXRhLnN1YnNjcmliZSgoc2F2ZUdyYXBoRGF0YSkgPT4ge1xuICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YSA9IHNhdmVHcmFwaERhdGE7XG4gICAgICAgIH0pO1xuXG4gICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQodGhpcy5zYXZlR3JhcGhEYXRhKTtcblxuICAgICAgICB0aGlzLmRpc2FibGVCdXR0b25zKHRydWUpO1xuICAgICAgICB0aGlzLmRhdGEgPSB0aGlzLnNhdmVHcmFwaERhdGE7XG5cbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogXCJHcmFwaCBzYXZlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIllvdXIgZ3JhcGggaGFzIGJlZW4gc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25DcmVhdGVFZGl0Tm9kZShub2RlRGF0YTogeyBwYXlsb2FkLCBzb3VyY2U6IHN0cmluZyB9KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICBcbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuc2F2ZWRHcmFwaERhdGEuZGF0YUlkKTtcbiAgICBjb25zdCB7IHBheWxvYWQsIHNvdXJjZSB9ID0gbm9kZURhdGE7XG4gIFxuICAgIC8vIENoZWNrIGlmIHRoZSBub2RlIGFscmVhZHkgZXhpc3RzXG4gICAgY29uc3QgZXhpc3RpbmdOb2RlSW5kZXggPSBkYXRhLm5vZGVzLmZpbmRJbmRleChub2RlID0+IG5vZGUuaWQgPT09IHBheWxvYWQuaWQpO1xuICBcbiAgICBpZiAoZXhpc3RpbmdOb2RlSW5kZXggPT09IC0xKSB7XG4gICAgICAvLyBHZW5lcmF0ZSBhIHVuaXF1ZSBudW1lcmljIElEIGZvciB0aGUgbmV3IG5vZGVcbiAgICAgIGxldCBuZXdJZDtcbiAgICAgIGRvIHtcbiAgICAgICAgbmV3SWQgPSBjcnlwdG8uZ2V0UmFuZG9tVmFsdWVzKG5ldyBVaW50MzJBcnJheSgxKSlbMF07XG4gICAgICB9IHdoaWxlIChkYXRhLm5vZGVzLnNvbWUobm9kZSA9PiBub2RlLmlkID09PSBuZXdJZC50b1N0cmluZygpKSk7XG4gIFxuICAgICAgcGF5bG9hZC5pZCA9IG5ld0lkLnRvU3RyaW5nKCk7XG4gICAgfVxuICBcbiAgICBjb25zdCBpc0VkaXRpbmcgPSBzb3VyY2UgPT09ICdlZGl0Tm9kZU1vZGFsJztcbiAgXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIkVkaXRpbmcgbm9kZVwiIDogXCJDcmVhdGluZyBub2RlXCIsXG4gICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBpc0VkaXRpbmcgPyBcIlVwZGF0ZSBub2RlXCIgOiBcIkNyZWF0ZSBub2RlXCJcbiAgICB9KS50aGVuKChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgaWYgKGV4aXN0aW5nTm9kZUluZGV4ICE9PSAtMSkge1xuICAgICAgICAgIC8vIFVwZGF0ZSB0aGUgZXhpc3Rpbmcgbm9kZVxuICAgICAgICAgIGRhdGEubm9kZXNbZXhpc3RpbmdOb2RlSW5kZXhdID0gcGF5bG9hZDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBBZGQgdGhlIG5ldyBub2RlXG4gICAgICAgICAgZGF0YS5ub2Rlcy5wdXNoKHBheWxvYWQpO1xuICAgICAgICB9XG4gIFxuICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGFFdmVudC5lbWl0KGRhdGEpO1xuICBcbiAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJOb2RlIGVkaXRlZCFcIiA6IFwiTm9kZSBjcmVhdGVkIVwiLFxuICAgICAgICAgIHRleHQ6IGBZb3VyIG5vZGUgaGFzIGJlZW4gJHtpc0VkaXRpbmcgPyBcImVkaXRlZFwiIDogXCJjcmVhdGVkXCJ9IGFuZCBncmFwaCBzYXZlZC5gLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIG9uQ3JlYXRlRWRpdExpbmsobGlua0RhdGE6IHsgcGF5bG9hZCwgc291cmNlOiBzdHJpbmcgfSk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB7IHBheWxvYWQsIHNvdXJjZSB9ID0gbGlua0RhdGE7XG4gICAgLy8gRW5zdXJlIHRoYXQgZXhhY3RseSB0d28gbm9kZXMgYXJlIHNlbGVjdGVkXG4gICAgaWYgKHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5Lmxlbmd0aCA9PT0gMikge1xuICAgICAgY29uc3Qgc291cmNlTm9kZSA9IHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5WzBdO1xuICAgICAgY29uc3QgdGFyZ2V0Tm9kZSA9IHRoaXMuc2VsZWN0ZWROb2Rlc0FycmF5WzFdO1xuXG4gICAgICAvLyBSZXRyaWV2ZSB0aGUgc2F2ZWQgZ3JhcGggZGF0YSBmcm9tIERleGllXG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuc2F2ZWRHcmFwaERhdGEuZGF0YUlkKTtcblxuICAgICAgLy8gRmluZCB0aGUgbmV4dCBhdmFpbGFibGUgbGFiZWxJbmRleFxuICAgICAgY29uc3QgYWxsSW5kZXhlcyA9IGRhdGEubGlua3MucmVkdWNlKChhY2MsIGxpbmspID0+IHtcbiAgICAgICAgcmV0dXJuIGFjYy5jb25jYXQobGluay5yZWxhdGlvbnNoaXBzLm1hcChyZWwgPT4gcmVsLmxhYmVsSW5kZXgpKTtcbiAgICAgIH0sIFtdKTtcbiAgICAgIGxldCBuZXh0SW5kZXggPSBNYXRoLm1heCguLi5hbGxJbmRleGVzLCAwKSArIDE7XG5cbiAgICAgIC8vIE1hcCBvdmVyIHRoZSBsYWJlbHMgYW5kIGxpbmtJY29uIHZhbHVlcywgYXNzdW1pbmcgZWFjaCBsYWJlbCBoYXMgYSBjb3JyZXNwb25kaW5nIGxpbmtJY29uXG4gICAgICBjb25zdCByZWxhdGlvbnNoaXBzOiBSZWxhdGlvbnNoaXBbXSA9IHBheWxvYWQubGFiZWwubWFwKChpdGVtKSA9PiAoe1xuICAgICAgICBsYWJlbEluZGV4OiBpdGVtLmxhYmVsSW5kZXggIT09IHVuZGVmaW5lZCA/IGl0ZW0ubGFiZWxJbmRleCA6IG5leHRJbmRleCsrLFxuICAgICAgICBsYWJlbDogaXRlbS5sYWJlbCxcbiAgICAgICAgc291cmNlOiBzb3VyY2VOb2RlLmlkLFxuICAgICAgICB0YXJnZXQ6IHRhcmdldE5vZGUuaWQsXG4gICAgICAgIGxpbmtJY29uOiBpdGVtLmxpbmtJY29uXG4gICAgICB9KSk7XG5cbiAgICAgIGNvbnN0IG5ld0xpbms6IExpbmsgPSB7XG4gICAgICAgIHNvdXJjZTogc291cmNlTm9kZS5pZCxcbiAgICAgICAgdGFyZ2V0OiB0YXJnZXROb2RlLmlkLFxuICAgICAgICBsaW5lU3R5bGU6IHBheWxvYWQubGluZVN0eWxlLFxuICAgICAgICBzb3VyY2VBcnJvdzogcGF5bG9hZC5zb3VyY2VBcnJvdyxcbiAgICAgICAgdGFyZ2V0QXJyb3c6IHBheWxvYWQudGFyZ2V0QXJyb3csXG4gICAgICAgIGxpbmtJZDogYCR7c291cmNlTm9kZS5pZH1fJHt0YXJnZXROb2RlLmlkfWAsXG4gICAgICAgIHJlbGF0aW9uc2hpcHMsXG4gICAgICB9O1xuICAgICAgY29uc3QgaXNFZGl0aW5nID0gc291cmNlID09PSAnZWRpdExpbmtNb2RhbCc7XG4gICAgICBTd2FsLmZpcmUoe1xuICAgICAgICB0aXRsZTogaXNFZGl0aW5nID8gXCJFZGl0aW5nIGxpbmtcIiA6IFwiQ3JlYXRpbmcgbGlua1wiLFxuICAgICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgICAgc2hvd0NhbmNlbEJ1dHRvbjogdHJ1ZSxcbiAgICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgICBjb25maXJtQnV0dG9uVGV4dDogaXNFZGl0aW5nID8gXCJVcGRhdGUgbGlua1wiIDogXCJDcmVhdGUgbGlua1wiLFxuICAgICAgfSkudGhlbigocmVzdWx0KSA9PiB7XG4gICAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgICBjb25zdCBleGlzdGluZ0xpbmtJbmRleCA9IGRhdGEubGlua3MuZmluZEluZGV4KGxpbmsgPT5cbiAgICAgICAgICAgIGxpbmsubGlua0lkID09PSBgJHtzb3VyY2VOb2RlLmlkfV8ke3RhcmdldE5vZGUuaWR9YCB8fCBsaW5rLmxpbmtJZCA9PT0gYCR7dGFyZ2V0Tm9kZS5pZH1fJHtzb3VyY2VOb2RlLmlkfWBcbiAgICAgICAgICApO1xuICAgICAgICAgIGlmIChleGlzdGluZ0xpbmtJbmRleCAhPT0gLTEpIHtcbiAgICAgICAgICAgIGRhdGEubGlua3NbZXhpc3RpbmdMaW5rSW5kZXhdID0gbmV3TGluaztcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgZGF0YS5saW5rcy5wdXNoKG5ld0xpbmspO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcbiAgXG4gICAgICAgICAgU3dhbC5maXJlKHtcbiAgICAgICAgICAgIHRpdGxlOiBpc0VkaXRpbmcgPyBcIkxpbmsgdXBkYXRlZFwiIDogXCJMaW5rIGNyZWF0ZWRcIixcbiAgICAgICAgICAgIHRleHQ6IGBZb3VyIGxpbmsgaGFzIGJlZW4gJHtpc0VkaXRpbmcgPyBcImVkaXRlZFwiIDogXCJjcmVhdGVkXCJ9IGFuZCBncmFwaCBzYXZlZC5gLFxuICAgICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1BsZWFzZSBzZWxlY3QgZXhhY3RseSB0d28gbm9kZXMgdG8gY3JlYXRlIGEgbGluay4nKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25EZWxldGVOb2RlKCkge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIFN3YWwuZmlyZSh7XG4gICAgICB0aXRsZTogXCJEZWxldGluZyBub2RlXCIsXG4gICAgICB0ZXh0OiBcIkRlbGV0aW5nIGEgbm9kZSB3aWxsIHNhdmUgZ3JhcGggZGF0YSwgYXJlIHlvdSBzdXJlPyBUaGlzIHdpbGwgYWxzbyBkZWxldGUgYWxsIGxpbmtzIGFzc29jaWF0ZWQgd2l0aCB0aGlzIG5vZGUuXCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IFwiRGVsZXRlIG5vZGVcIlxuICAgIH0pLnRoZW4oYXN5bmMocmVzdWx0KSA9PiB7XG4gICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG4gICAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5zYXZlZEdyYXBoRGF0YS5kYXRhSWQpO1xuXG4gICAgICAgIC8vIFJlbW92ZSB0aGUgbm9kZSB3aXRoIHRoZSBtYXRjaGluZyBpZFxuICAgICAgICBkYXRhLm5vZGVzID0gZGF0YS5ub2Rlcy5maWx0ZXIobm9kZSA9PiBub2RlLmlkICE9PSB0aGlzLnNlbGVjdGVkTm9kZUlkKTtcblxuICAgICAgICAvLyBSZW1vdmUgbGlua3Mgd2l0aCBtYXRjaGluZyBzb3VyY2Ugb3IgdGFyZ2V0XG4gICAgICAgIGRhdGEubGlua3MgPSBkYXRhLmxpbmtzLmZpbHRlcihsaW5rID0+IGxpbmsuc291cmNlICE9PSB0aGlzLnNlbGVjdGVkTm9kZUlkICYmIGxpbmsudGFyZ2V0ICE9PSB0aGlzLnNlbGVjdGVkTm9kZUlkKTtcblxuICAgICAgICB0aGlzLmRhdGEgPSBkYXRhO1xuICAgICAgICB0aGlzLnNhdmVHcmFwaERhdGFFdmVudC5lbWl0KGRhdGEpO1xuXG4gICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgdGl0bGU6IFwiTm9kZSBkZWxldGVkIVwiLFxuICAgICAgICAgIHRleHQ6IFwiVGhpcyBub2RlIGhhcyBiZWVuIGRlbGV0ZWQgYW5kIGdyYXBoIHNhdmVkLlwiLFxuICAgICAgICAgIGljb246IFwic3VjY2Vzc1wiXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICBcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyBvbkRlbGV0ZUxpbmsobGlua0lkKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgU3dhbC5maXJlKHtcbiAgICAgIHRpdGxlOiBcIkRlbGV0aW5nIGxpbmtcIixcbiAgICAgIHRleHQ6IFwiRGVsZXRpbmcgYSBsaW5rIHdpbGwgc2F2ZSBncmFwaCBkYXRhLCBhcmUgeW91IHN1cmU/XCIsXG4gICAgICBpY29uOiBcIndhcm5pbmdcIixcbiAgICAgIHNob3dDYW5jZWxCdXR0b246IHRydWUsXG4gICAgICBjb25maXJtQnV0dG9uQ29sb3I6IFwiIzMwODVkNlwiLFxuICAgICAgY2FuY2VsQnV0dG9uQ29sb3I6IFwiI2QzM1wiLFxuICAgICAgY29uZmlybUJ1dHRvblRleHQ6IFwiRGVsZXRlIGxpbmtcIlxuICAgIH0pLnRoZW4oYXN5bmMocmVzdWx0KSA9PiB7XG4gICAgICBpZiAocmVzdWx0LmlzQ29uZmlybWVkKSB7XG5cbiAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLnNhdmVkR3JhcGhEYXRhLmRhdGFJZCk7XG4gICAgICAgIGNvbnN0IGV4aXN0aW5nTGlua0luZGV4ID0gZGF0YS5saW5rcy5maW5kSW5kZXgobGluayA9PiBsaW5rLmxpbmtJZCA9PT0gbGlua0lkKTtcbiAgICAgICAgaWYgKGV4aXN0aW5nTGlua0luZGV4ICE9PSAtMSkge1xuICAgICAgICAgIGRhdGEubGlua3Muc3BsaWNlKGV4aXN0aW5nTGlua0luZGV4LCAxKTtcblxuICAgICAgICAgIHRoaXMuZGF0YSA9IGRhdGE7XG4gICAgICAgICAgdGhpcy5zYXZlR3JhcGhEYXRhRXZlbnQuZW1pdChkYXRhKTtcbiAgICAgICAgfVxuXG4gICAgICAgIFN3YWwuZmlyZSh7XG4gICAgICAgICAgdGl0bGU6IFwiTGluayBkZWxldGVkIVwiLFxuICAgICAgICAgIHRleHQ6IFwiVGhlIGxpbmsgaGFzIGJlZW4gZGVsZXRlZCBhbmQgZ3JhcGggc2F2ZWQuXCIsXG4gICAgICAgICAgaWNvbjogXCJzdWNjZXNzXCJcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgb25FZGl0TGlua0xhYmVsKCkge1xuICAgIGlmICghdGhpcy5zYXZlZEdyYXBoRGF0YSkge1xuICAgICAgY29uc29sZS5lcnJvcignc2F2ZWRHcmFwaERhdGEgaXMgbm90IHNldCcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBpbnB1dFZhbHVlID0gdGhpcy5zZWxlY3RlZExpbmtBcnJheVswXS5sYWJlbDtcbiAgICBTd2FsLmZpcmUoe1xuICAgICAgdGl0bGU6IFwiRWRpdGluZyBhIGxpbmsgbGFiZWwgd2lsbCBzYXZlIGdyYXBoIGRhdGEsIGFyZSB5b3Ugc3VyZT9cIixcbiAgICAgIGlucHV0OiBcInRleHRcIixcbiAgICAgIGlucHV0VmFsdWUsXG4gICAgICB0ZXh0OiBcIllvdSB3b24ndCBiZSBhYmxlIHRvIHJldmVydCB0aGlzIVwiLFxuICAgICAgaWNvbjogXCJ3YXJuaW5nXCIsXG4gICAgICBzaG93Q2FuY2VsQnV0dG9uOiB0cnVlLFxuICAgICAgY29uZmlybUJ1dHRvbkNvbG9yOiBcIiMzMDg1ZDZcIixcbiAgICAgIGNhbmNlbEJ1dHRvbkNvbG9yOiBcIiNkMzNcIixcbiAgICAgIGNvbmZpcm1CdXR0b25UZXh0OiBcIlVwZGF0ZSBsaW5rIGxhYmVsXCJcbiAgICB9KS50aGVuKGFzeW5jIChyZXN1bHQpID0+IHtcbiAgICAgIGlmIChyZXN1bHQuaXNDb25maXJtZWQpIHtcbiAgICAgICAgY29uc29sZS5sb2cocmVzdWx0LnZhbHVlKTtcbiAgICAgICAgICAvLyBVcGRhdGUgdGhlIGxhYmVsIHByb3BlcnR5IHdpdGggdGhlIHJlc3VsdFxuICAgICAgICAgIHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXlbMF0ubGFiZWwgPSByZXN1bHQ7XG5cbiAgICAgICAgICAvLyBSZXRyaWV2ZSB0aGUgc2F2ZWQgZ3JhcGggZGF0YSBmcm9tIERleGllXG4gICAgICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLnNhdmVkR3JhcGhEYXRhLmRhdGFJZCk7XG5cbiAgICAgICAgICAvLyBGaW5kIHRoZSBsaW5rIGluIHRoZSBkYXRhIHVzaW5nIHNvdXJjZSBhbmQgdGFyZ2V0IElEc1xuICAgICAgICAgIGNvbnN0IGxpbmsgPSBkYXRhLmxpbmtzLmZpbmQobGluayA9PlxuICAgICAgICAgICAgKGxpbmsuc291cmNlID09PSB0aGlzLnNlbGVjdGVkTGlua0FycmF5WzBdLnNvdXJjZS5pZCAmJiBsaW5rLnRhcmdldCA9PT0gdGhpcy5zZWxlY3RlZExpbmtBcnJheVswXS50YXJnZXQuaWQpIHx8XG4gICAgICAgICAgICAobGluay5zb3VyY2UgPT09IHRoaXMuc2VsZWN0ZWRMaW5rQXJyYXlbMF0udGFyZ2V0LmlkICYmIGxpbmsudGFyZ2V0ID09PSB0aGlzLnNlbGVjdGVkTGlua0FycmF5WzBdLnNvdXJjZS5pZClcbiAgICAgICAgICApO1xuXG4gICAgICAgICAgaWYgKGxpbmspIHtcbiAgICAgICAgICAgIC8vIEZpbmQgdGhlIHJlbGF0aW9uc2hpcCB3aXRoIHRoZSBzYW1lIGxhYmVsSW5kZXhcbiAgICAgICAgICAgIGNvbnN0IHJlbGF0aW9uc2hpcCA9IGxpbmsucmVsYXRpb25zaGlwcy5maW5kKHJlbCA9PiByZWwubGFiZWxJbmRleCA9PT0gdGhpcy5zZWxlY3RlZExpbmtBcnJheVswXS5sYWJlbEluZGV4KTtcbiAgICAgICAgICAgIGlmIChyZWxhdGlvbnNoaXApIHtcbiAgICAgICAgICAgICAgLy8gVXBkYXRlIHRoZSBsYWJlbCBpbiB0aGUgbWF0Y2hlZCBvYmplY3RcbiAgICAgICAgICAgICAgcmVsYXRpb25zaGlwLmxhYmVsID0gcmVzdWx0LnZhbHVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgdGhpcy5kYXRhID0gZGF0YTtcbiAgICAgICAgICAgIHRoaXMuc2F2ZUdyYXBoRGF0YUV2ZW50LmVtaXQoZGF0YSk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoJ0xpbmsgbm90IGZvdW5kLicpO1xuICAgICAgICAgIH1cblxuICAgICAgICBTd2FsLmZpcmUoe1xuICAgICAgICAgIHRpdGxlOiBcIkxpbmsgbGFiZWwgdXBkYXRlZCFcIixcbiAgICAgICAgICB0ZXh0OiBcIllvdXIgbGluayBsYWJlbCBoYXMgYmVlbiB1cGRhdGVkIGFuZCBncmFwaCBzYXZlZC5cIixcbiAgICAgICAgICBpY29uOiBcInN1Y2Nlc3NcIlxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBoYW5kbGVFZGl0TGlua3NFdmVudChldmVudDogeyBvcGVuOiBib29sZWFuOyBkYXRhOiBhbnkgfSkge1xuICAgIGlmIChldmVudC5vcGVuKSB7XG4gICAgICB0aGlzLm1vZGFsc0NvbXBvbmVudC5vcGVuTW9kYWwodGhpcy5tb2RhbHNDb21wb25lbnQuZWRpdExpbmtzTW9kYWwpO1xuICAgICAgdGhpcy5lZGl0TGlua3NEYXRhID0gZXZlbnQuZGF0YTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgaGFuZGxlRWRpdE5vZGVzRXZlbnQoZXZlbnQpIHtcbiAgICBpZiAoZXZlbnQpIHtcbiAgICAgIHRoaXMubW9kYWxzQ29tcG9uZW50Lm9wZW5Nb2RhbCh0aGlzLm1vZGFsc0NvbXBvbmVudC5lZGl0Tm9kZU1vZGFsKTtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCB0aGlzLmRleGllU2VydmljZS5nZXRHcmFwaERhdGEodGhpcy5zYXZlZEdyYXBoRGF0YS5kYXRhSWQpO1xuICAgICAgdGhpcy5lZGl0Tm9kZURhdGEgPSBkYXRhLm5vZGVzLmZpbmQobm9kZSA9PiBub2RlLmlkID09PSB0aGlzLnNlbGVjdGVkTm9kZUlkKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgcmVzZXRHcmFwaCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoIXRoaXMuc2F2ZWRHcmFwaERhdGEpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ3NhdmVkR3JhcGhEYXRhIGlzIG5vdCBzZXQnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBkYXRhID0gYXdhaXQgdGhpcy5kZXhpZVNlcnZpY2UuZ2V0R3JhcGhEYXRhKHRoaXMuc2F2ZWRHcmFwaERhdGEuZGF0YUlkKTtcbiAgICB0aGlzLmRpc2FibGVCdXR0b25zKHRydWUpO1xuICAgIHRoaXMudmlzdWFsaXNlckdyYXBoU2VydmljZS5yZXNldEdyYXBoKFxuICAgICAgZGF0YSxcbiAgICAgIHRoaXMuZ3JhcGhFbGVtZW50Lm5hdGl2ZUVsZW1lbnQsXG4gICAgICB0aGlzLnpvb20sXG4gICAgICB0aGlzLnpvb21Ub0ZpdFxuICAgICk7XG4gIH1cblxuICBwdWJsaWMgYXN5bmMgYXBwbHlMYXlvdXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCF0aGlzLnNhdmVkR3JhcGhEYXRhKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdzYXZlZEdyYXBoRGF0YSBpcyBub3Qgc2V0Jyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgZGF0YSA9IGF3YWl0IHRoaXMuZGV4aWVTZXJ2aWNlLmdldEdyYXBoRGF0YSh0aGlzLnNhdmVkR3JhcGhEYXRhLmRhdGFJZCk7XG4gICAgY29uc3QgbmV3RGFncmVMYXlvdXQgPSB0aGlzLmRhZ3JlTm9kZXNPbmx5TGF5b3V0LmluaXRSZW5kZXJMYXlvdXQoZGF0YSk7XG5cbiAgICB0aGlzLnZpc3VhbGlzZXJHcmFwaFNlcnZpY2UucmVzZXRHcmFwaChcbiAgICAgIG5ld0RhZ3JlTGF5b3V0LFxuICAgICAgdGhpcy5ncmFwaEVsZW1lbnQubmF0aXZlRWxlbWVudCxcbiAgICAgIHRoaXMuem9vbSxcbiAgICAgIHRoaXMuem9vbVRvRml0XG4gICAgKTtcbiAgICB0aGlzLmVuYWJsZUJ1dHRvbnMoKTtcbiAgfVxuXG4gIHByaXZhdGUgZGlzYWJsZUJ1dHRvbnMoZGlzYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjc2F2ZV9ncmFwaCwgI3Jlc2V0X2dyYXBoJykuZm9yRWFjaChidG4gPT4ge1xuICAgICAgYnRuLnNldEF0dHJpYnV0ZSgnZGlzYWJsZWQnLCBTdHJpbmcoZGlzYWJsZWQpKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZW5hYmxlQnV0dG9ucygpOiB2b2lkIHtcbiAgICBjb25zdCBzYXZlQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NhdmVfZ3JhcGgnKTtcbiAgICBjb25zdCByZXNldEJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXNldF9ncmFwaCcpO1xuICAgIHNhdmVCdG4ucmVtb3ZlQXR0cmlidXRlKCdkaXNhYmxlZCcpO1xuICAgIHJlc2V0QnRuLnJlbW92ZUF0dHJpYnV0ZSgnZGlzYWJsZWQnKTtcbiAgfVxuXG4gIHB1YmxpYyBuZ0FmdGVyVmlld0luaXQoKTogdm9pZCB7XG4gICAgdGhpcy5yZWdpc3RlckRyYWdFbGVtZW50KCk7XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyRHJhZ0VsZW1lbnQoKTogdm9pZCB7XG4gICAgY29uc3QgZWxtbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZHJhZ2dhYmxlJyk7XG4gICAgbGV0IHBvczEgPSAwLFxuICAgICAgcG9zMiA9IDAsXG4gICAgICBwb3MzID0gMCxcbiAgICAgIHBvczQgPSAwO1xuXG4gICAgY29uc3QgZHJhZ01vdXNlRG93biA9IChlOiBNb3VzZUV2ZW50KTogdm9pZCA9PiB7XG4gICAgICAvLyBQcmV2ZW50IGFueSBkZWZhdWx0IGJlaGF2aW9yXG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG5cbiAgICAgIC8vIEdldCB0aGUgbW91c2UgY3Vyc29yIHBvc2l0aW9uIGF0IHN0YXJ0dXBcbiAgICAgIHBvczMgPSBlLmNsaWVudFg7XG4gICAgICBwb3M0ID0gZS5jbGllbnRZO1xuXG4gICAgICAvLyBTZXQgdXAgbW91c2UgZXZlbnQgbGlzdGVuZXJzXG4gICAgICBkb2N1bWVudC5vbm1vdXNldXAgPSBjbG9zZURyYWdFbGVtZW50O1xuICAgICAgZG9jdW1lbnQub25tb3VzZW1vdmUgPSBlbGVtZW50RHJhZztcbiAgICB9O1xuXG4gICAgY29uc3QgZWxlbWVudERyYWcgPSAoZTogTW91c2VFdmVudCk6IHZvaWQgPT4ge1xuICAgICAgdGhpcy5idXR0b25CYXJSaWdodFBvc2l0aW9uID0gbnVsbDtcblxuICAgICAgLy8gQ2FsY3VsYXRlIHRoZSBuZXcgY3Vyc29yIHBvc2l0aW9uXG4gICAgICBwb3MxID0gcG9zMyAtIGUuY2xpZW50WDtcbiAgICAgIHBvczIgPSBwb3M0IC0gZS5jbGllbnRZO1xuICAgICAgcG9zMyA9IGUuY2xpZW50WDtcbiAgICAgIHBvczQgPSBlLmNsaWVudFk7XG5cbiAgICAgIC8vIExpbWl0IHRoZSBlbGVtZW50J3MgbW92ZW1lbnQgd2l0aGluIHRoZSBib3VuZGFyaWVzIG9mIHRoZSBwYWdlXG4gICAgICBjb25zdCBtYXhXaWR0aCA9IHRoaXMud2lkdGggLSBlbG1udC5vZmZzZXRXaWR0aDtcbiAgICAgIGNvbnN0IG1heEhlaWdodCA9IHdpbmRvdy5pbm5lckhlaWdodCAtIGVsbW50Lm9mZnNldEhlaWdodDtcblxuICAgICAgbGV0IG5ld0xlZnQgPSBlbG1udC5vZmZzZXRMZWZ0IC0gcG9zMTtcbiAgICAgIGxldCBuZXdUb3AgPSBlbG1udC5vZmZzZXRUb3AgLSBwb3MyO1xuXG4gICAgICBuZXdMZWZ0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4obmV3TGVmdCwgbWF4V2lkdGgpKTtcbiAgICAgIG5ld1RvcCA9IE1hdGgubWF4KDAsIE1hdGgubWluKG5ld1RvcCwgbWF4SGVpZ2h0KSk7XG5cbiAgICAgIC8vIFNldCB0aGUgZWxlbWVudCdzIG5ldyBwb3NpdGlvblxuICAgICAgZWxtbnQuc3R5bGUubGVmdCA9IGAke25ld0xlZnR9cHhgO1xuICAgICAgZWxtbnQuc3R5bGUudG9wID0gYCR7bmV3VG9wfXB4YDtcbiAgICB9O1xuXG4gICAgY29uc3QgY2xvc2VEcmFnRWxlbWVudCA9ICgpID0+IHtcbiAgICAgIC8qIHN0b3AgbW92aW5nIHdoZW4gbW91c2UgYnV0dG9uIGlzIHJlbGVhc2VkOiovXG4gICAgICBkb2N1bWVudC5vbm1vdXNldXAgPSBudWxsO1xuICAgICAgZG9jdW1lbnQub25tb3VzZW1vdmUgPSBudWxsO1xuICAgIH07XG5cbiAgICBpZiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoZWxtbnQuaWQgKyAnSGFuZGxlJykpIHtcbiAgICAgIC8qIGlmIHByZXNlbnQsIHRoZSBoZWFkZXIgaXMgd2hlcmUgeW91IG1vdmUgdGhlIERJViBmcm9tOiovXG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChlbG1udC5pZCArICdIYW5kbGUnKS5vbm1vdXNlZG93biA9IGRyYWdNb3VzZURvd247XG4gICAgfSBlbHNlIHtcbiAgICAgIC8qIG90aGVyd2lzZSwgbW92ZSB0aGUgRElWIGZyb20gYW55d2hlcmUgaW5zaWRlIHRoZSBESVY6Ki9cbiAgICAgIGVsbW50Lm9ubW91c2Vkb3duID0gZHJhZ01vdXNlRG93bjtcbiAgICB9XG4gIH1cblxuICBvcGVuTW9kYWwobW9kYWw6IHN0cmluZykge1xuICAgIGNvbnN0IG1vZGFsVGVtcGxhdGUgPSB0aGlzLm1vZGFsc0NvbXBvbmVudFttb2RhbF0gYXMgVGVtcGxhdGVSZWY8YW55PjtcbiAgICBpZiAobW9kYWxUZW1wbGF0ZSkge1xuICAgICAgdGhpcy5tb2RhbHNDb21wb25lbnQub3Blbk1vZGFsKG1vZGFsVGVtcGxhdGUpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zb2xlLmVycm9yKGBNb2RhbCB0ZW1wbGF0ZSAke21vZGFsfSBpcyBub3QgYXZhaWxhYmxlLmApO1xuICAgIH1cbiAgfVxufSIsIjxkaXYgY2xhc3M9XCJwYWdlXCIgaWQ9XCJwYWdlSWRcIiAod2luZG93OnJlc2l6ZSk9XCJvblJlc2l6ZSgkZXZlbnQpXCI+XG4gIDxkaXYgaWQ9XCJkcmFnZ2FibGVcIiBjbGFzcz1cImJ1dHRvbkJhclwiIFtzdHlsZS5yaWdodF09XCJidXR0b25CYXJSaWdodFBvc2l0aW9uXCI+XG4gICAgPGRpdiAqbmdJZj1cImNvbnRyb2xzXCI+XG4gICAgICA8ZGl2IGNsYXNzPVwiZC1mbGV4IGp1c3RpZnktY29udGVudC1lbmRcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImJ0bi1ncm91cFwiIHJvbGU9XCJncm91cFwiIGFyaWEtbGFiZWw9XCJDb250cm9sc1wiPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwiZHJhZ2dhYmxlSGFuZGxlXCIgY2xhc3M9XCJidG4gYnRuLWxpZ2h0XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJNb3ZlIHRvb2xiYXJcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktZ3JpcC12ZXJ0aWNhbFwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cblxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwiZGFncmVfbGF5b3V0XCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiRGFncmUgbGF5b3V0XCIgKGNsaWNrKT1cImFwcGx5TGF5b3V0KClcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktZGlhZ3JhbS0zXCI+PC9pPlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGlkPVwic2F2ZV9ncmFwaFwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICB0aXRsZT1cIlNhdmUgZGF0YVwiIChjbGljayk9XCJvbkNvbmZpcm1TYXZlKClcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2F2ZVwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cInJlc2V0X2dyYXBoXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiUmVzZXQgZGF0YVwiIChjbGljayk9XCJyZXNldEdyYXBoKClcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktc2tpcC1iYWNrd2FyZFwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiAqbmdJZj1cInpvb21cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJab29tIGluXCIgaWQ9XCJ6b29tX2luXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXpvb20taW5cIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgKm5nSWY9XCJ6b29tXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiWm9vbSBvdXRcIiBpZD1cInpvb21fb3V0XCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXpvb20tb3V0XCI+PC9pPlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiICpuZ0lmPVwiem9vbVwiIGNsYXNzPVwiYnRuIGJ0bi1zZWNvbmRhcnlcIiBkYXRhLXRvZ2dsZT1cInRvb2x0aXBcIiBkYXRhLXBsYWNlbWVudD1cInRvcFwiXG4gICAgICAgICAgICB0aXRsZT1cIlpvb20gcmVzZXRcIiBpZD1cInpvb21fcmVzZXRcIiBkaXNhYmxlZD1cInRydWVcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktYXJyb3ctY291bnRlcmNsb2Nrd2lzZVwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiAqbmdJZj1cInpvb21cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJab29tIHRvIGZpdFwiIGlkPVwiem9vbV90b19maXRcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiYmkgYmktYXJyb3dzLWZ1bGxzY3JlZW5cIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgKm5nSWY9XCJ6b29tXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiU2VsZWN0IGFsbFwiIGlkPVwic2VsZWN0X2FsbFwiPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1ncmlkLWZpbGxcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgKm5nSWY9XCJ6b29tXCIgY2xhc3M9XCJidG4gYnRuLXNlY29uZGFyeVwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiIGRhdGEtcGxhY2VtZW50PVwidG9wXCJcbiAgICAgICAgICAgIHRpdGxlPVwiSW52ZXJ0IHNlbGVjdGlvblwiIGlkPVwidG9nZ2xlX3NlbGVjdGlvblwiPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS11aS1jaGVja3MtZ3JpZFwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJUb2dnbGUgc2VhcmNoXCIgaWQ9XCJ0b2dnbGVfc2VhcmNoXCJcbiAgICAgICAgICAgIFtuZ0NsYXNzXT1cInsnc2VhcmNoQnV0dG9uQWN0aXZlJzogc2hvd1NlYXJjaCwgJ3NlYXJjaEJ1dHRvbkluYWN0aXZlJzogIXNob3dTZWFyY2h9XCJcbiAgICAgICAgICAgIChjbGljayk9XCJ0b2dnbGVTZWFyY2goKVwiPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1zZWFyY2hcIj48L2k+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwic2VhcmNoIGZsb2F0LXJpZ2h0IGlucHV0LWdyb3VwIG10LTMgcHItMFwiIFtoaWRkZW5dPVwiIXNob3dTZWFyY2hcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImlucHV0LWdyb3VwLXByZXBlbmRcIj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cInByZXZCdXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJQcmV2aW91c1wiIGRpc2FibGVkPlxuICAgICAgICAgICAgPGkgY2xhc3M9XCJiaSBiaS1hcnJvdy1sZWZ0LXNxdWFyZVwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBpZD1cIm5leHRCdXR0b25cIiBjbGFzcz1cImJ0biBidG4tc2Vjb25kYXJ5XCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCIgZGF0YS1wbGFjZW1lbnQ9XCJ0b3BcIlxuICAgICAgICAgICAgdGl0bGU9XCJOZXh0XCIgZGlzYWJsZWQ+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLWFycm93LXJpZ2h0LXNxdWFyZVwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxpbnB1dCB0eXBlPVwidGV4dFwiIGlkPVwic2VhcmNoSW5wdXRcIiBjbGFzcz1cImZvcm0tY29udHJvbFwiIHBsYWNlaG9sZGVyPVwiU2VhcmNoXCIgYXJpYS1sYWJlbD1cIlNlYXJjaFwiXG4gICAgICAgICAgYXJpYS1kZXNjcmliZWRieT1cInNlYXJjaFwiIC8+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJpbnB1dC1ncm91cC1hcHBlbmRcIj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuIGJ0bi1vdXRsaW5lLXNlY29uZGFyeVwiIHR5cGU9XCJidXR0b25cIiBpZD1cInNlYXJjaEJ1dHRvblwiIGRhdGEtdG9nZ2xlPVwidG9vbHRpcFwiXG4gICAgICAgICAgICBkYXRhLXBsYWNlbWVudD1cInRvcFwiIHRpdGxlPVwiU2VhcmNoXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImJpIGJpLXNlYXJjaFwiPjwvaT5cbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJpbnB1dC1ncm91cC1hcHBlbmRcIj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwiYnRuIGJ0bi1vdXRsaW5lLXNlY29uZGFyeVwiIHR5cGU9XCJidXR0b25cIiBpZD1cImNsZWFyQnV0dG9uXCIgZGF0YS10b2dnbGU9XCJ0b29sdGlwXCJcbiAgICAgICAgICAgIGRhdGEtcGxhY2VtZW50PVwidG9wXCIgdGl0bGU9XCJDbGVhclwiIGRpc2FibGVkPlxuICAgICAgICAgICAgY2xlYXJcbiAgICAgICAgICA8L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICA8L2Rpdj5cbiAgICA8ZGl2IFtoaWRkZW5dPVwiIXNob3dTZWFyY2hcIiBpZD1cIm5vTWF0Y2hlc1RleHRcIiBjbGFzcz1cIm5vTWF0Y2hlc1RleHQgZmxvYXQtcmlnaHRcIj5ObyBtYXRjaGVzIGZvdW5kPC9kaXY+XG4gIDwvZGl2PlxuICA8IS0tIFpvb20gaW5kaWNhdG9yLS0+XG4gIDxkaXYgKm5nSWY9XCJ6b29tXCIgY2xhc3M9XCJ6b29tSW5kaWNhdG9yXCI+XG4gICAgPHNwYW4gaWQ9XCJ6b29tX2xldmVsXCI+PC9zcGFuPlxuICA8L2Rpdj5cblxuICA8YXBwLWNvbnRleHQtbWVudXNcbiAgKGVkaXROb2RlQ29udGV4dE1lbnVFdmVudCk9XCJoYW5kbGVFZGl0Tm9kZXNFdmVudCgkZXZlbnQpXCJcbiAgKGZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQpPVwiZmluZENyZWF0ZU5vZGVzRXZlbnQoJGV2ZW50KVwiXG4gIChjcmVhdGVMaW5rQ29udGV4dE1lbnVFdmVudCk9XCJvcGVuTW9kYWwoJ2NyZWF0ZUxpbmtNb2RhbCcpXCJcbiAgKGVkaXRMaW5rTGFiZWxDb250ZXh0TWVudUV2ZW50KT1cIm9uRWRpdExpbmtMYWJlbCgpXCJcbiAgKGVkaXRMaW5rc0NvbnRleHRNZW51RXZlbnQpPVwiaGFuZGxlRWRpdExpbmtzRXZlbnQoJGV2ZW50KVwiPlxuICA8L2FwcC1jb250ZXh0LW1lbnVzPlxuXG4gIDxhcHAtbW9kYWxzXG4gIFtlZGl0Tm9kZURhdGFdPVwiZWRpdE5vZGVEYXRhXCJcbiAgW2VkaXRMaW5rc0RhdGFdPVwiZWRpdExpbmtzRGF0YVwiXG4gIChjcmVhdGVFZGl0TGlua0V2ZW50KT1cIm9uQ3JlYXRlRWRpdExpbmsoJGV2ZW50KVwiXG4gIChjcmVhdGVFZGl0Tm9kZUV2ZW50KT1cIm9uQ3JlYXRlRWRpdE5vZGUoJGV2ZW50KVwiXG4gIChkZWxldGVMaW5rRXZlbnQpPVwib25EZWxldGVMaW5rKCRldmVudClcIlxuICAoZGVsZXRlTm9kZUV2ZW50KT1cIm9uRGVsZXRlTm9kZSgpXCI+XG4gIDwvYXBwLW1vZGFscz5cblxuICA8c3ZnICNzdmdJZCBbYXR0ci53aWR0aF09XCJ3aWR0aFwiIGhlaWdodD1cIjc4MFwiIChjb250ZXh0bWVudSk9XCJ2aXN1YWxpc2VyQ29udGV4dE1lbnVzKCRldmVudClcIj48L3N2Zz5cbjwvZGl2PiJdfQ==