import { Routes } from '@angular/router';
import { App } from './app.component'; // Componente Admin (Login/Dashboard)
import { PublicBookingComponent } from './public-booking/public-booking'; // Componente Público

export const routes: Routes = [
  // Si la URL está vacía (localhost:4200), carga el Login/Admin
  { path: '', component: App },
  
  // Si la URL tiene algo más (localhost:4200/mi-negocio), carga la página pública
  // El ':slug' es una variable que capturamos en el componente
  { path: ':slug', component: PublicBookingComponent }
];