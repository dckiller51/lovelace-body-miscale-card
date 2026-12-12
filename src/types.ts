/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Types and interfaces for the Bodymiscale card configuration.
 * Used to structure the data displayed in the Home Assistant card.
 */
import {
  HassEntityAttributeBase,
  HassEntityBase,
} from 'home-assistant-js-websocket';
import { TemplateResult, nothing as litNothing } from 'lit';

export * from 'home-assistant-js-websocket';

export type TemplateNothing = typeof litNothing;
export type Template = TemplateResult | TemplateNothing;

export type BodymiscaleEntityState =
  | 'ok'
  | 'problem'
  | 'unknown'
  | 'unavailable';

export interface BodymiscaleAttributes extends HassEntityAttributeBase {
  key: string;
  icon?: string;
  label?: string;
  unit?: string;
  status?: BodymiscaleEntityState;
  state?: BodymiscaleEntityState;
  compute?: (value: any) => any;
}

export interface BodymiscaleEntity extends HassEntityBase {
  attributes: BodymiscaleAttributes;
  state: BodymiscaleEntityState;
}

/**
 * Home Assistant action config (same format as the `tap_action` of built-in cards).
 */
export interface ActionConfig {
  action: string;
  [key: string]: any;
}

export interface RenderStateData {
  icon: string;
  key: string;
  label: string;
  order: number;
  tap_action?: ActionConfig;
  unit: string;
  precision?: number;
}

export interface RenderAttributeData {
  compute?: (value: any) => any;
  age?: number;
  icon?: string;
  impedance_required?: boolean;
  dual_impedance_required?: boolean;
  key: string;
  label?: string;
  order: number;
  show?: boolean;
  tap_action?: ActionConfig;
  unit?: string;
  weight?: number;
  precision?: number;
}

export interface RenderBodyData {
  color?: string;
  compute?: (value: any) => any;
  icon?: string;
  impedance_required: boolean;
  dual_impedance_required?: boolean;
  key: string;
  label?: string;
  order: number;
  positions?: {
    icon?: 'left' | 'right' | 'off' | undefined;
    name?: 'left' | 'right' | 'off' | undefined;
    minmax?: 'left' | 'right' | 'off' | undefined;
    value?: 'left' | 'right' | 'off' | undefined;
  };
  show?: boolean;
  showabovelabels?: string | null,
  showbelowlabels?: string | null,
  severity?: string | NumericSeverity | null;
  tap_action?: ActionConfig;
  unit?: string;
  precision?: number;
}

export interface RenderIconData {
  icon?: string;
  key: string;
}

export interface BodymiscaleCardConfig {
  type: string;
  entity: string;
  image: string;
  icons_body: string;
  model: boolean;
  dual_impedance: boolean;
  name?: string;
  theme: boolean;
  show_name: boolean;
  show_states: boolean;
  show_attributes: boolean;
  show_always_details: boolean;
  show_toolbar: boolean;
  show_body: boolean;
  show_buttons: boolean;
  body: Record<string, RenderBodyData>;
  positions?: {
    icon?: 'left' | 'right' | 'off';
    name?: 'left' | 'right' | 'off';
    minmax?: 'left' | 'right' | 'off';
    value?: 'left' | 'right' | 'off';
  };
  showabovelabels?: string | null,
  showbelowlabels?: string | null,
  severity?: string | NumericSeverity | null;
  stats: Record<string, RenderStateData[]>;
  states: Record<string, RenderStateData[]>;
  styles: {
    background: string;
    icon: string;
    iconbody: string;
  };
  unit?: boolean;
  auto_severity?: boolean;
  color_gradient?: boolean;
  color?: string;
  buttons: boolean | Record<string, any>;
  attributes: Record<string, RenderAttributeData>;
  open: boolean;
  [key: string]: any;
}

export type PositionKeys = 'icon' | 'name' | 'minmax' | 'value';
export type NumericSeverity = { from: number; to: number; color: string; label?: string }[];
