import { Component, ElementRef, forwardRef, HostListener, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface IconOption {
  id: number;
  name: string;
  icon: string;
}

@Component({
  selector: 'app-icon-select',
  templateUrl: './icon-select.component.html',
  styleUrls: ['./icon-select.component.scss'],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => IconSelectComponent),
    multi: true
  }]
})
export class IconSelectComponent implements ControlValueAccessor {
  private static nextId = 0;

  @Input() items: readonly IconOption[] = [];
  @Input() placeholder = 'Select icon';
  @Input() inputId = '';
  @Input() ariaLabel = '';

  readonly listId = `icon-select-list-${IconSelectComponent.nextId++}`;
  readonly pageSize = 50;
  searchTerm = '';
  value: string | null = null;
  isOpen = false;
  isDisabled = false;
  activeIndex = 0;
  visibleItemCount = this.pageSize;

  private onChange: (value: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private elementRef: ElementRef<HTMLElement>) {}

  get selectedItem(): IconOption | undefined {
    return this.items.find(item => item.icon === this.value);
  }

  get filteredItems(): readonly IconOption[] {
    const query = this.searchTerm.trim().toLocaleLowerCase();
    return query
      ? this.items.filter(item => item.name.toLocaleLowerCase().includes(query))
      : this.items;
  }

  get visibleItems(): readonly IconOption[] {
    return this.filteredItems.slice(0, this.visibleItemCount);
  }

  get activeOptionId(): string | null {
    const item = this.visibleItems[this.activeIndex];
    return this.isOpen && item ? this.optionId(item) : null;
  }

  writeValue(value: string | null): void {
    this.value = value;
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled = disabled;
    if (disabled) {
      this.close();
    }
  }

  open(): void {
    if (this.isDisabled || this.isOpen) {
      return;
    }

    this.searchTerm = '';
    this.activeIndex = Math.max(0, this.items.findIndex(item => item.icon === this.value));
    this.visibleItemCount = Math.min(
      Math.max(this.pageSize, this.activeIndex + 1),
      this.items.length
    );
    this.isOpen = true;
  }

  onSearchInput(event: Event): void {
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

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.isOpen) {
        this.open();
      } else if (this.filteredItems.length) {
        this.activeIndex = (this.activeIndex + 1) % this.filteredItems.length;
        this.revealActiveItem();
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isOpen) {
        this.open();
      } else if (this.filteredItems.length) {
        this.activeIndex = (this.activeIndex - 1 + this.filteredItems.length) % this.filteredItems.length;
        this.revealActiveItem();
      }
    } else if (event.key === 'Enter' && this.isOpen) {
      event.preventDefault();
      const item = this.filteredItems[this.activeIndex];
      if (item) {
        this.select(item);
      }
    } else if (event.key === 'Escape' && this.isOpen) {
      event.preventDefault();
      this.close();
    } else if (event.key === 'Tab' && this.isOpen) {
      this.close();
      this.onTouched();
    }
  }

  onListScroll(event: Event): void {
    const list = event.target;
    if (!(list instanceof HTMLElement)) {
      return;
    }

    if (list.scrollTop + list.clientHeight >= list.scrollHeight - 24) {
      this.visibleItemCount = Math.min(
        this.visibleItemCount + this.pageSize,
        this.filteredItems.length
      );
    }
  }

  select(item: IconOption): void {
    this.value = item.icon;
    this.onChange(item.icon);
    this.onTouched();
    this.close();
  }

  clearSelection(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.value = null;
    this.onChange(null);
    this.onTouched();
    this.close();
  }

  optionId(item: IconOption): string {
    return `${this.listId}-option-${item.id}`;
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (
      this.isOpen &&
      event.target instanceof Node &&
      !this.elementRef.nativeElement.contains(event.target)
    ) {
      this.close();
      this.onTouched();
    }
  }

  private close(): void {
    this.isOpen = false;
    this.searchTerm = '';
  }

  private revealActiveItem(): void {
    if (this.activeIndex >= this.visibleItemCount) {
      this.visibleItemCount = Math.min(
        this.activeIndex + 1,
        this.filteredItems.length
      );
    }

    const activeItem = this.filteredItems[this.activeIndex];
    if (activeItem) {
      this.elementRef.nativeElement
        .querySelector(`#${this.optionId(activeItem)}`)
        ?.scrollIntoView({ block: 'nearest' });
    }
  }
}
