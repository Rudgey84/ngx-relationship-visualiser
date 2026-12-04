import { FormBuilder, FormGroup, FormArray, Validators, AbstractControl } from '@angular/forms';
import {
  DEFAULT_ADDITIONAL_ICON_COLOR,
  DEFAULT_LINK_ICON_COLOR,
  DEFAULT_NODE_ICON_COLOR,
  Link,
  Relationship,
  Node
} from '../../models/data.interface';
import fontAwesomeIcons from '../../models/font-awesome-icons';

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export abstract class AbstractModalFormHandler {
  createLinkForm: FormGroup;
  createNodeForm: FormGroup;
  public fontAwesomeIcons = fontAwesomeIcons;

  constructor(protected fb: FormBuilder) {
    this.createLinkForm = this.fb.group({
      lineStyle: ['Dotted', Validators.required],
      sourceArrow: [false],
      targetArrow: [false],
      label: this.fb.array([]),
    });

    this.createNodeForm = this.fb.group({
      id: '',
      label: this.fb.array([]),
      imageUrl: [''],
      icon: [''],
      iconColor: [DEFAULT_NODE_ICON_COLOR, Validators.pattern(HEX_COLOR_PATTERN)],
      fx: [null],
      fy: [null],
      additionalIcon: [''],
      additionalIconColor: [DEFAULT_ADDITIONAL_ICON_COLOR, Validators.pattern(HEX_COLOR_PATTERN)],
      iconType: ['select'],
    }, { validators: this.iconOrImageValidator });
  }

  get labelArray(): FormArray {
    return this.createLinkForm.get('label') as FormArray;
  }

  get nodeLabelArray(): FormArray {
    return this.createNodeForm.get('label') as FormArray;
  }

  public addLabel() {
    const labelGroup = this.fb.group({
      label: [''],
      linkIcon: [''],
      linkIconColor: [DEFAULT_LINK_ICON_COLOR, Validators.pattern(HEX_COLOR_PATTERN)],
    });
    this.labelArray.push(labelGroup);
  }

  public addNodeLabel() {
    const labelGroup = this.fb.group({
      label: ['', Validators.required],
    });
    this.nodeLabelArray.push(labelGroup);
  }

  public removeLabel(index: number) {
    if (index >= 0 && index < this.labelArray.length) {
      this.labelArray.removeAt(index);
    }
  }

  public removeNodeLabel(index: number) {
    if (index >= 0 && index < this.nodeLabelArray.length) {
      this.nodeLabelArray.removeAt(index);
    }
  }

  protected resetLinksForm() {
    this.createLinkForm.reset({
      lineStyle: 'Dotted',
      sourceArrow: false,
      targetArrow: false,
      label: this.fb.array([]),
    });
    this.labelArray.clear();
  }

  protected resetNodeForm() {
    this.createNodeForm.reset({
      label: this.fb.array([]),
      imageUrl: '',
      icon: '',
      iconColor: DEFAULT_NODE_ICON_COLOR,
      additionalIcon: '',
      additionalIconColor: DEFAULT_ADDITIONAL_ICON_COLOR,
      iconType: 'select',
    });
    this.nodeLabelArray.clear();
  }

  protected populateEditLinkForm(data: Link) {
    this.createLinkForm.patchValue({
      lineStyle: data.lineStyle || 'Dotted',
      sourceArrow: data.sourceArrow,
      targetArrow: data.targetArrow
    });

    if (data.relationships && Array.isArray(data.relationships)) {
      data.relationships.forEach((relationship: Relationship) => {
        const labelGroup = this.fb.group({
          labelIndex: [relationship.labelIndex, Validators.required],
          label: [relationship.label],
          linkIcon: [
            typeof relationship.linkIcon === 'string'
              ? relationship.linkIcon
              : relationship.linkIcon ? '\uf0c1' : ''
          ],
          linkIconColor: [
            relationship.linkIconColor || DEFAULT_LINK_ICON_COLOR,
            Validators.pattern(HEX_COLOR_PATTERN)
          ]
        });
        this.labelArray.push(labelGroup);
      });
    }
  }

  protected populateEditNodeForm(data: Node) {
    this.createNodeForm.patchValue({
      id: data.id,
      imageUrl: data.imageUrl,
      icon: data.icon,
      iconColor: data.iconColor || DEFAULT_NODE_ICON_COLOR,
      fx: data.fx,
      fy: data.fy,
      additionalIcon: data.additionalIcon,
      additionalIconColor: data.additionalIconColor || DEFAULT_ADDITIONAL_ICON_COLOR,
      iconType: data.imageUrl ? 'url' : 'select'
    });

    this.createNodeForm.setControl('label', this.fb.array(
      data.label.map(label => this.fb.group({ label: [label, Validators.required] }))
    ));
  }

  private iconOrImageValidator(control: AbstractControl): { [key: string]: boolean } | null {
    const imageUrl = control.get('imageUrl')?.value;
    const icon = control.get('icon')?.value;
    if ((imageUrl && icon) || (!imageUrl && !icon)) {
      return { 'iconOrImage': true };
    }
    return null;
  }
}
