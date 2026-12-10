import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LoteDetalhe } from './lote-detalhe';

describe('LoteDetalhe', () => {
  let component: LoteDetalhe;
  let fixture: ComponentFixture<LoteDetalhe>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoteDetalhe],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(LoteDetalhe);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('id', '1');   // o papel da rota /lotes/1: o id é obrigatório
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
