import { EventEmitter } from '@angular/core';
import { ContextMenuComponent } from '@kreash/ngx-contextmenu';
import { Data, Link, Node } from '../../models/data.interface';
import * as i0 from "@angular/core";
interface ContextMenuGraphData {
    graphData: Data;
    selectedNodes: Node[];
}
export declare class ContextMenusComponent {
    editNodeContextMenu: ContextMenuComponent;
    findCreateNodesContextMenu: ContextMenuComponent;
    createEditLinkContextMenu: ContextMenuComponent;
    editLinkLabelContextMenu: ContextMenuComponent;
    editNodeContextMenuEvent: EventEmitter<boolean>;
    findCreateNodesContextMenuEvent: EventEmitter<"findNodes" | "createNode">;
    createLinkContextMenuEvent: EventEmitter<{
        open: boolean;
        data: Node[];
    }>;
    editLinkLabelContextMenuEvent: EventEmitter<boolean>;
    editLinksContextMenuEvent: EventEmitter<{
        open: boolean;
        data: Link;
    }>;
    currentMatchingLink: Link | null;
    private currentItem;
    editNode(): void;
    findNodes(): void;
    createNode(): void;
    createLink(): void;
    editLinkLabel(): void;
    editLinks(): void;
    linksExist: (item: ContextMenuGraphData) => boolean;
    linksDoNotExist: (item: ContextMenuGraphData) => boolean;
    private checkLinkBetweenSelectedNodes;
    static ɵfac: i0.ɵɵFactoryDeclaration<ContextMenusComponent, never>;
    static ɵcmp: i0.ɵɵComponentDeclaration<ContextMenusComponent, "app-context-menus", never, {}, { "editNodeContextMenuEvent": "editNodeContextMenuEvent"; "findCreateNodesContextMenuEvent": "findCreateNodesContextMenuEvent"; "createLinkContextMenuEvent": "createLinkContextMenuEvent"; "editLinkLabelContextMenuEvent": "editLinkLabelContextMenuEvent"; "editLinksContextMenuEvent": "editLinksContextMenuEvent"; }, never, never, false, never>;
}
export {};
