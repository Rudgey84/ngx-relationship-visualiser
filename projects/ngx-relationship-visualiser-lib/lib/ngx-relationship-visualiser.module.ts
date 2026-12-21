import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { ModalModule } from 'ngx-bootstrap/modal';
import { VisualiserGraphComponent } from './visualiser/visualiser-graph/visualiser-graph.component';
import { ContextMenusComponent } from './visualiser/context-menus/context-menus.component';
import { ModalsComponent } from './visualiser/modals/modals.component';
import { IconSelectComponent } from './visualiser/modals/icon-select.component';
import { GraphDialogComponent } from './visualiser/dialogs/graph-dialog.component';

@NgModule({
  declarations: [
    VisualiserGraphComponent,
    ContextMenusComponent,
    ModalsComponent,
    IconSelectComponent,
    GraphDialogComponent
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ModalModule
  ],
  exports: [VisualiserGraphComponent]
})

export class NgxRelationshipVisualiserModule { }
