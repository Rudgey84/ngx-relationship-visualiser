export declare const DEFAULT_NODE_ICON_COLOR = "#212529";
export declare const DEFAULT_ADDITIONAL_ICON_COLOR = "#856404";
export declare const DEFAULT_LINK_ICON_COLOR = "#856404";
export interface Relationship {
    labelIndex: number;
    label: string | string[];
    source: string;
    target: string;
    linkIcon: string | boolean;
    linkIconColor?: string;
}
export interface Link {
    source: string;
    target: string;
    lineStyle: string;
    sourceArrow: boolean;
    targetArrow: boolean;
    linkId: string;
    relationships: Relationship[];
}
export interface EditLinkData extends Link {
    dataId: string;
}
export interface Node {
    id: string;
    label: string[];
    imageUrl: string;
    icon: string;
    iconColor?: string;
    fx: number | null;
    fy: number | null;
    additionalIcon: string;
    additionalIconColor?: string;
}
export type EditLinksData = EditLinkData | (Node[] & {
    dataId: string;
});
export interface Data {
    dataId: string;
    nodes: Node[];
    links: Link[];
}
