import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';

export interface ResearchModel {
  id: string;
  delay_threshold_minutes: number;
  decision_threshold: number;
  severity_weighted: boolean;
}

export interface ResearchHealth {
  status: string;
  features: number;
  models: ResearchModel[];
}

export interface ResearchPredictionResponse {
  model: string;
  prediction: number;
  label: string;
  delay_probability: number;
  decision_threshold: number;
  delay_threshold_minutes: number;
  severity_weighted: boolean;
  unknown_categories: string[];
  disclaimer: string;
}

/** Calls the PHP gateway, which forwards requests to the research API. */
@Injectable({ providedIn: 'root' })
export class ResearchService {
  private http = inject(HttpClient);
  private url = `${environment.gatewayUrl}/research`;

  health() {
    return this.http.get<ResearchHealth>(`${this.url}/health`);
  }

  predict(model: string, features: Record<string, string | number>) {
    return this.http.post<ResearchPredictionResponse>(`${this.url}/predict`, { model, features });
  }
}
