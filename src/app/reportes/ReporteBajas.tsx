'use client';

import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import {
  ETIQUETA_TIPO_BAJA,
  obtenerReporteBajas,
  type ReporteBajas as DatosBajas,
  type TipoBaja,
} from '@/lib/admin';
import {
  type Producto,
  type Sucursal,
  listarProductos,
  listarSucursales,
} from '@/lib/catalogo';
import { generarReporteBajasPdf } from '@/lib/generadorPdf';
import { IconDownload, IconInventory, IconRefresh, IconTransfer } from '@/components/Icons';
import styles from './reportes.module.css';

function hoyLocal(): string {
  return new Date().toLocaleDateString('en-CA');
}

function mensajeError(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Ocurrió un error. Intenta de nuevo.';
}

function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function ReporteBajas() {
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [sucursalId, setSucursalId] = useState('');
  const [productoId, setProductoId] = useState('');
  const [tipo, setTipo] = useState<TipoBaja | ''>('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState(hoyLocal());
  const [reporte, setReporte] = useState<DatosBajas | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const [suc, prods] = await Promise.all([listarSucursales(), listarProductos()]);
        if (!activo) return;
        setSucursales(suc);
        setProductos(prods);
      } catch (e) {
        if (!activo) return;
        setError(mensajeError(e));
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  async function consultar() {
    setCargando(true);
    setError(null);
    try {
      const datos = await obtenerReporteBajas({
        sucursal_id: sucursalId || undefined,
        producto_id: productoId || undefined,
        tipo: tipo || undefined,
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
      });
      setReporte(datos);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }

  function descargarPdf() {
    if (!reporte) return;
    const sucursal = sucursales.find((s) => s.id === sucursalId);
    const producto = productos.find((p) => p.id === productoId);
    generarReporteBajasPdf({
      reporte,
      sucursalNombre: sucursal?.nombre,
      productoNombre: producto
        ? `${producto.marcas?.nombre ?? ''} ${producto.modelo}`.trim()
        : undefined,
      tipoNombre: tipo ? ETIQUETA_TIPO_BAJA[tipo] : undefined,
      fechaDesde,
      fechaHasta,
    });
  }

  const porTipo = reporte?.totales.por_tipo;

  return (
    <>
      <section className={styles.filterCard}>
        <div className={styles.filterHeader}>
          <h2 className={styles.filterTitle}>Acuse de bajas</h2>
        </div>
        <p className={styles.acuseNota}>
          Todo lo que sale del inventario de una tienda sin ser venta: piezas retiradas o
          vaciadas desde Inventario, conteos con carga masiva que dejaron menos piezas, y
          traspasos a otra sucursal. Los traspasos y los conteos tienen historial completo;
          los retiros y vaciados se guardan a partir de esta actualización, porque antes el
          sistema no los registraba.
        </p>
        <div className={styles.filtersGrid}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Sucursal</span>
            <select className={styles.select} value={sucursalId} onChange={(e) => setSucursalId(e.target.value)}>
              <option value="">Todas las tiendas</option>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Producto / Modelo</span>
            <select className={styles.select} value={productoId} onChange={(e) => setProductoId(e.target.value)}>
              <option value="">Todos los productos</option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.marcas?.nombre ? `${p.marcas.nombre} ${p.modelo}` : p.modelo}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Tipo de baja</span>
            <select
              className={styles.select}
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoBaja | '')}
            >
              <option value="">Todos</option>
              {(Object.keys(ETIQUETA_TIPO_BAJA) as TipoBaja[]).map((t) => (
                <option key={t} value={t}>{ETIQUETA_TIPO_BAJA[t]}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Desde</span>
            <input type="date" className={styles.input} value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Hasta</span>
            <input type="date" className={styles.input} value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} />
          </label>
        </div>
        <div className={styles.filterActionsBar}>
          <button
            type="button"
            className={styles.btnSecondary}
            disabled={cargando}
            onClick={() => {
              setSucursalId('');
              setProductoId('');
              setTipo('');
              setFechaDesde('');
              setFechaHasta(hoyLocal());
              setReporte(null);
              setError(null);
            }}
          >
            <IconRefresh style={{ width: '13px', height: '13px' }} />
            <span>Limpiar</span>
          </button>
          {reporte && reporte.lineas.length > 0 && (
            <button type="button" className={styles.btnSecondary} onClick={descargarPdf}>
              <IconDownload style={{ width: '14px', height: '14px' }} />
              <span>Descargar acuse PDF</span>
            </button>
          )}
          <button type="button" className={styles.btnPrimary} disabled={cargando} onClick={() => void consultar()}>
            {cargando ? 'Consultando…' : 'Consultar bajas'}
          </button>
        </div>
      </section>

      {error && <div className={styles.errorBanner} role="alert">{error}</div>}

      {reporte && porTipo && (
        <>
          <section className={styles.statsGrid}>
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span className={styles.statLabel}>Unidades</span>
                <div className={styles.statIconBadge} style={{ background: 'rgba(186, 26, 26, 0.1)', color: 'var(--error)' }}>
                  <IconInventory style={{ width: '18px', height: '18px' }} />
                </div>
              </div>
              <div className={`${styles.statValue} mono`}>{reporte.totales.unidades}</div>
              <div className={styles.statSub}>Piezas dadas de baja en {reporte.totales.lineas} movimientos</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span className={styles.statLabel}>Retiros y vaciados</span>
                <div className={styles.statIconBadge} style={{ background: 'rgba(217, 119, 6, 0.12)', color: '#d97706' }}>
                  <IconInventory style={{ width: '18px', height: '18px' }} />
                </div>
              </div>
              <div className={`${styles.statValue} mono`}>{porTipo.retiro + porTipo.vaciado}</div>
              <div className={styles.statSub}>Desde Inventario en el panel</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span className={styles.statLabel}>Conteos</span>
                <div className={styles.statIconBadge} style={{ background: 'rgba(2, 132, 199, 0.12)', color: '#0284c7' }}>
                  <IconInventory style={{ width: '18px', height: '18px' }} />
                </div>
              </div>
              <div className={`${styles.statValue} mono`}>{porTipo.conteo}</div>
              <div className={styles.statSub}>Cargas masivas que dejaron menos piezas</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span className={styles.statLabel}>Traspasos</span>
                <div className={styles.statIconBadge} style={{ background: 'rgba(13, 148, 136, 0.12)', color: '#0d9488' }}>
                  <IconTransfer style={{ width: '18px', height: '18px' }} />
                </div>
              </div>
              <div className={`${styles.statValue} mono`}>{porTipo.traspaso}</div>
              <div className={styles.statSub}>Enviadas a otra sucursal</div>
            </div>
          </section>

          <section className={styles.bentoCard}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>Detalle para comparar</span>
            </div>
            <div className={styles.tableScroll}>
              {reporte.lineas.length === 0 ? (
                <div className={styles.emptyText}>No hay bajas con esos filtros.</div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Folio</th>
                      <th>Fecha</th>
                      <th>Sucursal</th>
                      <th>Hizo</th>
                      <th>Tipo</th>
                      <th>Marca</th>
                      <th>Modelo</th>
                      <th>Código</th>
                      <th style={{ textAlign: 'right' }}>Cant.</th>
                      <th style={{ textAlign: 'right' }}>Antes</th>
                      <th style={{ textAlign: 'right' }}>Después</th>
                      <th>Motivo / destino</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.lineas.map((linea, i) => (
                      <tr key={`${linea.folio ?? linea.tipo}-${linea.created_at}-${i}`}>
                        <td className="mono">{linea.folio ?? '—'}</td>
                        <td>{fechaCorta(linea.created_at)}</td>
                        <td>{linea.sucursal ?? '—'}</td>
                        <td>{linea.usuario ?? '—'}</td>
                        <td>{ETIQUETA_TIPO_BAJA[linea.tipo]}</td>
                        <td>{linea.marca ?? '—'}</td>
                        <td style={{ fontWeight: 700 }}>{linea.modelo ?? '—'}</td>
                        <td className="mono">{linea.codigo_barras ?? '—'}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>{linea.cantidad}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>
                          {linea.existencia_anterior ?? '—'}
                        </td>
                        <td className="mono" style={{ textAlign: 'right' }}>
                          {linea.existencia_nueva ?? '—'}
                        </td>
                        <td>
                          {[linea.destino ? `A ${linea.destino}` : '', linea.motivo ?? '']
                            .filter(Boolean)
                            .join(' · ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}

      {!reporte && !cargando && !error && (
        <div className={styles.emptyText}>
          Elige el periodo y pulsa «Consultar bajas» para armar el acuse.
        </div>
      )}
    </>
  );
}
