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
    currentMatchingLink = null;
    currentItem = null;
    editNode() {
        this.editNodeContextMenuEvent.emit(true);
    }
    findNodes() {
        this.findCreateNodesContextMenuEvent.emit('findNodes');
    }
    createNode() {
        this.findCreateNodesContextMenuEvent.emit('createNode');
    }
    createLink() {
        if (!this.currentItem) {
            console.error('Selected graph data is required to create a link.');
            return;
        }
        const payload = {
            open: true,
            data: this.currentItem.selectedNodes
        };
        this.createLinkContextMenuEvent.emit(payload);
    }
    editLinkLabel() {
        this.editLinkLabelContextMenuEvent.emit(true);
    }
    editLinks() {
        if (this.currentMatchingLink) {
            this.editLinksContextMenuEvent.emit({
                open: true,
                data: this.currentMatchingLink
            });
        }
        else {
            console.warn("No matching link to edit.");
        }
    }
    linksExist = (item) => {
        this.currentItem = item;
        const matchingLink = this.checkLinkBetweenSelectedNodes(item);
        if (matchingLink) {
            this.currentMatchingLink = matchingLink;
            return true;
        }
        else {
            this.currentMatchingLink = null;
            return false;
        }
    };
    linksDoNotExist = (item) => {
        this.currentItem = item;
        const matchingLink = this.checkLinkBetweenSelectedNodes(item);
        if (!matchingLink) {
            return true;
        }
        else {
            return false;
        }
    };
    checkLinkBetweenSelectedNodes(payload) {
        if (!payload || !payload.selectedNodes) {
            console.warn("Payload or selectedNodes is undefined.");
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
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: ContextMenusComponent, deps: [], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "14.0.0", version: "17.3.12", type: ContextMenusComponent, selector: "app-context-menus", outputs: { editNodeContextMenuEvent: "editNodeContextMenuEvent", findCreateNodesContextMenuEvent: "findCreateNodesContextMenuEvent", createLinkContextMenuEvent: "createLinkContextMenuEvent", editLinkLabelContextMenuEvent: "editLinkLabelContextMenuEvent", editLinksContextMenuEvent: "editLinksContextMenuEvent" }, viewQueries: [{ propertyName: "editNodeContextMenu", first: true, predicate: ["editNodeContextMenu"], descendants: true }, { propertyName: "findCreateNodesContextMenu", first: true, predicate: ["findCreateNodesContextMenu"], descendants: true }, { propertyName: "createEditLinkContextMenu", first: true, predicate: ["createEditLinkContextMenu"], descendants: true }, { propertyName: "editLinkLabelContextMenu", first: true, predicate: ["editLinkLabelContextMenu"], descendants: true }], ngImport: i0, template: "<context-menu #editNodeContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editNode()\">\n    Edit Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #findCreateNodesContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"findNodes()\">\n    Search Nodes...\n  </ng-template>\n  <ng-template contextMenuItem let-item (execute)=\"createNode()\">\n    Create Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #createEditLinkContextMenu>\n  <ng-template [visible]=\"linksDoNotExist\" contextMenuItem let-item (execute)=\"createLink()\">\n    Create Link...\n  </ng-template>\n  <ng-template [visible]=\"linksExist\" (execute)=\"editLinks()\" contextMenuItem let-item>\n    Edit Links...\n  </ng-template>\n</context-menu>\n\n<context-menu #editLinkLabelContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editLinkLabel()\">\n    Edit Link label...\n  </ng-template>\n</context-menu>", dependencies: [{ kind: "component", type: i1.ContextMenuComponent, selector: "context-menu", inputs: ["menuClass", "autoFocus", "useBootstrap4", "disabled"], outputs: ["close", "open"] }, { kind: "directive", type: i1.ContextMenuItemDirective, selector: "[contextMenuItem]", inputs: ["subMenu", "divider", "enabled", "passive", "visible"], outputs: ["execute"] }] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "17.3.12", ngImport: i0, type: ContextMenusComponent, decorators: [{
            type: Component,
            args: [{ selector: 'app-context-menus', template: "<context-menu #editNodeContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editNode()\">\n    Edit Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #findCreateNodesContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"findNodes()\">\n    Search Nodes...\n  </ng-template>\n  <ng-template contextMenuItem let-item (execute)=\"createNode()\">\n    Create Node...\n  </ng-template>\n</context-menu>\n\n<context-menu #createEditLinkContextMenu>\n  <ng-template [visible]=\"linksDoNotExist\" contextMenuItem let-item (execute)=\"createLink()\">\n    Create Link...\n  </ng-template>\n  <ng-template [visible]=\"linksExist\" (execute)=\"editLinks()\" contextMenuItem let-item>\n    Edit Links...\n  </ng-template>\n</context-menu>\n\n<context-menu #editLinkLabelContextMenu>\n  <ng-template contextMenuItem let-item (execute)=\"editLinkLabel()\">\n    Edit Link label...\n  </ng-template>\n</context-menu>" }]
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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiY29udGV4dC1tZW51cy5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQuaHRtbCJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSxPQUFPLEVBQUUsU0FBUyxFQUFFLFNBQVMsRUFBRSxNQUFNLEVBQUUsWUFBWSxFQUFFLE1BQU0sZUFBZSxDQUFDOzs7QUFhM0UsTUFBTSxPQUFPLHFCQUFxQjtJQUNFLG1CQUFtQixDQUF1QjtJQUNuQywwQkFBMEIsQ0FBdUI7SUFDbEQseUJBQXlCLENBQXVCO0lBQ2pELHdCQUF3QixDQUF1QjtJQUU1RSx3QkFBd0IsR0FBRyxJQUFJLFlBQVksRUFBVyxDQUFDO0lBQ3ZELCtCQUErQixHQUFHLElBQUksWUFBWSxFQUE4QixDQUFDO0lBQ2pGLDBCQUEwQixHQUFHLElBQUksWUFBWSxFQUFtQyxDQUFDO0lBQ2pGLDZCQUE2QixHQUFHLElBQUksWUFBWSxFQUFXLENBQUM7SUFDNUQseUJBQXlCLEdBQUcsSUFBSSxZQUFZLEVBQWlDLENBQUM7SUFFakYsbUJBQW1CLEdBQWdCLElBQUksQ0FBQztJQUN2QyxXQUFXLEdBQWdDLElBQUksQ0FBQztJQUV4RCxRQUFRO1FBQ04sSUFBSSxDQUFDLHdCQUF3QixDQUFDLElBQUksQ0FBQyxJQUFJLENBQUMsQ0FBQztJQUMzQyxDQUFDO0lBRUQsU0FBUztRQUNQLElBQUksQ0FBQywrQkFBK0IsQ0FBQyxJQUFJLENBQUMsV0FBVyxDQUFDLENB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QUFDLENBQ3pELENBQUM7UUFFRixJQUFJLFlBQVksRUFBRSxDQUFDO1lBQ2pCLE9BQU8sWUFBWSxDQUFDO1FBQ3RCLENBQUM7YUFBTSxDQUFDO1lBQ04sT0FBTyxJQUFJLENBQUM7UUFDZCxDQUFDO0lBQ0gsQ0FBQzt3R0F2R1UscUJBQXFCOzRGQUFyQixxQkFBcUIseTFCQ2JsQywwNkJBNEJlOzs0RkRmRixxQkFBcUI7a0JBSmpDLFNBQVM7K0JBQ0UsbUJBQW1COzhCQUlLLG1CQUFtQjtzQkFBcEQsU0FBUzt1QkFBQyxxQkFBcUI7Z0JBQ1MsMEJBQTBCO3NCQUFsRSxTQUFTO3VCQUFDLDRCQUE0QjtnQkFDQyx5QkFBeUI7c0JBQWhFLFNBQVM7dUJBQUMsMkJBQTJCO2dCQUNDLHdCQUF3QjtzQkFBOUQsU0FBUzt1QkFBQywwQkFBMEI7Z0JBRTNCLHdCQUF3QjtzQkFBakMsTUFBTTtnQkFDRywrQkFBK0I7c0JBQXhDLE1BQU07Z0JBQ0csMEJBQTBCO3NCQUFuQyxNQUFNO2dCQUNHLDZCQUE2QjtzQkFBdEMsTUFBTTtnQkFDRyx5QkFBeUI7c0JBQWxDLE1BQU0iLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgeyBDb21wb25lbnQsIFZpZXdDaGlsZCwgT3V0cHV0LCBFdmVudEVtaXR0ZXIgfSBmcm9tICdAYW5ndWxhci9jb3JlJztcbmltcG9ydCB7IENvbnRleHRNZW51Q29tcG9uZW50IH0gZnJvbSAnQGtyZWFzaC9uZ3gtY29udGV4dG1lbnUnO1xuaW1wb3J0IHsgRGF0YSwgTGluaywgTm9kZSB9IGZyb20gJy4uLy4uL21vZGVscy9kYXRhLmludGVyZmFjZSc7XG5cbmludGVyZmFjZSBDb250ZXh0TWVudUdyYXBoRGF0YSB7XG4gIGdyYXBoRGF0YTogRGF0YTtcbiAgc2VsZWN0ZWROb2RlczogTm9kZVtdO1xufVxuXG5AQ29tcG9uZW50KHtcbiAgc2VsZWN0b3I6ICdhcHAtY29udGV4dC1tZW51cycsXG4gIHRlbXBsYXRlVXJsOiAnLi9jb250ZXh0LW1lbnVzLmNvbXBvbmVudC5odG1sJ1xufSlcbmV4cG9ydCBjbGFzcyBDb250ZXh0TWVudXNDb21wb25lbnQge1xuICBAVmlld0NoaWxkKCdlZGl0Tm9kZUNvbnRleHRNZW51JykgZWRpdE5vZGVDb250ZXh0TWVudTogQ29udGV4dE1lbnVDb21wb25lbnQ7XG4gIEBWaWV3Q2hpbGQoJ2ZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51JykgZmluZENyZWF0ZU5vZGVzQ29udGV4dE1lbnU6IENvbnRleHRNZW51Q29tcG9uZW50O1xuICBAVmlld0NoaWxkKCdjcmVhdGVFZGl0TGlua0NvbnRleHRNZW51JykgY3JlYXRlRWRpdExpbmtDb250ZXh0TWVudTogQ29udGV4dE1lbnVDb21wb25lbnQ7XG4gIEBWaWV3Q2hpbGQoJ2VkaXRMaW5rTGFiZWxDb250ZXh0TWVudScpIGVkaXRMaW5rTGFiZWxDb250ZXh0TWVudTogQ29udGV4dE1lbnVDb21wb25lbnQ7XG5cbiAgQE91dHB1dCgpIGVkaXROb2RlQ29udGV4dE1lbnVFdmVudCA9IG5ldyBFdmVudEVtaXR0ZXI8Ym9vbGVhbj4oKTtcbiAgQE91dHB1dCgpIGZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPCdmaW5kTm9kZXMnIHwgJ2NyZWF0ZU5vZGUnPigpO1xuICBAT3V0cHV0KCkgY3JlYXRlTGlua0NvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPHsgb3BlbjogYm9vbGVhbjsgZGF0YTogTm9kZVtdIH0+KCk7XG4gIEBPdXRwdXQoKSBlZGl0TGlua0xhYmVsQ29udGV4dE1lbnVFdmVudCA9IG5ldyBFdmVudEVtaXR0ZXI8Ym9vbGVhbj4oKTtcbiAgQE91dHB1dCgpIGVkaXRMaW5rc0NvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPHsgb3BlbjogYm9vbGVhbjsgZGF0YTogTGluayB9PigpO1xuXG4gIHB1YmxpYyBjdXJyZW50TWF0Y2hpbmdMaW5rOiBMaW5rIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgY3VycmVudEl0ZW06IENvbnRleHRNZW51R3JhcGhEYXRhIHwgbnVsbCA9IG51bGw7XG5cbiAgZWRpdE5vZGUoKSB7XG4gICAgdGhpcy5lZGl0Tm9kZUNvbnRleHRNZW51RXZlbnQuZW1pdCh0cnVlKTtcbiAgfVxuXG4gIGZpbmROb2RlcygpIHtcbiAgICB0aGlzLmZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQuZW1pdCgnZmluZE5vZGVzJyk7XG4gIH1cblxuICBjcmVhdGVOb2RlKCkge1xuICAgIHRoaXMuZmluZENyZWF0ZU5vZGVzQ29udGV4dE1lbnVFdmVudC5lbWl0KCdjcmVhdGVOb2RlJyk7XG4gIH1cblxuICBjcmVhdGVMaW5rKCkge1xuICAgIGlmICghdGhpcy5jdXJyZW50SXRlbSkge1xuICAgICAgY29uc29sZS5lcnJvcignU2VsZWN0ZWQgZ3JhcGggZGF0YSBpcyByZXF1aXJlZCB0byBjcmVhdGUgYSBsaW5rLicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IHBheWxvYWQgPSB7XG4gICAgICBvcGVuOiB0cnVlLFxuICAgICAgZGF0YTogdGhpcy5jdXJyZW50SXRlbS5zZWxlY3RlZE5vZGVzXG4gICAgfTtcbiAgICB0aGlzLmNyZWF0ZUxpbmtDb250ZXh0TWVudUV2ZW50LmVtaXQocGF5bG9hZCk7XG4gIH1cblxuICBlZGl0TGlua0xhYmVsKCkge1xuICAgIHRoaXMuZWRpdExpbmtMYWJlbENvbnRleHRNZW51RXZlbnQuZW1pdCh0cnVlKTtcbiAgfVxuXG4gIGVkaXRMaW5rcygpIHtcbiAgICBpZiAodGhpcy5jdXJyZW50TWF0Y2hpbmdMaW5rKSB7XG4gICAgICB0aGlzLmVkaXRMaW5rc0NvbnRleHRNZW51RXZlbnQuZW1pdCh7XG4gICAgICAgIG9wZW46IHRydWUsXG4gICAgICAgIGRhdGE6IHRoaXMuY3VycmVudE1hdGNoaW5nTGlua1xuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnNvbGUud2FybihcIk5vIG1hdGNoaW5nIGxpbmsgdG8gZWRpdC5cIik7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGxpbmtzRXhpc3QgPSAoaXRlbTogQ29udGV4dE1lbnVHcmFwaERhdGEpOiBib29sZWFuID0+IHtcbiAgICB0aGlzLmN1cnJlbnRJdGVtID0gaXRlbTtcbiAgICBjb25zdCBtYXRjaGluZ0xpbmsgPSB0aGlzLmNoZWNrTGlua0JldHdlZW5TZWxlY3RlZE5vZGVzKGl0ZW0pO1xuXG4gICAgaWYgKG1hdGNoaW5nTGluaykge1xuICAgICAgdGhpcy5jdXJyZW50TWF0Y2hpbmdMaW5rID0gbWF0Y2hpbmdMaW5rO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuY3VycmVudE1hdGNoaW5nTGluayA9IG51bGw7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICB9O1xuXG4gIHB1YmxpYyBsaW5rc0RvTm90RXhpc3QgPSAoaXRlbTogQ29udGV4dE1lbnVHcmFwaERhdGEpOiBib29sZWFuID0+IHtcbiAgICB0aGlzLmN1cnJlbnRJdGVtID0gaXRlbTtcbiAgICBjb25zdCBtYXRjaGluZ0xpbmsgPSB0aGlzLmNoZWNrTGlua0JldHdlZW5TZWxlY3RlZE5vZGVzKGl0ZW0pO1xuXG4gICAgaWYgKCFtYXRjaGluZ0xpbmspIHtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH0gZWxzZSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICB9O1xuICBcbiAgcHJpdmF0ZSBjaGVja0xpbmtCZXR3ZWVuU2VsZWN0ZWROb2RlcyhwYXlsb2FkOiBDb250ZXh0TWVudUdyYXBoRGF0YSk6IExpbmsgfCBudWxsIHtcbiAgICBpZiAoIXBheWxvYWQgfHwgIXBheWxvYWQuc2VsZWN0ZWROb2Rlcykge1xuICAgICAgY29uc29sZS53YXJuKFwiUGF5bG9hZCBvciBzZWxlY3RlZE5vZGVzIGlzIHVuZGVmaW5lZC5cIik7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBjb25zdCBzZWxlY3RlZE5vZGVzID0gcGF5bG9hZC5zZWxlY3RlZE5vZGVzO1xuICAgIGNvbnN0IGxpbmtzID0gcGF5bG9hZC5ncmFwaERhdGEubGlua3M7XG5cbiAgICBjb25zdCBzb3VyY2VJZCA9IHNlbGVjdGVkTm9kZXNbMF0uaWQ7XG4gICAgY29uc3QgdGFyZ2V0SWQgPSBzZWxlY3RlZE5vZGVzWzFdLmlkO1xuXG4gICAgLy8gQ2hlY2sgZm9yIGEgbGluayBpbiBib3RoIGRpcmVjdGlvbnMgKHNvdXJjZSAtPiB0YXJnZXQgb3IgdGFyZ2V0IC0+IHNvdXJjZSlcbiAgICBjb25zdCBtYXRjaGluZ0xpbmsgPSBsaW5rcy5maW5kKFxuICAgICAgKGxpbmspID0+XG4gICAgICAgIChsaW5rLnNvdXJjZSA9PT0gc291cmNlSWQgJiYgbGluay50YXJnZXQgPT09IHRhcmdldElkKSB8fFxuICAgICAgICAobGluay5zb3VyY2UgPT09IHRhcmdldElkICYmIGxpbmsudGFyZ2V0ID09PSBzb3VyY2VJZClcbiAgICApO1xuXG4gICAgaWYgKG1hdGNoaW5nTGluaykge1xuICAgICAgcmV0dXJuIG1hdGNoaW5nTGluaztcbiAgICB9IGVsc2Uge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbn1cbiIsIjxjb250ZXh0LW1lbnUgI2VkaXROb2RlQ29udGV4dE1lbnU+XG4gIDxuZy10ZW1wbGF0ZSBjb250ZXh0TWVudUl0ZW0gbGV0LWl0ZW0gKGV4ZWN1dGUpPVwiZWRpdE5vZGUoKVwiPlxuICAgIEVkaXQgTm9kZS4uLlxuICA8L25nLXRlbXBsYXRlPlxuPC9jb250ZXh0LW1lbnU+XG5cbjxjb250ZXh0LW1lbnUgI2ZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51PlxuICA8bmctdGVtcGxhdGUgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtIChleGVjdXRlKT1cImZpbmROb2RlcygpXCI+XG4gICAgU2VhcmNoIE5vZGVzLi4uXG4gIDwvbmctdGVtcGxhdGU+XG4gIDxuZy10ZW1wbGF0ZSBjb250ZXh0TWVudUl0ZW0gbGV0LWl0ZW0gKGV4ZWN1dGUpPVwiY3JlYXRlTm9kZSgpXCI+XG4gICAgQ3JlYXRlIE5vZGUuLi5cbiAgPC9uZy10ZW1wbGF0ZT5cbjwvY29udGV4dC1tZW51PlxuXG48Y29udGV4dC1tZW51ICNjcmVhdGVFZGl0TGlua0NvbnRleHRNZW51PlxuICA8bmctdGVtcGxhdGUgW3Zpc2libGVdPVwibGlua3NEb05vdEV4aXN0XCIgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtIChleGVjdXRlKT1cImNyZWF0ZUxpbmsoKVwiPlxuICAgIENyZWF0ZSBMaW5rLi4uXG4gIDwvbmctdGVtcGxhdGU+XG4gIDxuZy10ZW1wbGF0ZSBbdmlzaWJsZV09XCJsaW5rc0V4aXN0XCIgKGV4ZWN1dGUpPVwiZWRpdExpbmtzKClcIiBjb250ZXh0TWVudUl0ZW0gbGV0LWl0ZW0+XG4gICAgRWRpdCBMaW5rcy4uLlxuICA8L25nLXRlbXBsYXRlPlxuPC9jb250ZXh0LW1lbnU+XG5cbjxjb250ZXh0LW1lbnUgI2VkaXRMaW5rTGFiZWxDb250ZXh0TWVudT5cbiAgPG5nLXRlbXBsYXRlIGNvbnRleHRNZW51SXRlbSBsZXQtaXRlbSAoZXhlY3V0ZSk9XCJlZGl0TGlua0xhYmVsKClcIj5cbiAgICBFZGl0IExpbmsgbGFiZWwuLi5cbiAgPC9uZy10ZW1wbGF0ZT5cbjwvY29udGV4dC1tZW51PiJdfQ==