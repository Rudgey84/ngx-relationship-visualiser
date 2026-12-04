import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { ReactiveFormsModule } from '@angular/forms';
import { ModalModule } from 'ngx-bootstrap/modal';
import { VisualiserGraphComponent } from './visualiser/visualiser-graph/visualiser-graph.component';
import { ContextMenusComponent } from './visualiser/context-menus/context-menus.component';
import { ModalsComponent } from './visualiser/modals/modals.component';
import { IconSelectComponent } from './visualiser/modals/icon-select.component';
import * as i0 from "@angular/core";
import * as i1 from "ngx-bootstrap/modal";
export class NgxRelationshipVisualiserModule {
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, deps: [], target: i0.ɵɵFactoryTarget.NgModule });
    static ɵmod = i0.ɵɵngDeclareNgModule({ minVersion: "14.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, declarations: [VisualiserGraphComponent,
            ContextMenusComponent,
            ModalsComponent,
            IconSelectComponent], imports: [BrowserModule,
            ReactiveFormsModule, i1.ModalModule], exports: [VisualiserGraphComponent] });
    static ɵinj = i0.ɵɵngDeclareInjector({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, imports: [BrowserModule,
            ReactiveFormsModule,
            ModalModule.forRoot()] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, decorators: [{
            type: NgModule,
            args: [{
                    declarations: [
                        VisualiserGraphComponent,
                        ContextMenusComponent,
                        ModalsComponent,
                        IconSelectComponent
                    ],
                    imports: [
                        BrowserModule,
                        ReactiveFormsModule,
                        ModalModule.forRoot()
                    ],
                    exports: [VisualiserGraphComponent]
                }]
        }] });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLm1vZHVsZS5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uLy4uL3Byb2plY3RzL25neC1yZWxhdGlvbnNoaXAtdmlzdWFsaXNlci1saWIvbGliL25neC1yZWxhdGlvbnNoaXAtdmlzdWFsaXNlci5tb2R1bGUudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFFBQVEsRUFBRSxNQUFNLGVBQWUsQ0FBQztBQUN6QyxPQUFPLEVBQUUsYUFBYSxFQUFFLE1BQU0sMkJBQTJCLENBQUM7QUFDMUQsT0FBTyxFQUFFLG1CQUFtQixFQUFFLE1BQU0sZ0JBQWdCLENBQUM7QUFDckQsT0FBTyxFQUFFLFdBQVcsRUFBRSxNQUFNLHFCQUFxQixDQUFDO0FBQ2xELE9BQU8sRUFBRSx3QkFBd0IsRUFBRSxNQUFNLDBEQUEwRCxDQUFDO0FBQ3BHLE9BQU8sRUFBRSxxQkFBcUIsRUFBRSxNQUFNLG9EQUFvRCxDQUFDO0FBQzNGLE9BQU8sRUFBRSxlQUFlLEVBQUUsTUFBTSxzQ0FBc0MsQ0FBQztBQUN2RSxPQUFPLEVBQUUsbUJBQW1CLEVBQUUsTUFBTSwyQ0FBMkMsQ0FBQzs7O0FBaUJoRixNQUFNLE9BQU8sK0JBQStCO3dHQUEvQiwrQkFBK0I7eUdBQS9CLCtCQUErQixpQkFieEMsd0JBQXdCO1lBQ3hCLHFCQUFxQjtZQUNyQixlQUFlO1lBQ2YsbUJBQW1CLGFBR25CLGFBQWE7WUFDYixtQkFBbUIsNkJBR1gsd0JBQXdCO3lHQUd2QiwrQkFBK0IsWUFQeEMsYUFBYTtZQUNiLG1CQUFtQjtZQUNuQixXQUFXLENBQUMsT0FBTyxFQUFFOzs0RkFLWiwrQkFBK0I7a0JBZjNDLFFBQVE7bUJBQUM7b0JBQ1IsWUFBWSxFQUFFO3dCQUNaLHdCQUF3Qjt3QkFDeEIscUJBQXFCO3dCQUNyQixlQUFlO3dCQUNmLG1CQUFtQjtxQkFDcEI7b0JBQ0QsT0FBTyxFQUFFO3dCQUNQLGFBQWE7d0JBQ2IsbUJBQW1CO3dCQUNuQixXQUFXLENBQUMsT0FBTyxFQUFFO3FCQUN0QjtvQkFDRCxPQUFPLEVBQUUsQ0FBQyx3QkFBd0IsQ0FBQztpQkFDcEMiLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgeyBOZ01vZHVsZSB9IGZyb20gJ0Bhbmd1bGFyL2NvcmUnO1xuaW1wb3J0IHsgQnJvd3Nlck1vZHVsZSB9IGZyb20gJ0Bhbmd1bGFyL3BsYXRmb3JtLWJyb3dzZXInO1xuaW1wb3J0IHsgUmVhY3RpdmVGb3Jtc01vZHVsZSB9IGZyb20gJ0Bhbmd1bGFyL2Zvcm1zJztcbmltcG9ydCB7IE1vZGFsTW9kdWxlIH0gZnJvbSAnbmd4LWJvb3RzdHJhcC9tb2RhbCc7XG5pbXBvcnQgeyBWaXN1YWxpc2VyR3JhcGhDb21wb25lbnQgfSBmcm9tICcuL3Zpc3VhbGlzZXIvdmlzdWFsaXNlci1ncmFwaC92aXN1YWxpc2VyLWdyYXBoLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBDb250ZXh0TWVudXNDb21wb25lbnQgfSBmcm9tICcuL3Zpc3VhbGlzZXIvY29udGV4dC1tZW51cy9jb250ZXh0LW1lbnVzLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBNb2RhbHNDb21wb25lbnQgfSBmcm9tICcuL3Zpc3VhbGlzZXIvbW9kYWxzL21vZGFscy5jb21wb25lbnQnO1xuaW1wb3J0IHsgSWNvblNlbGVjdENvbXBvbmVudCB9IGZyb20gJy4vdmlzdWFsaXNlci9tb2RhbHMvaWNvbi1zZWxlY3QuY29tcG9uZW50JztcblxuQE5nTW9kdWxlKHtcbiAgZGVjbGFyYXRpb25zOiBbXG4gICAgVmlzdWFsaXNlckdyYXBoQ29tcG9uZW50LFxuICAgIENvbnRleHRNZW51c0NvbXBvbmVudCxcbiAgICBNb2RhbHNDb21wb25lbnQsXG4gICAgSWNvblNlbGVjdENvbXBvbmVudFxuICBdLFxuICBpbXBvcnRzOiBbXG4gICAgQnJvd3Nlck1vZHVsZSxcbiAgICBSZWFjdGl2ZUZvcm1zTW9kdWxlLFxuICAgIE1vZGFsTW9kdWxlLmZvclJvb3QoKVxuICBdLFxuICBleHBvcnRzOiBbVmlzdWFsaXNlckdyYXBoQ29tcG9uZW50XVxufSlcblxuZXhwb3J0IGNsYXNzIE5neFJlbGF0aW9uc2hpcFZpc3VhbGlzZXJNb2R1bGUgeyB9XG4iXX0=