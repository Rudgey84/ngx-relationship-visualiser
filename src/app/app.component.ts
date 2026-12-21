import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Data } from '../../projects/ngx-relationship-visualiser-lib/lib/models/data.interface';
import { MOCKEDDATA } from '../../projects/ngx-relationship-visualiser-lib/lib/models/mocked-data';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AppComponent {

  public title = 'ngx-relationship-visualiser';
  public mockedData: Data = {
    ...MOCKEDDATA,
    nodes: MOCKEDDATA.nodes.map(node => ({ ...node })),
    links: MOCKEDDATA.links.map(link => ({
      ...link,
      relationships: link.relationships.map(relationship => ({ ...relationship }))
    }))
  };

  public saveGraphData(data: Data): void {
    this.mockedData.dataId = data.dataId;
    this.mockedData.nodes = data.nodes.map(node => ({ ...node }));
    this.mockedData.links = data.links.map(link => ({
      ...link,
      relationships: link.relationships.map(relationship => ({ ...relationship }))
    }));
    console.log("saved Data", data);
  }
}
