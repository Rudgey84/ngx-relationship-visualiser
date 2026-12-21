import { Component, EventEmitter, Output, ChangeDetectionStrategy } from '@angular/core';

export type GraphDialogKind = 'alert' | 'confirm' | 'prompt';

export interface GraphDialogOptions {
  kind: GraphDialogKind;
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  inputValue?: string;
}

export type GraphDialogResult =
  | { confirmed: true; value: string }
  | { confirmed: false };

@Component({
  selector: 'app-graph-dialog',
  templateUrl: './graph-dialog.component.html',
  styleUrls: ['./graph-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class GraphDialogComponent {
  @Output() result = new EventEmitter<GraphDialogResult>();

  kind: GraphDialogKind = 'alert';
  title = '';
  message = '';
  confirmText = 'OK';
  cancelText = 'Cancel';
  inputValue = '';
  validationMessage = '';

  public updateInputValue(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.inputValue = target.value;
      this.validationMessage = '';
    }
  }

  public confirm(): void {
    if (this.kind === 'prompt' && this.inputValue.trim().length === 0) {
      this.validationMessage = 'A link label must contain at least one character.';
      return;
    }

    this.result.emit({
      confirmed: true,
      value: this.kind === 'prompt' ? this.inputValue : ''
    });
  }

  public cancel(): void {
    this.result.emit({ confirmed: false });
  }
}
