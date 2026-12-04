import { Component, EventEmitter, HostListener, Output } from '@angular/core';
import * as i0 from "@angular/core";
export class ContextMenusComponent {
    editNodeContextMenuEvent = new EventEmitter();
    findCreateNodesContextMenuEvent = new EventEmitter();
    createLinkContextMenuEvent = new EventEmitter();
    editLinkLabelContextMenuEvent = new EventEmitter();
    editLinksContextMenuEvent = new EventEmitter();
    menuType = null;
    menuPosition = { left: 0, top: 0 };
    menuItem = null;
    openMenu(menuType, event, item) {
        this.menuType = menuType;
        this.menuItem = item ?? null;
        this.menuPosition = {
            left: Math.max(0, Math.min(event.clientX, window.innerWidth - 200)),
            top: Math.max(0, Math.min(event.clientY, window.innerHeight - 120))
        };
    }
    closeMenu() {
        this.menuType = null;
        this.menuItem = null;
    }
    onDocumentClick() {
        this.closeMenu();
    }
    onEscape() {
        this.closeMenu();
    }
    editNode() {
        this.closeMenu();
        this.editNodeContextMenuEvent.emit(true);
    }
    findNodes() {
        this.closeMenu();
        this.findCreateNodesContextMenuEvent.emit('findNodes');
    }
    createNode() {
        this.closeMenu();
        this.findCreateNodesContextMenuEvent.emit('createNode');
    }
    createLink(item) {
        this.closeMenu();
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
        this.closeMenu();
        this.editLinkLabelContextMenuEvent.emit(true);
    }
    editLinks(item) {
        this.closeMenu();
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
    linksExist() {
        return this.checkLinkBetweenSelectedNodes(this.menuItem) !== null;
    }
    linksDoNotExist() {
        return this.menuItem !== null && this.checkLinkBetweenSelectedNodes(this.menuItem) === null;
    }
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
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "17.0.0", version: "18.2.14", type: ContextMenusComponent, selector: "app-context-menus", outputs: { editNodeContextMenuEvent: "editNodeContextMenuEvent", findCreateNodesContextMenuEvent: "findCreateNodesContextMenuEvent", createLinkContextMenuEvent: "createLinkContextMenuEvent", editLinkLabelContextMenuEvent: "editLinkLabelContextMenuEvent", editLinksContextMenuEvent: "editLinksContextMenuEvent" }, host: { listeners: { "document:click": "onDocumentClick()", "document:keydown.escape": "onEscape()" } }, ngImport: i0, template: "@if (menuType) {\n  <div\n    class=\"graph-context-menu\"\n    role=\"menu\"\n    aria-label=\"Graph actions\"\n    [style.left.px]=\"menuPosition.left\"\n    [style.top.px]=\"menuPosition.top\">\n    @if (menuType === 'node') {\n      <button type=\"button\" role=\"menuitem\" (click)=\"editNode()\">Edit Node...</button>\n    }\n    @if (menuType === 'background') {\n      <button type=\"button\" role=\"menuitem\" (click)=\"findNodes()\">Search Nodes...</button>\n      <button type=\"button\" role=\"menuitem\" (click)=\"createNode()\">Create Node...</button>\n    }\n    @if (menuType === 'links') {\n      @if (linksDoNotExist()) {\n        <button type=\"button\" role=\"menuitem\" (click)=\"createLink(menuItem)\">Create Link...</button>\n      }\n      @if (linksExist()) {\n        <button type=\"button\" role=\"menuitem\" (click)=\"editLinks(menuItem)\">Edit Links...</button>\n      }\n    }\n    @if (menuType === 'link-label') {\n      <button type=\"button\" role=\"menuitem\" (click)=\"editLinkLabel()\">Edit Link label...</button>\n    }\n  </div>\n}", styles: [".graph-context-menu{position:fixed;z-index:1050;display:flex;min-width:190px;max-height:calc(100vh - 16px);flex-direction:column;overflow-y:auto;padding:4px 0;border:1px solid #d5d5d5;border-radius:4px;background:#fff;box-shadow:0 4px 12px #0000002e}.graph-context-menu button{padding:7px 14px;border:0;background:transparent;color:#212529;font:inherit;text-align:left;white-space:nowrap}.graph-context-menu button:hover,.graph-context-menu button:focus-visible{outline:0;background:#f0f0f0}\n"] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: ContextMenusComponent, decorators: [{
            type: Component,
            args: [{ selector: 'app-context-menus', template: "@if (menuType) {\n  <div\n    class=\"graph-context-menu\"\n    role=\"menu\"\n    aria-label=\"Graph actions\"\n    [style.left.px]=\"menuPosition.left\"\n    [style.top.px]=\"menuPosition.top\">\n    @if (menuType === 'node') {\n      <button type=\"button\" role=\"menuitem\" (click)=\"editNode()\">Edit Node...</button>\n    }\n    @if (menuType === 'background') {\n      <button type=\"button\" role=\"menuitem\" (click)=\"findNodes()\">Search Nodes...</button>\n      <button type=\"button\" role=\"menuitem\" (click)=\"createNode()\">Create Node...</button>\n    }\n    @if (menuType === 'links') {\n      @if (linksDoNotExist()) {\n        <button type=\"button\" role=\"menuitem\" (click)=\"createLink(menuItem)\">Create Link...</button>\n      }\n      @if (linksExist()) {\n        <button type=\"button\" role=\"menuitem\" (click)=\"editLinks(menuItem)\">Edit Links...</button>\n      }\n    }\n    @if (menuType === 'link-label') {\n      <button type=\"button\" role=\"menuitem\" (click)=\"editLinkLabel()\">Edit Link label...</button>\n    }\n  </div>\n}", styles: [".graph-context-menu{position:fixed;z-index:1050;display:flex;min-width:190px;max-height:calc(100vh - 16px);flex-direction:column;overflow-y:auto;padding:4px 0;border:1px solid #d5d5d5;border-radius:4px;background:#fff;box-shadow:0 4px 12px #0000002e}.graph-context-menu button{padding:7px 14px;border:0;background:transparent;color:#212529;font:inherit;text-align:left;white-space:nowrap}.graph-context-menu button:hover,.graph-context-menu button:focus-visible{outline:0;background:#f0f0f0}\n"] }]
        }], propDecorators: { editNodeContextMenuEvent: [{
                type: Output
            }], findCreateNodesContextMenuEvent: [{
                type: Output
            }], createLinkContextMenuEvent: [{
                type: Output
            }], editLinkLabelContextMenuEvent: [{
                type: Output
            }], editLinksContextMenuEvent: [{
                type: Output
            }], onDocumentClick: [{
                type: HostListener,
                args: ['document:click']
            }], onEscape: [{
                type: HostListener,
                args: ['document:keydown.escape']
            }] } });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiY29udGV4dC1tZW51cy5jb21wb25lbnQuanMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQudHMiLCIuLi8uLi8uLi8uLi8uLi8uLi8uLi8uLi9wcm9qZWN0cy9uZ3gtcmVsYXRpb25zaGlwLXZpc3VhbGlzZXItbGliL2xpYi92aXN1YWxpc2VyL2NvbnRleHQtbWVudXMvY29udGV4dC1tZW51cy5jb21wb25lbnQuaHRtbCJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSxPQUFPLEVBQUUsU0FBUyxFQUFFLFlBQVksRUFBRSxZQUFZLEVBQUUsTUFBTSxFQUFFLE1BQU0sZUFBZSxDQUFDOztBQWU5RSxNQUFNLE9BQU8scUJBQXFCO0lBQ3RCLHdCQUF3QixHQUFHLElBQUksWUFBWSxFQUFXLENBQUM7SUFDdkQsK0JBQStCLEdBQUcsSUFBSSxZQUFZLEVBQThCLENBQUM7SUFDakYsMEJBQTBCLEdBQUcsSUFBSSxZQUFZLEVBQW1DLENBQUM7SUFDakYsNkJBQTZCLEdBQUcsSUFBSSxZQUFZLEVBQVcsQ0FBQztJQUM1RCx5QkFBeUIsR0FBRyxJQUFJLFlBQVksRUFBaUMsQ0FBQztJQUVqRixRQUFRLEdBQTJCLElBQUksQ0FBQztJQUN4QyxZQUFZLEdBQUcsRUFBRSxJQUFJLEVBQUUsQ0FBQyxFQUFFLEdBQUcsRUFBRSxDQUFDLEVBQUUsQ0FBQztJQUNuQyxRQUFRLEdBQWdDLElBQUksQ0FBQztJQUU3QyxRQUFRLENBQUMsUUFBeUIsRUFBRSxLQUFpQixFQUFFLElBQTJCO1FBQ3ZGLElBQUksQ0FBQyxRQUFRLEdBQUcsUUFBUSxDQUFDO1FBQ3pCLElBQUksQ0FBQyxRQUFRLEdBQUcsSUFBSSxJQUFJLElBQUksQ0FBQztRQUM3QixJQUFJLENBQUMsWUFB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cG9ydCB7IENvbXBvbmVudCwgRXZlbnRFbWl0dGVyLCBIb3N0TGlzdGVuZXIsIE91dHB1dCB9IGZyb20gJ0Bhbmd1bGFyL2NvcmUnO1xuaW1wb3J0IHsgRGF0YSwgTGluaywgTm9kZSB9IGZyb20gJy4uLy4uL21vZGVscy9kYXRhLmludGVyZmFjZSc7XG5cbmludGVyZmFjZSBDb250ZXh0TWVudUdyYXBoRGF0YSB7XG4gIGdyYXBoRGF0YTogRGF0YTtcbiAgc2VsZWN0ZWROb2RlczogTm9kZVtdO1xufVxuXG50eXBlIENvbnRleHRNZW51VHlwZSA9ICdub2RlJyB8ICdiYWNrZ3JvdW5kJyB8ICdsaW5rcycgfCAnbGluay1sYWJlbCc7XG5cbkBDb21wb25lbnQoe1xuICBzZWxlY3RvcjogJ2FwcC1jb250ZXh0LW1lbnVzJyxcbiAgdGVtcGxhdGVVcmw6ICcuL2NvbnRleHQtbWVudXMuY29tcG9uZW50Lmh0bWwnLFxuICBzdHlsZVVybHM6IFsnLi9jb250ZXh0LW1lbnVzLmNvbXBvbmVudC5zY3NzJ11cbn0pXG5leHBvcnQgY2xhc3MgQ29udGV4dE1lbnVzQ29tcG9uZW50IHtcbiAgQE91dHB1dCgpIGVkaXROb2RlQ29udGV4dE1lbnVFdmVudCA9IG5ldyBFdmVudEVtaXR0ZXI8Ym9vbGVhbj4oKTtcbiAgQE91dHB1dCgpIGZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPCdmaW5kTm9kZXMnIHwgJ2NyZWF0ZU5vZGUnPigpO1xuICBAT3V0cHV0KCkgY3JlYXRlTGlua0NvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPHsgb3BlbjogYm9vbGVhbjsgZGF0YTogTm9kZVtdIH0+KCk7XG4gIEBPdXRwdXQoKSBlZGl0TGlua0xhYmVsQ29udGV4dE1lbnVFdmVudCA9IG5ldyBFdmVudEVtaXR0ZXI8Ym9vbGVhbj4oKTtcbiAgQE91dHB1dCgpIGVkaXRMaW5rc0NvbnRleHRNZW51RXZlbnQgPSBuZXcgRXZlbnRFbWl0dGVyPHsgb3BlbjogYm9vbGVhbjsgZGF0YTogTGluayB9PigpO1xuXG4gIHB1YmxpYyBtZW51VHlwZTogQ29udGV4dE1lbnVUeXBlIHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyBtZW51UG9zaXRpb24gPSB7IGxlZnQ6IDAsIHRvcDogMCB9O1xuICBwdWJsaWMgbWVudUl0ZW06IENvbnRleHRNZW51R3JhcGhEYXRhIHwgbnVsbCA9IG51bGw7XG5cbiAgcHVibGljIG9wZW5NZW51KG1lbnVUeXBlOiBDb250ZXh0TWVudVR5cGUsIGV2ZW50OiBNb3VzZUV2ZW50LCBpdGVtPzogQ29udGV4dE1lbnVHcmFwaERhdGEpOiB2b2lkIHtcbiAgICB0aGlzLm1lbnVUeXBlID0gbWVudVR5cGU7XG4gICAgdGhpcy5tZW51SXRlbSA9IGl0ZW0gPz8gbnVsbDtcbiAgICB0aGlzLm1lbnVQb3NpdGlvbiA9IHtcbiAgICAgIGxlZnQ6IE1hdGgubWF4KDAsIE1hdGgubWluKGV2ZW50LmNsaWVudFgsIHdpbmRvdy5pbm5lcldpZHRoIC0gMjAwKSksXG4gICAgICB0b3A6IE1hdGgubWF4KDAsIE1hdGgubWluKGV2ZW50LmNsaWVudFksIHdpbmRvdy5pbm5lckhlaWdodCAtIDEyMCkpXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBjbG9zZU1lbnUoKTogdm9pZCB7XG4gICAgdGhpcy5tZW51VHlwZSA9IG51bGw7XG4gICAgdGhpcy5tZW51SXRlbSA9IG51bGw7XG4gIH1cblxuICBASG9zdExpc3RlbmVyKCdkb2N1bWVudDpjbGljaycpXG4gIHB1YmxpYyBvbkRvY3VtZW50Q2xpY2soKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZU1lbnUoKTtcbiAgfVxuXG4gIEBIb3N0TGlzdGVuZXIoJ2RvY3VtZW50OmtleWRvd24uZXNjYXBlJylcbiAgcHVibGljIG9uRXNjYXBlKCk6IHZvaWQge1xuICAgIHRoaXMuY2xvc2VNZW51KCk7XG4gIH1cblxuICBlZGl0Tm9kZSgpIHtcbiAgICB0aGlzLmNsb3NlTWVudSgpO1xuICAgIHRoaXMuZWRpdE5vZGVDb250ZXh0TWVudUV2ZW50LmVtaXQodHJ1ZSk7XG4gIH1cblxuICBmaW5kTm9kZXMoKSB7XG4gICAgdGhpcy5jbG9zZU1lbnUoKTtcbiAgICB0aGlzLmZpbmRDcmVhdGVOb2Rlc0NvbnRleHRNZW51RXZlbnQuZW1pdCgnZmluZE5vZGVzJyk7XG4gIH1cblxuICBjcmVhdGVOb2RlKCkge1xuICAgIHRoaXMuY2xvc2VNZW51KCk7XG4gICAgdGhpcy5maW5kQ3JlYXRlTm9kZXNDb250ZXh0TWVudUV2ZW50LmVtaXQoJ2NyZWF0ZU5vZGUnKTtcbiAgfVxuXG4gIGNyZWF0ZUxpbmsoaXRlbTogQ29udGV4dE1lbnVHcmFwaERhdGEgfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZU1lbnUoKTtcbiAgICBpZiAoIWl0ZW0gfHwgaXRlbS5zZWxlY3RlZE5vZGVzLmxlbmd0aCAhPT0gMikge1xuICAgICAgY29uc29sZS5lcnJvcignRXhhY3RseSB0d28gc2VsZWN0ZWQgbm9kZXMgYXJlIHJlcXVpcmVkIHRvIGNyZWF0ZSBhIGxpbmsuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgcGF5bG9hZCA9IHtcbiAgICAgIG9wZW46IHRydWUsXG4gICAgICBkYXRhOiBpdGVtLnNlbGVjdGVkTm9kZXNcbiAgICB9O1xuICAgIHRoaXMuY3JlYXRlTGlua0NvbnRleHRNZW51RXZlbnQuZW1pdChwYXlsb2FkKTtcbiAgfVxuXG4gIGVkaXRMaW5rTGFiZWwoKSB7XG4gICAgdGhpcy5jbG9zZU1lbnUoKTtcbiAgICB0aGlzLmVkaXRMaW5rTGFiZWxDb250ZXh0TWVudUV2ZW50LmVtaXQodHJ1ZSk7XG4gIH1cblxuICBlZGl0TGlua3MoaXRlbTogQ29udGV4dE1lbnVHcmFwaERhdGEgfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy5jbG9zZU1lbnUoKTtcbiAgICBjb25zdCBtYXRjaGluZ0xpbmsgPSB0aGlzLmNoZWNrTGlua0JldHdlZW5TZWxlY3RlZE5vZGVzKGl0ZW0pO1xuICAgIGlmIChtYXRjaGluZ0xpbmspIHtcbiAgICAgIHRoaXMuZWRpdExpbmtzQ29udGV4dE1lbnVFdmVudC5lbWl0KHtcbiAgICAgICAgb3BlbjogdHJ1ZSxcbiAgICAgICAgZGF0YTogbWF0Y2hpbmdMaW5rXG4gICAgICB9KTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc29sZS53YXJuKFwiTm8gbWF0Y2hpbmcgbGluayB0byBlZGl0LlwiKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgbGlua3NFeGlzdCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5jaGVja0xpbmtCZXR3ZWVuU2VsZWN0ZWROb2Rlcyh0aGlzLm1lbnVJdGVtKSAhPT0gbnVsbDtcbiAgfVxuXG4gIHB1YmxpYyBsaW5rc0RvTm90RXhpc3QoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWVudUl0ZW0gIT09IG51bGwgJiYgdGhpcy5jaGVja0xpbmtCZXR3ZWVuU2VsZWN0ZWROb2Rlcyh0aGlzLm1lbnVJdGVtKSA9PT0gbnVsbDtcbiAgfVxuICBcbiAgcHJpdmF0ZSBjaGVja0xpbmtCZXR3ZWVuU2VsZWN0ZWROb2RlcyhwYXlsb2FkOiBDb250ZXh0TWVudUdyYXBoRGF0YSB8IG51bGwpOiBMaW5rIHwgbnVsbCB7XG4gICAgaWYgKCFwYXlsb2FkIHx8IHBheWxvYWQuc2VsZWN0ZWROb2Rlcy5sZW5ndGggIT09IDIpIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGNvbnN0IHNlbGVjdGVkTm9kZXMgPSBwYXlsb2FkLnNlbGVjdGVkTm9kZXM7XG4gICAgY29uc3QgbGlua3MgPSBwYXlsb2FkLmdyYXBoRGF0YS5saW5rcztcblxuICAgIGNvbnN0IHNvdXJjZUlkID0gc2VsZWN0ZWROb2Rlc1swXS5pZDtcbiAgICBjb25zdCB0YXJnZXRJZCA9IHNlbGVjdGVkTm9kZXNbMV0uaWQ7XG5cbiAgICAvLyBDaGVjayBmb3IgYSBsaW5rIGluIGJvdGggZGlyZWN0aW9ucyAoc291cmNlIC0+IHRhcmdldCBvciB0YXJnZXQgLT4gc291cmNlKVxuICAgIGNvbnN0IG1hdGNoaW5nTGluayA9IGxpbmtzLmZpbmQoXG4gICAgICAobGluaykgPT5cbiAgICAgICAgKGxpbmsuc291cmNlID09PSBzb3VyY2VJZCAmJiBsaW5rLnRhcmdldCA9PT0gdGFyZ2V0SWQpIHx8XG4gICAgICAgIChsaW5rLnNvdXJjZSA9PT0gdGFyZ2V0SWQgJiYgbGluay50YXJnZXQgPT09IHNvdXJjZUlkKVxuICAgICk7XG5cbiAgICBpZiAobWF0Y2hpbmdMaW5rKSB7XG4gICAgICByZXR1cm4gbWF0Y2hpbmdMaW5rO1xuICAgIH0gZWxzZSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxufVxuIiwiQGlmIChtZW51VHlwZSkge1xuICA8ZGl2XG4gICAgY2xhc3M9XCJncmFwaC1jb250ZXh0LW1lbnVcIlxuICAgIHJvbGU9XCJtZW51XCJcbiAgICBhcmlhLWxhYmVsPVwiR3JhcGggYWN0aW9uc1wiXG4gICAgW3N0eWxlLmxlZnQucHhdPVwibWVudVBvc2l0aW9uLmxlZnRcIlxuICAgIFtzdHlsZS50b3AucHhdPVwibWVudVBvc2l0aW9uLnRvcFwiPlxuICAgIEBpZiAobWVudVR5cGUgPT09ICdub2RlJykge1xuICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgcm9sZT1cIm1lbnVpdGVtXCIgKGNsaWNrKT1cImVkaXROb2RlKClcIj5FZGl0IE5vZGUuLi48L2J1dHRvbj5cbiAgICB9XG4gICAgQGlmIChtZW51VHlwZSA9PT0gJ2JhY2tncm91bmQnKSB7XG4gICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiByb2xlPVwibWVudWl0ZW1cIiAoY2xpY2spPVwiZmluZE5vZGVzKClcIj5TZWFyY2ggTm9kZXMuLi48L2J1dHRvbj5cbiAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIHJvbGU9XCJtZW51aXRlbVwiIChjbGljayk9XCJjcmVhdGVOb2RlKClcIj5DcmVhdGUgTm9kZS4uLjwvYnV0dG9uPlxuICAgIH1cbiAgICBAaWYgKG1lbnVUeXBlID09PSAnbGlua3MnKSB7XG4gICAgICBAaWYgKGxpbmtzRG9Ob3RFeGlzdCgpKSB7XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIHJvbGU9XCJtZW51aXRlbVwiIChjbGljayk9XCJjcmVhdGVMaW5rKG1lbnVJdGVtKVwiPkNyZWF0ZSBMaW5rLi4uPC9idXR0b24+XG4gICAgICB9XG4gICAgICBAaWYgKGxpbmtzRXhpc3QoKSkge1xuICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiByb2xlPVwibWVudWl0ZW1cIiAoY2xpY2spPVwiZWRpdExpbmtzKG1lbnVJdGVtKVwiPkVkaXQgTGlua3MuLi48L2J1dHRvbj5cbiAgICAgIH1cbiAgICB9XG4gICAgQGlmIChtZW51VHlwZSA9PT0gJ2xpbmstbGFiZWwnKSB7XG4gICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiByb2xlPVwibWVudWl0ZW1cIiAoY2xpY2spPVwiZWRpdExpbmtMYWJlbCgpXCI+RWRpdCBMaW5rIGxhYmVsLi4uPC9idXR0b24+XG4gICAgfVxuICA8L2Rpdj5cbn0iXX0=