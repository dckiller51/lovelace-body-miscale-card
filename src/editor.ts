/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  HomeAssistant,
  LovelaceCardConfig,
  LovelaceCardEditor,
  fireEvent,
} from 'custom-card-helpers';
import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import {
  defaultCardConfig,
  body_kg,
  body_lb,
  attributes_kg,
  attributes_lb,
} from './const';
import styles from './editor.css';
import { isDefaultSeverity, resolveBodySeverity } from './helpers';
import localize from './localize';
import './color-select';
import { AUTO_SEVERITY_KEYS } from './severity-profiles';
import {
  Template,
  BodymiscaleCardConfig,
  NumericSeverity,
  RenderAttributeData,
  RenderBodyData,
  PositionKeys,
} from './types';

type ConfigElement = HTMLInputElement & {
  configValue?: keyof BodymiscaleCardConfig;
};

@customElement('body-miscale-card-editor')
export class BodymiscaleCardEditor
  extends LitElement
  implements LovelaceCardEditor
{
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ type: Number }) page = 1;
  @property() selectedColor: string = 'white';

  @state() private config: Partial<BodymiscaleCardConfig> = {};
  @state() private helpers: any;
  @state() private customTab: 'body' | 'attributes' = 'body';

  private isInitialized = false;

  setConfig(config: LovelaceCardConfig & Partial<BodymiscaleCardConfig>): void {
    this.config = { ...config };
  }

  async connectedCallback() {
    super.connectedCallback();
    await this.loadCardHelpers();
  }

  protected shouldUpdate(): boolean {
    if (!this.isInitialized) {
      this.initialize();
    }
    return true;
  }

  protected render(): Template {
    if (!this.hass || !this.helpers) {
      return nothing;
    }

    const config = {
      ...defaultCardConfig,
      ...this.config,
    };

    return html`
      <div class="card-config">
        ${this.page === 1 ? this.renderPage1(config) : this.renderPage2(config)}
      </div>
    `;
  }

  private _handleConfigClick() {
    this.page = 1;
  }

  private _handleCustomClick() {
    this.page = 2;
  }

  private renderPage1(config: Partial<BodymiscaleCardConfig>): Template {
    const entities = Object.keys(this.hass!.states).filter((entity) =>
      entity.startsWith('bodymiscale.'),
    );

    return html`
      <div class="flex-space-between">
        <h2 class="page-title">${localize('editor.configuration')}</h2>
        <div class="navigation">
          <ha-icon-button
            @click=${this._handleConfigClick}
            .disabled=${this.page === 1}
            .label="${localize('editor.configuration')}"
          >
            <ha-icon icon="mdi:tune"></ha-icon>
          </ha-icon-button>
          <ha-icon-button
            @click=${this._handleCustomClick}
            .disabled=${this.page === 2}
            .label="${localize('editor.customization')}"
          >
            <ha-icon icon="mdi:palette"></ha-icon>
          </ha-icon-button>
        </div>
      </div>
      <div class="option">
        <ha-select
          .label=${localize('editor.entity')}
          .value=${config.entity}
          @closed=${(e: Event) => e.stopPropagation()}
          fixedMenuPosition
          naturalMenuWidth
          required
          .validationMessage=${localize('error.missing_entity')}
        >
          ${entities.map(
            (entity) =>
              html`<ha-list-item 
                .value=${entity}
                @click=${() => this._updateValue('entity', entity)}
              >${entity}</ha-list-item>`,
          )}
        </ha-select>
      </div>

      <div class="option">
        <ha-input
          .label=${localize('editor.image')}
          .value=${config.image || ''}
          .configValue=${'image'}
          @input=${this.valueChanged}
        ></ha-input>
      </div>

      <div class="option">
        <ha-input
          .label=${localize('editor.icons_body')}
          .value=${config.icons_body || ''}
          .configValue=${'icons_body'}
          @input=${this.valueChanged}
        ></ha-input>
      </div>

      ${this.renderSwitch('model', config)}
      ${config.model ? this.renderSwitch('dual_impedance', config) : nothing}
      ${this.renderSwitch('unit', config)}
      ${this.renderSwitch('auto_severity', config)}
      ${this.renderSwitch('color_gradient', config)}
      ${this.renderSwitch('theme', config)}

      <p class="page-title">
        <u>${localize('editor.header_options')}</u>
      </p>

      ${this.renderSwitch('show_name', config)}
      ${this.renderSwitch('show_states', config)}
      ${this.renderSwitch('show_attributes', config)}

      <p class="page-title">
        <u>${localize('editor.body_options')}</u>
      </p>

      ${this.renderSwitch('show_always_details', config)}
      ${this.renderSwitch('show_toolbar', config)}
      ${this.renderSwitch('show_body', config, true)}
      ${this.renderSwitch('show_buttons', config, true)}

      <strong>${localize('editor.code_only_note')}</strong>
    `;
  }

  private renderPage2(config: Partial<BodymiscaleCardConfig>): Template {
    return html`
      <div class="flex-space-between">
        <h2 class="page-title">${localize('editor.customization')}</h2>
        <div class="navigation">
          <ha-icon-button
            @click=${this._handleConfigClick}
            .disabled=${this.page === 1}
            .label="${localize('editor.configuration')}"
          >
            <ha-icon icon="mdi:tune"></ha-icon>
          </ha-icon-button>
          <ha-icon-button
            @click=${this._handleCustomClick}
            .disabled=${this.page === 2}
            .label="${localize('editor.customization')}"
          >
            <ha-icon icon="mdi:palette"></ha-icon>
          </ha-icon-button>
        </div>
      </div>

      <div class="subpage-tabs" style="display: flex; gap: 8px; margin-bottom: 16px;">
        <ha-button
          .outlined=${this.customTab !== 'body'}
          @click=${() => (this.customTab = 'body')}
        >
          ${localize('editor.body_options') || 'Metrics'}
        </ha-button>
        <ha-button
          .outlined=${this.customTab !== 'attributes'}
          @click=${() => (this.customTab = 'attributes')}
        >
          ${localize('editor.attributes_options') || 'Profile Data'}
        </ha-button>
      </div>

      ${this.customTab === 'body'
        ? this.renderBodyOptions(config)
        : this.renderAttributeOptions(config)}
    `;
  }

  private renderSwitch(
    option: keyof BodymiscaleCardConfig,
    config: Partial<BodymiscaleCardConfig>,
    padded = false,
  ) {
    return html`
      <div style="padding: ${padded ? '0 0 0 45px' : '0'}">
        ${localize(`editor.${option}`)}
        <div class="option">
          <ha-formfield
            .label=${localize(
              config[option]
                ? `editor.${option}_aria_label_off`
                : `editor.${option}_aria_label_on`,
            )}
          >
            <ha-switch
              .checked=${Boolean(config[option])}
              .configValue=${option}
              @change=${this.valueChanged}
            ></ha-switch>
          </ha-formfield>
        </div>
      </div>
    `;
  }

  private filterBodyKeys(
    bodyData: typeof body_kg,
    config: Partial<BodymiscaleCardConfig>,
  ): string[] {
    return Object.keys(bodyData).filter((key) => {
      const item = bodyData[key as keyof typeof bodyData];

      if (!config.model) {
        return !item.impedance_required && !item.dual_impedance_required;
      }

      if (!config.dual_impedance) {
        return !item.dual_impedance_required;
      }

      if (config.dual_impedance) {
        if (item.impedance_required && item.dual_impedance_required === false) return false;
      }

      return true;
    });
  }

  private filterAttributeKeys(
    attrData: typeof attributes_kg,
    config: Partial<BodymiscaleCardConfig>,
  ): string[] {
    return Object.keys(attrData).filter((key) => {
      const item = attrData[key as keyof typeof attrData] as RenderAttributeData;

      if (!config.model && item.impedance_required) {
        return false;
      }

      return true;
    });
  }

  private getOrderedBodyKeys(config: Partial<BodymiscaleCardConfig>): string[] {
    const bodyData = config.unit === false ? body_kg : body_lb;
    const defaultKeys = this.filterBodyKeys(bodyData, config);
    const userBodyConfig = this.config?.body ?? {};

    return [...defaultKeys].sort((a, b) => {
      const itemA = bodyData[a as keyof typeof bodyData] as RenderBodyData | undefined;
      const itemB = bodyData[b as keyof typeof bodyData] as RenderBodyData | undefined;

      const orderA = userBodyConfig[a]?.order ?? itemA?.order ?? 999;
      const orderB = userBodyConfig[b]?.order ?? itemB?.order ?? 999;

      return orderA - orderB;
    });
  }

  private getOrderedAttributeKeys(config: Partial<BodymiscaleCardConfig>): string[] {
    const attrData = config.unit === false ? attributes_kg : attributes_lb;
    const defaultKeys = this.filterAttributeKeys(attrData, config);
    const userAttrConfig = this.config?.attributes ?? {};

    return [...defaultKeys].sort((a, b) => {
      const itemA = attrData[a as keyof typeof attrData] as RenderBodyData | undefined;
      const itemB = attrData[b as keyof typeof attrData] as RenderBodyData | undefined;

      const orderA = userAttrConfig[a]?.order ?? itemA?.order ?? 999;
      const orderB = userAttrConfig[b]?.order ?? itemB?.order ?? 999;

      return orderA - orderB;
    });
  }

  protected _moveBodyItem(key: string, direction: -1 | 1): void {
    if (!this.config) return;

    const config = { ...defaultCardConfig, ...this.config };
    const keys = this.getOrderedBodyKeys(config);
    const index = keys.indexOf(key);
    const target = index + direction;

    if (index === -1 || target < 0 || target >= keys.length) return;

    [keys[index], keys[target]] = [keys[target], keys[index]];

    const currentBody = this.config.body ?? {};
    const newBody: Record<string, RenderBodyData> = {};

    keys.forEach((k, idx) => {
      newBody[k] = {
        ...(currentBody[k] ?? {}),
        order: idx + 1,
      } as RenderBodyData;
    });

    Object.keys(currentBody).forEach((k) => {
      if (!(k in newBody)) {
        newBody[k] = currentBody[k];
      }
    });

    this.config = {
      ...this.config,
      body: newBody,
    };

    fireEvent(this, 'config-changed', { config: this.config });
    this.requestUpdate();
  }

  protected _moveAttributeItem(key: string, direction: -1 | 1): void {
    if (!this.config) return;

    const config = { ...defaultCardConfig, ...this.config };
    const keys = this.getOrderedAttributeKeys(config);
    const index = keys.indexOf(key);
    const target = index + direction;

    if (index === -1 || target < 0 || target >= keys.length) return;

    [keys[index], keys[target]] = [keys[target], keys[index]];

    const currentAttr = this.config.attributes ?? {};
    const newAttributes: Record<string, RenderAttributeData> = {};

    keys.forEach((k, idx) => {
      newAttributes[k] = {
        ...(currentAttr[k] ?? {}),
        order: idx + 1,
      } as RenderAttributeData;
    });

    Object.keys(currentAttr).forEach((k) => {
      if (!(k in newAttributes)) {
        newAttributes[k] = currentAttr[k];
      }
    });

    this.config = {
      ...this.config,
      attributes: newAttributes,
    };

    fireEvent(this, 'config-changed', { config: this.config });
    this.requestUpdate();
  }

  protected _toggleBodyOption(key: string, show: boolean): void {
      if (!this.config) return;

      const currentBody = this.config.body ?? {};
      const updatedBody = {
        ...currentBody,
        [key]: {
          ...(currentBody[key] ?? {}),
          show,
        },
      };

      this.config = {
        ...this.config,
        body: updatedBody,
      };

      fireEvent(this, 'config-changed', { config: this.config });
      this.requestUpdate();
    }

  private renderBodyOptions(config: Partial<BodymiscaleCardConfig>) {
      const bodyData = config.unit === false ? body_kg : body_lb;
      const bodyConfig = config.body ?? {};
      const filteredKeys = this.getOrderedBodyKeys(config);

      return filteredKeys.map((key, index) => {
        const item = bodyData[key as keyof typeof bodyData];
        const positions = bodyConfig[key]?.positions || item.positions || {};
        const showabovelabels =
          bodyConfig[key]?.showabovelabels !== undefined && bodyConfig[key]?.showabovelabels !== null
            ? bodyConfig[key].showabovelabels
            : item.showabovelabels;
        const showbelowlabels =
          bodyConfig[key]?.showbelowlabels !== undefined && bodyConfig[key]?.showbelowlabels !== null
            ? bodyConfig[key].showbelowlabels
            : item.showbelowlabels;
        const severity =
          resolveBodySeverity(key, bodyConfig[key]?.severity, config.unit) || item.severity;

        const label = localize(`body.${key}`);
        const positionKeys: PositionKeys[] = ['icon', 'name', 'minmax', 'value'];
        const isShown = bodyConfig[key]?.show ?? true;

        return html`
          <ha-expansion-panel style="margin-bottom: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
            <div slot="header" style="display: flex; align-items: center; justify-content: space-between; width: 100%; padding-right: 8px;">
              <div style="display: flex; align-items: center; gap: 12px;" @click=${(e: Event) => e.stopPropagation()}>
                <ha-switch
                  .checked=${isShown}
                  @change=${(ev: Event) =>
                    this._toggleBodyOption(key, (ev.target as HTMLInputElement).checked)}
                ></ha-switch>
                <span style="font-weight: 500; opacity: ${isShown ? '1' : '0.5'};">${label}</span>
              </div>
              <div class="severity-icons" @click=${(e: Event) => e.stopPropagation()}>
                <ha-icon-button
                  class="compact-icon"
                  .disabled=${index === 0}
                  @click=${() => this._moveBodyItem(key, -1)}
                >
                  <ha-icon icon="mdi:arrow-up"></ha-icon>
                </ha-icon-button>
                <ha-icon-button
                  class="compact-icon"
                  .disabled=${index === filteredKeys.length - 1}
                  @click=${() => this._moveBodyItem(key, 1)}
                >
                  <ha-icon icon="mdi:arrow-down"></ha-icon>
                </ha-icon-button>
              </div>
            </div>
            <div style="padding: 12px 16px;">
              <ha-form-grid>
                ${positionKeys.map((positionKey) =>
                  this.renderPositionSelect(
                    positionKey,
                    positions[positionKey],
                    `body.${key}.positions.${positionKey}`,
                  ),
                )}
              </ha-form-grid>
              <ha-form-grid>
                ${this.renderBooleanSelector('showabovelabels', showabovelabels, `body.${key}.showabovelabels`)}
                ${this.renderBooleanSelector('showbelowlabels', showbelowlabels, `body.${key}.showbelowlabels`)}
              </ha-form-grid>
              <ha-form-grid>
                ${this.isAutoSeverity(config, key, severity)
                  ? html`<ha-alert alert-type="info">${localize('editor_body.auto_severity_note')}</ha-alert>`
                  : this.renderSeverityInputs(severity, key)}
              </ha-form-grid>
              ${this.renderPrecision('body', key, bodyConfig[key]?.precision, item?.precision)}
              ${this.renderTapAction('body', key, bodyConfig[key]?.tap_action)}
            </div>
          </ha-expansion-panel>
        `;
      });
    }

  protected _toggleAttributeOption(key: string, show: boolean): void {
    if (!this.config) return;

    const currentAttr = this.config.attributes ?? {};
    const updatedAttr = {
      ...currentAttr,
      [key]: {
        ...(currentAttr[key] ?? {}),
        show,
      },
    };

    this.config = {
      ...this.config,
      attributes: updatedAttr,
    };

    fireEvent(this, 'config-changed', { config: this.config });
    this.requestUpdate();
  }

  private renderAttributeOptions(config: Partial<BodymiscaleCardConfig>) {
    const attrData = config.unit === false ? attributes_kg : attributes_lb;
    const attrConfig = config.attributes ?? {};
    const filteredKeys = this.getOrderedAttributeKeys(config);

    return filteredKeys.map((key, index) => {
      const item = attrData[key as keyof typeof attrData];
      const customLabel = attrConfig[key]?.label;
      const label = customLabel || (item?.label ? localize(`attributes.${key}`) || item.label : key);
      const isShown = attrConfig[key]?.show ?? true;

      return html`
        <ha-expansion-panel style="margin-bottom: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
          <div slot="header" style="display: flex; align-items: center; justify-content: space-between; width: 100%; padding-right: 8px;">
            <div style="display: flex; align-items: center; gap: 12px;" @click=${(e: Event) => e.stopPropagation()}>
              <ha-switch
                .checked=${isShown}
                @change=${(ev: Event) =>
                  this._toggleAttributeOption(key, (ev.target as HTMLInputElement).checked)}
              ></ha-switch>
              <span style="font-weight: 500; opacity: ${isShown ? '1' : '0.5'};">${label}</span>
            </div>
            <div class="severity-icons" @click=${(e: Event) => e.stopPropagation()}>
              <ha-icon-button
                class="compact-icon"
                .disabled=${index === 0}
                @click=${() => this._moveAttributeItem(key, -1)}
              >
                <ha-icon icon="mdi:arrow-up"></ha-icon>
              </ha-icon-button>
              <ha-icon-button
                class="compact-icon"
                .disabled=${index === filteredKeys.length - 1}
                @click=${() => this._moveAttributeItem(key, 1)}
              >
                <ha-icon icon="mdi:arrow-down"></ha-icon>
              </ha-icon-button>
            </div>
          </div>
          <div style="padding: 12px 16px;">
            ${this.renderPrecision('attributes', key, attrConfig[key]?.precision, (item as { precision?: number } | undefined)?.precision)}
            ${this.renderTapAction('attributes', key, attrConfig[key]?.tap_action)}
          </div>
        </ha-expansion-panel>
      `;
    });
  }

  /**
   * True when the thresholds of this body element are computed from the
   * profile (`auto_severity` on and thresholds not customized) (#72).
   */
  private isAutoSeverity(
    config: Partial<BodymiscaleCardConfig>,
    key: string,
    severity: unknown,
  ): boolean {
    return (
      Boolean(config.auto_severity) &&
      AUTO_SEVERITY_KEYS.includes(key) &&
      (severity === undefined || severity === null || isDefaultSeverity(key, severity))
    );
  }

  private renderPositionSelect(
    positionKey: PositionKeys,
    currentValue: string | undefined,
    configPath: string,
  ) {
    const valueToUse = currentValue ?? '';

    return html`
      <div class="option">
        <ha-select
          .label=${localize(`editor_body.${positionKey}_position`)}
          .value=${valueToUse}
          @closed=${(e: Event) => e.stopPropagation()}
          fixedMenuPosition
          naturalMenuWidth
          class="full"
        >
          <ha-list-item 
            value="left"
            ?selected=${valueToUse === 'left'}
            @click=${() => this._updateValue(configPath, 'left')}
          >${localize('editor_body.left')}</ha-list-item>

          <ha-list-item 
            value="right"
            ?selected=${valueToUse === 'right'}
            @click=${() => this._updateValue(configPath, 'right')}
          >${localize('editor_body.right')}</ha-list-item>

          <ha-list-item 
            value="off"
            ?selected=${valueToUse === 'off'}
            @click=${() => this._updateValue(configPath, 'off')}
          >${localize('editor_body.off')}</ha-list-item>
        </ha-select>
      </div>
    `;
  }

  private renderBooleanSelector(
    labelKey: string,
    currentValue: string | null | undefined,
    configPath: string,
  ) {
    if (currentValue === null || currentValue === undefined) {
      return nothing;
    }

    const value = String(currentValue);

    return html`
      <div class="option">
        <ha-select
          .label=${localize(`editor_body.${labelKey}`)}
          .value=${value}
          @closed=${(e: Event) => e.stopPropagation()}
          fixedMenuPosition
          naturalMenuWidth
          class="full"
        >
          <ha-list-item 
            .value=${'true'}
            @click=${() => this._updateValue(configPath, 'true')}
          >${localize('editor_body.on')}</ha-list-item>
          <ha-list-item 
            .value=${'false'}
            @click=${() => this._updateValue(configPath, 'false')}
          >${localize('editor_body.off')}</ha-list-item>
        </ha-select>
      </div>
    `;
  }

  private renderSeverityInputs( 
    severity: NumericSeverity | null | string | undefined,
    configKey: string,
  ): Template {
    if (severity == null) {
      return nothing;
    }

    const severityArray = Array.isArray(severity) ? severity : [];
    const itemsToRender =
      severityArray.length > 0
        ? severityArray
        : [{ from: '', to: '', color: '', label: '' }];

    return html`
      <div>
        ${itemsToRender.map(
          (
            item: { from: number | string; to: number | string; color: string; label?: string },
            index: number,
          ) => {
            return html`
              <div class="severity-row">
                <div class="input-line">
                  <ha-input
                    .label=${localize('editor_body.from')}
                    .value=${String(item.from ?? '')}
                    @input=${(ev: Event) =>
                      this.updateNumericSeverity(
                        configKey,
                        index,
                        'from',
                        (ev.target as HTMLInputElement).value,
                      )}
                    type="number"
                    class="from-input"
                  ></ha-input>
                  <ha-input
                    .label=${localize('editor_body.to')}
                    .value=${String(item.to ?? '')}
                    @input=${(ev: Event) =>
                      this.updateNumericSeverity(
                        configKey,
                        index,
                        'to',
                        (ev.target as HTMLInputElement).value,
                      )}
                    type="number"
                    class="to-input"
                  ></ha-input>
                  <div class="color-picker-container">
                    <color-select
                      .value=${item.color ?? ''}
                      @value-changed=${(ev: CustomEvent) =>
                        this.updateNumericSeverity(
                          configKey,
                          index,
                          'color',
                          ev.detail.value,
                        )}
                    ></color-select>
                  </div>
                </div>
                <div class="below-line">
                  <ha-input
                    .label=${localize('editor_body.label_below')}
                    .value=${item.label ?? ''}
                    @input=${(ev: Event) =>
                      this.updateNumericSeverity(
                        configKey,
                        index,
                        'label',
                        (ev.target as HTMLInputElement).value,
                      )}
                    class="label-input"
                  ></ha-input>
                  <div class="severity-icons">
                    <ha-icon-button
                      class="compact-icon"
                      @click=${() => this.removeNumericSeverity(configKey, index)}
                    >
                      <ha-icon icon="mdi:delete"></ha-icon>
                    </ha-icon-button>
                    <ha-icon-button
                      class="compact-icon"
                      @click=${() => this.addNumericSeverity(configKey)}
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                    </ha-icon-button>
                    <ha-icon-button
                      class="compact-icon"
                      @click=${() => window.open('https://dckiller51.github.io/lovelace-body-miscale-card/', '_blank')}
                      .label="${localize('editor_body.severity_generator_help')}"
                    >
                      <ha-icon icon="mdi:information-outline"></ha-icon>
                    </ha-icon-button>
                  </div>
                </div>
              </div>
            `;
          },
        )}
      </div>
    `;
  }

  /**
   * Current severity of a body element, in the selected unit (#234).
   */
  private currentSeverity(configKey: string): NumericSeverity {
    const severity = resolveBodySeverity(
      configKey,
      this.config?.body?.[configKey]?.severity,
      this.config?.unit,
    );
    return Array.isArray(severity) ? [...severity] : [];
  }

  protected updateNumericSeverity(
    configKey: string,
    index: number,
    key: 'from' | 'to' | 'color' | 'label',
    value: number | string,
  ): void {
    const severity = this.currentSeverity(configKey);
    if (severity[index]) {
      severity[index] = { ...severity[index], [key]: value };
      this.updateConfig(configKey, severity);
    }
  }

  private addNumericSeverity(configKey: string): void {
    const severity = this.currentSeverity(configKey);
    severity.push({ from: 0, to: 0, color: '', label: '' });
    this.updateConfig(configKey, severity);
  }

  private removeNumericSeverity(configKey: string, index: number) {
    const severity = this.currentSeverity(configKey).filter((_, i) => i !== index);

    if (severity.length === 0) {
      severity.push({ from: 0, to: 0, color: '', label: '' });
    }

    this.updateConfig(configKey, severity);
  }

  private updateConfig(configKey: string, severity: NumericSeverity): void {
    if (!this.config) return;

    const body = { ...(this.config.body ?? {}) };
    body[configKey] = { ...(body[configKey] ?? {}), severity } as RenderBodyData;
    this.config = { ...this.config, body };
    this.valueChanged();
  }

  protected valueChanged(event: Event | null = null): void {
    if (!this.config || !this.hass) {
      return;
    }

    if (event && event.currentTarget) {
      const target = event.currentTarget as ConfigElement;

      if (target.configValue && typeof target.configValue === 'string') {
        const newValue =
          target.checked !== undefined
            ? target.checked
            : target.value || undefined;
        
        this._updateValue(target.configValue, newValue);
      }
    } else {
      fireEvent(this, 'config-changed', { config: this.config });
    }
  }

  protected _updateValue(configPath: string, value: any): void {
    if (!this.config) return;

    const path = configPath.split('.');
    const newConfig = { ...this.config };
    let current = newConfig as any;

    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      if (!current[key] || typeof current[key] !== 'object') {
        current[key] = {};
      } else {
        current[key] = { ...current[key] };
      }
      current = current[key];
    }

    current[path[path.length - 1]] = value;
    this.config = newConfig;

    fireEvent(this, 'config-changed', { config: this.config });
  }

  private initialize(): void {
    if (this.hass && this.config && this.helpers) {
      this.isInitialized = true;
    }
  }

  private async loadCardHelpers(): Promise<void> {
    this.helpers = await (window as any).loadCardHelpers();
    await this.loadHaSelector();
  }

  /**
   * `ha-selector` (used for the tap action picker) is lazy-loaded by Home Assistant.
   * Loading the editor of a built-in card makes sure it is defined.
   */
  private async loadHaSelector(): Promise<void> {
    if (customElements.get('ha-selector')) return;
    try {
      const card = await this.helpers?.createCardElement({ type: 'entities', entities: [] });
      await card?.constructor?.getConfigElement?.();
    } catch (e) {
      console.warn('body-miscale-card: unable to load ha-selector', e);
    }
    this.requestUpdate();
  }

  /**
   * Store (or remove when cleared) the tap action of a body element or attribute (#233).
   */
  protected _setTapAction(
    section: 'body' | 'attributes',
    key: string,
    value: any,
  ): void {
    if (!this.config) return;

    const current = { ...((this.config[section] as Record<string, any>) ?? {}) };
    const item = { ...(current[key] ?? {}) };

    if (value && typeof value === 'object' && value.action) {
      item.tap_action = value;
    } else {
      delete item.tap_action;
    }

    current[key] = item;
    this.config = { ...this.config, [section]: current };

    fireEvent(this, 'config-changed', { config: this.config });
    this.requestUpdate();
  }

  /**
   * Store (or remove when cleared) the number of decimals of a body element
   * or attribute (`precision`, #252). Cleared → back to the card default.
   */
  protected _setPrecision(section: 'body' | 'attributes', key: string, value: unknown): void {
    if (!this.config) return;

    const current = { ...((this.config[section] as Record<string, any>) ?? {}) };
    const item = { ...(current[key] ?? {}) };
    const precision = typeof value === 'number' ? value : parseInt(String(value ?? ''), 10);

    if (Number.isInteger(precision) && precision >= 0) {
      item.precision = precision;
    } else {
      delete item.precision;
    }

    current[key] = item;
    this.config = { ...this.config, [section]: current };

    fireEvent(this, 'config-changed', { config: this.config });
    this.requestUpdate();
  }

  /** Decimals field, only for numeric values (the ones with a default precision). */
  private renderPrecision(
    section: 'body' | 'attributes',
    key: string,
    value: number | undefined,
    defaultPrecision: number | undefined,
  ): Template {
    if (defaultPrecision === undefined) return nothing;

    return html`
      <div class="option">
        <ha-selector
          .hass=${this.hass}
          .label=${localize('editor_body.precision')}
          .helper=${localize('editor_body.precision_helper', '{default}', String(defaultPrecision))}
          .selector=${{ number: { min: 0, max: 3, step: 1, mode: 'box' } }}
          .value=${value}
          .placeholder=${defaultPrecision}
          @value-changed=${(ev: CustomEvent) => {
            ev.stopPropagation();
            this._setPrecision(section, key, ev.detail.value);
          }}
        ></ha-selector>
      </div>
    `;
  }

  private renderTapAction(
    section: 'body' | 'attributes',
    key: string,
    value: any,
  ): Template {
    return html`
      <div class="option">
        <ha-selector
          .hass=${this.hass}
          .label=${localize('editor_body.tap_action')}
          .helper=${localize('editor_body.tap_action_helper')}
          .selector=${{ ui_action: { default_action: 'more-info' } }}
          .value=${value}
          @value-changed=${(ev: CustomEvent) => {
            ev.stopPropagation();
            this._setTapAction(section, key, ev.detail.value);
          }}
        ></ha-selector>
      </div>
    `;
  }

  static get styles() {
    return styles;
  }
}
