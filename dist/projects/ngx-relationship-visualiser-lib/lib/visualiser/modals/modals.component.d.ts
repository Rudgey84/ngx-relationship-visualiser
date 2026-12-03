import { EventEmitter, TemplateRef, OnChanges, SimpleChanges } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FormBuilder } from '@angular/forms';
import { AbstractModalFormHandler } from './abstract-modal-form-handler';
import { EditLinksData, Link, Node } from '../../models/data.interface';
import { DexieService } from '../../db/graphDatabase';
import * as i0 from "@angular/core";
export declare class ModalsComponent extends AbstractModalFormHandler implements OnChanges {
    private modalService;
    private dexieService;
    editNodeData: Node;
    editLinksData: EditLinksData | null;
    closeModalEvent: EventEmitter<string>;
    createEditLinkEvent: EventEmitter<{
        payload: Link;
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
    iconsBuffer: any[];
    numberOfItemsFromEndBeforeFetchingMore: number;
    bufferSize: number;
    constructor(modalService: BsModalService, fb: FormBuilder, dexieService: DexieService);
    ngOnChanges(changes: SimpleChanges): void;
    openModal(template: TemplateRef<unknown>): any;
    findEditLabelsAndImagesfromIDs(): Promise<void>;
    reset(): void;
    closeModal(modalRef: string): void;
    createEditLink(source: 'editLinkModal' | 'createLinkModal'): void;
    createEditNode(source: 'editNodeModal' | 'createNodeModal'): void;
    deleteNode(): void;
    deleteLink(): void;
    clearImageUrl(): void;
    trackByFn(item: {
        id: number;
    }): number;
    onScrollToEnd(): void;
    onScroll({ end }: {
        end: any;
    }): void;
    private fetchMore;
    static ɵfac: i0.ɵɵFactoryDeclaration<ModalsComponent, never>;
    static ɵcmp: i0.ɵɵComponentDeclaration<ModalsComponent, "app-modals", never, { "editNodeData": { "alias": "editNodeData"; "required": false; }; "editLinksData": { "alias": "editLinksData"; "required": false; }; }, { "closeModalEvent": "closeModalEvent"; "createEditLinkEvent": "createEditLinkEvent"; "createEditNodeEvent": "createEditNodeEvent"; "deleteLinkEvent": "deleteLinkEvent"; "deleteNodeEvent": "deleteNodeEvent"; }, never, never, false, never>;
}
