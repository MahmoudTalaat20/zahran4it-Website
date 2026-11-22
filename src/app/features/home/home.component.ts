import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { HeroComponent } from './components/hero/hero.component';
import { CardServicesComponent } from './components/card-services/card-services.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [HeroComponent, CardServicesComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {}
