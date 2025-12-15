import 'zone.js';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

// Creamos un componente raíz "al vuelo" que solo sirve para mostrar las rutas
@Component({
  selector: 'app-root-shell',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet></router-outlet>`
})
class RootComponent {}

bootstrapApplication(RootComponent, appConfig)
  .catch((err) => console.error(err));