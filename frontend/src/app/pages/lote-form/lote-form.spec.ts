import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LoteForm } from './lote-form';

describe('LoteForm', () => {
  let component: LoteForm;
  let fixture: ComponentFixture<LoteForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoteForm],
      // O teste não passa pelo app.config.ts: registra aqui o roteador e um HTTP simulado (nenhuma chamada real à API)
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(LoteForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
