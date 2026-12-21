import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../environments/environment';
import { App } from './app';
import { SAMPLE } from './feature-schema';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('A clearer view');
  });

  it('should still predict with the original 41-feature model', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.loadSample();
    fixture.componentInstance.submit();

    const request = TestBed.inject(HttpTestingController).expectOne(
      `${environment.apiUrl}/predict`,
    );
    expect(request.request.body).toEqual(SAMPLE);
    request.flush({ prediction: 0, delay_probability: 0.395, disclaimer: 'Teaching prototype' });
    await fixture.whenStable();
    expect(page.querySelector('.prediction-card')!.textContent).toContain('39.5%');
  });
});
