import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import DOMPurify from 'dompurify';
import api from '../../../../api/axios';
import EditorRichText from './EditorRichText';

type Estado = 'pendiente' | 'procesando' | 'por_revisar' | 'enviada' | 'error';
type Filtro = 'por_revisar' | 'enviada' | 'todas';
interface Consultante {
  id: number;
  nombres: string;
  correo: string;
  telefono?: string;
  cargo?: string;
  empresa: string;
  actividad_economica?: string | null;
  ingresos?: string | null;
}

interface ConsultaResumen {
  id: number;
  tipo: string | null;
  asunto: string | null;
  estado: Estado;
  requiere_especialista: boolean;
  created_at: string;
  respondida_at: string | null;
  consultante: Consultante;
}

interface ConsultaDetalle extends ConsultaResumen {
  consulta: string;
  respuesta: string | null;
  respuesta_ia: string | null;
  resumen_ia: string | null;
  documento: string | null;
  archivos: { indice: number; nombre: string; tamano: number | null }[];
  enviada_por: { nombre: string; apellido: string } | null;
}

const ESTADOS: Record<Estado, { texto: string; clase: string }> = {
  pendiente: { texto: 'En cola de la IA', clase: 'bg-slate-100 text-slate-600' },
  procesando: { texto: 'IA trabajando', clase: 'bg-sky-100 text-sky-700' },
  por_revisar: { texto: 'Por revisar', clase: 'bg-amber-100 text-amber-700' },
  enviada: { texto: 'Enviada', clase: 'bg-emerald-100 text-emerald-700' },
  error: { texto: 'Error de la IA', clase: 'bg-rose-100 text-rose-700' },
};

const TIPOS: Record<string, string> = {
  tributaria: 'Tributaria',
  contable: 'Contable',
  tributaria_contable: 'Tributaria y contable',
  fuera_de_alcance: 'Fuera de alcance',
};

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'por_revisar', texto: 'Por revisar' },
  { id: 'enviada', texto: 'Enviadas' },
  { id: 'todas', texto: 'Todas' },
];

const coincide = (c: ConsultaResumen, f: Filtro) =>
  f === 'todas' ? true : f === 'enviada' ? c.estado === 'enviada' : c.estado !== 'enviada';

const fecha = (f?: string | null) =>
  f ? new Date(f).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const mensajeError = (e: unknown, porDefecto: string) =>
  axios.isAxiosError(e) && e.response?.data?.message ? String(e.response.data.message) : porDefecto;

// Abre un PDF en otra pestaña. La pestaña se abre antes de pedir el archivo para que el navegador no la bloquee
const abrirEnPestana = async (obtener: () => Promise<Blob>) => {
  const ventana = window.open('', '_blank');
  try {
    const url = URL.createObjectURL(await obtener());
    if (ventana) ventana.location.href = url;
    else window.location.href = url;
  } catch {
    ventana?.close();
    alert('No se pudo abrir el archivo.');
  }
};

const Insignia = ({ estado }: { estado: Estado }) => (
  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${ESTADOS[estado].clase}`}>
    {ESTADOS[estado].texto}
  </span>
);

const Tarjeta = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4">
    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{titulo}</p>
    {children}
  </div>
);

const ConsultasTributarias: React.FC = () => {
  const [lista, setLista] = useState<ConsultaResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<Filtro>('por_revisar');
  const [detalle, setDetalle] = useState<ConsultaDetalle | null>(null);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const visibles = useMemo(() => lista.filter((c) => coincide(c, filtro)), [lista, filtro]);

  const cargarLista = async () => {
    setCargando(true);
    try {
      const { data } = await api.get('/consultas-tributarias');
      setLista(data);
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo cargar la lista de consultorías.') });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarLista();
  }, []);

  const abrir = async (id: number) => {
    setAviso(null);
    try {
      const { data } = await api.get(`/consultas-tributarias/${id}`);
      setDetalle(data);
      setTexto(data.respuesta ?? data.respuesta_ia ?? '');
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo abrir la consulta.') });
    }
  };

  const volver = () => {
    setDetalle(null);
    setAviso(null);
    cargarLista();
  };

  const guardar = async () => {
    if (!detalle) return;
    setGuardando(true);
    try {
      await api.put(`/consultas-tributarias/${detalle.id}`, { respuesta: texto });
      setAviso({ tipo: 'ok', texto: 'Borrador guardado.' });
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo guardar el borrador.') });
    } finally {
      setGuardando(false);
    }
  };

  const vistaPrevia = () => {
    if (!detalle) return;
    abrirEnPestana(async () =>
      (await api.post(`/consultas-tributarias/${detalle.id}/vista-previa`, { respuesta: texto }, { responseType: 'blob' })).data
    );
  };

  const enviar = async () => {
    if (!detalle) return;
    if (!window.confirm(`Se generará el informe en PDF y se enviará a ${detalle.consultante.correo}.\n\n¿Desea continuar?`)) return;
    setEnviando(true);
    try {
      const { data } = await api.post(`/consultas-tributarias/${detalle.id}/enviar`, { respuesta: texto });
      await abrir(detalle.id);
      setAviso({ tipo: 'ok', texto: data.message || 'Respuesta enviada al cliente.' });
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo enviar la respuesta. Intente de nuevo.') });
    } finally {
      setEnviando(false);
    }
  };

  const avisoHtml = aviso && (
    <div
      className={`rounded-lg px-4 py-3 text-sm ${
        aviso.tipo === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {aviso.texto}
    </div>
  );

  // ---------------------------------------------------------------- Detalle
  if (detalle) {
    const enviada = detalle.estado === 'enviada';
    const c = detalle.consultante;

    return (
      <div className="mx-auto max-w-350 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={volver} className="cursor-pointer text-sm text-slate-500 hover:text-brand-600">
            ← Volver
          </button>
          <h2 className="text-lg font-semibold text-slate-800">Consulta CT-{detalle.id}</h2>
          <Insignia estado={detalle.estado} />
          {detalle.tipo && <span className="text-xs text-slate-500">{TIPOS[detalle.tipo] ?? detalle.tipo}</span>}
          {detalle.requiere_especialista && (
            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
              ⚠ La IA sugiere revisión de un especialista
            </span>
          )}
        </div>

        {avisoHtml}

        <div className="grid gap-5 lg:grid-cols-3">
          <aside className="space-y-4">
            <Tarjeta titulo="Cliente">
              <dl className="space-y-1.5 text-sm">
                {[
                  ['Nombre', c.nombres],
                  ['Correo', c.correo],
                  ['Teléfono', c.telefono],
                  ['Cargo', c.cargo],
                  ['Empresa', c.empresa],
                  ['Actividad', c.actividad_economica],
                  ['Ingresos', c.ingresos],
                  ['Recibida', fecha(detalle.created_at)],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="w-20 shrink-0 text-slate-400">{k}</dt>
                    <dd className="break-words text-slate-700">{v || '—'}</dd>
                  </div>
                ))}
              </dl>
            </Tarjeta>

            <Tarjeta titulo="Consulta del cliente">
              <p className="whitespace-pre-wrap text-sm text-slate-700">{detalle.consulta}</p>
            </Tarjeta>

            {detalle.archivos.length > 0 && (
              <Tarjeta titulo="Documentos del cliente">
                <div className="space-y-1.5">
                  {detalle.archivos.map((a) => (
                    <button
                      key={a.indice}
                      onClick={() =>
                        abrirEnPestana(async () =>
                          (await api.get(`/consultas-tributarias/${detalle.id}/archivo/${a.indice}`, { responseType: 'blob' })).data
                        )
                      }
                      className="block w-full cursor-pointer truncate rounded-lg bg-slate-50 px-3 py-2 text-left text-sm text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                    >
                      📄 {a.nombre}
                    </button>
                  ))}
                </div>
              </Tarjeta>
            )}

            {detalle.resumen_ia && (
              <Tarjeta titulo="Nota de la IA para el revisor">
                <p className="whitespace-pre-wrap text-sm text-slate-600">{detalle.resumen_ia}</p>
              </Tarjeta>
            )}
          </aside>

          <section className="space-y-3 lg:col-span-2">
            {enviada ? (
              <>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  Enviada a <b>{c.correo}</b> el {fecha(detalle.respondida_at)}
                  {detalle.enviada_por && ` por ${detalle.enviada_por.nombre} ${detalle.enviada_por.apellido}`}.
                </div>
                <button
                  onClick={() =>
                    abrirEnPestana(async () =>
                      (await api.get(`/consultas-tributarias/${detalle.id}/documento`, { responseType: 'blob' })).data
                    )
                  }
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 hover:border-brand-600"
                >
                  Ver PDF enviado
                </button>
                <div
                  className="prose prose-sm max-w-none rounded-xl border border-slate-200 bg-white p-5"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(detalle.respuesta ?? '') }}
                />
              </>
            ) : (
              <>
                {(detalle.estado === 'pendiente' || detalle.estado === 'procesando') && (
                  <div className="rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-700">
                    La IA todavía está preparando la respuesta. Vuelva a abrir la consulta en unos minutos.
                  </div>
                )}
                {detalle.estado === 'error' && (
                  <div className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    La IA no pudo generar la respuesta. Puede redactarla aquí y enviarla igual.
                  </div>
                )}

                <p className="text-xs text-slate-500">
                  Edite solo el contenido de la respuesta. El encabezado, los datos del cliente, la consulta, la nota y la
                  firma se agregan solos al PDF. Las imágenes no se incluyen en el informe.
                </p>

                <EditorRichText value={texto} onChange={setTexto} />

                <div className="flex flex-wrap items-center gap-2">
                  {detalle.respuesta_ia && (
                    <button
                      onClick={() => window.confirm('¿Reemplazar lo editado por el texto original de la IA?') && setTexto(detalle.respuesta_ia ?? '')}
                      className="cursor-pointer rounded-lg px-3 py-2 text-sm text-slate-500 hover:text-brand-600"
                    >
                      Restaurar texto de la IA
                    </button>
                  )}
                  <div className="ml-auto flex flex-wrap gap-2">
                    <button
                      onClick={guardar}
                      disabled={guardando || enviando}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 hover:border-brand-600 disabled:opacity-50"
                    >
                      {guardando ? 'Guardando...' : 'Guardar borrador'}
                    </button>
                    <button
                      onClick={vistaPrevia}
                      disabled={enviando}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 hover:border-brand-600 disabled:opacity-50"
                    >
                      Vista previa PDF
                    </button>
                    <button
                      onClick={enviar}
                      disabled={enviando || detalle.estado === 'procesando'}
                      className="cursor-pointer rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {enviando ? 'Enviando...' : 'Enviar al cliente'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- Lista
  return (
    <div className="mx-auto max-w-350 space-y-4">
      {avisoHtml}

      <div className="flex flex-wrap items-center gap-2">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              filtro === f.id ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {f.texto} <span className="opacity-60">({lista.filter((c) => coincide(c, f.id)).length})</span>
          </button>
        ))}
        <button onClick={cargarLista} className="ml-auto cursor-pointer text-sm text-slate-500 hover:text-brand-600">
          ↻ Actualizar
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">N.º</th>
              <th className="px-4 py-3">Recibida</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Asunto</th>
              <th className="px-4 py-3">Estado</th>
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">Cargando...</td>
              </tr>
            )}
            {!cargando && visibles.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">No hay consultorías en esta lista.</td>
              </tr>
            )}
            {!cargando &&
              visibles.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => abrir(c.id)}
                  className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-brand-50/40"
                >
                  <td className="px-4 py-3 font-medium text-slate-700">CT-{c.id}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fecha(c.created_at)}</td>
                  <td className="px-4 py-3">
                    <p className="text-slate-700">{c.consultante?.nombres}</p>
                    <p className="text-xs text-slate-400">{c.consultante?.empresa}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{c.tipo ? TIPOS[c.tipo] ?? c.tipo : '—'}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {c.requiere_especialista && <span title="La IA sugiere revisión de un especialista">⚠ </span>}
                    {c.asunto || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Insignia estado={c.estado} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ConsultasTributarias;