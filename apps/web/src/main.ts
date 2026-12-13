import { bootstrapApplication } from '@angular/platform-browser';
import { resolverServidor } from '@aquadam/consola';
import { AppComponent } from './app/app.component';
import { crearAppConfig } from './app/app.config';

// El servidor (RNF-10) se elige ANTES de arrancar Angular: config.json o el valor guardado en la pantalla de acceso.
resolverServidor()
  .then((servidor) => bootstrapApplication(AppComponent, crearAppConfig(servidor)))
  .catch((err) => console.error(err));
