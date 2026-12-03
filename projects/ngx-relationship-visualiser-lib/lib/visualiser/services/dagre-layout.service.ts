import * as dagre from '@dagrejs/dagre';
import { Injectable } from '@angular/core';
import { Data, Link, Node } from '../../models/data.interface';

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

interface DagreEdge extends Link, dagre.Label {}

type LayoutData = Omit<Data, 'nodes'> & { nodes: LayoutNode[] };

export enum Orientation {
  LEFT_TO_RIGHT = 'LR',
  RIGHT_TO_LEFT = 'RL',
  TOP_TO_BOTTOM = 'TB',
  BOTTOM_TO_TOP = 'BT',
}

export enum Alignment {
  CENTER = 'C',
  UP_LEFT = 'UL',
  UP_RIGHT = 'UR',
  DOWN_LEFT = 'DL',
  DOWN_RIGHT = 'DR',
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

@Injectable({
  providedIn: 'root',
})
export class DagreNodesOnlyLayout {
  defaultSettings = {
    orientation: Orientation.LEFT_TO_RIGHT,
    marginX: 70,
    marginY: 70,
    edgePadding: 200,
    rankPadding: 300,
    nodePadding: 100,
    curveDistance: 20,
    multigraph: true,
    compound: true,
    align: Alignment.UP_RIGHT,
    acyclicer: undefined,
    ranker: 'network-simplex',
  };

  dagreGraph = new dagre.graphlib.Graph();
  dagreNodes: DagreNode[] = [];
  dagreEdges: DagreEdge[] = [];

  public renderLayout(graph: LayoutData): LayoutData {
    this.createDagreGraph(graph);
    dagre.layout(this.dagreGraph);

    for (const dagreNodeId of this.dagreGraph.nodes()) {
      const dagreNode = this.dagreGraph.node(dagreNodeId);
      const node = graph.nodes.find((n) => n.id === dagreNodeId);
      if (!node) {
        continue;
      }

      if (node.fx === null && node.fy === null) {
        // Check if the node has any associated edges
        const hasAssociatedEdges = graph.links.some(
          (link) => link.source === dagreNodeId || link.target === dagreNodeId
        );
        if (hasAssociatedEdges) {
          node.fx = dagreNode.x;
          node.fy = dagreNode.y;
        }
      }

      node.dimension = {
        width: dagreNode.width,
        height: dagreNode.height,
      };
    }

    return graph;
  }

  public initRenderLayout(graph: LayoutData): LayoutData {
    this.createDagreGraph(graph);
    dagre.layout(this.dagreGraph);
    let minFy = Infinity;
    for (const dagreNodeId of this.dagreGraph.nodes()) {
      const dagreNode = this.dagreGraph.node(dagreNodeId);
      const node = graph.nodes.find((n) => n.id === dagreNodeId);
      if (!node) {
        continue;
      }

      // Check if the node has any associated edges
      const hasAssociatedEdges = graph.links.some(
        (link) => link.source === dagreNodeId || link.target === dagreNodeId
      );

      if (hasAssociatedEdges) {
        node.fx = dagreNode.x;
        node.fy = dagreNode.y;
        minFy = Math.min(minFy, dagreNode.y - this.defaultSettings.marginY);
      } else {
        // Give them a null value to later random position them only when the layout button is pressed so they come into view
        node.fx = null;
        node.fy = null;
      }

      node.dimension = {
        width: dagreNode.width,
        height: dagreNode.height,
      };
    }

    // Adjust the fy values to start from 0 if there are associated edges
    if (minFy !== Infinity) {
      for (const node of graph.nodes) {
        if (node.fy !== null) {
          node.fy -= minFy;
        }
      }
    }

    return graph;
  }

  public createDagreGraph(graph: LayoutData): dagre.graphlib.Graph {
    const settings = Object.assign({}, this.defaultSettings);
    this.dagreGraph = new dagre.graphlib.Graph({
      compound: settings.compound,
      multigraph: settings.multigraph,
    });
    this.dagreGraph.setGraph({
      rankdir: settings.orientation,
      marginx: settings.marginX,
      marginy: settings.marginY,
      edgesep: settings.edgePadding,
      ranksep: settings.rankPadding,
      nodesep: settings.nodePadding,
      align: settings.align,
      acyclicer: settings.acyclicer,
      ranker: settings.ranker,
      compound: settings.compound,
    });

    this.dagreNodes = graph.nodes.map((n) => {
      return {
        id: n.id,
        width: 20,
        height: 20,
        x: n.fx || 0,
        y: n.fy || 0,
      };
    });

    this.dagreEdges = graph.links.map((l) => {
      return { ...l };
    });

    for (const node of this.dagreNodes) {
      if (!node.width) {
        node.width = 20;
      }
      if (!node.height) {
        node.height = 30;
      }

      // update dagre
      this.dagreGraph.setNode(node.id, node);
    }

    // update dagre
    for (const edge of this.dagreEdges) {
      if (settings.multigraph) {
        this.dagreGraph.setEdge(edge.source, edge.target, edge, edge.linkId);
      } else {
        this.dagreGraph.setEdge(edge.source, edge.target);
      }
    }

    return this.dagreGraph;
  }
}
