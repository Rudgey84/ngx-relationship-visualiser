import { Component, ViewChild, Output, EventEmitter } from '@angular/core';
import { ContextMenuComponent } from '@kreash/ngx-contextmenu';
import { Data, Link, Node } from '../../models/data.interface';

interface ContextMenuGraphData {
  graphData: Data;
  selectedNodes: Node[];
}

@Component({
  selector: 'app-context-menus',
  templateUrl: './context-menus.component.html'
})
export class ContextMenusComponent {
  @ViewChild('editNodeContextMenu') editNodeContextMenu: ContextMenuComponent;
  @ViewChild('findCreateNodesContextMenu') findCreateNodesContextMenu: ContextMenuComponent;
  @ViewChild('createEditLinkContextMenu') createEditLinkContextMenu: ContextMenuComponent;
  @ViewChild('editLinkLabelContextMenu') editLinkLabelContextMenu: ContextMenuComponent;

  @Output() editNodeContextMenuEvent = new EventEmitter<boolean>();
  @Output() findCreateNodesContextMenuEvent = new EventEmitter<'findNodes' | 'createNode'>();
  @Output() createLinkContextMenuEvent = new EventEmitter<{ open: boolean; data: Node[] }>();
  @Output() editLinkLabelContextMenuEvent = new EventEmitter<boolean>();
  @Output() editLinksContextMenuEvent = new EventEmitter<{ open: boolean; data: Link }>();

  public currentMatchingLink: Link | null = null;
  private currentItem: ContextMenuGraphData | null = null;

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
    } else {
      console.warn("No matching link to edit.");
    }
  }

  public linksExist = (item: ContextMenuGraphData): boolean => {
    this.currentItem = item;
    const matchingLink = this.checkLinkBetweenSelectedNodes(item);

    if (matchingLink) {
      this.currentMatchingLink = matchingLink;
      return true;
    } else {
      this.currentMatchingLink = null;
      return false;
    }
  };

  public linksDoNotExist = (item: ContextMenuGraphData): boolean => {
    this.currentItem = item;
    const matchingLink = this.checkLinkBetweenSelectedNodes(item);

    if (!matchingLink) {
      return true;
    } else {
      return false;
    }
  };
  
  private checkLinkBetweenSelectedNodes(payload: ContextMenuGraphData): Link | null {
    if (!payload || !payload.selectedNodes) {
      console.warn("Payload or selectedNodes is undefined.");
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
