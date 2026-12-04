import { Component, forwardRef, HostListener, Input } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import * as i0 from "@angular/core";
export class IconSelectComponent {
    elementRef;
    static nextId = 0;
    items = [];
    placeholder = 'Select icon';
    inputId = '';
    ariaLabel = '';
    listId = `icon-select-list-${IconSelectComponent.nextId++}`;
    pageSize = 50;
    searchTerm = '';
    value = null;
    isOpen = false;
    isDisabled = false;
    activeIndex = 0;
    visibleItemCount = this.pageSize;
    onChange = () => { };
    onTouched = () => { };
    constructor(elementRef) {
        this.elementRef = elementRef;
    }
    get selectedItem() {
        return this.items.find(item => item.icon === this.value);
    }
    get filteredItems() {
        const query = this.searchTerm.trim().toLocaleLowerCase();
        return query
            ? this.items.filter(item => item.name.toLocaleLowerCase().includes(query))
            : this.items;
    }
    get visibleItems() {
        return this.filteredItems.slice(0, this.visibleItemCount);
    }
    get activeOptionId() {
        const item = this.visibleItems[this.activeIndex];
        return this.isOpen && item ? this.optionId(item) : null;
    }
    writeValue(value) {
        this.value = value;
    }
    registerOnChange(fn) {
        this.onChange = fn;
    }
    registerOnTouched(fn) {
        this.onTouched = fn;
    }
    setDisabledState(disabled) {
        this.isDisabled = disabled;
        if (disabled) {
            this.close();
        }
    }
    open() {
        if (this.isDisabled || this.isOpen) {
            return;
        }
        this.searchTerm = '';
        this.activeIndex = Math.max(0, this.items.findIndex(item => item.icon === this.value));
        this.visibleItemCount = Math.min(Math.max(this.pageSize, this.activeIndex + 1), this.items.length);
        this.isOpen = true;
    }
    onSearchInput(event) {
        const input = event.target;
        if (!(input instanceof HTMLInputElement)) {
            return;
        }
        if (!this.isOpen) {
            this.open();
        }
        this.searchTerm = input.value;
        this.visibleItemCount = this.pageSize;
        this.activeIndex = 0;
    }
    onKeydown(event) {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!this.isOpen) {
                this.open();
            }
            else if (this.filteredItems.length) {
                this.activeIndex = (this.activeIndex + 1) % this.filteredItems.length;
                this.revealActiveItem();
            }
        }
        else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (!this.isOpen) {
                this.open();
            }
            else if (this.filteredItems.length) {
                this.activeIndex = (this.activeIndex - 1 + this.filteredItems.length) % this.filteredItems.length;
                this.revealActiveItem();
            }
        }
        else if (event.key === 'Enter' && this.isOpen) {
            event.preventDefault();
            const item = this.filteredItems[this.activeIndex];
            if (item) {
                this.select(item);
            }
        }
        else if (event.key === 'Escape' && this.isOpen) {
            event.preventDefault();
            this.close();
        }
        else if (event.key === 'Tab' && this.isOpen) {
            this.close();
            this.onTouched();
        }
    }
    onListScroll(event) {
        const list = event.target;
        if (!(list instanceof HTMLElement)) {
            return;
        }
        if (list.scrollTop + list.clientHeight >= list.scrollHeight - 24) {
            this.visibleItemCount = Math.min(this.visibleItemCount + this.pageSize, this.filteredItems.length);
        }
    }
    select(item) {
        this.value = item.icon;
        this.onChange(item.icon);
        this.onTouched();
        this.close();
    }
    clearSelection(event) {
        event.preventDefault();
        event.stopPropagation();
        this.value = null;
        this.onChange(null);
        this.onTouched();
        this.close();
    }
    optionId(item) {
        return `${this.listId}-option-${item.id}`;
    }
    closeOnOutsideClick(event) {
        if (this.isOpen &&
            event.target instanceof Node &&
            !this.elementRef.nativeElement.contains(event.target)) {
            this.close();
            this.onTouched();
        }
    }
    close() {
        this.isOpen = false;
        this.searchTerm = '';
    }
    revealActiveItem() {
        if (this.activeIndex >= this.visibleItemCount) {
            this.visibleItemCount = Math.min(this.activeIndex + 1, this.filteredItems.length);
        }
        const activeItem = this.filteredItems[this.activeIndex];
        if (activeItem) {
            this.elementRef.nativeElement
                .querySelector(`#${this.optionId(activeItem)}`)
                ?.scrollIntoView({ block: 'nearest' });
        }
    }
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: IconSelectComponent, deps: [{ token: i0.ElementRef }], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "17.0.0", version: "18.2.14", type: IconSelectComponent, selector: "app-icon-select", inputs: { items: "items", placeholder: "placeholder", inputId: "inputId", ariaLabel: "ariaLabel" }, host: { listeners: { "document:click": "closeOnOutsideClick($event)" } }, providers: [{
                provide: NG_VALUE_ACCESSOR,
                useExisting: forwardRef(() => IconSelectComponent),
                multi: true
            }], ngImport: i0, template: "<div class=\"icon-select\">\n  <div class=\"icon-select__field\">\n    @if (selectedItem; as selected) {\n      <span class=\"icon-select__preview fa fa-light\" aria-hidden=\"true\">{{ selected.icon }}</span>\n    }\n    @if (selectedItem && !isDisabled) {\n      <button\n        type=\"button\"\n        class=\"icon-select__clear\"\n        aria-label=\"Clear selected icon\"\n        (mousedown)=\"$event.preventDefault()\"\n        (click)=\"clearSelection($event)\">\n        &times;\n      </button>\n    }\n    <input\n      [id]=\"inputId || null\"\n      class=\"form-control\"\n      [class.icon-select__input--with-icon]=\"selectedItem\"\n      type=\"text\"\n      role=\"combobox\"\n      aria-autocomplete=\"list\"\n      [attr.aria-label]=\"ariaLabel || null\"\n      [attr.aria-expanded]=\"isOpen\"\n      [attr.aria-controls]=\"listId\"\n      [attr.aria-activedescendant]=\"activeOptionId\"\n      [value]=\"isOpen ? searchTerm : (selectedItem?.name || '')\"\n      [placeholder]=\"placeholder\"\n      [disabled]=\"isDisabled\"\n      [class.icon-select__input--with-clear]=\"selectedItem && !isDisabled\"\n      (focus)=\"open()\"\n      (input)=\"onSearchInput($event)\"\n      (keydown)=\"onKeydown($event)\">\n  </div>\n\n  @if (isOpen) {\n    <div class=\"icon-select__panel\">\n      <small class=\"icon-select__count\">\n        Loaded {{ visibleItems.length }} of {{ filteredItems.length }}\n      </small>\n      <div\n        class=\"icon-select__options\"\n        [id]=\"listId\"\n        role=\"listbox\"\n        (scroll)=\"onListScroll($event)\">\n        @for (item of visibleItems; track item.id; let i = $index) {\n          <button\n            type=\"button\"\n            class=\"icon-select__option\"\n            [class.icon-select__option--active]=\"i === activeIndex\"\n            [id]=\"optionId(item)\"\n            role=\"option\"\n            tabindex=\"-1\"\n            [attr.aria-selected]=\"item.icon === value\"\n            (mousedown)=\"$event.preventDefault()\"\n            (click)=\"select(item)\">\n            <i class=\"fa fa-light\" aria-hidden=\"true\">{{ item.icon }}</i>\n            <span>{{ item.name }}</span>\n          </button>\n        } @empty {\n          <div class=\"icon-select__empty\">No icons found</div>\n        }\n      </div>\n    </div>\n  }\n</div>\n", styles: [":host{display:block;width:100%}.icon-select{position:relative;width:100%}.icon-select__field{position:relative}.icon-select__preview{position:absolute;top:50%;left:.75rem;z-index:1;transform:translateY(-50%)}.icon-select__input--with-icon{padding-left:2rem}.icon-select__input--with-clear{padding-right:2rem}.icon-select__clear{position:absolute;top:50%;right:.5rem;z-index:1;padding:0 .25rem;border:0;background:transparent;color:#6c757d;font-size:1.25rem;line-height:1;transform:translateY(-50%)}.icon-select__panel{position:absolute;top:calc(100% + 2px);right:0;left:0;z-index:1060;overflow:hidden;border:1px solid #ced4da;border-radius:.25rem;background:#fff;box-shadow:0 .25rem .5rem #00000026}.icon-select__count{display:block;padding:.5rem .75rem;color:#6c757d}.icon-select__options{max-height:15rem;overflow-y:auto}.icon-select__option{display:flex;align-items:center;gap:.75rem;width:100%;padding:.375rem .75rem;border:0;background:#fff;color:inherit;text-align:left}.icon-select__option:hover,.icon-select__option--active{background:#f1f3f5}.icon-select__empty{padding:.75rem;color:#6c757d}\n"] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: IconSelectComponent, decorators: [{
            type: Component,
            args: [{ selector: 'app-icon-select', providers: [{
                            provide: NG_VALUE_ACCESSOR,
                            useExisting: forwardRef(() => IconSelectComponent),
                            multi: true
                        }], template: "<div class=\"icon-select\">\n  <div class=\"icon-select__field\">\n    @if (selectedItem; as selected) {\n      <span class=\"icon-select__preview fa fa-light\" aria-hidden=\"true\">{{ selected.icon }}</span>\n    }\n    @if (selectedItem && !isDisabled) {\n      <button\n        type=\"button\"\n        class=\"icon-select__clear\"\n        aria-label=\"Clear selected icon\"\n        (mousedown)=\"$event.preventDefault()\"\n        (click)=\"clearSelection($event)\">\n        &times;\n      </button>\n    }\n    <input\n      [id]=\"inputId || null\"\n      class=\"form-control\"\n      [class.icon-select__input--with-icon]=\"selectedItem\"\n      type=\"text\"\n      role=\"combobox\"\n      aria-autocomplete=\"list\"\n      [attr.aria-label]=\"ariaLabel || null\"\n      [attr.aria-expanded]=\"isOpen\"\n      [attr.aria-controls]=\"listId\"\n      [attr.aria-activedescendant]=\"activeOptionId\"\n      [value]=\"isOpen ? searchTerm : (selectedItem?.name || '')\"\n      [placeholder]=\"placeholder\"\n      [disabled]=\"isDisabled\"\n      [class.icon-select__input--with-clear]=\"selectedItem && !isDisabled\"\n      (focus)=\"open()\"\n      (input)=\"onSearchInput($event)\"\n      (keydown)=\"onKeydown($event)\">\n  </div>\n\n  @if (isOpen) {\n    <div class=\"icon-select__panel\">\n      <small class=\"icon-select__count\">\n        Loaded {{ visibleItems.length }} of {{ filteredItems.length }}\n      </small>\n      <div\n        class=\"icon-select__options\"\n        [id]=\"listId\"\n        role=\"listbox\"\n        (scroll)=\"onListScroll($event)\">\n        @for (item of visibleItems; track item.id; let i = $index) {\n          <button\n            type=\"button\"\n            class=\"icon-select__option\"\n            [class.icon-select__option--active]=\"i === activeIndex\"\n            [id]=\"optionId(item)\"\n            role=\"option\"\n            tabindex=\"-1\"\n            [attr.aria-selected]=\"item.icon === value\"\n            (mousedown)=\"$event.preventDefault()\"\n            (click)=\"select(item)\">\n            <i class=\"fa fa-light\" aria-hidden=\"true\">{{ item.icon }}</i>\n            <span>{{ item.name }}</span>\n          </button>\n        } @empty {\n          <div class=\"icon-select__empty\">No icons found</div>\n        }\n      </div>\n    </div>\n  }\n</div>\n", styles: [":host{display:block;width:100%}.icon-select{position:relative;width:100%}.icon-select__field{position:relative}.icon-select__preview{position:absolute;top:50%;left:.75rem;z-index:1;transform:translateY(-50%)}.icon-select__input--with-icon{padding-left:2rem}.icon-select__input--with-clear{padding-right:2rem}.icon-select__clear{position:absolute;top:50%;right:.5rem;z-index:1;padding:0 .25rem;border:0;background:transparent;color:#6c757d;font-size:1.25rem;line-height:1;transform:translateY(-50%)}.icon-select__panel{position:absolute;top:calc(100% + 2px);right:0;left:0;z-index:1060;overflow:hidden;border:1px solid #ced4da;border-radius:.25rem;background:#fff;box-shadow:0 .25rem .5rem #00000026}.icon-select__count{display:block;padding:.5rem .75rem;color:#6c757d}.icon-select__options{max-height:15rem;overflow-y:auto}.icon-select__option{display:flex;align-items:center;gap:.75rem;width:100%;padding:.375rem .75rem;border:0;background:#fff;color:inherit;text-align:left}.icon-select__option:hover,.icon-select__option--active{background:#f1f3f5}.icon-select__empty{padding:.75rem;color:#6c757d}\n"] }]
        }], ctorParameters: () => [{ type: i0.ElementRef }], propDecorators: { items: [{
                type: Input
            }], placeholder: [{
                type: Input
            }], inputId: [{
                type: Input
            }], ariaLabel: [{
                type: Input
            }], closeOnOutsideClick: [{
                type: HostListener,
                args: ['document:click', ['$event']]
            }] } });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaWNvbi1zZWxlY3QuY29tcG9uZW50LmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vcHJvamVjdHMvbmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLWxpYi9saWIvdmlzdWFsaXNlci9tb2RhbHMvaWNvbi1zZWxlY3QuY29tcG9uZW50LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vcHJvamVjdHMvbmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLWxpYi9saWIvdmlzdWFsaXNlci9tb2RhbHMvaWNvbi1zZWxlY3QuY29tcG9uZW50Lmh0bWwiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFNBQVMsRUFBYyxVQUFVLEVBQUUsWUFBWSxFQUFFLEtBQUssRUFBRSxNQUFNLGVBQWUsQ0FBQztBQUN2RixPQUFPLEVBQXdCLGlCQUFpQixFQUFFLE1BQU0sZ0JBQWdCLENBQUM7O0FBa0J6RSxNQUFNLE9BQU8sbUJBQW1CO0lBb0JWO0lBbkJaLE1BQU0sQ0FBQyxNQUFNLEdBQUcsQ0FBQyxDQUFDO0lBRWpCLEtBQUssR0FBMEIsRUFBRSxDQUFDO0lBQ2xDLFdBQVcsR0FBRyxhQUFhLENBQUM7SUFDNUIsT0FBTyxHQUFHLEVBQUUsQ0FBQztJQUNiLFNBQVMsR0FBRyxFQUFFLENBQUM7SUFFZixNQUFNLEdBQUcsb0JBQW9CLG1CQUFtQixDQUFDLE1BQU0sRUFBRSxFQUFFLENBQUM7SUFDNUQsUUFBUSxHQUFHLEVBQUUsQ0FBQztJQUN2QixVQUFVLEdBQUcsRUFBRSxDQUFDO0lBQ2hCLEtBQUssR0FBa0IsSUFBSSxDQUFDO0lBQzVCLE1BQU0sR0FBRyxLQUFLLENBQUM7SUFDZixVQUFVLEdBQUcsS0FBSyxDQUFDO0lBQ25CLFdBQVcsR0FBRyxDQUFDLENBQUM7SUFDaEIsZ0JBQWdCLEdBQUcsSUFBSSxDQUFDLFFBQVEsQ0FBQztJQUV6QixRQUFRLEdBQW1DLEdBQUcsRUFBRSxHQUFFLENBQUMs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O3VCQUFDLGdCQUFnQixFQUFFLENBQUMsUUFBUSxDQUFDIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0IHsgQ29tcG9uZW50LCBFbGVtZW50UmVmLCBmb3J3YXJkUmVmLCBIb3N0TGlzdGVuZXIsIElucHV0IH0gZnJvbSAnQGFuZ3VsYXIvY29yZSc7XG5pbXBvcnQgeyBDb250cm9sVmFsdWVBY2Nlc3NvciwgTkdfVkFMVUVfQUNDRVNTT1IgfSBmcm9tICdAYW5ndWxhci9mb3Jtcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSWNvbk9wdGlvbiB7XG4gIGlkOiBudW1iZXI7XG4gIG5hbWU6IHN0cmluZztcbiAgaWNvbjogc3RyaW5nO1xufVxuXG5AQ29tcG9uZW50KHtcbiAgc2VsZWN0b3I6ICdhcHAtaWNvbi1zZWxlY3QnLFxuICB0ZW1wbGF0ZVVybDogJy4vaWNvbi1zZWxlY3QuY29tcG9uZW50Lmh0bWwnLFxuICBzdHlsZVVybHM6IFsnLi9pY29uLXNlbGVjdC5jb21wb25lbnQuc2NzcyddLFxuICBwcm92aWRlcnM6IFt7XG4gICAgcHJvdmlkZTogTkdfVkFMVUVfQUNDRVNTT1IsXG4gICAgdXNlRXhpc3Rpbmc6IGZvcndhcmRSZWYoKCkgPT4gSWNvblNlbGVjdENvbXBvbmVudCksXG4gICAgbXVsdGk6IHRydWVcbiAgfV1cbn0pXG5leHBvcnQgY2xhc3MgSWNvblNlbGVjdENvbXBvbmVudCBpbXBsZW1lbnRzIENvbnRyb2xWYWx1ZUFjY2Vzc29yIHtcbiAgcHJpdmF0ZSBzdGF0aWMgbmV4dElkID0gMDtcblxuICBASW5wdXQoKSBpdGVtczogcmVhZG9ubHkgSWNvbk9wdGlvbltdID0gW107XG4gIEBJbnB1dCgpIHBsYWNlaG9sZGVyID0gJ1NlbGVjdCBpY29uJztcbiAgQElucHV0KCkgaW5wdXRJZCA9ICcnO1xuICBASW5wdXQoKSBhcmlhTGFiZWwgPSAnJztcblxuICByZWFkb25seSBsaXN0SWQgPSBgaWNvbi1zZWxlY3QtbGlzdC0ke0ljb25TZWxlY3RDb21wb25lbnQubmV4dElkKyt9YDtcbiAgcmVhZG9ubHkgcGFnZVNpemUgPSA1MDtcbiAgc2VhcmNoVGVybSA9ICcnO1xuICB2YWx1ZTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGlzT3BlbiA9IGZhbHNlO1xuICBpc0Rpc2FibGVkID0gZmFsc2U7XG4gIGFjdGl2ZUluZGV4ID0gMDtcbiAgdmlzaWJsZUl0ZW1Db3VudCA9IHRoaXMucGFnZVNpemU7XG5cbiAgcHJpdmF0ZSBvbkNoYW5nZTogKHZhbHVlOiBzdHJpbmcgfCBudWxsKSA9PiB2b2lkID0gKCkgPT4ge307XG4gIHByaXZhdGUgb25Ub3VjaGVkOiAoKSA9PiB2b2lkID0gKCkgPT4ge307XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBlbGVtZW50UmVmOiBFbGVtZW50UmVmPEhUTUxFbGVtZW50Pikge31cblxuICBnZXQgc2VsZWN0ZWRJdGVtKCk6IEljb25PcHRpb24gfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzLml0ZW1zLmZpbmQoaXRlbSA9PiBpdGVtLmljb24gPT09IHRoaXMudmFsdWUpO1xuICB9XG5cbiAgZ2V0IGZpbHRlcmVkSXRlbXMoKTogcmVhZG9ubHkgSWNvbk9wdGlvbltdIHtcbiAgICBjb25zdCBxdWVyeSA9IHRoaXMuc2VhcmNoVGVybS50cmltKCkudG9Mb2NhbGVMb3dlckNhc2UoKTtcbiAgICByZXR1cm4gcXVlcnlcbiAgICAgID8gdGhpcy5pdGVtcy5maWx0ZXIoaXRlbSA9PiBpdGVtLm5hbWUudG9Mb2NhbGVMb3dlckNhc2UoKS5pbmNsdWRlcyhxdWVyeSkpXG4gICAgICA6IHRoaXMuaXRlbXM7XG4gIH1cblxuICBnZXQgdmlzaWJsZUl0ZW1zKCk6IHJlYWRvbmx5IEljb25PcHRpb25bXSB7XG4gICAgcmV0dXJuIHRoaXMuZmlsdGVyZWRJdGVtcy5zbGljZSgwLCB0aGlzLnZpc2libGVJdGVtQ291bnQpO1xuICB9XG5cbiAgZ2V0IGFjdGl2ZU9wdGlvbklkKCk6IHN0cmluZyB8IG51bGwge1xuICAgIGNvbnN0IGl0ZW0gPSB0aGlzLnZpc2libGVJdGVtc1t0aGlzLmFjdGl2ZUluZGV4XTtcbiAgICByZXR1cm4gdGhpcy5pc09wZW4gJiYgaXRlbSA/IHRoaXMub3B0aW9uSWQoaXRlbSkgOiBudWxsO1xuICB9XG5cbiAgd3JpdGVWYWx1ZSh2YWx1ZTogc3RyaW5nIHwgbnVsbCk6IHZvaWQge1xuICAgIHRoaXMudmFsdWUgPSB2YWx1ZTtcbiAgfVxuXG4gIHJlZ2lzdGVyT25DaGFuZ2UoZm46ICh2YWx1ZTogc3RyaW5nIHwgbnVsbCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIHRoaXMub25DaGFuZ2UgPSBmbjtcbiAgfVxuXG4gIHJlZ2lzdGVyT25Ub3VjaGVkKGZuOiAoKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgdGhpcy5vblRvdWNoZWQgPSBmbjtcbiAgfVxuXG4gIHNldERpc2FibGVkU3RhdGUoZGlzYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmlzRGlzYWJsZWQgPSBkaXNhYmxlZDtcbiAgICBpZiAoZGlzYWJsZWQpIHtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9XG4gIH1cblxuICBvcGVuKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmlzRGlzYWJsZWQgfHwgdGhpcy5pc09wZW4pIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnNlYXJjaFRlcm0gPSAnJztcbiAgICB0aGlzLmFjdGl2ZUluZGV4ID0gTWF0aC5tYXgoMCwgdGhpcy5pdGVtcy5maW5kSW5kZXgoaXRlbSA9PiBpdGVtLmljb24gPT09IHRoaXMudmFsdWUpKTtcbiAgICB0aGlzLnZpc2libGVJdGVtQ291bnQgPSBNYXRoLm1pbihcbiAgICAgIE1hdGgubWF4KHRoaXMucGFnZVNpemUsIHRoaXMuYWN0aXZlSW5kZXggKyAxKSxcbiAgICAgIHRoaXMuaXRlbXMubGVuZ3RoXG4gICAgKTtcbiAgICB0aGlzLmlzT3BlbiA9IHRydWU7XG4gIH1cblxuICBvblNlYXJjaElucHV0KGV2ZW50OiBFdmVudCk6IHZvaWQge1xuICAgIGNvbnN0IGlucHV0ID0gZXZlbnQudGFyZ2V0O1xuICAgIGlmICghKGlucHV0IGluc3RhbmNlb2YgSFRNTElucHV0RWxlbWVudCkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAoIXRoaXMuaXNPcGVuKSB7XG4gICAgICB0aGlzLm9wZW4oKTtcbiAgICB9XG5cbiAgICB0aGlzLnNlYXJjaFRlcm0gPSBpbnB1dC52YWx1ZTtcbiAgICB0aGlzLnZpc2libGVJdGVtQ291bnQgPSB0aGlzLnBhZ2VTaXplO1xuICAgIHRoaXMuYWN0aXZlSW5kZXggPSAwO1xuICB9XG5cbiAgb25LZXlkb3duKGV2ZW50OiBLZXlib2FyZEV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGV2ZW50LmtleSA9PT0gJ0Fycm93RG93bicpIHtcbiAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBpZiAoIXRoaXMuaXNPcGVuKSB7XG4gICAgICAgIHRoaXMub3BlbigpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLmZpbHRlcmVkSXRlbXMubGVuZ3RoKSB7XG4gICAgICAgIHRoaXMuYWN0aXZlSW5kZXggPSAodGhpcy5hY3RpdmVJbmRleCArIDEpICUgdGhpcy5maWx0ZXJlZEl0ZW1zLmxlbmd0aDtcbiAgICAgICAgdGhpcy5yZXZlYWxBY3RpdmVJdGVtKCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChldmVudC5rZXkgPT09ICdBcnJvd1VwJykge1xuICAgICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGlmICghdGhpcy5pc09wZW4pIHtcbiAgICAgICAgdGhpcy5vcGVuKCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuZmlsdGVyZWRJdGVtcy5sZW5ndGgpIHtcbiAgICAgICAgdGhpcy5hY3RpdmVJbmRleCA9ICh0aGlzLmFjdGl2ZUluZGV4IC0gMSArIHRoaXMuZmlsdGVyZWRJdGVtcy5sZW5ndGgpICUgdGhpcy5maWx0ZXJlZEl0ZW1zLmxlbmd0aDtcbiAgICAgICAgdGhpcy5yZXZlYWxBY3RpdmVJdGVtKCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChldmVudC5rZXkgPT09ICdFbnRlcicgJiYgdGhpcy5pc09wZW4pIHtcbiAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBjb25zdCBpdGVtID0gdGhpcy5maWx0ZXJlZEl0ZW1zW3RoaXMuYWN0aXZlSW5kZXhdO1xuICAgICAgaWYgKGl0ZW0pIHtcbiAgICAgICAgdGhpcy5zZWxlY3QoaXRlbSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChldmVudC5rZXkgPT09ICdFc2NhcGUnICYmIHRoaXMuaXNPcGVuKSB7XG4gICAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0gZWxzZSBpZiAoZXZlbnQua2V5ID09PSAnVGFiJyAmJiB0aGlzLmlzT3Blbikge1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgICAgdGhpcy5vblRvdWNoZWQoKTtcbiAgICB9XG4gIH1cblxuICBvbkxpc3RTY3JvbGwoZXZlbnQ6IEV2ZW50KTogdm9pZCB7XG4gICAgY29uc3QgbGlzdCA9IGV2ZW50LnRhcmdldDtcbiAgICBpZiAoIShsaXN0IGluc3RhbmNlb2YgSFRNTEVsZW1lbnQpKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKGxpc3Quc2Nyb2xsVG9wICsgbGlzdC5jbGllbnRIZWlnaHQgPj0gbGlzdC5zY3JvbGxIZWlnaHQgLSAyNCkge1xuICAgICAgdGhpcy52aXNpYmxlSXRlbUNvdW50ID0gTWF0aC5taW4oXG4gICAgICAgIHRoaXMudmlzaWJsZUl0ZW1Db3VudCArIHRoaXMucGFnZVNpemUsXG4gICAgICAgIHRoaXMuZmlsdGVyZWRJdGVtcy5sZW5ndGhcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgc2VsZWN0KGl0ZW06IEljb25PcHRpb24pOiB2b2lkIHtcbiAgICB0aGlzLnZhbHVlID0gaXRlbS5pY29uO1xuICAgIHRoaXMub25DaGFuZ2UoaXRlbS5pY29uKTtcbiAgICB0aGlzLm9uVG91Y2hlZCgpO1xuICAgIHRoaXMuY2xvc2UoKTtcbiAgfVxuXG4gIGNsZWFyU2VsZWN0aW9uKGV2ZW50OiBNb3VzZUV2ZW50KTogdm9pZCB7XG4gICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICBldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICB0aGlzLnZhbHVlID0gbnVsbDtcbiAgICB0aGlzLm9uQ2hhbmdlKG51bGwpO1xuICAgIHRoaXMub25Ub3VjaGVkKCk7XG4gICAgdGhpcy5jbG9zZSgpO1xuICB9XG5cbiAgb3B0aW9uSWQoaXRlbTogSWNvbk9wdGlvbik6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAke3RoaXMubGlzdElkfS1vcHRpb24tJHtpdGVtLmlkfWA7XG4gIH1cblxuICBASG9zdExpc3RlbmVyKCdkb2N1bWVudDpjbGljaycsIFsnJGV2ZW50J10pXG4gIGNsb3NlT25PdXRzaWRlQ2xpY2soZXZlbnQ6IE1vdXNlRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoXG4gICAgICB0aGlzLmlzT3BlbiAmJlxuICAgICAgZXZlbnQudGFyZ2V0IGluc3RhbmNlb2YgTm9kZSAmJlxuICAgICAgIXRoaXMuZWxlbWVudFJlZi5uYXRpdmVFbGVtZW50LmNvbnRhaW5zKGV2ZW50LnRhcmdldClcbiAgICApIHtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICAgIHRoaXMub25Ub3VjaGVkKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmlzT3BlbiA9IGZhbHNlO1xuICAgIHRoaXMuc2VhcmNoVGVybSA9ICcnO1xuICB9XG5cbiAgcHJpdmF0ZSByZXZlYWxBY3RpdmVJdGVtKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmFjdGl2ZUluZGV4ID49IHRoaXMudmlzaWJsZUl0ZW1Db3VudCkge1xuICAgICAgdGhpcy52aXNpYmxlSXRlbUNvdW50ID0gTWF0aC5taW4oXG4gICAgICAgIHRoaXMuYWN0aXZlSW5kZXggKyAxLFxuICAgICAgICB0aGlzLmZpbHRlcmVkSXRlbXMubGVuZ3RoXG4gICAgICApO1xuICAgIH1cblxuICAgIGNvbnN0IGFjdGl2ZUl0ZW0gPSB0aGlzLmZpbHRlcmVkSXRlbXNbdGhpcy5hY3RpdmVJbmRleF07XG4gICAgaWYgKGFjdGl2ZUl0ZW0pIHtcbiAgICAgIHRoaXMuZWxlbWVudFJlZi5uYXRpdmVFbGVtZW50XG4gICAgICAgIC5xdWVyeVNlbGVjdG9yKGAjJHt0aGlzLm9wdGlvbklkKGFjdGl2ZUl0ZW0pfWApXG4gICAgICAgID8uc2Nyb2xsSW50b1ZpZXcoeyBibG9jazogJ25lYXJlc3QnIH0pO1xuICAgIH1cbiAgfVxufVxuIiwiPGRpdiBjbGFzcz1cImljb24tc2VsZWN0XCI+XG4gIDxkaXYgY2xhc3M9XCJpY29uLXNlbGVjdF9fZmllbGRcIj5cbiAgICBAaWYgKHNlbGVjdGVkSXRlbTsgYXMgc2VsZWN0ZWQpIHtcbiAgICAgIDxzcGFuIGNsYXNzPVwiaWNvbi1zZWxlY3RfX3ByZXZpZXcgZmEgZmEtbGlnaHRcIiBhcmlhLWhpZGRlbj1cInRydWVcIj57eyBzZWxlY3RlZC5pY29uIH19PC9zcGFuPlxuICAgIH1cbiAgICBAaWYgKHNlbGVjdGVkSXRlbSAmJiAhaXNEaXNhYmxlZCkge1xuICAgICAgPGJ1dHRvblxuICAgICAgICB0eXBlPVwiYnV0dG9uXCJcbiAgICAgICAgY2xhc3M9XCJpY29uLXNlbGVjdF9fY2xlYXJcIlxuICAgICAgICBhcmlhLWxhYmVsPVwiQ2xlYXIgc2VsZWN0ZWQgaWNvblwiXG4gICAgICAgIChtb3VzZWRvd24pPVwiJGV2ZW50LnByZXZlbnREZWZhdWx0KClcIlxuICAgICAgICAoY2xpY2spPVwiY2xlYXJTZWxlY3Rpb24oJGV2ZW50KVwiPlxuICAgICAgICAmdGltZXM7XG4gICAgICA8L2J1dHRvbj5cbiAgICB9XG4gICAgPGlucHV0XG4gICAgICBbaWRdPVwiaW5wdXRJZCB8fCBudWxsXCJcbiAgICAgIGNsYXNzPVwiZm9ybS1jb250cm9sXCJcbiAgICAgIFtjbGFzcy5pY29uLXNlbGVjdF9faW5wdXQtLXdpdGgtaWNvbl09XCJzZWxlY3RlZEl0ZW1cIlxuICAgICAgdHlwZT1cInRleHRcIlxuICAgICAgcm9sZT1cImNvbWJvYm94XCJcbiAgICAgIGFyaWEtYXV0b2NvbXBsZXRlPVwibGlzdFwiXG4gICAgICBbYXR0ci5hcmlhLWxhYmVsXT1cImFyaWFMYWJlbCB8fCBudWxsXCJcbiAgICAgIFthdHRyLmFyaWEtZXhwYW5kZWRdPVwiaXNPcGVuXCJcbiAgICAgIFthdHRyLmFyaWEtY29udHJvbHNdPVwibGlzdElkXCJcbiAgICAgIFthdHRyLmFyaWEtYWN0aXZlZGVzY2VuZGFudF09XCJhY3RpdmVPcHRpb25JZFwiXG4gICAgICBbdmFsdWVdPVwiaXNPcGVuID8gc2VhcmNoVGVybSA6IChzZWxlY3RlZEl0ZW0/Lm5hbWUgfHwgJycpXCJcbiAgICAgIFtwbGFjZWhvbGRlcl09XCJwbGFjZWhvbGRlclwiXG4gICAgICBbZGlzYWJsZWRdPVwiaXNEaXNhYmxlZFwiXG4gICAgICBbY2xhc3MuaWNvbi1zZWxlY3RfX2lucHV0LS13aXRoLWNsZWFyXT1cInNlbGVjdGVkSXRlbSAmJiAhaXNEaXNhYmxlZFwiXG4gICAgICAoZm9jdXMpPVwib3BlbigpXCJcbiAgICAgIChpbnB1dCk9XCJvblNlYXJjaElucHV0KCRldmVudClcIlxuICAgICAgKGtleWRvd24pPVwib25LZXlkb3duKCRldmVudClcIj5cbiAgPC9kaXY+XG5cbiAgQGlmIChpc09wZW4pIHtcbiAgICA8ZGl2IGNsYXNzPVwiaWNvbi1zZWxlY3RfX3BhbmVsXCI+XG4gICAgICA8c21hbGwgY2xhc3M9XCJpY29uLXNlbGVjdF9fY291bnRcIj5cbiAgICAgICAgTG9hZGVkIHt7IHZpc2libGVJdGVtcy5sZW5ndGggfX0gb2Yge3sgZmlsdGVyZWRJdGVtcy5sZW5ndGggfX1cbiAgICAgIDwvc21hbGw+XG4gICAgICA8ZGl2XG4gICAgICAgIGNsYXNzPVwiaWNvbi1zZWxlY3RfX29wdGlvbnNcIlxuICAgICAgICBbaWRdPVwibGlzdElkXCJcbiAgICAgICAgcm9sZT1cImxpc3Rib3hcIlxuICAgICAgICAoc2Nyb2xsKT1cIm9uTGlzdFNjcm9sbCgkZXZlbnQpXCI+XG4gICAgICAgIEBmb3IgKGl0ZW0gb2YgdmlzaWJsZUl0ZW1zOyB0cmFjayBpdGVtLmlkOyBsZXQgaSA9ICRpbmRleCkge1xuICAgICAgICAgIDxidXR0b25cbiAgICAgICAgICAgIHR5cGU9XCJidXR0b25cIlxuICAgICAgICAgICAgY2xhc3M9XCJpY29uLXNlbGVjdF9fb3B0aW9uXCJcbiAgICAgICAgICAgIFtjbGFzcy5pY29uLXNlbGVjdF9fb3B0aW9uLS1hY3RpdmVdPVwiaSA9PT0gYWN0aXZlSW5kZXhcIlxuICAgICAgICAgICAgW2lkXT1cIm9wdGlvbklkKGl0ZW0pXCJcbiAgICAgICAgICAgIHJvbGU9XCJvcHRpb25cIlxuICAgICAgICAgICAgdGFiaW5kZXg9XCItMVwiXG4gICAgICAgICAgICBbYXR0ci5hcmlhLXNlbGVjdGVkXT1cIml0ZW0uaWNvbiA9PT0gdmFsdWVcIlxuICAgICAgICAgICAgKG1vdXNlZG93bik9XCIkZXZlbnQucHJldmVudERlZmF1bHQoKVwiXG4gICAgICAgICAgICAoY2xpY2spPVwic2VsZWN0KGl0ZW0pXCI+XG4gICAgICAgICAgICA8aSBjbGFzcz1cImZhIGZhLWxpZ2h0XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+e3sgaXRlbS5pY29uIH19PC9pPlxuICAgICAgICAgICAgPHNwYW4+e3sgaXRlbS5uYW1lIH19PC9zcGFuPlxuICAgICAgICAgIDwvYnV0dG9uPlxuICAgICAgICB9IEBlbXB0eSB7XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImljb24tc2VsZWN0X19lbXB0eVwiPk5vIGljb25zIGZvdW5kPC9kaXY+XG4gICAgICAgIH1cbiAgICAgIDwvZGl2PlxuICAgIDwvZGl2PlxuICB9XG48L2Rpdj5cbiJdfQ==