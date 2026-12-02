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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiY29udGV4dC1tZW51cy5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItcHJlbWl1bS1saWIvbGliL3Zpc3VhbGlzZXIvY29udGV4dC1tZW51cy9jb250ZXh0LW1lbnVzLmNvbXBvbmVudC50cyIsIi4uLy4uLy4uLy4uLy4uLy4uLy4uL3Byb2plY3RzL25neC1yZWxhdGlvbnNoaXAtdmlzdWFsaXNlci1wcmVtaXVtLWxpYi9saWIvdmlzdWFsaXNlci9jb250ZXh0LW1lbnVzL2NvbnRleHQtbWVudXMuY29tcG9uZW50Lmh0bWwiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFNBQVMsRUFBRSxTQUFTLEVBQUUsTUFBTSxFQUFFLFlBQVksRUFBRSxNQUFNLGVBQWUsQ0FBQzs7O0FBYTNFLE1BQU0sT0FBTyxxQkFBcUI7SUFDRSxtQkFBbUIsQ0FBdUI7SUFDbkMsMEJBQTBCLENBQXVCO0lBQ2xELHlCQUF5QixDQUF1QjtJQUNqRCx3QkFBd0IsQ0FBdUI7SUFFNUUsd0JBQXdCLEdBQUcsSUFBSSxZQUFZLEVBQVcsQ0FBQztJQUN2RCwrQkFBK0IsR0FBRyxJQUFJLFlBQVksRUFBOEIsQ0FBQztJQUNqRiwwQkFBMEIsR0FBRyxJQUFJLFlBQVksRUFBbUMsQ0FBQztJQUNqRiw2QkFBNkIsR0FBRyxJQUFJLFlBQVksRUFBVyxDQUFDO0lBQzVELHlCQUF5QixHQUFHLElBQUksWUFBWSxFQUFpQyxDQUFDO0lBRWpGLG1CQUFtQixHQUFnQixJQUFJLENBQUM7SUFDdkMsV0FBVyxHQUFnQyxJQUFJLENBQUM7SUFFeEQsUUFBUTtRQUNOLElBQUksQ0FBQyx3QkFBd0IsQ0FBQyxJQUFJLENBQUMsSUFBSSxDQUFDLENBQUM7SUFDM0MsQ0FBQztJQUVELFNBQVM7UUFDUCxJQUFJLENBQUMsK0JBQStCLENBQUMsSUFBSSxDQUFDLFdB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QUFLLFFBQVEsQ0FBQyxDQUN6RCxDQUFDO1FBRUYsSUFBSSxZQUFZLEVBQUUsQ0FBQztZQUNqQixPQUFPLFlBQVksQ0FBQztRQUN0QixDQUFDO2FBQU0sQ0FBQztZQUNOLE9BQU8sSUFBSSxDQUFDO1FBQ2QsQ0FBQztJQUNILENBQUM7d0dBdkdVLHFCQUFxQjs0RkFBckIscUJBQXFCLHkxQkNibEMsMDZCQTRCZTs7NEZEZkYscUJBQXFCO2tCQUpqQyxTQUFTOytCQUNFLG1CQUFtQjs4QkFJSyxtQkFBbUI7c0JBQXBELFNBQVM7dUJBQUMscUJBQXFCO2dCQUNTLDBCQUEwQjtzQkFBbEUsU0FBUzt1QkFBQyw0QkFBNEI7Z0JBQ0MseUJBQXlCO3NCQUFoRSxTQUFTO3VCQUFDLDJCQUEyQjtnQkFDQyx3QkFBd0I7c0JBQTlELFNBQVM7dUJBQUMsMEJBQTBCO2dCQUUzQix3QkFBd0I7c0JBQWpDLE1BQU07Z0JBQ0csK0JBQStCO3NCQUF4QyxNQUFNO2dCQUNHLDBCQUEwQjtzQkFBbkMsTUFBTTtnQkFDRyw2QkFBNkI7c0JBQXRDLE1BQU07Z0JBQ0cseUJBQXlCO3NCQUFsQyxNQUFNIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0IHsgQ29tcG9uZW50LCBWaWV3Q2hpbGQsIE91dHB1dCwgRXZlbnRFbWl0dGVyIH0gZnJvbSAnQGFuZ3VsYXIvY29yZSc7XG5pbXBvcnQgeyBDb250ZXh0TWVudUNvbXBvbmVudCB9IGZyb20gJ0BrcmVhc2gvbmd4LWNvbnRleHRtZW51JztcbmltcG9ydCB7IERhdGEsIExpbmssIE5vZGUgfSBmcm9tICcuLi8uLi9tb2RlbHMvZGF0YS5pbnRlcmZhY2UnO1xuXG5pbnRlcmZhY2UgQ29udGV4dE1lbnVHcmFwaERhdGEge1xuICBncmFwaERhdGE6IERhdGE7XG4gIHNlbGVjdGVkTm9kZXM6IE5vZGVbXTtcbn1cblxuQENvbXBvbmVudCh7XG4gIHNlbGVjdG9yOiAnYXBwLWNvbnRleHQtbWVudXMnLFxuICB0ZW1wbGF0ZVVybDogJy4vY29udGV4dC1tZW51cy5jb21wb25lbnQuaHRtbCdcbn0pXG5leHBvcnQgY2xhc3MgQ29udGV4dE1lbnVzQ29tcG9uZW50IHtcbiAgQFZpZXdDaGlsZCgnZWRpdE5vZGVDb250ZXh0TWVudScpIGVkaXROb2RlQ29udGV4dE1lbnU6IENvbnRleHRNZW51Q29tcG9uZW50O1xuICBAVmlld0NoaWxkKCdmaW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudScpIGZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51OiBDb250ZXh0TWVudUNvbXBvbmVudDtcbiAgQFZpZXdDaGlsZCgnY3JlYXRlRWRpdExpbmtDb250ZXh0TWVudScpIGNyZWF0ZUVkaXRMaW5rQ29udGV4dE1lbnU6IENvbnRleHRNZW51Q29tcG9uZW50O1xuICBAVmlld0NoaWxkKCdlZGl0TGlua0xhYmVsQ29udGV4dE1lbnUnKSBlZGl0TGlua0xhYmVsQ29udGV4dE1lbnU6IENvbnRleHRNZW51Q29tcG9uZW50O1xuXG4gIEBPdXRwdXQoKSBlZGl0Tm9kZUNvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPGJvb2xlYW4+KCk7XG4gIEBPdXRwdXQoKSBmaW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjwnZmluZE5vZGVzJyB8ICdjcmVhdGVOb2RlJz4oKTtcbiAgQE91dHB1dCgpIGNyZWF0ZUxpbmtDb250ZXh0TWVudUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjx7IG9wZW46IGJvb2xlYW47IGRhdGE6IE5vZGVbXSB9PigpO1xuICBAT3V0cHV0KCkgZWRpdExpbmtMYWJlbENvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPGJvb2xlYW4+KCk7XG4gIEBPdXRwdXQoKSBlZGl0TGlua3NDb250ZXh0TWVudUV2ZW50ID0gbmV3IEV2ZW50RW1pdHRlcjx7IG9wZW46IGJvb2xlYW47IGRhdGE6IExpbmsgfT4oKTtcblxuICBwdWJsaWMgY3VycmVudE1hdGNoaW5nTGluazogTGluayB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGN1cnJlbnRJdGVtOiBDb250ZXh0TWVudUdyYXBoRGF0YSB8IG51bGwgPSBudWxsO1xuXG4gIGVkaXROb2RlKCkge1xuICAgIHRoaXMuZWRpdE5vZGVDb250ZXh0TWVudUV2ZW50LmVtaXQodHJ1ZSk7XG4gIH1cblxuICBmaW5kTm9kZXMoKSB7XG4gICAgdGhpcy5maW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudUV2ZW50LmVtaXQoJ2ZpbmROb2RlcycpO1xuICB9XG5cbiAgY3JlYXRlTm9kZSgpIHtcbiAgICB0aGlzLmZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQuZW1pdCgnY3JlYXRlTm9kZScpO1xuICB9XG5cbiAgY3JlYXRlTGluaygpIHtcbiAgICBpZiAoIXRoaXMuY3VycmVudEl0ZW0pIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1NlbGVjdGVkIGdyYXBoIGRhdGEgaXMgcmVxdWlyZWQgdG8gY3JlYXRlIGEgbGluay4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBwYXlsb2FkID0ge1xuICAgICAgb3BlbjogdHJ1ZSxcbiAgICAgIGRhdGE6IHRoaXMuY3VycmVudEl0ZW0uc2VsZWN0ZWROb2Rlc1xuICAgIH07XG4gICAgdGhpcy5jcmVhdGVMaW5rQ29udGV4dE1lbnVFdmVudC5lbWl0KHBheWxvYWQpO1xuICB9XG5cbiAgZWRpdExpbmtMYWJlbCgpIHtcbiAgICB0aGlzLmVkaXRMaW5rTGFiZWxDb250ZXh0TWVudUV2ZW50LmVtaXQodHJ1ZSk7XG4gIH1cblxuICBlZGl0TGlua3MoKSB7XG4gICAgaWYgKHRoaXMuY3VycmVudE1hdGNoaW5nTGluaykge1xuICAgICAgdGhpcy5lZGl0TGlua3NDb250ZXh0TWVudUV2ZW50LmVtaXQoe1xuICAgICAgICBvcGVuOiB0cnVlLFxuICAgICAgICBkYXRhOiB0aGlzLmN1cnJlbnRNYXRjaGluZ0xpbmtcbiAgICAgIH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zb2xlLndhcm4oXCJObyBtYXRjaGluZyBsaW5rIHRvIGVkaXQuXCIpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBsaW5rc0V4aXN0ID0gKGl0ZW06IENvbnRleHRNZW51R3JhcGhEYXRhKTogYm9vbGVhbiA9PiB7XG4gICAgdGhpcy5jdXJyZW50SXRlbSA9IGl0ZW07XG4gICAgY29uc3QgbWF0Y2hpbmdMaW5rID0gdGhpcy5jaGVja0xpbmtCZXR3ZWVuU2VsZWN0ZWROb2RlcyhpdGVtKTtcblxuICAgIGlmIChtYXRjaGluZ0xpbmspIHtcbiAgICAgIHRoaXMuY3VycmVudE1hdGNoaW5nTGluayA9IG1hdGNoaW5nTGluaztcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmN1cnJlbnRNYXRjaGluZ0xpbmsgPSBudWxsO1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgfTtcblxuICBwdWJsaWMgbGlua3NEb05vdEV4aXN0ID0gKGl0ZW06IENvbnRleHRNZW51R3JhcGhEYXRhKTogYm9vbGVhbiA9PiB7XG4gICAgdGhpcy5jdXJyZW50SXRlbSA9IGl0ZW07XG4gICAgY29uc3QgbWF0Y2hpbmdMaW5rID0gdGhpcy5jaGVja0xpbmtCZXR3ZWVuU2VsZWN0ZWROb2RlcyhpdGVtKTtcblxuICAgIGlmICghbWF0Y2hpbmdMaW5rKSB7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9IGVsc2Uge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgfTtcbiAgXG4gIHByaXZhdGUgY2hlY2tMaW5rQmV0d2VlblNlbGVjdGVkTm9kZXMocGF5bG9hZDogQ29udGV4dE1lbnVHcmFwaERhdGEpOiBMaW5rIHwgbnVsbCB7XG4gICAgaWYgKCFwYXlsb2FkIHx8ICFwYXlsb2FkLnNlbGVjdGVkTm9kZXMpIHtcbiAgICAgIGNvbnNvbGUud2FybihcIlBheWxvYWQgb3Igc2VsZWN0ZWROb2RlcyBpcyB1bmRlZmluZWQuXCIpO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgY29uc3Qgc2VsZWN0ZWROb2RlcyA9IHBheWxvYWQuc2VsZWN0ZWROb2RlcztcbiAgICBjb25zdCBsaW5rcyA9IHBheWxvYWQuZ3JhcGhEYXRhLmxpbmtzO1xuXG4gICAgY29uc3Qgc291cmNlSWQgPSBzZWxlY3RlZE5vZGVzWzBdLmlkO1xuICAgIGNvbnN0IHRhcmdldElkID0gc2VsZWN0ZWROb2Rlc1sxXS5pZDtcblxuICAgIC8vIENoZWNrIGZvciBhIGxpbmsgaW4gYm90aCBkaXJlY3Rpb25zIChzb3VyY2UgLT4gdGFyZ2V0IG9yIHRhcmdldCAtPiBzb3VyY2UpXG4gICAgY29uc3QgbWF0Y2hpbmdMaW5rID0gbGlua3MuZmluZChcbiAgICAgIChsaW5rKSA9PlxuICAgICAgICAobGluay5zb3VyY2UgPT09IHNvdXJjZUlkICYmIGxpbmsudGFyZ2V0ID09PSB0YXJnZXRJZCkgfHxcbiAgICAgICAgKGxpbmsuc291cmNlID09PSB0YXJnZXRJZCAmJiBsaW5rLnRhcmdldCA9PT0gc291cmNlSWQpXG4gICAgKTtcblxuICAgIGlmIChtYXRjaGluZ0xpbmspIHtcbiAgICAgIHJldHVybiBtYXRjaGluZ0xpbms7XG4gICAgfSBlbHNlIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG59XG4iLCI8Y29udGV4dC1tZW51ICNlZGl0Tm9kZUNvbnRleHRNZW51PlxuICA8bmctdGVtcGxhdGUgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtIChleGVjdXRlKT1cImVkaXROb2RlKClcIj5cbiAgICBFZGl0IE5vZGUuLi5cbiAgPC9uZy10ZW1wbGF0ZT5cbjwvY29udGV4dC1tZW51PlxuXG48Y29udGV4dC1tZW51ICNmaW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudT5cbiAgPG5nLXRlbXBsYXRlIGNvbnRleHRNZW51SXRlbSBsZXQtaXRlbSAoZXhlY3V0ZSk9XCJmaW5kTm9kZXMoKVwiPlxuICAgIFNlYXJjaCBOb2Rlcy4uLlxuICA8L25nLXRlbXBsYXRlPlxuICA8bmctdGVtcGxhdGUgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtIChleGVjdXRlKT1cImNyZWF0ZU5vZGUoKVwiPlxuICAgIENyZWF0ZSBOb2RlLi4uXG4gIDwvbmctdGVtcGxhdGU+XG48L2NvbnRleHQtbWVudT5cblxuPGNvbnRleHQtbWVudSAjY3JlYXRlRWRpdExpbmtDb250ZXh0TWVudT5cbiAgPG5nLXRlbXBsYXRlIFt2aXNpYmxlXT1cImxpbmtzRG9Ob3RFeGlzdFwiIGNvbnRleHRNZW51SXRlbSBsZXQtaXRlbSAoZXhlY3V0ZSk9XCJjcmVhdGVMaW5rKClcIj5cbiAgICBDcmVhdGUgTGluay4uLlxuICA8L25nLXRlbXBsYXRlPlxuICA8bmctdGVtcGxhdGUgW3Zpc2libGVdPVwibGlua3NFeGlzdFwiIChleGVjdXRlKT1cImVkaXRMaW5rcygpXCIgY29udGV4dE1lbnVJdGVtIGxldC1pdGVtPlxuICAgIEVkaXQgTGlua3MuLi5cbiAgPC9uZy10ZW1wbGF0ZT5cbjwvY29udGV4dC1tZW51PlxuXG48Y29udGV4dC1tZW51ICNlZGl0TGlua0xhYmVsQ29udGV4dE1lbnU+XG4gIDxuZy10ZW1wbGF0ZSBjb250ZXh0TWVudUl0ZW0gbGV0LWl0ZW0gKGV4ZWN1dGUpPVwiZWRpdExpbmtMYWJlbCgpXCI+XG4gICAgRWRpdCBMaW5rIGxhYmVsLi4uXG4gIDwvbmctdGVtcGxhdGU+XG48L2NvbnRleHQtbWVudT4iXX0=