import { Injectable, inject } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subscription } from 'rxjs';
import {
  GraphDialogComponent,
  GraphDialogOptions,
  GraphDialogResult
} from './graph-dialog.component';

interface GraphDialogText {
  title: string;
  message: string;
}

interface GraphDialogAction extends GraphDialogText {
  confirmText: string;
  cancelText?: string;
}

@Injectable({ providedIn: 'root' })
export class GraphDialogService {
  private modalService = inject(BsModalService);

  public confirm(options: GraphDialogAction): Promise<boolean> {
    return this.open({
      ...options,
      cancelText: options.cancelText ?? 'Cancel',
      kind: 'confirm'
    }).then(result => result.confirmed);
  }

  public async alert(options: GraphDialogText): Promise<void> {
    await this.open({ ...options, kind: 'alert', confirmText: 'OK' });
  }

  public prompt(options: GraphDialogAction & { inputValue: string }): Promise<string | null> {
    return this.open({
      ...options,
      cancelText: options.cancelText ?? 'Cancel',
      kind: 'prompt'
    }).then(result => result.confirmed ? result.value : null);
  }

  private open(options: GraphDialogOptions): Promise<GraphDialogResult> {
    const modalRef = this.modalService.show(GraphDialogComponent, {
      class: 'modal-dialog-centered',
      initialState: options,
      ariaLabelledBy: 'graph-dialog-title',
      ariaDescribedby: 'graph-dialog-message'
    });
    const content = modalRef.content;

    if (!content) {
      modalRef.hide();
      throw new Error('The graph dialog could not be created.');
    }

    return new Promise(resolve => {
      let settled = false;
      const subscriptions = new Subscription();
      const settle = (result: GraphDialogResult): void => {
        if (settled) {
          return;
        }

        settled = true;
        subscriptions.unsubscribe();
        resolve(result);
        modalRef.hide();
      };

      subscriptions.add(content.result.subscribe(settle));
      if (modalRef.onHidden) {
        subscriptions.add(modalRef.onHidden.subscribe(() => settle({ confirmed: false })));
      }
    });
  }
}
