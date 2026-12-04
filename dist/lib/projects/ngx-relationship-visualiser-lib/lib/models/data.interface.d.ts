export interface Relationship {
    labelIndex: number;
    label: string | string[];
    source: string;
    target: string;
    linkIcon: string | boolean;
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
    fx: number | null;
    fy: number | null;
    additionalIcon: string;
}
export type EditLinksData = EditLinkData | (Node[] & {
    dataId: string;
});
export interface Data {
    dataId: string;
    nodes: Node[];
    links: Link[];
}
