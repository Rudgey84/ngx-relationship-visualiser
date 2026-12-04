import {
  Component,
  ViewChild,
  ElementRef,
  Input,
  Output,
  EventEmitter,
  OnInit,
  AfterViewInit,
} from '@angular/core';
import { VisualiserGraphService } from '../services/visualiser-graph.service';
import { DagreNodesOnlyLayout } from '../services/dagre-layout.service';
import { ContextMenuService } from '@kreash/ngx-contextmenu';
import { ContextMenusComponent } from '../context-menus/context-menus.component';
import { Data, EditLinksData, Link, Node, Relationship } from '../../models/data.interface';
import { ModalsComponent } from '../modals/modals.component';
import { EditLinkFormData } from '../modals/modals.component';
import { DexieService } from '../../db/graphDatabase';
import Swal from 'sweetalert2'

interface SelectedVisualiserLink {
  label?: string | string[];
  labelIndex?: number;
  source: string | Node;
  target: string | Node;
}

@Component({
  selector: 'visualiser-graph',
  templateUrl: "./visualiser-graph.component.html",
  styleUrls: ["./visualiser-graph.component.scss"],
})
export class VisualiserGraphComponent implements OnInit, AfterViewInit {
  @ViewChild('svgId') graphElement!: ElementRef<SVGSVGElement>;
  @ViewChild(ContextMenusComponent) public contextMenu!: ContextMenusComponent;
  @Output() saveGraphDataEvent = new EventEmitter<Data>();
  public selectedNodesArray: Node[] = [];
  public selectedNodeId: string | null = null;
  public selectedLinkArray: SelectedVisualiserLink[] = [];
  public saveGraphData: Data | null = null;
  public width = 0;
  public showSearch: boolean = false;
  public savedGraphData: Data | null = null;
  public dataId = '';
  public showConfirmation: boolean = false;
  public buttonBarRightPosition: string | null = '0';
  public editLinksData: EditLinksData | null = null;
  public editNodeData: Node | null = null;
  @Input() readOnly: boolean = false;
  @Input() zoom: boolean = true;
  @Input() controls: boolean = true;
  @Input() zoomToFit: boolean = false;
  @ViewChild(ModalsComponent) public modalsComponent!: ModalsComponent;
  constructor(
    readonly visualiserGraphService: VisualiserGraphService,
    readonly contextMenuService: ContextMenuService,
    readonly dagreNodesOnlyLayout: DagreNodesOnlyLayout,
    private dexieService: DexieService
  ) { }

  @Input()
  set data(data: Data) {
    if (!data || !data.dataId) {
      console.error('Invalid data input');
      return;
    }

    this.savedGraphData = data;
    this.dataId = data.dataId;

    // Timeout: The input arrives before the svg is rendered, therefore the nativeElement does not exist
    setTimeout(async () => {
      this.dagreNodesOnlyLayout.renderLayout(data);
      // Take a copy of input for reset
      await this.dexieService.saveGraphData(data);

      this.visualiserGraphService.update(
        data,
        this.graphElement.nativeElement,
        this.zoom,
        this.zoomToFit
      );
    }, 500);
  }

  public ngOnInit() {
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
    this.visualiserGraphService.selectedNodesArray.subscribe(
      (selectedNodesArray) => {
        this.selectedNodesArray = selectedNodesArray;
      }
    );

    // Subscribe to the double-click node payload
    this.visualiserGraphService.dblClickNodePayload.subscribe(
      (dblClickNodePayload) => {
        this.selectedNodeId = dblClickNodePayload[0]?.id ?? null;
        if(!this.readOnly) {
        this.handleEditNodesEvent(true);
        }
      }
    );

    // Subscribe to the double-click Link payload
    this.visualiserGraphService.dblClickLinkPayload.subscribe(
      (dblClickLinkPayload) => {
        this.selectedLinkArray = dblClickLinkPayload;
        if(!this.readOnly) {
        this.onEditLinkLabel();
        }
      }
    );

    this.visualiserGraphService.selectedLinkArray.subscribe(
      (selectedLinkArray) => {
        this.selectedLinkArray = selectedLinkArray;
      }
    );
  }

  public toggleSearch() {
    this.showSearch = !this.showSearch;

    if (this.showSearch) {
      setTimeout(() => {
        const field = document.querySelector('#searchInput') as HTMLInputElement;
        if (field) {
          field.focus();
          field.setSelectionRange(0, 0);
        } else {
          console.error('Search input not found.');
        }
      }, 0);
    }
  }

  public onResize(): void {
    this.updateWidth();
  }

  public updateWidth(): void {
    const page = document.getElementById('pageId');
    if (!page) {
      throw new Error('The graph page element is unavailable.');
    }
    this.width = page.offsetWidth;
  }

  public async visualiserContextMenus(event: MouseEvent): Promise<void> {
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
    if (!(targetEl instanceof Element)) {
      return;
    }
    const localName = targetEl.localName;
    const parentElement = targetEl.parentElement as (Element & { __data__?: Node }) | null;
    const parentNodeId = parentElement?.id ?? '';
    const data = parentElement?.__data__;
    this.selectedNodeId = targetEl.id || data?.id || null;

    let selectedNodesContext: { graphData: Data; selectedNodes: Node[] } | undefined;
    if (this.selectedNodesArray.length === 2) {
      contextMenu = this.contextMenu.createEditLinkContextMenu;
      selectedNodesContext = {
        graphData: this.savedGraphData,
        selectedNodes: this.selectedNodesArray
      };
      item = selectedNodesContext;
    } else {
      if (localName === 'text' || localName === 'image' || parentNodeId === 'nodeText') {
        contextMenu = this.contextMenu.editNodeContextMenu;
        item = this.selectedNodeId;
      } else if (localName === 'textPath') {
        contextMenu = this.contextMenu.editLinkLabelContextMenu;
        item = this.selectedLinkArray;
      } else if (localName === 'svg') {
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
    const updatedData = await this.dexieService.getGraphData(this.dataId);
    if (selectedNodesContext) {
      selectedNodesContext.graphData = updatedData;
    }
  }

  public dismissContextMenu(event: MouseEvent): void {
    this.contextMenuService.closeAllContextMenus({ eventType: 'cancel', event });
  }

  public findCreateNodesEvent(action: string): void {
    if (action === 'findNodes') {
      this.toggleSearch();
    } else if (action === 'createNode') {
      this.opencreateNodeModal();
    }
  }

  private opencreateNodeModal(): void {
    this.modalsComponent.openModal(this.modalsComponent.createNodeModal);
  }

  public async onConfirmSave(): Promise<void> {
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

        if (!this.saveGraphData) {
          console.error('Graph data is unavailable to save.');
          return;
        }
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

  public async onCreateEditNode(nodeData: { payload: Node; source: string }): Promise<void> {
    if (!this.savedGraphData) {
      console.error('savedGraphData is not set');
      return;
    }
  
    const data = await this.dexieService.getGraphData(this.dataId);
    const { payload, source } = nodeData;
  
    // Check if the node already exists
    const existingNodeIndex = data.nodes.findIndex(node => node.id === payload.id);
  
    if (existingNodeIndex === -1) {
      // Generate a unique numeric ID for the new node
      let newId: number;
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
        } else {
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

  public async onCreateEditLink(linkData: { payload: EditLinkFormData; source: string }): Promise<void> {
    if (!this.savedGraphData) {
      console.error('savedGraphData is not set');
      return;
    }
    const { payload, source } = linkData;
    const data = await this.dexieService.getGraphData(this.dataId);
    const editLinksData = this.editLinksData;
    let sourceNode: Node | undefined;
    let targetNode: Node | undefined;

    if (Array.isArray(editLinksData) && editLinksData.length === 2) {
      // The create-link dialog retains the exact nodes it was opened for.
      [sourceNode, targetNode] = [...editLinksData].sort((a, b) => Number(a.id) - Number(b.id));
    } else if (editLinksData && !Array.isArray(editLinksData)) {
      sourceNode = data.nodes.find(node => node.id === editLinksData.source);
      targetNode = data.nodes.find(node => node.id === editLinksData.target);
    }

    if (!sourceNode || !targetNode) {
      console.error('Exactly two valid nodes are required to create or edit a link.');
      return;
    }

    // Find the next available labelIndex
    const allIndexes = data.links.reduce<number[]>((acc, link) => {
      return acc.concat(link.relationships.map(rel => rel.labelIndex));
    }, []);
    let nextIndex = Math.max(...allIndexes, 0) + 1;

    // Map over the labels and linkIcon values, assuming each label has a corresponding linkIcon
    const relationships: Relationship[] = payload.label.map((item) => ({
      labelIndex: item.labelIndex !== undefined ? item.labelIndex : nextIndex++,
      label: item.label,
      source: sourceNode.id,
      target: targetNode.id,
      linkIcon: item.linkIcon
    }));

    const newLink: Link = {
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
          const existingLinkIndex = data.links.findIndex(link =>
            link.linkId === `${sourceNode.id}_${targetNode.id}` || link.linkId === `${targetNode.id}_${sourceNode.id}`
          );
          if (existingLinkIndex !== -1) {
            data.links[existingLinkIndex] = newLink;
          } else {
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

  public async onDeleteNode() {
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
    }).then(async(result) => {
      if (result.isConfirmed) {
        const data = await this.dexieService.getGraphData(this.dataId);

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

  public async onDeleteLink(linkId: string): Promise<void> {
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
    }).then(async(result) => {
      if (result.isConfirmed) {

        const data = await this.dexieService.getGraphData(this.dataId);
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

  public async onEditLinkLabel() {
    if (!this.savedGraphData) {
      console.error('savedGraphData is not set');
      return;
    }
    const selectedLink = this.selectedLinkArray[0];
    if (!selectedLink) {
      console.error('Selected link data is unavailable.');
      return;
    }
    const inputValue = Array.isArray(selectedLink.label)
      ? selectedLink.label.join(', ')
      : selectedLink.label ?? '';
    const sourceId = typeof selectedLink.source === 'string'
      ? selectedLink.source
      : selectedLink.source.id;
    const targetId = typeof selectedLink.target === 'string'
      ? selectedLink.target
      : selectedLink.target.id;
    Swal.fire({
      title: "Editing a link label will save graph data, are you sure?",
      input: "text",
      inputValue,
      inputValidator: (value) =>
        value.trim().length > 0 ? undefined : "A link label must contain at least one character.",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Update link label"
    }).then(async (result) => {
      if (result.isConfirmed) {
          if (typeof result.value !== 'string') {
            console.error('The updated link label is invalid.');
            return;
          }
          selectedLink.label = result.value;

          // Retrieve the saved graph data from Dexie
          const data = await this.dexieService.getGraphData(this.dataId);

          // Find the link in the data using source and target IDs
          const link = data.links.find(link =>
            (link.source === sourceId && link.target === targetId) ||
            (link.source === targetId && link.target === sourceId)
          );

          if (link) {
            // Find the relationship with the same labelIndex
            const relationship = link.relationships.find(rel => rel.labelIndex === selectedLink.labelIndex);
            if (relationship) {
              // Update the label in the matched object
              relationship.label = result.value;
            }
            this.data = data;
            this.saveGraphDataEvent.emit(data);
          } else {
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

  public handleEditLinksEvent(event: { open: boolean; data: Link }) {
    if (event.open) {
      this.editLinksData = { ...event.data, dataId: this.dataId };
      this.modalsComponent.openModal(this.modalsComponent.editLinksModal, this.editLinksData);
    }
  }

  public handleCreateLinksEvent(event: { open: boolean; data: Node[] }) {
    if (event.open) {
      // Make sure that the source is always the smaller ID
      const sortedData = event.data.sort((a, b) => Number(a.id) - Number(b.id));
      this.editLinksData = Object.assign(sortedData, { dataId: this.dataId });
      this.modalsComponent.openModal(this.modalsComponent.createLinkModal, this.editLinksData);
    }
  }

  public async handleEditNodesEvent(event: boolean): Promise<void> {
    if (event) {
      this.modalsComponent.openModal(this.modalsComponent.editNodeModal);
      const data = await this.dexieService.getGraphData(this.dataId);
      this.editNodeData = data.nodes.find(node => node.id === this.selectedNodeId) || null;
    }
  }

  public async resetGraph(): Promise<void> {
    if (!this.savedGraphData) {
      console.error('savedGraphData is not set');
      return;
    }

    const data = await this.dexieService.getGraphData(this.dataId);
    this.disableButtons(true);
    this.visualiserGraphService.resetGraph(
      data,
      this.graphElement.nativeElement,
      this.zoom,
      this.zoomToFit
    );
  }

  public async applyLayout(): Promise<void> {
    if (!this.savedGraphData) {
      console.error('savedGraphData is not set');
      return;
    }

    const data = await this.dexieService.getGraphData(this.dataId);
    const newDagreLayout = this.dagreNodesOnlyLayout.initRenderLayout(data);

    this.visualiserGraphService.resetGraph(
      newDagreLayout,
      this.graphElement.nativeElement,
      this.zoom,
      this.zoomToFit
    );
    this.enableButtons();
  }

  private disableButtons(disabled: boolean): void {
    document.querySelectorAll('#save_graph, #reset_graph').forEach(btn => {
      btn.setAttribute('disabled', String(disabled));
    });
  }

  private enableButtons(): void {
    const saveBtn = document.getElementById('save_graph');
    const resetBtn = document.getElementById('reset_graph');
    if (!saveBtn || !resetBtn) {
      console.error('Graph action buttons are unavailable.');
      return;
    }
    saveBtn.removeAttribute('disabled');
    resetBtn.removeAttribute('disabled');
  }

  public ngAfterViewInit(): void {
    this.registerDragElement();
  }

  private registerDragElement(): void {
    const elmnt = document.getElementById('draggable');
    if (!elmnt) {
      console.error('Draggable graph controls are unavailable.');
      return;
    }
    let pos1 = 0,
      pos2 = 0,
      pos3 = 0,
      pos4 = 0;

    const dragMouseDown = (e: MouseEvent): void => {
      // Prevent any default behavior
      e.preventDefault();

      // Get the mouse cursor position at startup
      pos3 = e.clientX;
      pos4 = e.clientY;

      // Set up mouse event listeners
      document.onmouseup = closeDragElement;
      document.onmousemove = elementDrag;
    };

    const elementDrag = (e: MouseEvent): void => {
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

    const handle = document.getElementById(`${elmnt.id}Handle`);
    if (handle) {
      /* if present, the header is where you move the DIV from:*/
      handle.onmousedown = dragMouseDown;
    } else {
      /* otherwise, move the DIV from anywhere inside the DIV:*/
      elmnt.onmousedown = dragMouseDown;
    }
  }

  openModal(modal: 'editNodeModal' | 'createNodeModal' | 'createLinkModal' | 'editLinksModal'): void {
    const modalTemplate = this.modalsComponent[modal];
    if (modalTemplate) {
      this.modalsComponent.openModal(modalTemplate);
    } else {
      console.error(`Modal template ${modal} is not available.`);
    }
  }
}