import { Component, computed, ElementRef, forwardRef, HostListener, input, signal, inject, ChangeDetectionStrategy } from '@angular/core';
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
        }],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class IconSelectComponent implements ControlValueAccessor {
  private elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  private static nextId = 0;

  items = input<readonly IconOption[]>([]);
  placeholder = input('Select icon');
  inputId = input('');
  ariaLabel = input('');

  readonly listId = `icon-select-list-${IconSelectComponent.nextId++}`;
  readonly pageSize = 50;
  searchTerm = signal('');
  value = signal<string | null>(null);
  isOpen = signal(false);
  isDisabled = signal(false);
  activeIndex = signal(0);
  visibleItemCount = signal(this.pageSize);

  private onChange: (value: string | null) => void = () => {};
  private onTouched: () => void = () => {};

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

  writeValue(value: string | null): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled.set(disabled);
    if (disabled) {
      this.close();
    }
  }

  open(): void {
    if (this.isDisabled() || this.isOpen()) {
      return;
    }

    this.searchTerm.set('');
    this.activeIndex.set(Math.max(0, this.items().findIndex(item => item.icon === this.value())));
    this.visibleItemCount.set(Math.min(
      Math.max(this.pageSize, this.activeIndex() + 1),
      this.items().length
    ));
    this.isOpen.set(true);
  }

  onSearchInput(event: Event): void {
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

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.open();
      } else if (this.filteredItems().length) {
        this.activeIndex.update(index => (index + 1) % this.filteredItems().length);
        this.revealActiveItem();
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.open();
      } else if (this.filteredItems().length) {
        this.activeIndex.update(index => (index - 1 + this.filteredItems().length) % this.filteredItems().length);
        this.revealActiveItem();
      }
    } else if (event.key === 'Enter' && this.isOpen()) {
      event.preventDefault();
      const item = this.filteredItems()[this.activeIndex()];
      if (item) {
        this.select(item);
      }
    } else if (event.key === 'Escape' && this.isOpen()) {
      event.preventDefault();
      this.close();
    } else if (event.key === 'Tab' && this.isOpen()) {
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
      this.visibleItemCount.set(Math.min(
        this.visibleItemCount() + this.pageSize,
        this.filteredItems().length
      ));
    }
  }

  select(item: IconOption): void {
    this.value.set(item.icon);
    this.onChange(item.icon);
    this.onTouched();
    this.close();
  }

  clearSelection(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.value.set(null);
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
      this.isOpen() &&
      event.target instanceof Node &&
      !this.elementRef.nativeElement.contains(event.target)
    ) {
      this.close();
      this.onTouched();
    }
  }

  private close(): void {
    this.isOpen.set(false);
    this.searchTerm.set('');
  }

  private revealActiveItem(): void {
    if (this.activeIndex() >= this.visibleItemCount()) {
      this.visibleItemCount.set(Math.min(
        this.activeIndex() + 1,
        this.filteredItems().length
      ));
    }

    const activeItem = this.filteredItems()[this.activeIndex()];
    if (activeItem) {
      this.elementRef.nativeElement
        .querySelector(`#${this.optionId(activeItem)}`)
        ?.scrollIntoView({ block: 'nearest' });
    }
  }
}
