import { Component, ViewChild, Output, EventEmitter } from '@angular/core';
import * as i0 from "@angular/core";
import * as i1 from "@kreash/ngx-contextmenu";
export class ContextMenusComponent {
    editNodeContextMenu;
    findCreateNodesContextMenu;
    createEditLinkContextMenu;
    editLinkLabelContextMenu;
    editNodeContextMenuEvent = new EventEmitter();
    findCreateNodesContextMenuEvent = new EventEmitter();
    createLinkContextMenuEvent = new EventEmitter();
    editLinkLabelContextMenuEvent = new EventEmitter();
    editLinksContextMenuEvent = new EventEmitter();
    editNode() {
        this.editNodeContextMenuEvent.emit(true);
    }
    findNodes() {
        this.findCreateNodesContextMenuEvent.emit('findNodes');
    }
    createNode() {
        this.findCreateNodesContextMenuEvent.emit('createNode');
    }
    createLink(item) {
        if (!item || item.selectedNodes.length !== 2) {
            console.error('Exactly two selected nodes are required to create a link.');
            return;
        }
        const payload = {
            open: true,
            data: item.selectedNodes
        };
        this.createLinkContextMenuEvent.emit(payload);
    }
    editLinkLabel() {
        this.editLinkLabelContextMenuEvent.emit(true);
    }
    editLinks(item) {
        const matchingLink = this.checkLinkBetweenSelectedNodes(item);
        if (matchingLink) {
            this.editLinksContextMenuEvent.emit({
                open: true,
                data: matchingLink
            });
        }
        else {
            console.warn("No matching link to edit.");
        }
    }
    linksExist = (item) => {
        const matchingLink = this.checkLinkBetweenSelectedNodes(item);
        return matchingLink !== null;
    };
    linksDoNotExist = (item) => {
        const matchingLink = this.checkLinkBetweenSelectedNodes(item);
        if (!matchingLink) {
            return true;
        }
        else {
            return false;
        }
    };
    checkLinkBetweenSelectedNodes(payload) {
        if (!payload || payload.selectedNodes.length !== 2) {
            return null;
        }
        const selectedNodes = payload.selectedNodes;
        const links = payload.graphData.links;
        const sourceId = selectedNodes[0].id;
        const targetId = selectedNodes[1].id;
        // Check for a link in both directions (source -> target or target -> source)
        const matchingLink = links.find((link) => (link.source === sourceId && link.target === targetId) ||
            (link.source === targetId && link.target === sourceId));
        if (matchingLink) {
            return matchingLink;
        }
        else {
            return null;
        }
    }
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: ContextMenusComponent, deps: [], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "14.0.0", version: "18.2.14", type: ContextMenusComponent, selector: "app-context-menus", outputs: { editNodeContextMenuEvent: "editNodeContextMenuEvent", findCreateNodesContextMenuEvent: "findCreateNodesContextMenuEvent", createLinkContextMenuEvent: "createLinkContextMenuEvent", editLinkLabelContextMenuEvent: "editLinkLabelContextMenuEvent", editLinksContextMenuEvent: "editLinksContextMenuEvent" }, viewQueries: [{ propertyName: "editNodeContextMenu", first: true, predicate: ["editNodeContextMenu"], descendants: true }, { propertyName: "findCreateNodesContextMenu", first: true, predicate: ["findCreateNodesContextMenu"], descendants: true }, { propertyName: "createEditLinkContextMenu", first: true, predicate: ["createEditLinkContextMenu"], descendants: true }, { propertyName: "editLinkLabelContextMenu", first: true, predicate: ["editLinkLabelContextMenu"], descendants: true }], ngImport: i0, template: "<context-menu #editNodeContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editNode()\">\n    Edit Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #findCreateNodesContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"findNodes()\">\n    Search Nodes...\n  </ng-template>\n  <ng-template contextMenuItem let-item (execute)=\"createNode()\">\n    Create Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #createEditLinkContextMenu>\n  <ng-template [visible]=\"linksDoNotExist\" contextMenuItem let-item (execute)=\"createLink($event.item)\">\n    Create Link...\n  </ng-template>\n  <ng-template [visible]=\"linksExist\" (execute)=\"editLinks($event.item)\" contextMenuItem let-item>\n    Edit Links...\n  </ng-template>\n</context-menu>\n\n<context-menu #editLinkLabelContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editLinkLabel()\">\n    Edit Link label...\n  </ng-template>\n</context-menu>", dependencies: [{ kind: "component", type: i1.ContextMenuComponent, selector: "context-menu", inputs: ["menuClass", "autoFocus", "useBootstrap4", "disabled"], outputs: ["close", "open"] }, { kind: "directive", type: i1.ContextMenuItemDirective, selector: "[contextMenuItem]", inputs: ["subMenu", "divider", "enabled", "passive", "visible"], outputs: ["execute"] }] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: ContextMenusComponent, decorators: [{
            type: Component,
            args: [{ selector: 'app-context-menus', template: "<context-menu #editNodeContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editNode()\">\n    Edit Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #findCreateNodesContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"findNodes()\">\n    Search Nodes...\n  </ng-template>\n  <ng-template contextMenuItem let-item (execute)=\"createNode()\">\n    Create Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #createEditLinkContextMenu>\n  <ng-template [visible]=\"linksDoNotExist\" contextMenuItem let-item (execute)=\"createLink($event.item)\">\n    Create Link...\n  </ng-template>\n  <ng-template [visible]=\"linksExist\" (execute)=\"editLinks($event.item)\" contextMenuItem let-item>\n    Edit Links...\n  </ng-template>\n</context-menu>\n\n<context-menu #editLinkLabelContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editLinkLabel()\">\n    Edit Link label...\n  </ng-template>\n</context-menu>" }]
        }], propDecorators: { editNodeContextMenu: [{
                type: ViewChild,
                args: ['editNodeContextMenu']
            }], findCreateNodesContextMenu: [{
                type: ViewChild,
                args: ['findCreateNodesContextMenu']
            }], createEditLinkContextMenu: [{
                type: ViewChild,
                args: ['createEditLinkContextMenu']
            }], editLinkLabelContextMenu: [{
                type: ViewChild,
                args: ['editLinkLabelContextMenu']
            }], editNodeContextMenuEvent: [{
                type: Output
            }], findCreateNodesContextMenuEvent: [{
                type: Output
            }], createLinkContextMenuEvent: [{
                type: Output
            }], editLinkLabelContextMenuEvent: [{
                type: Output
            }], editLinksContextMenuEvent: [{
                type: Output
            }] } });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiY29udGV4dC1tZW51cy5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQuaHRtbCJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSxPQUFPLEVBQUUsU0FBUyxFQUFFLFNBQVMsRUFBRSxNQUFNLEVBQUUsWUFBWSxFQUFFLE1BQU0sZUFBZSxDQUFDOzs7QUFhM0UsTUFBTSxPQUFPLHFCQUFxQjtJQUNFLG1CQUFtQixDQUF3QjtJQUNwQywwQkFBMEIsQ0FBd0I7SUFDbkQseUJBQXlCLENBQXdCO0lBQ2xELHdCQUF3QixDQUF3QjtJQUU3RSx3QkFBd0IsR0FBRyxJQUFJLFlBQVksRUFBVyxDQUFDO0lBQ3ZELCtCQUErQixHQUFHLElBQUksWUFBWSxFQUE4QixDQUFDO0lBQ2pGLDBCQUEwQixHQUFHLElBQUksWUFBWSxFQUFtQyxDQUFDO0lBQ2pGLDZCQUE2QixHQUFHLElBQUksWUFBWSxFQUFXLENBQUM7SUFDNUQseUJBQXlCLEdBQUcsSUFBSSxZQUFZLEVBQWlDLENBQUM7SUFFeEYsUUFBUTtRQUNOLElBQUksQ0FBQyx3QkFBd0IsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUM7SUFDM0MsQ0FBQztJQUVELFNBQVM7UUFDUCxJQUFJLENBQUMsK0JBQStCLENBQUMsSUFBSSxDQUFDLFdBQVcsQ0FBQyxDQUFDO0lBQ3pELENBQUM7SUFFRCxVQUFVO1FBQ1IsSUFBSSxDQUFDLCtCQUErQixDQUFDLElBQUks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QkFBcEQsU0FBUzt1QkFBQyxxQkFBcUI7Z0JBQ1MsMEJBQTBCO3NCQUFsRSxTQUFTO3VCQUFDLDRCQUE0QjtnQkFDQyx5QkFBeUI7c0JBQWhFLFNBQVM7dUJBQUMsMkJBQTJCO2dCQUNDLHdCQUF3QjtzQkFBOUQsU0FBUzt1QkFBQywwQkFBMEI7Z0JBRTNCLHdCQUF3QjtzQkFBakMsTUFBTTtnQkFDRywrQkFBK0I7c0JBQXhDLE1BQU07Z0JBQ0csMEJBQTBCO3NCQUFuQyxNQUFNO2dCQUNHLDZCQUE2QjtzQkFBdEMsTUFBTTtnQkFDRyx5QkFBeUI7c0JBQWxDLE1BQU0iLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgeyBDb21wb25lbnQsIFZpZXdDaGlsZCwgT3V0cHV0LCBFdmVudEVtaXR0ZXIgfSBmcm9tICdAYW5ndWxhci9jb3JlJztcbmltcG9ydCB7IENvbnRleHRNZW51Q29tcG9uZW50IH0gZnJvbSAnQGtyZWFzaC9uZ3gtY29udGV4dG1lbnUnO1xuaW1wb3J0IHsgRGF0YSwgTGluaywgTm9kZSB9IGZyb20gJy4uLy4uL21vZGVscy9kYXRhLmludGVyZmFjZSc7XG5cbmludGVyZmFjZSBDb250ZXh0TWVudUdyYXBoRGF0YSB7XG4gIGdyYXBoRGF0YTogRGF0YTtcbiAgc2VsZWN0ZWROb2RlczogTm9kZVtdO1xufVxuXG5AQ29tcG9uZW50KHtcbiAgc2VsZWN0b3I6ICdhcHAtY29udGV4dC1tZW51cycsXG4gIHRlbXBsYXRlVXJsOiAnLi9jb250ZXh0LW1lbnVzLmNvbXBvbmVudC5odG1sJ1xufSlcbmV4cG9ydCBjbGFzcyBDb250ZXh0TWVudXNDb21wb25lbnQge1xuICBAVmlld0NoaWxkKCdlZGl0Tm9kZUNvbnRleHRNZW51JykgZWRpdE5vZGVDb250ZXh0TWVudSE6IENvbnRleHRNZW51Q29tcG9uZW50O1xuICBAVmlld0NoaWxkKCdmaW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudScpIGZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51ITogQ29udGV4dE1lbnVDb21wb25lbnQ7XG4gIEBWaWV3Q2hpbGQoJ2NyZWF0ZUVkaXRMaW5rQ29udGV4dE1lbnUnKSBjcmVhdGVFZGl0TGlua0NvbnRleHRNZW51ITogQ29udGV4dE1lbnVDb21wb25lbnQ7XG4gIEBWaWV3Q2hpbGQoJ2VkaXRMaW5rTGFiZWxDb250ZXh0TWVudScpIGVkaXRMaW5rTGFiZWxDb250ZXh0TWVudSE6IENvbnRleHRNZW51Q29tcG9uZW50O1xuXG4gIEBPdXRwdXQoKSBlZGl0Tm9kZUNvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPGJvb2xlYW4+KCk7XG4gIEBPdXRwdXQoKSBmaW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjwnZmluZE5vZGVzJyB8ICdjcmVhdGVOb2RlJz4oKTtcbiAgQE91dHB1dCgpIGNyZWF0ZUxpbmtDb250ZXh0TWVudUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjx7IG9wZW46IGJvb2xlYW47IGRhdGE6IE5vZGVbXSB9PigpO1xuICBAT3V0cHV0KCkgZWRpdExpbmtMYWJlbENvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPGJvb2xlYW4+KCk7XG4gIEBPdXRwdXQoKSBlZGl0TGlua3NDb250ZXh0TWVudUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjx7IG9wZW46IGJvb2xlYW47IGRhdGE6IExpbmsgfT4oKTtcblxuICBlZGl0Tm9kZSgpIHtcbiAgICB0aGlzLmVkaXROb2RlQ29udGV4dE1lbnVFdmVudC5lbWl0KHRydWUpO1xuICB9XG5cbiAgZmluZE5vZGVzKCkge1xuICAgIHRoaXMuZmluZENyZWF0ZU5vZGVzQ29udGV4dE1lbnVFdmVudC5lbWl0KCdmaW5kTm9kZXMnKTtcbiAgfVxuXG4gIGNyZWF0ZU5vZGUoKSB7XG4gICAgdGhpcy5maW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudUV2ZW50LmVtaXQoJ2NyZWF0ZU5vZGUnKTtcbiAgfVxuXG4gIGNyZWF0ZUxpbmsoaXRlbTogQ29udGV4dE1lbnVHcmFwaERhdGEpOiB2b2lkIHtcbiAgICBpZiAoIWl0ZW0gfHwgaXRlbS5zZWxlY3RlZE5vZGVzLmxlbmd0aCAhPT0gMikge1xuICAgICAgY29uc29sZS5lcnJvcignRXhhY3RseSB0d28gc2VsZWN0ZWQgbm9kZXMgYXJlIHJlcXVpcmVkIHRvIGNyZWF0ZSBhIGxpbmsuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgcGF5bG9hZCA9IHtcbiAgICAgIG9wZW46IHRydWUsXG4gICAgICBkYXRhOiBpdGVtLnNlbGVjdGVkTm9kZXNcbiAgICB9O1xuICAgIHRoaXMuY3JlYXRlTGlua0NvbnRleHRNZW51RXZlbnQuZW1pdChwYXlsb2FkKTtcbiAgfVxuXG4gIGVkaXRMaW5rTGFiZWwoKSB7XG4gICAgdGhpcy5lZGl0TGlua0xhYmVsQ29udGV4dE1lbnVFdmVudC5lbWl0KHRydWUpO1xuICB9XG5cbiAgZWRpdExpbmtzKGl0ZW06IENvbnRleHRNZW51R3JhcGhEYXRhKTogdm9pZCB7XG4gICAgY29uc3QgbWF0Y2hpbmdMaW5rID0gdGhpcy5jaGVja0xpbmtCZXR3ZWVuU2VsZWN0ZWROb2RlcyhpdGVtKTtcbiAgICBpZiAobWF0Y2hpbmdMaW5rKSB7XG4gICAgICB0aGlzLmVkaXRMaW5rc0NvbnRleHRNZW51RXZlbnQuZW1pdCh7XG4gICAgICAgIG9wZW46IHRydWUsXG4gICAgICAgIGRhdGE6IG1hdGNoaW5nTGlua1xuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnNvbGUud2FybihcIk5vIG1hdGNoaW5nIGxpbmsgdG8gZWRpdC5cIik7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGxpbmtzRXhpc3QgPSAoaXRlbTogQ29udGV4dE1lbnVHcmFwaERhdGEpOiBib29sZWFuID0+IHtcbiAgICBjb25zdCBtYXRjaGluZ0xpbmsgPSB0aGlzLmNoZWNrTGlua0JldHdlZW5TZWxlY3RlZE5vZGVzKGl0ZW0pO1xuICAgIHJldHVybiBtYXRjaGluZ0xpbmsgIT09IG51bGw7XG4gIH07XG5cbiAgcHVibGljIGxpbmtzRG9Ob3RFeGlzdCA9IChpdGVtOiBDb250ZXh0TWVudUdyYXBoRGF0YSk6IGJvb2xlYW4gPT4ge1xuICAgIGNvbnN0IG1hdGNoaW5nTGluayA9IHRoaXMuY2hlY2tMaW5rQmV0d2VlblNlbGVjdGVkTm9kZXMoaXRlbSk7XG5cbiAgICBpZiAoIW1hdGNoaW5nTGluaykge1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBlbHNlIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gIH07XG4gIFxuICBwcml2YXRlIGNoZWNrTGlua0JldHdlZW5TZWxlY3RlZE5vZGVzKHBheWxvYWQ6IENvbnRleHRNZW51R3JhcGhEYXRhKTogTGluayB8IG51bGwge1xuICAgIGlmICghcGF5bG9hZCB8fCBwYXlsb2FkLnNlbGVjdGVkTm9kZXMubGVuZ3RoICE9PSAyKSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBjb25zdCBzZWxlY3RlZE5vZGVzID0gcGF5bG9hZC5zZWxlY3RlZE5vZGVzO1xuICAgIGNvbnN0IGxpbmtzID0gcGF5bG9hZC5ncmFwaERhdGEubGlua3M7XG5cbiAgICBjb25zdCBzb3VyY2VJZCA9IHNlbGVjdGVkTm9kZXNbMF0uaWQ7XG4gICAgY29uc3QgdGFyZ2V0SWQgPSBzZWxlY3RlZE5vZGVzWzFdLmlkO1xuXG4gICAgLy8gQ2hlY2sgZm9yIGEgbGluayBpbiBib3RoIGRpcmVjdGlvbnMgKHNvdXJjZSAtPiB0YXJnZXQgb3IgdGFyZ2V0IC0+IHNvdXJjZSlcbiAgICBjb25zdCBtYXRjaGluZ0xpbmsgPSBsaW5rcy5maW5kKFxuICAgICAgKGxpbmspID0+XG4gICAgICAgIChsaW5rLnNvdXJjZSA9PT0gc291cmNlSWQgJiYgbGluay50YXJnZXQgPT09IHRhcmdldElkKSB8fFxuICAgICAgICAobGluay5zb3VyY2UgPT09IHRhcmdldElkICYmIGxpbmsudGFyZ2V0ID09PSBzb3VyY2VJZClcbiAgICApO1xuXG4gICAgaWYgKG1hdGNoaW5nTGluaykge1xuICAgICAgcmV0dXJuIG1hdGNoaW5nTGluaztcbiAgICB9IGVsc2Uge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbn1cbiIsIjxjb250ZXh0LW1lbnUgI2VkaXROb2RlQ29udGV4dE1lbnU+XG4gIDxuZy10ZW1wbGF0ZSBjb250ZXh0TWVudUl0ZW0gbGV0LWl0ZW0gKGV4ZWN1dGUpPVwiZWRpdE5vZGUoKVwiPlxuICAgIEVkaXQgTm9kZS4uLlxuICA8L25nLXRlbXBsYXRlPlxuPC9jb250ZXh0LW1lbnU+XG5cbjxjb250ZXh0LW1lbnUgI2ZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51PlxuICA8bmctdGVtcGxhdGUgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtIChleGVjdXRlKT1cImZpbmROb2RlcygpXCI+XG4gICAgU2VhcmNoIE5vZGVzLi4uXG4gIDwvbmctdGVtcGxhdGU+XG4gIDxuZy10ZW1wbGF0ZSBjb250ZXh0TWVudUl0ZW0gbGV0LWl0ZW0gKGV4ZWN1dGUpPVwiY3JlYXRlTm9kZSgpXCI+XG4gICAgQ3JlYXRlIE5vZGUuLi5cbiAgPC9uZy10ZW1wbGF0ZT5cbjwvY29udGV4dC1tZW51PlxuXG48Y29udGV4dC1tZW51ICNjcmVhdGVFZGl0TGlua0NvbnRleHRNZW51PlxuICA8bmctdGVtcGxhdGUgW3Zpc2libGVdPVwibGlua3NEb05vdEV4aXN0XCIgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtIChleGVjdXRlKT1cImNyZWF0ZUxpbmsoJGV2ZW50Lml0ZW0pXCI+XG4gICAgQ3JlYXRlIExpbmsuLi5cbiAgPC9uZy10ZW1wbGF0ZT5cbiAgPG5nLXRlbXBsYXRlIFt2aXNpYmxlXT1cImxpbmtzRXhpc3RcIiAoZXhlY3V0ZSk9XCJlZGl0TGlua3MoJGV2ZW50Lml0ZW0pXCIgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtPlxuICAgIEVkaXQgTGlua3MuLi5cbiAgPC9uZy10ZW1wbGF0ZT5cbjwvY29udGV4dC1tZW51PlxuXG48Y29udGV4dC1tZW51ICNlZGl0TGlua0xhYmVsQ29udGV4dE1lbnU+XG4gIDxuZy10ZW1wbGF0ZSBjb250ZXh0TWVudUl0ZW0gbGV0LWl0ZW0gKGV4ZWN1dGUpPVwiZWRpdExpbmtMYWJlbCgpXCI+XG4gICAgRWRpdCBMaW5rIGxhYmVsLi4uXG4gIDwvbmctdGVtcGxhdGU+XG48L2NvbnRleHQtbWVudT4iXX0=