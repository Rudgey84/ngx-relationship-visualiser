import { Component, computed, forwardRef, HostListener, input, signal } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import * as i0 from "@angular/core";
export class IconSelectComponent {
    elementRef;
    static nextId = 0;
    items = input([]);
    placeholder = input('Select icon');
    inputId = input('');
    ariaLabel = input('');
    listId = `icon-select-list-${IconSelectComponent.nextId++}`;
    pageSize = 50;
    searchTerm = signal('');
    value = signal(null);
    isOpen = signal(false);
    isDisabled = signal(false);
    activeIndex = signal(0);
    visibleItemCount = signal(this.pageSize);
    onChange = () => { };
    onTouched = () => { };
    constructor(elementRef) {
        this.elementRef = elementRef;
    }
    selectedItem = computed(() => this.items().find(item => item.icon === this.value()));
    filteredItems = computed(() => {
        const query = this.searchTerm().trim().toLocaleLowerCase();
        return query
            ? this.items().filter(item => item.name.toLocaleLowerCase().includes(query))
            : this.items();
    });
    visibleItems = computed(() => this.filteredItems().slice(0, this.visibleItemCount()));
    activeOptionId = computed(() => {
        const item = this.visibleItems()[this.activeIndex()];
        return this.isOpen() && item ? this.optionId(item) : null;
    });
    writeValue(value) {
        this.value.set(value);
    }
    registerOnChange(fn) {
        this.onChange = fn;
    }
    registerOnTouched(fn) {
        this.onTouched = fn;
    }
    setDisabledState(disabled) {
        this.isDisabled.set(disabled);
        if (disabled) {
            this.close();
        }
    }
    open() {
        if (this.isDisabled() || this.isOpen()) {
            return;
        }
        this.searchTerm.set('');
        this.activeIndex.set(Math.max(0, this.items().findIndex(item => item.icon === this.value())));
        this.visibleItemCount.set(Math.min(Math.max(this.pageSize, this.activeIndex() + 1), this.items().length));
        this.isOpen.set(true);
    }
    onSearchInput(event) {
        const input = event.target;
        if (!(input instanceof HTMLInputElement)) {
            return;
        }
        if (!this.isOpen()) {
            this.open();
        }
        this.searchTerm.set(input.value);
        this.visibleItemCount.set(this.pageSize);
        this.activeIndex.set(0);
    }
    onKeydown(event) {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!this.isOpen()) {
                this.open();
            }
            else if (this.filteredItems().length) {
                this.activeIndex.update(index => (index + 1) % this.filteredItems().length);
                this.revealActiveItem();
            }
        }
        else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (!this.isOpen()) {
                this.open();
            }
            else if (this.filteredItems().length) {
                this.activeIndex.update(index => (index - 1 + this.filteredItems().length) % this.filteredItems().length);
                this.revealActiveItem();
            }
        }
        else if (event.key === 'Enter' && this.isOpen()) {
            event.preventDefault();
            const item = this.filteredItems()[this.activeIndex()];
            if (item) {
                this.select(item);
            }
        }
        else if (event.key === 'Escape' && this.isOpen()) {
            event.preventDefault();
            this.close();
        }
        else if (event.key === 'Tab' && this.isOpen()) {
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
            this.visibleItemCount.set(Math.min(this.visibleItemCount() + this.pageSize, this.filteredItems().length));
        }
    }
    select(item) {
        this.value.set(item.icon);
        this.onChange(item.icon);
        this.onTouched();
        this.close();
    }
    clearSelection(event) {
        event.preventDefault();
        event.stopPropagation();
        this.value.set(null);
        this.onChange(null);
        this.onTouched();
        this.close();
    }
    optionId(item) {
        return `${this.listId}-option-${item.id}`;
    }
    closeOnOutsideClick(event) {
        if (this.isOpen() &&
            event.target instanceof Node &&
            !this.elementRef.nativeElement.contains(event.target)) {
            this.close();
            this.onTouched();
        }
    }
    close() {
        this.isOpen.set(false);
        this.searchTerm.set('');
    }
    revealActiveItem() {
        if (this.activeIndex() >= this.visibleItemCount()) {
            this.visibleItemCount.set(Math.min(this.activeIndex() + 1, this.filteredItems().length));
        }
        const activeItem = this.filteredItems()[this.activeIndex()];
        if (activeItem) {
            this.elementRef.nativeElement
                .querySelector(`#${this.optionId(activeItem)}`)
                ?.scrollIntoView({ block: 'nearest' });
        }
    }
    static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: IconSelectComponent, deps: [{ token: i0.ElementRef }], target: i0.ɵɵFactoryTarget.Component });
    static ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "17.0.0", version: "18.2.14", type: IconSelectComponent, selector: "app-icon-select", inputs: { items: { classPropertyName: "items", publicName: "items", isSignal: true, isRequired: false, transformFunction: null }, placeholder: { classPropertyName: "placeholder", publicName: "placeholder", isSignal: true, isRequired: false, transformFunction: null }, inputId: { classPropertyName: "inputId", publicName: "inputId", isSignal: true, isRequired: false, transformFunction: null }, ariaLabel: { classPropertyName: "ariaLabel", publicName: "ariaLabel", isSignal: true, isRequired: false, transformFunction: null } }, host: { listeners: { "document:click": "closeOnOutsideClick($event)" } }, providers: [{
                provide: NG_VALUE_ACCESSOR,
                useExisting: forwardRef(() => IconSelectComponent),
                multi: true
            }], ngImport: i0, template: "<div class=\"icon-select\">\n  <div class=\"icon-select__field\">\n    @if (selectedItem(); as selected) {\n      <span class=\"icon-select__preview fa fa-light\" aria-hidden=\"true\">{{ selected.icon }}</span>\n    }\n    @if (selectedItem() && !isDisabled()) {\n      <button\n        type=\"button\"\n        class=\"icon-select__clear\"\n        aria-label=\"Clear selected icon\"\n        (mousedown)=\"$event.preventDefault()\"\n        (click)=\"clearSelection($event)\">\n        &times;\n      </button>\n    }\n    <input\n      [id]=\"inputId() || null\"\n      class=\"form-control\"\n      [class.icon-select__input--with-icon]=\"selectedItem()\"\n      type=\"text\"\n      role=\"combobox\"\n      aria-autocomplete=\"list\"\n      [attr.aria-label]=\"ariaLabel() || null\"\n      [attr.aria-expanded]=\"isOpen()\"\n      [attr.aria-controls]=\"listId\"\n      [attr.aria-activedescendant]=\"activeOptionId()\"\n      [value]=\"isOpen() ? searchTerm() : (selectedItem()?.name || '')\"\n      [placeholder]=\"placeholder()\"\n      [disabled]=\"isDisabled()\"\n      [class.icon-select__input--with-clear]=\"selectedItem() && !isDisabled()\"\n      (focus)=\"open()\"\n      (input)=\"onSearchInput($event)\"\n      (keydown)=\"onKeydown($event)\">\n  </div>\n\n  @if (isOpen()) {\n    <div class=\"icon-select__panel\">\n      <small class=\"icon-select__count\">\n        Loaded {{ visibleItems().length }} of {{ filteredItems().length }}\n      </small>\n      <div\n        class=\"icon-select__options\"\n        [id]=\"listId\"\n        role=\"listbox\"\n        (scroll)=\"onListScroll($event)\">\n        @for (item of visibleItems(); track item.id; let i = $index) {\n          <button\n            type=\"button\"\n            class=\"icon-select__option\"\n            [class.icon-select__option--active]=\"i === activeIndex()\"\n            [id]=\"optionId(item)\"\n            role=\"option\"\n            tabindex=\"-1\"\n            [attr.aria-selected]=\"item.icon === value()\"\n            (mousedown)=\"$event.preventDefault()\"\n            (click)=\"select(item)\">\n            <i class=\"fa fa-light\" aria-hidden=\"true\">{{ item.icon }}</i>\n            <span>{{ item.name }}</span>\n          </button>\n        } @empty {\n          <div class=\"icon-select__empty\">No icons found</div>\n        }\n      </div>\n    </div>\n  }\n</div>\n", styles: [":host{display:block;width:100%}.icon-select{position:relative;width:100%}.icon-select__field{position:relative}.icon-select__preview{position:absolute;top:50%;left:.75rem;z-index:1;transform:translateY(-50%)}.icon-select__input--with-icon{padding-left:2rem}.icon-select__input--with-clear{padding-right:2rem}.icon-select__clear{position:absolute;top:50%;right:.5rem;z-index:1;padding:0 .25rem;border:0;background:transparent;color:#6c757d;font-size:1.25rem;line-height:1;transform:translateY(-50%)}.icon-select__panel{position:absolute;top:calc(100% + 2px);right:0;left:0;z-index:1060;overflow:hidden;border:1px solid #ced4da;border-radius:.25rem;background:#fff;box-shadow:0 .25rem .5rem #00000026}.icon-select__count{display:block;padding:.5rem .75rem;color:#6c757d}.icon-select__options{max-height:15rem;overflow-y:auto}.icon-select__option{display:flex;align-items:center;gap:.75rem;width:100%;padding:.375rem .75rem;border:0;background:#fff;color:inherit;text-align:left}.icon-select__option:hover,.icon-select__option--active{background:#f1f3f5}.icon-select__empty{padding:.75rem;color:#6c757d}\n"] });
}
i0.ɵɵngDeclareClassMetadata({ minVersion: "12.0.0", version: "18.2.14", ngImport: i0, type: IconSelectComponent, decorators: [{
            type: Component,
            args: [{ selector: 'app-icon-select', providers: [{
                            provide: NG_VALUE_ACCESSOR,
                            useExisting: forwardRef(() => IconSelectComponent),
                            multi: true
                        }], template: "<div class=\"icon-select\">\n  <div class=\"icon-select__field\">\n    @if (selectedItem(); as selected) {\n      <span class=\"icon-select__preview fa fa-light\" aria-hidden=\"true\">{{ selected.icon }}</span>\n    }\n    @if (selectedItem() && !isDisabled()) {\n      <button\n        type=\"button\"\n        class=\"icon-select__clear\"\n        aria-label=\"Clear selected icon\"\n        (mousedown)=\"$event.preventDefault()\"\n        (click)=\"clearSelection($event)\">\n        &times;\n      </button>\n    }\n    <input\n      [id]=\"inputId() || null\"\n      class=\"form-control\"\n      [class.icon-select__input--with-icon]=\"selectedItem()\"\n      type=\"text\"\n      role=\"combobox\"\n      aria-autocomplete=\"list\"\n      [attr.aria-label]=\"ariaLabel() || null\"\n      [attr.aria-expanded]=\"isOpen()\"\n      [attr.aria-controls]=\"listId\"\n      [attr.aria-activedescendant]=\"activeOptionId()\"\n      [value]=\"isOpen() ? searchTerm() : (selectedItem()?.name || '')\"\n      [placeholder]=\"placeholder()\"\n      [disabled]=\"isDisabled()\"\n      [class.icon-select__input--with-clear]=\"selectedItem() && !isDisabled()\"\n      (focus)=\"open()\"\n      (input)=\"onSearchInput($event)\"\n      (keydown)=\"onKeydown($event)\">\n  </div>\n\n  @if (isOpen()) {\n    <div class=\"icon-select__panel\">\n      <small class=\"icon-select__count\">\n        Loaded {{ visibleItems().length }} of {{ filteredItems().length }}\n      </small>\n      <div\n        class=\"icon-select__options\"\n        [id]=\"listId\"\n        role=\"listbox\"\n        (scroll)=\"onListScroll($event)\">\n        @for (item of visibleItems(); track item.id; let i = $index) {\n          <button\n            type=\"button\"\n            class=\"icon-select__option\"\n            [class.icon-select__option--active]=\"i === activeIndex()\"\n            [id]=\"optionId(item)\"\n            role=\"option\"\n            tabindex=\"-1\"\n            [attr.aria-selected]=\"item.icon === value()\"\n            (mousedown)=\"$event.preventDefault()\"\n            (click)=\"select(item)\">\n            <i class=\"fa fa-light\" aria-hidden=\"true\">{{ item.icon }}</i>\n            <span>{{ item.name }}</span>\n          </button>\n        } @empty {\n          <div class=\"icon-select__empty\">No icons found</div>\n        }\n      </div>\n    </div>\n  }\n</div>\n", styles: [":host{display:block;width:100%}.icon-select{position:relative;width:100%}.icon-select__field{position:relative}.icon-select__preview{position:absolute;top:50%;left:.75rem;z-index:1;transform:translateY(-50%)}.icon-select__input--with-icon{padding-left:2rem}.icon-select__input--with-clear{padding-right:2rem}.icon-select__clear{position:absolute;top:50%;right:.5rem;z-index:1;padding:0 .25rem;border:0;background:transparent;color:#6c757d;font-size:1.25rem;line-height:1;transform:translateY(-50%)}.icon-select__panel{position:absolute;top:calc(100% + 2px);right:0;left:0;z-index:1060;overflow:hidden;border:1px solid #ced4da;border-radius:.25rem;background:#fff;box-shadow:0 .25rem .5rem #00000026}.icon-select__count{display:block;padding:.5rem .75rem;color:#6c757d}.icon-select__options{max-height:15rem;overflow-y:auto}.icon-select__option{display:flex;align-items:center;gap:.75rem;width:100%;padding:.375rem .75rem;border:0;background:#fff;color:inherit;text-align:left}.icon-select__option:hover,.icon-select__option--active{background:#f1f3f5}.icon-select__empty{padding:.75rem;color:#6c757d}\n"] }]
        }], ctorParameters: () => [{ type: i0.ElementRef }], propDecorators: { closeOnOutsideClick: [{
                type: HostListener,
                args: ['document:click', ['$event']]
            }] } });
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiaWNvbi1zZWxlY3QuY29tcG9uZW50LmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vcHJvamVjdHMvbmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLWxpYi9saWIvdmlzdWFsaXNlci9tb2RhbHMvaWNvbi1zZWxlY3QuY29tcG9uZW50LnRzIiwiLi4vLi4vLi4vLi4vLi4vLi4vLi4vLi4vcHJvamVjdHMvbmd4LXJlbGF0aW9uc2hpcC12aXN1YWxpc2VyLWxpYi9saWIvdmlzdWFsaXNlci9tb2RhbHMvaWNvbi1zZWxlY3QuY29tcG9uZW50Lmh0bWwiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFNBQVMsRUFBRSxRQUFRLEVBQWMsVUFBVSxFQUFFLFlBQVksRUFBRSxLQUFLLEVBQUUsTUFBTSxFQUFFLE1BQU0sZUFBZSxDQUFDO0FBQ3pHLE9BQU8sRUFBd0IsaUJBQWlCLEVBQUUsTUFBTSxnQkFBZ0IsQ0FBQzs7QUFrQnpFLE1BQU0sT0FBTyxtQkFBbUI7SUFvQlY7SUFuQlosTUFBTSxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUM7SUFFMUIsS0FBSyxHQUFHLEtBQUssQ0FBd0IsRUFBRSxDQUFDLENBQUM7SUFDekMsV0FBVyxHQUFHLEtBQUssQ0FBQyxhQUFhLENBQUMsQ0FBQztJQUNuQyxPQUFPLEdBQUcsS0FBSyxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQ3BCLFNBQVMsR0FBRyxLQUFLLENBQUMsRUFBRSxDQUFDLENBQUM7SUFFYixNQUFNLEdBQUcsb0JBQW9CLG1CQUFtQixDQUFDLE1BQU0sRUFBRSxFQUFFLENBQUM7SUFDNUQsUUFBUSxHQUFHLEVBQUUsQ0FBQztJQUN2QixVQUFVLEdBQUcsTUFBTSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0lBQ3hCLEtBQUssR0FBRyxNQUFNLENBQWdCLElBQUksQ0FBQyxDQUFDO0lBQ3BDLE1BQU0sR0FBRyxNQUFNLENBQUMsS0FBSyxDQUFDLENBQUM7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QztRQUNMLENBQUM7UUFFRCxNQUFNLFVBQVUsR0FBRyxJQUFJLENBQUMsYUFBYSxFQUFFLENBQUMsSUFBSSxDQUFDLFdBQVcsRUFBRSxDQUFDLENBQUM7UUFDNUQsSUFBSSxVQUFVLEVBQUUsQ0FBQztZQUNmLElBQUksQ0FBQyxVQUFVLENBQUMsYUFBYTtpQkFDMUIsYUFBYSxDQUFDLElBQUksSUFBSSxDQUFDLFFBQVEsQ0FBQyxVQUFVLENBQUMsRUFBRSxDQUFDO2dCQUMvQyxFQUFFLGNBQWMsQ0FBQyxFQUFFLEtBQUssRUFBRSxTQUFTLEVBQUUsQ0FBQyxDQUFDO1FBQzNDLENBQUM7SUFDSCxDQUFDO3dHQXBMVSxtQkFBbUI7NEZBQW5CLG1CQUFtQixvb0JBTm5CLENBQUM7Z0JBQ1YsT0FBTyxFQUFFLGlCQUFpQjtnQkFDMUIsV0FBVyxFQUFFLFVBQVUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxtQkFBbUIsQ0FBQztnQkFDbEQsS0FBSyxFQUFFLElBQUk7YUFDWixDQUFDLDBCQ2pCSiw4MEVBa0VBOzs0RkQvQ2EsbUJBQW1CO2tCQVYvQixTQUFTOytCQUNFLGlCQUFpQixhQUdoQixDQUFDOzRCQUNWLE9BQU8sRUFBRSxpQkFBaUI7NEJBQzFCLFdBQVcsRUFBRSxVQUFVLENBQUMsR0FBRyxFQUFFLG9CQUFvQixDQUFDOzRCQUNsRCxLQUFLLEVBQUUsSUFBSTt5QkFDWixDQUFDOytFQXdKRixtQkFBbUI7c0JBRGxCLFlBQVk7dUJBQUMsZ0JBQWdCLEVBQUUsQ0FBQyxRQUFRLENBQUMiLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgeyBDb21wb25lbnQsIGNvbXB1dGVkLCBFbGVtZW50UmVmLCBmb3J3YXJkUmVmLCBIb3N0TGlzdGVuZXIsIGlucHV0LCBzaWduYWwgfSBmcm9tICdAYW5ndWxhci9jb3JlJztcbmltcG9ydCB7IENvbnRyb2xWYWx1ZUFjY2Vzc29yLCBOR19WQUxVRV9BQ0NFU1NPUiB9IGZyb20gJ0Bhbmd1bGFyL2Zvcm1zJztcblxuZXhwb3J0IGludGVyZmFjZSBJY29uT3B0aW9uIHtcbiAgaWQ6IG51bWJlcjtcbiAgbmFtZTogc3RyaW5nO1xuICBpY29uOiBzdHJpbmc7XG59XG5cbkBDb21wb25lbnQoe1xuICBzZWxlY3RvcjogJ2FwcC1pY29uLXNlbGVjdCcsXG4gIHRlbXBsYXRlVXJsOiAnLi9pY29uLXNlbGVjdC5jb21wb25lbnQuaHRtbCcsXG4gIHN0eWxlVXJsczogWycuL2ljb24tc2VsZWN0LmNvbXBvbmVudC5zY3NzJ10sXG4gIHByb3ZpZGVyczogW3tcbiAgICBwcm92aWRlOiBOR19WQUxVRV9BQ0NFU1NPUixcbiAgICB1c2VFeGlzdGluZzogZm9yd2FyZFJlZigoKSA9PiBJY29uU2VsZWN0Q29tcG9uZW50KSxcbiAgICBtdWx0aTogdHJ1ZVxuICB9XVxufSlcbmV4cG9ydCBjbGFzcyBJY29uU2VsZWN0Q29tcG9uZW50IGltcGxlbWVudHMgQ29udHJvbFZhbHVlQWNjZXNzb3Ige1xuICBwcml2YXRlIHN0YXRpYyBuZXh0SWQgPSAwO1xuXG4gIGl0ZW1zID0gaW5wdXQ8cmVhZG9ubHkgSWNvbk9wdGlvbltdPihbXSk7XG4gIHBsYWNlaG9sZGVyID0gaW5wdXQoJ1NlbGVjdCBpY29uJyk7XG4gIGlucHV0SWQgPSBpbnB1dCgnJyk7XG4gIGFyaWFMYWJlbCA9IGlucHV0KCcnKTtcblxuICByZWFkb25seSBsaXN0SWQgPSBgaWNvbi1zZWxlY3QtbGlzdC0ke0ljb25TZWxlY3RDb21wb25lbnQubmV4dElkKyt9YDtcbiAgcmVhZG9ubHkgcGFnZVNpemUgPSA1MDtcbiAgc2VhcmNoVGVybSA9IHNpZ25hbCgnJyk7XG4gIHZhbHVlID0gc2lnbmFsPHN0cmluZyB8IG51bGw+KG51bGwpO1xuICBpc09wZW4gPSBzaWduYWwoZmFsc2UpO1xuICBpc0Rpc2FibGVkID0gc2lnbmFsKGZhbHNlKTtcbiAgYWN0aXZlSW5kZXggPSBzaWduYWwoMCk7XG4gIHZpc2libGVJdGVtQ291bnQgPSBzaWduYWwodGhpcy5wYWdlU2l6ZSk7XG5cbiAgcHJpdmF0ZSBvbkNoYW5nZTogKHZhbHVlOiBzdHJpbmcgfCBudWxsKSA9PiB2b2lkID0gKCkgPT4ge307XG4gIHByaXZhdGUgb25Ub3VjaGVkOiAoKSA9PiB2b2lkID0gKCkgPT4ge307XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBlbGVtZW50UmVmOiBFbGVtZW50UmVmPEhUTUxFbGVtZW50Pikge31cblxuICBzZWxlY3RlZEl0ZW0gPSBjb21wdXRlZCgoKSA9PiB0aGlzLml0ZW1zKCkuZmluZChpdGVtID0+IGl0ZW0uaWNvbiA9PT0gdGhpcy52YWx1ZSgpKSk7XG4gIGZpbHRlcmVkSXRlbXMgPSBjb21wdXRlZCgoKSA9PiB7XG4gICAgY29uc3QgcXVlcnkgPSB0aGlzLnNlYXJjaFRlcm0oKS50cmltKCkudG9Mb2NhbGVMb3dlckNhc2UoKTtcbiAgICByZXR1cm4gcXVlcnlcbiAgICAgID8gdGhpcy5pdGVtcygpLmZpbHRlcihpdGVtID0+IGl0ZW0ubmFtZS50b0xvY2FsZUxvd2VyQ2FzZSgpLmluY2x1ZGVzKHF1ZXJ5KSlcbiAgICAgIDogdGhpcy5pdGVtcygpO1xuICB9KTtcbiAgdmlzaWJsZUl0ZW1zID0gY29tcHV0ZWQoKCkgPT4gdGhpcy5maWx0ZXJlZEl0ZW1zKCkuc2xpY2UoMCwgdGhpcy52aXNpYmxlSXRlbUNvdW50KCkpKTtcbiAgYWN0aXZlT3B0aW9uSWQgPSBjb21wdXRlZCgoKSA9PiB7XG4gICAgY29uc3QgaXRlbSA9IHRoaXMudmlzaWJsZUl0ZW1zKClbdGhpcy5hY3RpdmVJbmRleCgpXTtcbiAgICByZXR1cm4gdGhpcy5pc09wZW4oKSAmJiBpdGVtID8gdGhpcy5vcHRpb25JZChpdGVtKSA6IG51bGw7XG4gIH0pO1xuXG4gIHdyaXRlVmFsdWUodmFsdWU6IHN0cmluZyB8IG51bGwpOiB2b2lkIHtcbiAgICB0aGlzLnZhbHVlLnNldCh2YWx1ZSk7XG4gIH1cblxuICByZWdpc3Rlck9uQ2hhbmdlKGZuOiAodmFsdWU6IHN0cmluZyB8IG51bGwpID0+IHZvaWQpOiB2b2lkIHtcbiAgICB0aGlzLm9uQ2hhbmdlID0gZm47XG4gIH1cblxuICByZWdpc3Rlck9uVG91Y2hlZChmbjogKCkgPT4gdm9pZCk6IHZvaWQge1xuICAgIHRoaXMub25Ub3VjaGVkID0gZm47XG4gIH1cblxuICBzZXREaXNhYmxlZFN0YXRlKGRpc2FibGVkOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5pc0Rpc2FibGVkLnNldChkaXNhYmxlZCk7XG4gICAgaWYgKGRpc2FibGVkKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgfVxuICB9XG5cbiAgb3BlbigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5pc0Rpc2FibGVkKCkgfHwgdGhpcy5pc09wZW4oKSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuc2VhcmNoVGVybS5zZXQoJycpO1xuICAgIHRoaXMuYWN0aXZlSW5kZXguc2V0KE1hdGgubWF4KDAsIHRoaXMuaXRlbXMoKS5maW5kSW5kZXgoaXRlbSA9PiBpdGVtLmljb24gPT09IHRoaXMudmFsdWUoKSkpKTtcbiAgICB0aGlzLnZpc2libGVJdGVtQ291bnQuc2V0KE1hdGgubWluKFxuICAgICAgTWF0aC5tYXgodGhpcy5wYWdlU2l6ZSwgdGhpcy5hY3RpdmVJbmRleCgpICsgMSksXG4gICAgICB0aGlzLml0ZW1zKCkubGVuZ3RoXG4gICAgKSk7XG4gICAgdGhpcy5pc09wZW4uc2V0KHRydWUpO1xuICB9XG5cbiAgb25TZWFyY2hJbnB1dChldmVudDogRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBpbnB1dCA9IGV2ZW50LnRhcmdldDtcbiAgICBpZiAoIShpbnB1dCBpbnN0YW5jZW9mIEhUTUxJbnB1dEVsZW1lbnQpKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKCF0aGlzLmlzT3BlbigpKSB7XG4gICAgICB0aGlzLm9wZW4oKTtcbiAgICB9XG5cbiAgICB0aGlzLnNlYXJjaFRlcm0uc2V0KGlucHV0LnZhbHVlKTtcbiAgICB0aGlzLnZpc2libGVJdGVtQ291bnQuc2V0KHRoaXMucGFnZVNpemUpO1xuICAgIHRoaXMuYWN0aXZlSW5kZXguc2V0KDApO1xuICB9XG5cbiAgb25LZXlkb3duKGV2ZW50OiBLZXlib2FyZEV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGV2ZW50LmtleSA9PT0gJ0Fycm93RG93bicpIHtcbiAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBpZiAoIXRoaXMuaXNPcGVuKCkpIHtcbiAgICAgICAgdGhpcy5vcGVuKCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuZmlsdGVyZWRJdGVtcygpLmxlbmd0aCkge1xuICAgICAgICB0aGlzLmFjdGl2ZUluZGV4LnVwZGF0ZShpbmRleCA9PiAoaW5kZXggKyAxKSAlIHRoaXMuZmlsdGVyZWRJdGVtcygpLmxlbmd0aCk7XG4gICAgICAgIHRoaXMucmV2ZWFsQWN0aXZlSXRlbSgpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoZXZlbnQua2V5ID09PSAnQXJyb3dVcCcpIHtcbiAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBpZiAoIXRoaXMuaXNPcGVuKCkpIHtcbiAgICAgICAgdGhpcy5vcGVuKCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuZmlsdGVyZWRJdGVtcygpLmxlbmd0aCkge1xuICAgICAgICB0aGlzLmFjdGl2ZUluZGV4LnVwZGF0ZShpbmRleCA9PiAoaW5kZXggLSAxICsgdGhpcy5maWx0ZXJlZEl0ZW1zKCkubGVuZ3RoKSAlIHRoaXMuZmlsdGVyZWRJdGVtcygpLmxlbmd0aCk7XG4gICAgICAgIHRoaXMucmV2ZWFsQWN0aXZlSXRlbSgpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoZXZlbnQua2V5ID09PSAnRW50ZXInICYmIHRoaXMuaXNPcGVuKCkpIHtcbiAgICAgIGV2ZW50LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBjb25zdCBpdGVtID0gdGhpcy5maWx0ZXJlZEl0ZW1zKClbdGhpcy5hY3RpdmVJbmRleCgpXTtcbiAgICAgIGlmIChpdGVtKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0KGl0ZW0pO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoZXZlbnQua2V5ID09PSAnRXNjYXBlJyAmJiB0aGlzLmlzT3BlbigpKSB7XG4gICAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgIH0gZWxzZSBpZiAoZXZlbnQua2V5ID09PSAnVGFiJyAmJiB0aGlzLmlzT3BlbigpKSB7XG4gICAgICB0aGlzLmNsb3NlKCk7XG4gICAgICB0aGlzLm9uVG91Y2hlZCgpO1xuICAgIH1cbiAgfVxuXG4gIG9uTGlzdFNjcm9sbChldmVudDogRXZlbnQpOiB2b2lkIHtcbiAgICBjb25zdCBsaXN0ID0gZXZlbnQudGFyZ2V0O1xuICAgIGlmICghKGxpc3QgaW5zdGFuY2VvZiBIVE1MRWxlbWVudCkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAobGlzdC5zY3JvbGxUb3AgKyBsaXN0LmNsaWVudEhlaWdodCA+PSBsaXN0LnNjcm9sbEhlaWdodCAtIDI0KSB7XG4gICAgICB0aGlzLnZpc2libGVJdGVtQ291bnQuc2V0KE1hdGgubWluKFxuICAgICAgICB0aGlzLnZpc2libGVJdGVtQ291bnQoKSArIHRoaXMucGFnZVNpemUsXG4gICAgICAgIHRoaXMuZmlsdGVyZWRJdGVtcygpLmxlbmd0aFxuICAgICAgKSk7XG4gICAgfVxuICB9XG5cbiAgc2VsZWN0KGl0ZW06IEljb25PcHRpb24pOiB2b2lkIHtcbiAgICB0aGlzLnZhbHVlLnNldChpdGVtLmljb24pO1xuICAgIHRoaXMub25DaGFuZ2UoaXRlbS5pY29uKTtcbiAgICB0aGlzLm9uVG91Y2hlZCgpO1xuICAgIHRoaXMuY2xvc2UoKTtcbiAgfVxuXG4gIGNsZWFyU2VsZWN0aW9uKGV2ZW50OiBNb3VzZUV2ZW50KTogdm9pZCB7XG4gICAgZXZlbnQucHJldmVudERlZmF1bHQoKTtcbiAgICBldmVudC5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICB0aGlzLnZhbHVlLnNldChudWxsKTtcbiAgICB0aGlzLm9uQ2hhbmdlKG51bGwpO1xuICAgIHRoaXMub25Ub3VjaGVkKCk7XG4gICAgdGhpcy5jbG9zZSgpO1xuICB9XG5cbiAgb3B0aW9uSWQoaXRlbTogSWNvbk9wdGlvbik6IHN0cmluZyB7XG4gICAgcmV0dXJuIGAke3RoaXMubGlzdElkfS1vcHRpb24tJHtpdGVtLmlkfWA7XG4gIH1cblxuICBASG9zdExpc3RlbmVyKCdkb2N1bWVudDpjbGljaycsIFsnJGV2ZW50J10pXG4gIGNsb3NlT25PdXRzaWRlQ2xpY2soZXZlbnQ6IE1vdXNlRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoXG4gICAgICB0aGlzLmlzT3BlbigpICYmXG4gICAgICBldmVudC50YXJnZXQgaW5zdGFuY2VvZiBOb2RlICYmXG4gICAgICAhdGhpcy5lbGVtZW50UmVmLm5hdGl2ZUVsZW1lbnQuY29udGFpbnMoZXZlbnQudGFyZ2V0KVxuICAgICkge1xuICAgICAgdGhpcy5jbG9zZSgpO1xuICAgICAgdGhpcy5vblRvdWNoZWQoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNsb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuaXNPcGVuLnNldChmYWxzZSk7XG4gICAgdGhpcy5zZWFyY2hUZXJtLnNldCgnJyk7XG4gIH1cblxuICBwcml2YXRlIHJldmVhbEFjdGl2ZUl0ZW0oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuYWN0aXZlSW5kZXgoKSA+PSB0aGlzLnZpc2libGVJdGVtQ291bnQoKSkge1xuICAgICAgdGhpcy52aXNpYmxlSXRlbUNvdW50LnNldChNYXRoLm1pbihcbiAgICAgICAgdGhpcy5hY3RpdmVJbmRleCgpICsgMSxcbiAgICAgICAgdGhpcy5maWx0ZXJlZEl0ZW1zKCkubGVuZ3RoXG4gICAgICApKTtcbiAgICB9XG5cbiAgICBjb25zdCBhY3RpdmVJdGVtID0gdGhpcy5maWx0ZXJlZEl0ZW1zKClbdGhpcy5hY3RpdmVJbmRleCgpXTtcbiAgICBpZiAoYWN0aXZlSXRlbSkge1xuICAgICAgdGhpcy5lbGVtZW50UmVmLm5hdGl2ZUVsZW1lbnRcbiAgICAgICAgLnF1ZXJ5U2VsZWN0b3IoYCMke3RoaXMub3B0aW9uSWQoYWN0aXZlSXRlbSl9YClcbiAgICAgICAgPy5zY3JvbGxJbnRvVmlldyh7IGJsb2NrOiAnbmVhcmVzdCcgfSk7XG4gICAgfVxuICB9XG59XG4iLCI8ZGl2IGNsYXNzPVwiaWNvbi1zZWxlY3RcIj5cbiAgPGRpdiBjbGFzcz1cImljb24tc2VsZWN0X19maWVsZFwiPlxuICAgIEBpZiAoc2VsZWN0ZWRJdGVtKCk7IGFzIHNlbGVjdGVkKSB7XG4gICAgICA8c3BhbiBjbGFzcz1cImljb24tc2VsZWN0X19wcmV2aWV3IGZhIGZhLWxpZ2h0XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+e3sgc2VsZWN0ZWQuaWNvbiB9fTwvc3Bhbj5cbiAgICB9XG4gICAgQGlmIChzZWxlY3RlZEl0ZW0oKSAmJiAhaXNEaXNhYmxlZCgpKSB7XG4gICAgICA8YnV0dG9uXG4gICAgICAgIHR5cGU9XCJidXR0b25cIlxuICAgICAgICBjbGFzcz1cImljb24tc2VsZWN0X19jbGVhclwiXG4gICAgICAgIGFyaWEtbGFiZWw9XCJDbGVhciBzZWxlY3RlZCBpY29uXCJcbiAgICAgICAgKG1vdXNlZG93bik9XCIkZXZlbnQucHJldmVudERlZmF1bHQoKVwiXG4gICAgICAgIChjbGljayk9XCJjbGVhclNlbGVjdGlvbigkZXZlbnQpXCI+XG4gICAgICAgICZ0aW1lcztcbiAgICAgIDwvYnV0dG9uPlxuICAgIH1cbiAgICA8aW5wdXRcbiAgICAgIFtpZF09XCJpbnB1dElkKCkgfHwgbnVsbFwiXG4gICAgICBjbGFzcz1cImZvcm0tY29udHJvbFwiXG4gICAgICBbY2xhc3MuaWNvbi1zZWxlY3RfX2lucHV0LS13aXRoLWljb25dPVwic2VsZWN0ZWRJdGVtKClcIlxuICAgICAgdHlwZT1cInRleHRcIlxuICAgICAgcm9sZT1cImNvbWJvYm94XCJcbiAgICAgIGFyaWEtYXV0b2NvbXBsZXRlPVwibGlzdFwiXG4gICAgICBbYXR0ci5hcmlhLWxhYmVsXT1cImFyaWFMYWJlbCgpIHx8IG51bGxcIlxuICAgICAgW2F0dHIuYXJpYS1leHBhbmRlZF09XCJpc09wZW4oKVwiXG4gICAgICBbYXR0ci5hcmlhLWNvbnRyb2xzXT1cImxpc3RJZFwiXG4gICAgICBbYXR0ci5hcmlhLWFjdGl2ZWRlc2NlbmRhbnRdPVwiYWN0aXZlT3B0aW9uSWQoKVwiXG4gICAgICBbdmFsdWVdPVwiaXNPcGVuKCkgPyBzZWFyY2hUZXJtKCkgOiAoc2VsZWN0ZWRJdGVtKCk/Lm5hbWUgfHwgJycpXCJcbiAgICAgIFtwbGFjZWhvbGRlcl09XCJwbGFjZWhvbGRlcigpXCJcbiAgICAgIFtkaXNhYmxlZF09XCJpc0Rpc2FibGVkKClcIlxuICAgICAgW2NsYXNzLmljb24tc2VsZWN0X19pbnB1dC0td2l0aC1jbGVhcl09XCJzZWxlY3RlZEl0ZW0oKSAmJiAhaXNEaXNhYmxlZCgpXCJcbiAgICAgIChmb2N1cyk9XCJvcGVuKClcIlxuICAgICAgKGlucHV0KT1cIm9uU2VhcmNoSW5wdXQoJGV2ZW50KVwiXG4gICAgICAoa2V5ZG93bik9XCJvbktleWRvd24oJGV2ZW50KVwiPlxuICA8L2Rpdj5cblxuICBAaWYgKGlzT3BlbigpKSB7XG4gICAgPGRpdiBjbGFzcz1cImljb24tc2VsZWN0X19wYW5lbFwiPlxuICAgICAgPHNtYWxsIGNsYXNzPVwiaWNvbi1zZWxlY3RfX2NvdW50XCI+XG4gICAgICAgIExvYWRlZCB7eyB2aXNpYmxlSXRlbXMoKS5sZW5ndGggfX0gb2Yge3sgZmlsdGVyZWRJdGVtcygpLmxlbmd0aCB9fVxuICAgICAgPC9zbWFsbD5cbiAgICAgIDxkaXZcbiAgICAgICAgY2xhc3M9XCJpY29uLXNlbGVjdF9fb3B0aW9uc1wiXG4gICAgICAgIFtpZF09XCJsaXN0SWRcIlxuICAgICAgICByb2xlPVwibGlzdGJveFwiXG4gICAgICAgIChzY3JvbGwpPVwib25MaXN0U2Nyb2xsKCRldmVudClcIj5cbiAgICAgICAgQGZvciAoaXRlbSBvZiB2aXNpYmxlSXRlbXMoKTsgdHJhY2sgaXRlbS5pZDsgbGV0IGkgPSAkaW5kZXgpIHtcbiAgICAgICAgICA8YnV0dG9uXG4gICAgICAgICAgICB0eXBlPVwiYnV0dG9uXCJcbiAgICAgICAgICAgIGNsYXNzPVwiaWNvbi1zZWxlY3RfX29wdGlvblwiXG4gICAgICAgICAgICBbY2xhc3MuaWNvbi1zZWxlY3RfX29wdGlvbi0tYWN0aXZlXT1cImkgPT09IGFjdGl2ZUluZGV4KClcIlxuICAgICAgICAgICAgW2lkXT1cIm9wdGlvbklkKGl0ZW0pXCJcbiAgICAgICAgICAgIHJvbGU9XCJvcHRpb25cIlxuICAgICAgICAgICAgdGFiaW5kZXg9XCItMVwiXG4gICAgICAgICAgICBbYXR0ci5hcmlhLXNlbGVjdGVkXT1cIml0ZW0uaWNvbiA9PT0gdmFsdWUoKVwiXG4gICAgICAgICAgICAobW91c2Vkb3duKT1cIiRldmVudC5wcmV2ZW50RGVmYXVsdCgpXCJcbiAgICAgICAgICAgIChjbGljayk9XCJzZWxlY3QoaXRlbSlcIj5cbiAgICAgICAgICAgIDxpIGNsYXNzPVwiZmEgZmEtbGlnaHRcIiBhcmlhLWhpZGRlbj1cInRydWVcIj57eyBpdGVtLmljb24gfX08L2k+XG4gICAgICAgICAgICA8c3Bhbj57eyBpdGVtLm5hbWUgfX08L3NwYW4+XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIH0gQGVtcHR5IHtcbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiaWNvbi1zZWxlY3RfX2VtcHR5XCI+Tm8gaWNvbnMgZm91bmQ8L2Rpdj5cbiAgICAgICAgfVxuICAgICAgPC9kaXY+XG4gICAgPC9kaXY+XG4gIH1cbjwvZGl2PlxuIl19