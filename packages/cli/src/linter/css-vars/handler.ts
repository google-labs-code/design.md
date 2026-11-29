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

import type { CssVarDeclaration, CssVarsEmitterSpec, CssVarsEmitterResult } from './spec.js';
import type { DesignSystemState, ResolvedDimension } from '../model/spec.js';

/**
 * Characters allowed in a CSS identifier: ASCII letters, digits, `-`, `_`, and
 * non-ASCII characters. A token name is written into the stylesheet as part of
 * a custom property name, so anything else (`;`, `}`, `:`, whitespace, ...)
 * would end the declaration and add CSS of its own.
 */
const VALID_TOKEN_SEGMENT = /^(?:[a-zA-Z0-9_-]|[^\x00-\x7F])+$/;

/**
 * Pure function mapping DesignSystemState → CSS custom property declarations.
 * No side effects.
 */
export class CssVarsEmitterHandler implements CssVarsEmitterSpec {
  execute(state: DesignSystemState): CssVarsEmitterResult {
    const declarations: CssVarDeclaration[] = [];

    const groups: ReadonlyArray<readonly [string, Iterable<string>]> = [
      ['colors', state.colors.keys()],
      ['spacing', state.spacing.keys()],
      ['rounded', state.rounded.keys()],
    ];
    for (const [group, names] of groups) {
      for (const name of names) {
        if (!isValidTokenPath(name)) {
          return {
            success: false,
            error: {
              code: 'INVALID_TOKEN_NAME',
              message: `Token name "${name}" in ${group} is not a valid CSS identifier for css-vars export (each dot-separated segment may contain only letters, digits, "-" and "_").`,
            },
          };
        }
      }
    }

    for (const [name, color] of state.colors) {
      declarations.push({
        name: `color-${this.cssSafe(name)}`,
        value: color.hex.toLowerCase(),
      });
    }

    this.mapDimensionGroup(declarations, 'spacing', state.spacing);
    this.mapDimensionGroup(declarations, 'rounded', state.rounded);

    return { success: true, data: { declarations } };
  }

  private mapDimensionGroup(
    declarations: CssVarDeclaration[],
    group: 'spacing' | 'rounded',
    dims: Map<string, ResolvedDimension>,
  ): void {
    for (const [name, dim] of dims) {
      declarations.push({
        name: `${group}-${this.cssSafe(name)}`,
        value: this.dimToString(dim),
      });
    }
  }

  private dimToString(dim: ResolvedDimension): string {
    return `${dim.value}${dim.unit}`;
  }

  /**
   * Make a token name safe for a CSS custom property. Nested tokens flatten to
   * dotted keys (e.g. `background.light`); a literal dot makes a browser drop
   * the declaration, so collapse dots to hyphens.
   */
  private cssSafe(name: string): string {
    return name.replace(/\./g, '-');
  }
}

function isValidTokenPath(name: string): boolean {
  return name.split('.').every((segment) => VALID_TOKEN_SEGMENT.test(segment));
}
