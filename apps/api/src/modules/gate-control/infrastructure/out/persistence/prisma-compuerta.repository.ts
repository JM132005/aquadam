import { DomainError } from '../../../../../shared-kernel/domain/domain-error';
import type { PrismaService } from '../../../../../platform/persistence/prisma.service';
import { Compuerta } from '../../../domain/model/compuerta';
import { AperturaPct } from '../../../domain/model/apertura-pct';
import { ESTADOS_ACTIVOS } from '../../../domain/model/maniobra-estado';
import type { CompuertaRepository, CompuertaVista } from '../../../application/ports/out';

export class PrismaCompuertaRepository implements CompuertaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async porId(id: string) {
    const f = await this.prisma.db().compuerta.findUnique({ where: { id } });
    if (!f) return null;
    return Compuerta.reconstituir({
      id: f.id,
      codigo: f.codigo,
      embalseId: f.embalseId,
      apertura: AperturaPct.de(f.aperturaPct),
      estado: f.estado,
      anchoM: Number(f.anchoM),
      alturaMaxM: Number(f.alturaMaxM),
      cotaUmbralM: Number(f.cotaUmbralM),
      coefDescarga: Number(f.coefDescarga),
      version: f.version,
    });
  }

  async guardar(c: Compuerta) {
    const s = c.snapshot();
    const r = await this.prisma.db().compuerta.updateMany({
      where: { id: s.id, version: c.version },
      data: { aperturaPct: s.apertura.valor, estado: s.estado, version: { increment: 1 } },
    });
    if (r.count === 0) throw new DomainError('CONFLICTO_CONCURRENCIA', `Compuerta ${s.id} modificada por otro proceso`);
    c.versionPersistida();
  }

  async listar(embalseId?: string): Promise<CompuertaVista[]> {
    const filas = await this.prisma.db().compuerta.findMany({
      where: embalseId ? { embalseId } : undefined,
      include: {
        embalse: { select: { nombre: true } },
        maniobras: { where: { estado: { in: [...ESTADOS_ACTIVOS] } }, select: { id: true }, take: 1 },
      },
      orderBy: { codigo: 'asc' },
    });
    return filas.map((f) => ({
      id: f.id,
      codigo: f.codigo,
      embalseId: f.embalseId,
      embalseNombre: f.embalse.nombre,
      tipo: f.tipo,
      aperturaPct: f.aperturaPct,
      estado: f.estado,
      anchoM: Number(f.anchoM),
      alturaMaxM: Number(f.alturaMaxM),
      cotaUmbralM: Number(f.cotaUmbralM),
      coefDescarga: Number(f.coefDescarga),
      maniobraActivaId: f.maniobras[0]?.id ?? null,
      version: f.version,
    }));
  }
}
