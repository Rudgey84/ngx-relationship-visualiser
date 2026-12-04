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
    items: readonly IconOption[];
    placeholder: string;
    inputId: string;
    ariaLabel: string;
    readonly listId: string;
    readonly pageSize = 50;
    searchTerm: string;
    value: string | null;
    isOpen: boolean;
    isDisabled: boolean;
    activeIndex: number;
    visibleItemCount: number;
    private onChange;
    private onTouched;
    constructor(elementRef: ElementRef<HTMLElement>);
    get selectedItem(): IconOption | undefined;
    get filteredItems(): readonly IconOption[];
    get visibleItems(): readonly IconOption[];
    get activeOptionId(): string | null;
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
    static ɵcmp: i0.ɵɵComponentDeclaration<IconSelectComponent, "app-icon-select", never, { "items": { "alias": "items"; "required": false; }; "placeholder": { "alias": "placeholder"; "required": false; }; "inputId": { "alias": "inputId"; "required": false; }; "ariaLabel": { "alias": "ariaLabel"; "required": false; }; }, {}, never, never, false, never>;
}
