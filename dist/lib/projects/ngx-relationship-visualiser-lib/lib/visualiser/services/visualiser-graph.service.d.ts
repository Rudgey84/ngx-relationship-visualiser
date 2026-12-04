import * as d3 from 'd3';
import { Subject, ReplaySubject } from 'rxjs';
import { DexieService } from '../../db/graphDatabase';
import { Data, Node, Relationship } from '../../models/data.interface';
import * as i0 from "@angular/core";
interface SelectableNode extends Node {
    x?: number;
    y?: number;
    selected?: boolean;
    previouslySelected?: boolean;
    newItem?: boolean;
}
interface VisualiserLink {
    source: string | SelectableNode;
    target: string | SelectableNode;
    label?: string | string[];
    linkId?: string;
    id?: string;
    lineStyle?: string;
    sourceArrow?: boolean;
    targetArrow?: boolean;
    relationships?: Relationship[];
    labelIndex?: number;
    parentLineStyle?: string;
    parentSourceArrow?: boolean;
    parentTargetArrow?: boolean;
    linkIcon?: string | boolean;
    linkIconColor?: string;
    dy?: number;
}
export declare class VisualiserGraphService {
    private dexieService;
    constructor(dexieService: DexieService);
    links: VisualiserLink[];
    nodes: SelectableNode[];
    gBrush: d3.Selection<SVGGElement, unknown, null, undefined> | null;
    brushMode: boolean;
    brushing: boolean;
    shiftKey: boolean;
    extent: [[number, number], [number, number]] | null;
    zoom: boolean;
    zoomToFit: boolean;
    resetSearch: boolean;
    /** RxJS subject to listen for updates of the selection */
    selectedNodesArray: Subject<SelectableNode[]>;
    dblClickNodePayload: Subject<SelectableNode[]>;
    dblClickLinkPayload: Subject<VisualiserLink[]>;
    selectedLinkArray: Subject<VisualiserLink[]>;
    saveGraphData: ReplaySubject<Data>;
    update(data: Data, element: SVGSVGElement, zoom: boolean, zoomToFit: boolean): Promise<void>;
    private ticked;
    private initDefinitions;
    private forceSimulation;
    private compareAndMarkNodesNew;
    private removeNewItem;
    private randomiseNodePositions;
    _update(_d3: typeof d3, svg: d3.Selection<SVGSVGElement, unknown, null, undefined>, data: Data): Promise<void>;
    resetGraph(initialData: Data, element: SVGSVGElement, zoom: boolean, zoomToFit: boolean): void;
    static ɵfac: i0.ɵɵFactoryDeclaration<VisualiserGraphService, never>;
    static ɵprov: i0.ɵɵInjectableDeclaration<VisualiserGraphService>;
}
export {};
