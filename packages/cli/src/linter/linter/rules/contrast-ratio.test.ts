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

import { describe, it, expect } from 'bun:test';
import { contrastCheck } from './contrast-ratio.js';
import { buildState } from './test-helpers.js';

describe('contrastCheck', () => {
  it('emits warning for low contrast pair', () => {
    const state = buildState({
      colors: { yellow: '#ffff00', white: '#ffffff' },
      components: {
        'button-bad': { backgroundColor: '{colors.yellow}', textColor: '{colors.white}' },
      },
    });
    const findings = contrastCheck(state);
    expect(findings.length).toBe(1);
    expect(findings[0]!.message).toMatch(/contrast/);
  });

  it('returns empty for high contrast pair', () => {
    const state = buildState({
      colors: { black: '#000000', white: '#ffffff' },
      components: {
        'button-good': { backgroundColor: '{colors.black}', textColor: '{colors.white}' },
      },
    });
    const contrastWarnings = contrastCheck(state).filter(d => d.message.includes('contrast'));
    expect(contrastWarnings.length).toBe(0);
  });

  it('composites a translucent backgroundColor over the declared surface', () => {
    const state = buildState({
      colors: { surface: '#1a1d21', warn: '#f2b33d', 'warn-tint': '#f2b33d1a' },
      components: {
        alert: {
          backgroundColor: '{colors.warn-tint}',
          textColor: '{colors.warn}',
        },
      },
    });
    expect(contrastCheck(state)).toEqual([]);
  });

  it('still warns when a translucent background composite has low contrast', () => {
    const state = buildState({
      colors: { surface: '#ffffff', 'dark-tint': '#0000001a' },
      components: {
        alert: {
          backgroundColor: '{colors.dark-tint}',
          textColor: '#dddddd',
        },
      },
    });
    const findings = contrastCheck(state);
    expect(findings.length).toBe(1);
    expect(findings[0]!.message).toMatch(/contrast ratio/);
  });

  it('skips translucent backgrounds when no surface is declared', () => {
    const state = buildState({
      colors: { warn: '#f2b33d', 'warn-tint': '#f2b33d1a' },
      components: {
        alert: {
          backgroundColor: '{colors.warn-tint}',
          textColor: '{colors.warn}',
        },
      },
    });
    expect(contrastCheck(state)).toEqual([]);
  });
});
