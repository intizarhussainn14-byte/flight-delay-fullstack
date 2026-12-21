import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ResearchPrediction } from './research-prediction';

// The exact contract of the research API.
const CONTRACT = [
  'Quarter',
  'Month',
  'DayofMonth',
  'DayOfWeek',
  'CRSDepTime',
  'CRSArrTime',
  'CRSElapsedTime',
  'Distance',
  'DistanceGroup',
  'Flight_Number_Marketing_Airline',
  'DOT_ID_Marketing_Airline',
  'OriginAirportID',
  'OriginAirportSeqID',
  'OriginCityMarketID',
  'OriginStateFips',
  'OriginWac',
  'DestAirportID',
  'DestAirportSeqID',
  'DestCityMarketID',
  'DestStateFips',
  'DestWac',
  'DepHour',
  'ArrHour',
  'DayOfYear',
  'IsWeekend',
  'Origin',
  'Dest',
  'OriginState',
  'DestState',
  'Marketing_Airline_Network',
  'DepTimeBlk',
  'ArrTimeBlk',
  'IATA_Code_Marketing_Airline',
  'Route',
];

// Thresholds here are deliberately not the real ones: the UI must use what the API sends.
const MODELS = [
  {
    id: 'model_a_baseline',
    delay_threshold_minutes: 15,
    decision_threshold: 0.11,
    severity_weighted: false,
  },
  {
    id: 'model_a_severity_weighted',
    delay_threshold_minutes: 15,
    decision_threshold: 0.22,
    severity_weighted: true,
  },
  {
    id: 'model_b_baseline',
    delay_threshold_minutes: 45,
    decision_threshold: 0.33,
    severity_weighted: false,
  },
  {
    id: 'model_b_severity_weighted',
    delay_threshold_minutes: 45,
    decision_threshold: 0.44,
    severity_weighted: true,
  },
];

describe('ResearchPrediction', () => {
  let fixture: ComponentFixture<ResearchPrediction>;
  let page: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ResearchPrediction],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ResearchPrediction);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function click(text: string) {
    const button = [...page.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
    button.click();
    await fixture.whenStable();
  }

  async function ready() {
    http.expectOne('/research/health').flush({ status: 'ok', features: 34, models: MODELS });
    await fixture.whenStable();
  }

  // Inputs are rendered in the order of the component's fields.
  function fieldNames() {
    return fixture.componentInstance.fields.map((field) => field.name);
  }

  function invalidFields() {
    const names = fieldNames();
    return [...page.querySelectorAll('input')]
      .map((input, i) => (input.getAttribute('aria-invalid') === 'true' ? names[i] : ''))
      .filter(Boolean);
  }

  async function type(name: string, value: string) {
    const input = page.querySelectorAll('input')[fieldNames().indexOf(name)];
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('has exactly the 34 contract fields', async () => {
    await ready();
    expect(fieldNames().sort()).toEqual([...CONTRACT].sort());
    expect(page.querySelectorAll('input').length).toBe(34);
  });

  it('offers all four models from the health endpoint', async () => {
    await ready();
    const options = [...page.querySelectorAll('option')].map((o) => o.textContent!.trim());
    expect(options).toEqual([
      'Model A baseline (15-minute threshold)',
      'Model A severity-weighted (15-minute threshold)',
      'Model B baseline (45-minute threshold)',
      'Model B severity-weighted (45-minute threshold)',
    ]);
  });

  for (const model of MODELS) {
    it(`predicts with ${model.id} and shows the response`, async () => {
      await ready();
      await click('Load sample');
      const select = page.querySelector('select')!;
      select.value = model.id;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      await click('Predict');

      const request = http.expectOne('/research/predict');
      expect(request.request.method).toBe('POST');
      expect(request.request.body.model).toBe(model.id);
      expect(Object.keys(request.request.body.features).sort()).toEqual([...CONTRACT].sort());
      expect(request.request.body.features.Month).toBe(4);
      expect(page.textContent).toContain('Running the model');

      request.flush({
        ...model,
        model: model.id,
        prediction: 1,
        label: `Delayed by ${model.delay_threshold_minutes} minutes or more`,
        delay_probability: 0.678,
        unknown_categories: ['Route'],
        disclaimer: 'Research prototype',
      });
      await fixture.whenStable();

      const card = page.querySelector('.prediction-card')!.textContent!;
      expect(card).toContain('Delay predicted');
      expect(card).toContain(`Delayed by ${model.delay_threshold_minutes} minutes or more`);
      expect(card).toContain('67.8%');
      expect(card).toContain(`${(model.decision_threshold * 100).toFixed(1)}%`);
      expect(card).toContain(modelName(model.id));
      expect(card).toContain('Values not seen in training');
    });
  }

  function modelName(id: string) {
    return [...page.querySelectorAll('option')]
      .find((option) => option.value === id)!
      .textContent!.trim()
      .replace(/ \(.*/, '');
  }

  it('marks missing fields and sends nothing', async () => {
    await ready();
    await click('Predict');
    expect(page.querySelectorAll('[aria-invalid="true"]').length).toBe(34);
    expect(page.textContent).toContain('34 of 34 fields need a valid value');
  });

  it('rejects blank text and non-numeric values, then clears the mark on edit', async () => {
    await ready();
    await click('Load sample');
    await type('Origin', '   ');
    await type('Month', 'abc');
    await click('Predict');
    expect(invalidFields().sort()).toEqual(['Month', 'Origin']);
    await type('Month', '5');
    expect(invalidFields()).toEqual(['Origin']);
  });

  it('shows the API error message', async () => {
    await ready();
    await click('Load sample');
    await click('Predict');
    http
      .expectOne('/research/predict')
      .flush(
        { error: 'Month must be a finite number' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    expect(page.querySelector('.error')!.textContent).toContain('Month must be a finite number');
  });

  it('reports an unreachable gateway during a prediction', async () => {
    await ready();
    await click('Load sample');
    await click('Predict');
    http.expectOne('/research/predict').error(new ProgressEvent('error'));
    await fixture.whenStable();
    expect(page.querySelector('.error')!.textContent).toContain('research service is unavailable');
  });

  it('turns predictions off when the service is down, and recovers on retry', async () => {
    http
      .expectOne('/research/health')
      .flush({ error: 'down' }, { status: 503, statusText: 'Service Unavailable' });
    await fixture.whenStable();
    expect(page.textContent).toContain('Research models are unavailable');
    expect(page.querySelector<HTMLButtonElement>('.primary')!.disabled).toBe(true);

    await click('Try again');
    await ready();
    expect(page.textContent).not.toContain('Research models are unavailable');
    expect(page.querySelector<HTMLButtonElement>('.primary')!.disabled).toBe(false);
  });
});
