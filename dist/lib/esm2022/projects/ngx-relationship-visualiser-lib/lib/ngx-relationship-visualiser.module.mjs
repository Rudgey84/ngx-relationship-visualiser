import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { ReactiveFormsModule } from '@angular/forms';
import { ModalModule } from 'ngx-bootstrap/modal';
import { VisualiserGraphComponent } from './visualiser/visualiser-graph/visualiser-graph.component';
import { ContextMenusComponent } from './visualiser/context-menus/context-menus.component';
import { ModalsComponent } from './visualiser/modals/modals.component';
import { NgSelectModule } from '@ng-select/ng-select';
import { FormsModule } from '@angular/forms';
import * as i0 from "@angular/core";
import * as i1 from "ngx-bootstrap/modal";
export class NgxRelationshipVisualiserModule {
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, deps: [], target: i0.ɵɵFactoryTarget.NgModule });
    static ɵmod = i0.ɵɵngDeclareNgModule({ minVersion: "14.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, declarations: [VisualiserGraphComponent,
            ContextMenusComponent,
            ModalsComponent], imports: [BrowserModule,
            ReactiveFormsModule, i1.ModalModule, NgSelectModule,
            FormsModule], exports: [VisualiserGraphComponent] });
    static ɵinj = i0.ɵɵngDeclareInjector({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, imports: [BrowserModule,
            ReactiveFormsModule,
            ModalModule.forRoot(),
            NgSelectModule,
            FormsModule] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: NgxRelationshipVisualiserModule, decorators: [{
            type: NgModule,
            args: [{
                    declarations: [
                        VisualiserGraphComponent,
                        ContextMenusComponent,
                        ModalsComponent
                    ],
                    imports: [
                        BrowserModule,
                        ReactiveFormsModule,
                        ModalModule.forRoot(),
                        NgSelectModule,
                        FormsModule
                    ],
                    exports: [VisualiserGraphComponent]
                }]
        }] });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLm1vZHVsZS5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uLy4uLy4uLy4uLy4uLy4uL3Byb2plY3RzL25neC1yZWxhdGlvbnNoaXAtdmlzdWFsaXNlci1saWIvbGliL25neC1yZWxhdGlvbnNoaXAtdmlzdWFsaXNlci5tb2R1bGUudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFFBQVEsRUFBRSxNQUFNLGVBQWUsQ0FBQztBQUN6QyxPQUFPLEVBQUUsYUFBYSxFQUFFLE1BQU0sMkJBQTJCLENBQUM7QUFDMUQsT0FBTyxFQUFFLG1CQUFtQixFQUFFLE1BQU0sZ0JBQWdCLENBQUM7QUFDckQsT0FBTyxFQUFFLFdBQVcsRUFBRSxNQUFNLHFCQUFxQixDQUFDO0FBQ2xELE9BQU8sRUFBRSx3QkFBd0IsRUFBRSxNQUFNLDBEQUEwRCxDQUFDO0FBQ3BHLE9BQU8sRUFBRSxxQkFBcUIsRUFBRSxNQUFNLG9EQUFvRCxDQUFDO0FBQzNGLE9BQU8sRUFBRSxlQUFlLEVBQUUsTUFBTSxzQ0FBc0MsQ0FBQztBQUN2RSxPQUFPLEVBQUUsY0FBYyxFQUFFLE1BQU0sc0JBQXNCLENBQUM7QUFDdEQsT0FBTyxFQUFFLFdBQVcsRUFBRSxNQUFNLGdCQUFnQixDQUFDOzs7QUFrQjdDLE1BQU0sT0FBTywrQkFBK0I7d0dBQS9CLCtCQUErQjt5R0FBL0IsK0JBQStCLGlCQWR4Qyx3QkFBd0I7WUFDeEIscUJBQXFCO1lBQ3JCLGVBQWUsYUFHZixhQUFhO1lBQ2IsbUJBQW1CLGtCQUVuQixjQUFjO1lBQ2QsV0FBVyxhQUVILHdCQUF3Qjt5R0FHdkIsK0JBQStCLFlBVHhDLGFBQWE7WUFDYixtQkFBbUI7WUFDbkIsV0FBVyxDQUFDLE9BQU8sRUFBRTtZQUNyQixjQUFjO1lBQ2QsV0FBVzs7NEZBS0YsK0JBQStCO2tCQWhCM0MsUUFBUTttQkFBQztvQkFDUixZQUFZLEVBQUU7d0JBQ1osd0JBQXdCO3dCQUN4QixxQkFBcUI7d0JBQ3JCLGVBQWU7cUJBQ2hCO29CQUNELE9BQU8sRUFBRTt3QkFDUCxhQUFhO3dCQUNiLG1CQUFtQjt3QkFDbkIsV0FBVyxDQUFDLE9BQU8sRUFBRTt3QkFDckIsY0FBYzt3QkFDZCxXQUFXO3FCQUNaO29CQUNELE9BQU8sRUFBRSxDQUFDLHdCQUF3QixDQUFDO2lCQUNwQyIsInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IE5nTW9kdWxlIH0gZnJvbSAnQGFuZ3VsYXIvY29yZSc7XG5pbXBvcnQgeyBCcm93c2VyTW9kdWxlIH0gZnJvbSAnQGFuZ3VsYXIvcGxhdGZvcm0tYnJvd3Nlcic7XG5pbXBvcnQgeyBSZWFjdGl2ZUZvcm1zTW9kdWxlIH0gZnJvbSAnQGFuZ3VsYXIvZm9ybXMnO1xuaW1wb3J0IHsgTW9kYWxNb2R1bGUgfSBmcm9tICduZ3gtYm9vdHN0cmFwL21vZGFsJztcbmltcG9ydCB7IFZpc3VhbGlzZXJHcmFwaENvbXBvbmVudCB9IGZyb20gJy4vdmlzdWFsaXNlci92aXN1YWxpc2VyLWdyYXBoL3Zpc3VhbGlzZXItZ3JhcGguY29tcG9uZW50JztcbmltcG9ydCB7IENvbnRleHRNZW51c0NvbXBvbmVudCB9IGZyb20gJy4vdmlzdWFsaXNlci9jb250ZXh0LW1lbnVzL2NvbnRleHQtbWVudXMuY29tcG9uZW50JztcbmltcG9ydCB7IE1vZGFsc0NvbXBvbmVudCB9IGZyb20gJy4vdmlzdWFsaXNlci9tb2RhbHMvbW9kYWxzLmNvbXBvbmVudCc7XG5pbXBvcnQgeyBOZ1NlbGVjdE1vZHVsZSB9IGZyb20gJ0BuZy1zZWxlY3Qvbmctc2VsZWN0JztcbmltcG9ydCB7IEZvcm1zTW9kdWxlIH0gZnJvbSAnQGFuZ3VsYXIvZm9ybXMnO1xuXG5ATmdNb2R1bGUoe1xuICBkZWNsYXJhdGlvbnM6IFtcbiAgICBWaXN1YWxpc2VyR3JhcGhDb21wb25lbnQsXG4gICAgQ29udGV4dE1lbnVzQ29tcG9uZW50LFxuICAgIE1vZGFsc0NvbXBvbmVudFxuICBdLFxuICBpbXBvcnRzOiBbXG4gICAgQnJvd3Nlck1vZHVsZSxcbiAgICBSZWFjdGl2ZUZvcm1zTW9kdWxlLFxuICAgIE1vZGFsTW9kdWxlLmZvclJvb3QoKSxcbiAgICBOZ1NlbGVjdE1vZHVsZSxcbiAgICBGb3Jtc01vZHVsZVxuICBdLFxuICBleHBvcnRzOiBbVmlzdWFsaXNlckdyYXBoQ29tcG9uZW50XVxufSlcblxuZXhwb3J0IGNsYXNzIE5neFJlbGF0aW9uc2hpcFZpc3VhbGlzZXJNb2R1bGUgeyB9XG4iXX0=