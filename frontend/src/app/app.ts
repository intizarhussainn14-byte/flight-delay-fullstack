import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { FEATURES, SAMPLE } from './feature-schema';
import {
  PredictionService,
  PredictionResponse,
} from './prediction.service';
import { ResearchPrediction } from './research-prediction';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, DecimalPipe, ResearchPrediction],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly fields = FEATURES;
  readonly deployedStatic = false;

  values: Record<string, string | number | null> = this.emptyValues();
  loading = signal(false);
  error = signal('');
  result = signal<PredictionResponse | null>(null);

  private api = inject(PredictionService);

  private emptyValues(): Record<string, string | number | null> {
    return Object.fromEntries(FEATURES.map(field => [field.name, null]));
  }

  loadSample() {
    this.values = { ...SAMPLE };
    this.error.set('');
    this.result.set(null);
  }

  clear() {
    this.values = this.emptyValues();
    this.error.set('');
    this.result.set(null);
  }

  submit() {
    if (this.loading()) return;

    this.error.set('');
    this.result.set(null);

    const payload: Record<string, string | number> = {};

    for (const field of this.fields) {
      const value = this.values[field.name];

      if (
        value === null ||
        value === undefined ||
        (typeof value === 'string' && !value.trim())
      ) {
        this.error.set(`Enter ${field.label}.`);
        return;
      }

      if (field.kind === 'number') {
        const number = Number(value);

        if (!Number.isFinite(number)) {
          this.error.set(`${field.label} must be a valid number.`);
          return;
        }

        payload[field.name] = number;
      } else {
        payload[field.name] = String(value);
      }
    }

    this.loading.set(true);

    this.api.predict(payload).subscribe({
      next: response => {
        this.result.set(response);
        this.loading.set(false);
      },
      error: err => {
        this.error.set(
          err.error?.error ||
            'The prediction service is unavailable. Please try again.'
        );
        this.loading.set(false);
      },
    });
  }
}
