import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

import { FEATURES, SAMPLE } from './feature-schema';
import { ResearchModel, ResearchPredictionResponse, ResearchService } from './research.service';

// The research models use the 41-feature schema without these seven fields.
const EXCLUDED = new Set([
  'Airline',
  'Operating_Airline',
  'Operated_or_Branded_Code_Share_Partners',
  'IATA_Code_Operating_Airline',
  'DOT_ID_Operating_Airline',
  'Flight_Number_Operating_Airline',
  'Tail_Number',
]);

const MODEL_NAMES: Record<string, string> = {
  model_a_baseline: 'Model A baseline',
  model_a_severity_weighted: 'Model A severity-weighted',
  model_b_baseline: 'Model B baseline',
  model_b_severity_weighted: 'Model B severity-weighted',
};

@Component({
  selector: 'app-research-prediction',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './research-prediction.html',
  styleUrls: ['./app.css', './research-prediction.css'],
})
export class ResearchPrediction implements OnInit {
  readonly fields = FEATURES.filter((field) => !EXCLUDED.has(field.name));

  values: Record<string, string | number | null> = this.emptyValues();
  service = signal<'checking' | 'ready' | 'unavailable'>('checking');
  models = signal<ResearchModel[]>([]);
  modelId = signal('');
  selected = computed(() => this.models().find((model) => model.id === this.modelId()));
  invalid = signal<ReadonlySet<string>>(new Set());
  loading = signal(false);
  error = signal('');
  result = signal<ResearchPredictionResponse | null>(null);

  private api = inject(ResearchService);

  ngOnInit() {
    this.checkService();
  }

  modelName(id: string) {
    return MODEL_NAMES[id] ?? id;
  }

  checkService() {
    this.service.set('checking');
    this.api.health().subscribe({
      next: ({ models }) => {
        this.models.set(models);
        if (!this.selected()) this.modelId.set(models[0]?.id ?? '');
        this.service.set(models.length ? 'ready' : 'unavailable');
      },
      error: () => this.service.set('unavailable'),
    });
  }

  loadSample() {
    this.reset(Object.fromEntries(this.fields.map(({ name }) => [name, SAMPLE[name]])));
  }

  clear() {
    this.reset(this.emptyValues());
  }

  clearInvalid(name: string) {
    if (!this.invalid().has(name)) return;
    this.invalid.set(new Set([...this.invalid()].filter((other) => other !== name)));
  }

  submit() {
    if (this.loading() || this.service() !== 'ready') return;

    this.error.set('');
    this.result.set(null);

    const features: Record<string, string | number> = {};
    const invalid = new Set<string>();
    for (const { name, kind } of this.fields) {
      const value = this.values[name];
      const valid =
        kind === 'number'
          ? typeof value === 'number' && Number.isFinite(value)
          : typeof value === 'string' && value.trim() !== '';
      if (valid) {
        features[name] = kind === 'text' ? String(value).trim() : value!;
      } else {
        invalid.add(name);
      }
    }
    this.invalid.set(invalid);
    if (invalid.size) return;

    this.loading.set(true);
    this.api.predict(this.modelId(), features).subscribe({
      next: (response) => {
        this.result.set(response);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        // The gateway sends { error: string }; anything else means it was not reached.
        const message = err.error?.error;
        this.error.set(
          typeof message === 'string'
            ? message
            : 'The research service is unavailable. Please try again.',
        );
        this.loading.set(false);
      },
    });
  }

  private emptyValues(): Record<string, string | number | null> {
    return Object.fromEntries(this.fields.map(({ name }) => [name, null]));
  }

  private reset(values: Record<string, string | number | null>) {
    this.values = values;
    this.invalid.set(new Set());
    this.error.set('');
    this.result.set(null);
  }
}
