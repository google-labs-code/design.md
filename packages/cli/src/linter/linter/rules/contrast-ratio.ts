// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import type { DesignSystemState, ResolvedColor, ResolvedValue } from '../../model/spec.js';
import { contrastRatio } from '../../model/handler.js';
import { parseCssColor } from '../../model/color-parser.js';
import type { RuleDescriptor, RuleFinding } from './types.js';

const WCAG_AA_MINIMUM = 4.5;

/**
 * Compose a translucent color over an opaque backdrop using standard source-over
 * alpha blending. Returns null when there is no backdrop to resolve against.
 */
function compositeOver(fg: ResolvedColor, backdrop: ResolvedColor | undefined): ResolvedColor | null {
  const fgAlpha = fg.a ?? 1;
  if (fgAlpha >= 1) return fg;
  if (!backdrop) return null;
  const bgAlpha = backdrop.a ?? 1;
  const alpha = fgAlpha + bgAlpha * (1 - fgAlpha);
  if (alpha <= 0) return null;
  const blend = (front: number, back: number) =>
    Math.round((front * fgAlpha + back * bgAlpha * (1 - fgAlpha)) / alpha);
  const blended = parseCssColor(
    `rgb(${blend(fg.r, backdrop.r)}, ${blend(fg.g, backdrop.g)}, ${blend(fg.b, backdrop.b)})`,
  );
  if (!blended) return null;
  return {
    type: 'color',
    hex: blended.hex,
    r: blended.r,
    g: blended.g,
    b: blended.b,
    luminance: blended.luminance,
  };
}

/**
 * WCAG contrast ratio — warns when component backgroundColor/textColor pairs
 * fall below the AA minimum of 4.5:1. Translucent backgrounds (and text) are
 * composited over the declared surface before computing the ratio; when no
 * surface is declared the pair cannot be judged and is skipped rather than
 * producing a false warning.
 */
export function contrastCheck(state: DesignSystemState): RuleFinding[] {
  const findings: RuleFinding[] = [];
  const surface = state.colors.get('surface');
  for (const [compName, comp] of state.components) {
    const bgValue = comp.properties.get('backgroundColor');
    const textValue = comp.properties.get('textColor');
    if (!bgValue || !textValue) continue;

    const rawBg = resolveToColor(bgValue);
    const rawText = resolveToColor(textValue);
    if (!rawBg || !rawText) continue;

    const bg = compositeOver(rawBg, surface);
    if (!bg) continue;
    const text = compositeOver(rawText, bg);
    if (!text) continue;

    const ratio = contrastRatio(bg, text);
    if (ratio < WCAG_AA_MINIMUM) {
      findings.push({
        path: `components.${compName}`,
        message: `textColor (${text.hex}) on backgroundColor (${bg.hex}) has contrast ratio ${ratio.toFixed(2)}:1, below WCAG AA minimum of ${WCAG_AA_MINIMUM}:1.`,
      });
    }
  }
  return findings;
}

function resolveToColor(value: ResolvedValue): ResolvedColor | null {
  if (typeof value === 'object' && value !== null && 'type' in value && value.type === 'color') {
    return value as ResolvedColor;
  }
  return null;
}

export const contrastCheckRule: RuleDescriptor = {
  name: 'contrast-ratio',
  severity: 'warning',
  description: 'WCAG contrast ratio — warns when component backgroundColor/textColor pairs fall below the AA minimum of 4.5:1.',
  run: contrastCheck,
};
