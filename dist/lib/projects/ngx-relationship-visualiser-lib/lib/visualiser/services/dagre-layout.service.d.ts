import * as dagre from '@dagrejs/dagre';
import { Data, Link, Node } from '../../models/data.interface';
import * as i0 from "@angular/core";
interface LayoutNode extends Node {
    dimension?: {
        width: number;
        height: number;
    };
}
interface DagreNode extends dagre.Label {
    id: string;
    width: number;
    height: number;
    x: number;
    y: number;
}
interface DagreEdge extends Link, dagre.Label {
}
type LayoutData = Omit<Data, 'nodes'> & {
    nodes: LayoutNode[];
};
export declare enum Orientation {
    LEFT_TO_RIGHT = "LR",
    RIGHT_TO_LEFT = "RL",
    TOP_TO_BOTTOM = "TB",
    BOTTOM_TO_TOP = "BT"
}
export declare enum Alignment {
    CENTER = "C",
    UP_LEFT = "UL",
    UP_RIGHT = "UR",
    DOWN_LEFT = "DL",
    DOWN_RIGHT = "DR"
}
export interface DagreSettings {
    orientation?: Orientation;
    marginX?: number;
    marginY?: number;
    edgePadding?: number;
    rankPadding?: number;
    nodePadding?: number;
    align?: Alignment;
    acyclicer?: 'greedy';
    ranker?: 'network-simplex' | 'tight-tree' | 'longest-path';
    multigraph?: boolean;
    compound?: boolean;
}
export declare class DagreNodesOnlyLayout {
    defaultSettings: {
        orientation: Orientation;
        marginX: number;
        marginY: number;
        edgePadding: number;
        rankPadding: number;
        nodePadding: number;
        curveDistance: number;
        multigraph: boolean;
        compound: boolean;
        align: Alignment;
        acyclicer: any;
        ranker: string;
    };
    dagreGraph: dagre.graphlib.Graph<{}>;
    dagreNodes: DagreNode[];
    dagreEdges: DagreEdge[];
    renderLayout(graph: LayoutData): LayoutData;
    initRenderLayout(graph: LayoutData): LayoutData;
    createDagreGraph(graph: LayoutData): dagre.graphlib.Graph;
    static ɵfac: i0.ɵɵFactoryDeclaration<DagreNodesOnlyLayout, never>;
    static ɵprov: i0.ɵɵInjectableDeclaration<DagreNodesOnlyLayout>;
}
export {};
