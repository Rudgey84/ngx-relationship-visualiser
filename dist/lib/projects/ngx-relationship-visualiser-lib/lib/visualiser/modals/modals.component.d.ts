import { EventEmitter, TemplateRef, OnChanges, SimpleChanges } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FormBuilder } from '@angular/forms';
import { AbstractModalFormHandler } from './abstract-modal-form-handler';
import { EditLinksData, Node } from '../../models/data.interface';
import fontAwesomeIcons from '../../models/font-awesome-icons';
import { DexieService } from '../../db/graphDatabase';
import * as i0 from "@angular/core";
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
export declare class ModalsComponent extends AbstractModalFormHandler implements OnChanges {
    private modalService;
    private dexieService;
    editNodeData: Node | null;
    editLinksData: EditLinksData | null;
    closeModalEvent: EventEmitter<string>;
    createEditLinkEvent: EventEmitter<{
        payload: EditLinkFormData;
        source: string;
    }>;
    createEditNodeEvent: EventEmitter<{
        payload: Node;
        source: string;
    }>;
    deleteLinkEvent: EventEmitter<string>;
    deleteNodeEvent: EventEmitter<boolean>;
    editNodeModal: TemplateRef<unknown>;
    createNodeModal: TemplateRef<unknown>;
    createLinkModal: TemplateRef<unknown>;
    editLinksModal: TemplateRef<unknown>;
    modalRef?: BsModalRef;
    readonly defaultModalConfig: {
        class: string;
    };
    fontAwesomeIcons: {
        id: number;
        name: string;
        icon: string;
    }[];
    sourceLabels: string[];
    targetLabels: string[];
    sourceImageUrl: string;
    targetImageUrl: string;
    sourceIcon: string;
    targetIcon: string;
    loading: boolean;
    iconsBuffer: typeof fontAwesomeIcons;
    numberOfItemsFromEndBeforeFetchingMore: number;
    bufferSize: number;
    constructor(modalService: BsModalService, fb: FormBuilder, dexieService: DexieService);
    ngOnChanges(changes: SimpleChanges): void;
    openModal(template: TemplateRef<unknown>, editLinksData?: EditLinksData | null): any;
    findEditLabelsAndImagesfromIDs(): Promise<void>;
    reset(): void;
    closeModal(_modalRef: 'modalRef'): void;
    createEditLink(source: 'editLinkModal' | 'createLinkModal'): void;
    createEditNode(source: 'editNodeModal' | 'createNodeModal'): void;
    deleteNode(): void;
    deleteLink(): void;
    toggleLinkIcon(index: number, event: Event): void;
    getRelationshipIcon(linkIcon: string | boolean): string;
    clearImageUrl(): void;
    onIconTypeChange(iconType: 'url' | 'select'): void;
    trackByFn(item: {
        id: number;
    }): number;
    private loadSelectedNodeIcons;
    onScrollToEnd(): void;
    onScroll({ end }: {
        end: number;
    }): void;
    private fetchMore;
    static ɵfac: i0.ɵɵFactoryDeclaration<ModalsComponent, never>;
    static ɵcmp: i0.ɵɵComponentDeclaration<ModalsComponent, "app-modals", never, { "editNodeData": { "alias": "editNodeData"; "required": false; }; "editLinksData": { "alias": "editLinksData"; "required": false; }; }, { "closeModalEvent": "closeModalEvent"; "createEditLinkEvent": "createEditLinkEvent"; "createEditNodeEvent": "createEditNodeEvent"; "deleteLinkEvent": "deleteLinkEvent"; "deleteNodeEvent": "deleteNodeEvent"; }, never, never, false, never>;
}
