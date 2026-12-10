import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LotesLista } from './lotes-lista';

describe('LotesLista', () => {
  let component: LotesLista;
  let fixture: ComponentFixture<LotesLista>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LotesLista],
      // Roteador e HTTP simulado: o teste não chama a API de verdade
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(LotesLista);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
