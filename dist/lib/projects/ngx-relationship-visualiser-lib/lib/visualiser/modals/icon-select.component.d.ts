import { ElementRef } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import * as i0 from "@angular/core";
export interface IconOption {
    id: number;
    name: string;
    icon: string;
}
export declare class IconSelectComponent implements ControlValueAccessor {
    private elementRef;
    private static nextId;
    items: import("@angular/core").InputSignal<readonly IconOption[]>;
    placeholder: import("@angular/core").InputSignal<string>;
    inputId: import("@angular/core").InputSignal<string>;
    ariaLabel: import("@angular/core").InputSignal<string>;
    readonly listId: string;
    readonly pageSize = 50;
    searchTerm: import("@angular/core").WritableSignal<string>;
    value: import("@angular/core").WritableSignal<string>;
    isOpen: import("@angular/core").WritableSignal<boolean>;
    isDisabled: import("@angular/core").WritableSignal<boolean>;
    activeIndex: import("@angular/core").WritableSignal<number>;
    visibleItemCount: import("@angular/core").WritableSignal<number>;
    private onChange;
    private onTouched;
    constructor(elementRef: ElementRef<HTMLElement>);
    selectedItem: import("@angular/core").Signal<IconOption>;
    filteredItems: import("@angular/core").Signal<readonly IconOption[]>;
    visibleItems: import("@angular/core").Signal<IconOption[]>;
    activeOptionId: import("@angular/core").Signal<string>;
    writeValue(value: string | null): void;
    registerOnChange(fn: (value: string | null) => void): void;
    registerOnTouched(fn: () => void): void;
    setDisabledState(disabled: boolean): void;
    open(): void;
    onSearchInput(event: Event): void;
    onKeydown(event: KeyboardEvent): void;
    onListScroll(event: Event): void;
    select(item: IconOption): void;
    clearSelection(event: MouseEvent): void;
    optionId(item: IconOption): string;
    closeOnOutsideClick(event: MouseEvent): void;
    private close;
    private revealActiveItem;
    static ɵfac: i0.ɵɵFactoryDeclaration<IconSelectComponent, never>;
    static ɵcmp: i0.ɵɵComponentDeclaration<IconSelectComponent, "app-icon-select", never, { "items": { "alias": "items"; "required": false; "isSignal": true; }; "placeholder": { "alias": "placeholder"; "required": false; "isSignal": true; }; "inputId": { "alias": "inputId"; "required": false; "isSignal": true; }; "ariaLabel": { "alias": "ariaLabel"; "required": false; "isSignal": true; }; }, {}, never, never, false, never>;
}
