import { Module } from '@nestjs/common';
import { CLOCK, type ClockPort } from '../../shared-kernel/application/ports';
import { HydrologyModule } from '../hydrology/hydrology.module';
import { RiskAlertingModule } from '../risk-alerting/risk-alerting.module';
import { CONSULTAR_NIVEL_EMBALSE, type ConsultarNivelEmbalse } from '../hydrology/application/ports/in';
import { CONSULTAR_ZONAS, type ConsultarZonas } from '../risk-alerting/application/ports/in';
import { SIMULAR_DESCARGA } from './application/ports/in';
import { SimularDescargaService } from './application/simular-descarga.service';

/** Módulo de cálculo puro: no tiene tablas ni controladores; lo consume gate-control. */
@Module({
  imports: [HydrologyModule, RiskAlertingModule],
  providers: [
    {
      provide: SIMULAR_DESCARGA,
      inject: [CONSULTAR_NIVEL_EMBALSE, CONSULTAR_ZONAS, CLOCK],
      useFactory: (nivel: ConsultarNivelEmbalse, zonas: ConsultarZonas, clock: ClockPort) =>
        new SimularDescargaService(
          nivel,
          {
            deEmbalse: async (embalseId) =>
              (await zonas.zonasDeEmbalse(embalseId)).map((z) => ({
                zonaId: z.id,
                nombre: z.nombre,
                nivelRiesgo: z.nivelRiesgo,
                distanciaPresaKm: z.distanciaPresaKm,
              })),
          },
          clock,
        ),
    },
  ],
  exports: [SIMULAR_DESCARGA],
})
export class HydraulicSimulationModule {}
