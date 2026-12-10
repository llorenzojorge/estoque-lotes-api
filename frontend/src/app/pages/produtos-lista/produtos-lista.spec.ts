import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ProdutosLista } from './produtos-lista';

describe('ProdutosLista', () => {
  let component: ProdutosLista;
  let fixture: ComponentFixture<ProdutosLista>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProdutosLista],
      // O teste não passa pelo app.config.ts: registra aqui o roteador e um HTTP simulado (nenhuma chamada real à API)
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ProdutosLista);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
