import { EventEmitter } from '@angular/core';
import { Data, Link, Node } from '../../models/data.interface';
import * as i0 from "@angular/core";
interface ContextMenuGraphData {
    graphData: Data;
    selectedNodes: Node[];
}
type ContextMenuType = 'node' | 'background' | 'links' | 'link-label';
export declare class ContextMenusComponent {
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
    menuType: ContextMenuType | null;
    menuPosition: {
        left: number;
        top: number;
    };
    menuItem: ContextMenuGraphData | null;
    openMenu(menuType: ContextMenuType, event: MouseEvent, item?: ContextMenuGraphData): void;
    closeMenu(): void;
    onDocumentClick(): void;
    onEscape(): void;
    editNode(): void;
    findNodes(): void;
    createNode(): void;
    createLink(item: ContextMenuGraphData | null): void;
    editLinkLabel(): void;
    editLinks(item: ContextMenuGraphData | null): void;
    linksExist(): boolean;
    linksDoNotExist(): boolean;
    private checkLinkBetweenSelectedNodes;
    static ɵfac: i0.ɵɵFactoryDeclaration<ContextMenusComponent, never>;
    static ɵcmp: i0.ɵɵComponentDeclaration<ContextMenusComponent, "app-context-menus", never, {}, { "editNodeContextMenuEvent": "editNodeContextMenuEvent"; "findCreateNodesContextMenuEvent": "findCreateNodesContextMenuEvent"; "createLinkContextMenuEvent": "createLinkContextMenuEvent"; "editLinkLabelContextMenuEvent": "editLinkLabelContextMenuEvent"; "editLinksContextMenuEvent": "editLinksContextMenuEvent"; }, never, never, false, never>;
}
export {};
