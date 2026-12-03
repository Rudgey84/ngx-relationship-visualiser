import { ElementRef, EventEmitter, OnInit, AfterViewInit } from '@angular/core';
import { VisualiserGraphService } from '../services/visualiser-graph.service';
import { DagreNodesOnlyLayout } from '../services/dagre-layout.service';
import { ContextMenuService } from '@kreash/ngx-contextmenu';
import { ContextMenusComponent } from '../context-menus/context-menus.component';
import { Data, EditLinksData, Link, Node } from '../../models/data.interface';
import { ModalsComponent } from '../modals/modals.component';
import { EditLinkFormData } from '../modals/modals.component';
import { DexieService } from '../../db/graphDatabase';
import * as i0 from "@angular/core";
interface SelectedVisualiserLink {
    label?: string | string[];
    labelIndex?: number;
    source: string | Node;
    target: string | Node;
}
export declare class VisualiserGraphComponent implements OnInit, AfterViewInit {
    readonly visualiserGraphService: VisualiserGraphService;
    readonly contextMenuService: ContextMenuService;
    readonly dagreNodesOnlyLayout: DagreNodesOnlyLayout;
    private dexieService;
    graphElement: ElementRef<SVGSVGElement>;
    contextMenu: ContextMenusComponent;
    saveGraphDataEvent: EventEmitter<Data>;
    selectedNodesArray: Node[];
    selectedNodeId: string | null;
    selectedLinkArray: SelectedVisualiserLink[];
    saveGraphData: Data | null;
    width: number;
    showSearch: boolean;
    savedGraphData: Data | null;
    dataId: string;
    showConfirmation: boolean;
    buttonBarRightPosition: string | null;
    editLinksData: EditLinksData | null;
    editNodeData: Node | null;
    readOnly: boolean;
    zoom: boolean;
    controls: boolean;
    zoomToFit: boolean;
    modalsComponent: ModalsComponent;
    constructor(visualiserGraphService: VisualiserGraphService, contextMenuService: ContextMenuService, dagreNodesOnlyLayout: DagreNodesOnlyLayout, dexieService: DexieService);
    set data(data: Data);
    ngOnInit(): void;
    toggleSearch(): void;
    onResize(): void;
    updateWidth(): void;
    visualiserContextMenus(event: MouseEvent): Promise<void>;
    dismissContextMenu(event: MouseEvent): void;
    findCreateNodesEvent(action: string): void;
    private opencreateNodeModal;
    onConfirmSave(): Promise<void>;
    onCreateEditNode(nodeData: {
        payload: Node;
        source: string;
    }): Promise<void>;
    onCreateEditLink(linkData: {
        payload: EditLinkFormData;
        source: string;
    }): Promise<void>;
    onDeleteNode(): Promise<void>;
    onDeleteLink(linkId: string): Promise<void>;
    onEditLinkLabel(): Promise<void>;
    handleEditLinksEvent(event: {
        open: boolean;
        data: Link;
    }): void;
    handleCreateLinksEvent(event: {
        open: boolean;
        data: Node[];
    }): void;
    handleEditNodesEvent(event: boolean): Promise<void>;
    resetGraph(): Promise<void>;
    applyLayout(): Promise<void>;
    private disableButtons;
    private enableButtons;
    ngAfterViewInit(): void;
    private registerDragElement;
    openModal(modal: 'editNodeModal' | 'createNodeModal' | 'createLinkModal' | 'editLinksModal'): void;
    static ɵfac: i0.ɵɵFactoryDeclaration<VisualiserGraphComponent, never>;
    static ɵcmp: i0.ɵɵComponentDeclaration<VisualiserGraphComponent, "visualiser-graph", never, { "readOnly": { "alias": "readOnly"; "required": false; }; "zoom": { "alias": "zoom"; "required": false; }; "controls": { "alias": "controls"; "required": false; }; "zoomToFit": { "alias": "zoomToFit"; "required": false; }; "data": { "alias": "data"; "required": false; }; }, { "saveGraphDataEvent": "saveGraphDataEvent"; }, never, never, false, never>;
}
export {};
