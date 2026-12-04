import { Component, Input, Output, EventEmitter, TemplateRef, ViewChild, OnChanges, SimpleChanges } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FormBuilder } from '@angular/forms';
import { AbstractModalFormHandler } from './abstract-modal-form-handler';
import { EditLinkData, EditLinksData, Node } from '../../models/data.interface';
import fontAwesomeIcons from '../../models/font-awesome-icons';
import { DexieService } from '../../db/graphDatabase';

export interface EditLinkFormData {
  lineStyle: string;
  sourceArrow: boolean;
  targetArrow: boolean;
  label: Array<{
    labelIndex?: number;
    label: string | string[];
    linkIcon: string | boolean;
  }>;
}

@Component({
  selector: 'app-modals',
  templateUrl: './modals.component.html',
  styleUrls: ['./modals.component.scss']
})
export class ModalsComponent extends AbstractModalFormHandler implements OnChanges {
  @Input() editNodeData: Node | null = null;
  @Input() editLinksData: EditLinksData | null = null;
  @Output() closeModalEvent = new EventEmitter<string>();
  @Output() createEditLinkEvent = new EventEmitter<{ payload: EditLinkFormData, source: string }>();
  @Output() createEditNodeEvent = new EventEmitter<{ payload: Node, source: string }>();
  @Output() deleteLinkEvent = new EventEmitter<string>();
  @Output() deleteNodeEvent = new EventEmitter<boolean>();
  @ViewChild('editNodeModal') editNodeModal!: TemplateRef<unknown>;
  @ViewChild('createNodeModal') createNodeModal!: TemplateRef<unknown>;
  @ViewChild('createLinkModal') createLinkModal!: TemplateRef<unknown>;
  @ViewChild('editLinksModal') editLinksModal!: TemplateRef<unknown>;

  public modalRef?: BsModalRef;
  readonly defaultModalConfig = { class: 'modal-xl' };
  public fontAwesomeIcons = fontAwesomeIcons;
  public sourceLabels: string[] = [];
  public targetLabels: string[] = [];
  public sourceImageUrl = '';
  public targetImageUrl = '';
  public sourceIcon = '';
  public targetIcon = '';

  // virtual scroll
  loading = false;
  iconsBuffer: typeof fontAwesomeIcons = [];
  numberOfItemsFromEndBeforeFetchingMore = 10;
  bufferSize = 50;

  constructor(private modalService: BsModalService, fb: FormBuilder, private dexieService: DexieService) {
    super(fb);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes.editLinksData && this.editLinksData && !Array.isArray(this.editLinksData)) {
      this.resetLinksForm();
      this.findEditLabelsAndImagesfromIDs()
      this.populateEditLinkForm(this.editLinksData);
    }
    if (changes.editNodeData && this.editNodeData) {
      this.resetNodeForm();
      this.loadSelectedNodeIcons(this.editNodeData);
      this.populateEditNodeForm(this.editNodeData);
    }
  }

  public openModal(template: TemplateRef<unknown>, editLinksData?: EditLinksData | null) {
    if (!template) {
      console.error('Template is required to open a modal.');
      return null;
    }
    if (editLinksData !== undefined) {
      this.editLinksData = editLinksData;
    }
    if (
      template === this.editLinksModal &&
      this.editLinksData &&
      !Array.isArray(this.editLinksData)
    ) {
      this.resetLinksForm();
      this.findEditLabelsAndImagesfromIDs();
      this.populateEditLinkForm(this.editLinksData);
    }

    if (template === this.createLinkModal) {
      this.resetLinksForm();
      void this.findEditLabelsAndImagesfromIDs();
    }

    if (template === this.createNodeModal) {
      this.resetNodeForm();
    }

    this.modalRef = this.modalService.show(template, this.defaultModalConfig);
  }

  public async findEditLabelsAndImagesfromIDs() {
    const editLinksData = this.editLinksData;
    if (!editLinksData) {
      return;
    }

    if (Array.isArray(editLinksData)) {
      this.reset();
      this.sourceLabels = editLinksData[0].label;
      this.targetLabels = editLinksData[1].label;
      this.sourceImageUrl = editLinksData[0].imageUrl;
      this.targetImageUrl = editLinksData[1].imageUrl;
      this.sourceIcon = editLinksData[0].icon;
      this.targetIcon = editLinksData[1].icon;
      return;
    }

    const linkData: EditLinkData = editLinksData;
    if (linkData.dataId && linkData.source && linkData.target) {
      const data = await this.dexieService.getGraphData(linkData.dataId);

      const sourceNode = data.nodes.find(node => node.id === linkData.source);
      const targetNode = data.nodes.find(node => node.id === linkData.target);

      if (sourceNode && targetNode) {
        this.sourceLabels = sourceNode.label;
        this.targetLabels = targetNode.label;
        this.sourceImageUrl = sourceNode.imageUrl;
        this.targetImageUrl = targetNode.imageUrl;
        this.sourceIcon = sourceNode.icon;
        this.targetIcon = targetNode.icon;
      } else {
        console.error('Source or target node not found.');
      }
    } else {
      this.reset();
      console.warn('editLinksData structure does not match the desired format.');
    }
  }

  public reset() {
    this.sourceLabels = [];
    this.targetLabels = [];
    this.sourceImageUrl = '';
    this.targetImageUrl = '';
    this.sourceIcon = '';
    this.targetIcon = '';
  }

  public closeModal(_modalRef: 'modalRef'): void {
    this[_modalRef]?.hide();
  }

  public createEditLink(source: 'editLinkModal' | 'createLinkModal'): void {
    if (this.createLinkForm.valid) {
      const formData = this.createLinkForm.value as EditLinkFormData;
      const createLinkData: EditLinkFormData = {
        ...formData,
        label: formData.label.filter(({ label }) =>
          Array.isArray(label)
            ? label.some(value => value.trim().length > 0)
            : label.trim().length > 0
        )
      };
      this.createEditLinkEvent.emit({ payload: createLinkData, source });
      this.resetLinksForm();
      this.closeModal('modalRef');
    }
  }

  public createEditNode(source: 'editNodeModal' | 'createNodeModal'): void {
    if (this.createNodeForm.valid) {
      const createNodeData: Node = this.createNodeForm.value as Node;
      const payload: Node = {
        id: createNodeData.id,
        label: (createNodeData.label as unknown as { label: string }[]).map((item: { label: string }) => item.label),
        imageUrl: createNodeData.imageUrl,
        icon: createNodeData.icon,
        fx: createNodeData.fx,
        fy: createNodeData.fy,
        additionalIcon: createNodeData.additionalIcon,
      };
      this.createEditNodeEvent.emit({ payload, source });
      this.resetNodeForm();
      this.closeModal('modalRef');
    }
  }

  public deleteNode(): void {
    this.deleteNodeEvent.emit(true);
    this.resetNodeForm();
    this.closeModal('modalRef');
  }

  public deleteLink(): void {
    const editLinksData = this.editLinksData;
    if (!editLinksData || Array.isArray(editLinksData)) {
      console.error('Link data is required to delete a link.');
      return;
    }

    const linkId = editLinksData.linkId;
    this.deleteLinkEvent.emit(linkId);
    this.resetLinksForm();
    this.closeModal('modalRef');
  }

  public toggleLinkIcon(index: number, event: Event): void {
    const checkbox = event.target;
    if (!(checkbox instanceof HTMLInputElement)) {
      return;
    }

    this.labelArray.at(index).get('linkIcon')?.setValue(checkbox.checked ? '\uf0c1' : '');
  }

  public getRelationshipIcon(linkIcon: string | boolean): string {
    return typeof linkIcon === 'string' ? linkIcon : linkIcon ? '\uf0c1' : '';
  }

  public clearImageUrl(): void {
    this.createNodeForm.get('imageUrl')?.setValue('');
  }

  public onIconTypeChange(iconType: 'url' | 'select'): void {
    const controlToClear = iconType === 'url' ? 'icon' : 'imageUrl';
    this.createNodeForm.get(controlToClear)?.setValue('');
  }

  trackByFn(item: { id: number }) {
    return item.id;
  }

  private loadSelectedNodeIcons(node: Node): void {
    const lastSelectedIconIndex = [node.icon, node.additionalIcon].reduce(
      (lastIndex, selectedIcon) => Math.max(
        lastIndex,
        this.fontAwesomeIcons.findIndex(({ icon }) => icon === selectedIcon)
      ),
      -1
    );
    const requiredLength = lastSelectedIconIndex + 1;

    if (requiredLength > this.iconsBuffer.length) {
      this.iconsBuffer = this.fontAwesomeIcons.slice(0, requiredLength);
    }
  }

  onScrollToEnd() {
    this.fetchMore();
  }

  onScroll({ end }: { end: number }): void {
    if (this.loading || this.fontAwesomeIcons.length <= this.iconsBuffer.length) {
      return;
    }

    if (
      end + this.numberOfItemsFromEndBeforeFetchingMore >=
      this.iconsBuffer.length
    ) {
      this.fetchMore();
    }
  }

  private fetchMore() {
    const len = this.iconsBuffer.length;
    const more = this.fontAwesomeIcons.slice(len, this.bufferSize + len);
    this.loading = true;
    this.loading = false;
    this.iconsBuffer = this.iconsBuffer.concat(more);
  }
}
