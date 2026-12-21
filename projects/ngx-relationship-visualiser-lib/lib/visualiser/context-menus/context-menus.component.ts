import { Component, EventEmitter, HostListener, Output, ChangeDetectionStrategy } from '@angular/core';
import { Data, Link, Node } from '../../models/data.interface';

interface ContextMenuGraphData {
  graphData: Data;
  selectedNodes: Node[];
}

type ContextMenuType = 'node' | 'background' | 'links' | 'link-label';

@Component({
    selector: 'app-context-menus',
    templateUrl: './context-menus.component.html',
    styleUrls: ['./context-menus.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ContextMenusComponent {
  @Output() editNodeContextMenuEvent = new EventEmitter<boolean>();
  @Output() findCreateNodesContextMenuEvent = new EventEmitter<'findNodes' | 'createNode'>();
  @Output() createLinkContextMenuEvent = new EventEmitter<{ open: boolean; data: Node[] }>();
  @Output() editLinkLabelContextMenuEvent = new EventEmitter<boolean>();
  @Output() editLinksContextMenuEvent = new EventEmitter<{ open: boolean; data: Link }>();

  public menuType: ContextMenuType | null = null;
  public menuPosition = { left: 0, top: 0 };
  public menuItem: ContextMenuGraphData | null = null;

  public openMenu(menuType: ContextMenuType, event: MouseEvent, item?: ContextMenuGraphData): void {
    this.menuType = menuType;
    this.menuItem = item ?? null;
    this.menuPosition = {
      left: Math.max(0, Math.min(event.clientX, window.innerWidth - 200)),
      top: Math.max(0, Math.min(event.clientY, window.innerHeight - 120))
    };
  }

  public closeMenu(): void {
    this.menuType = null;
    this.menuItem = null;
  }

  @HostListener('document:click')
  public onDocumentClick(): void {
    this.closeMenu();
  }

  @HostListener('document:keydown.escape')
  public onEscape(): void {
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

  createLink(item: ContextMenuGraphData | null): void {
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

  editLinks(item: ContextMenuGraphData | null): void {
    this.closeMenu();
    const matchingLink = this.checkLinkBetweenSelectedNodes(item);
    if (matchingLink) {
      this.editLinksContextMenuEvent.emit({
        open: true,
        data: matchingLink
      });
    } else {
      console.warn("No matching link to edit.");
    }
  }

  public linksExist(): boolean {
    return this.checkLinkBetweenSelectedNodes(this.menuItem) !== null;
  }

  public linksDoNotExist(): boolean {
    return this.menuItem !== null && this.checkLinkBetweenSelectedNodes(this.menuItem) === null;
  }
  
  private checkLinkBetweenSelectedNodes(payload: ContextMenuGraphData | null): Link | null {
    if (!payload || payload.selectedNodes.length !== 2) {
      return null;
    }

    const selectedNodes = payload.selectedNodes;
    const links = payload.graphData.links;

    const sourceId = selectedNodes[0].id;
    const targetId = selectedNodes[1].id;

    // Check for a link in both directions (source -> target or target -> source)
    const matchingLink = links.find(
      (link) =>
        (link.source === sourceId && link.target === targetId) ||
        (link.source === targetId && link.target === sourceId)
    );

    if (matchingLink) {
      return matchingLink;
    } else {
      return null;
    }
  }

}
