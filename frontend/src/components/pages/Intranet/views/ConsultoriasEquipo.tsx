import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Loader2, RefreshCw, Search } from 'lucide-react';
import { ScrollReveal } from '../../../ScrollReveal';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { Aviso } from '../Dialogo';
import { CabeceraVista, EstadoVacio } from '../PiezasVista';
import { BOTON_SECUNDARIO, CAMPO, TABLA_CABECERA, TH } from '../estilos';

// Solo administradores (rol 3): todas las consultas que los colaboradores hicieron desde "Mis Consultorías",
// para saber quién consulta, qué consulta y quién la resolvió. Solo lectura.

interface ConsultaEquipo {
  id: number;
  numero: string;
  colaborador: { id: number; nombre: string; cargo: string | null; correo: string | null };
  tipo: string | null;
  asunto: string | null;
  consulta: string;
  estado: 'en_revision' | 'respondida';
  creada: string | null;
  respondida: string | null;
  resuelta_por: string | null;
  tiene_informe: boolean;
}

type Filtro = 'todas' | 'en_revision' | 'respondida';

const fechaCorta = (f: string | null) => (f ? new Date(f).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fechaHora = (f: string | null) => (f ? new Date(f).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const ConsultoriasEquipo: React.FC = () => {
  const [consultas, setConsultas] = useState<ConsultaEquipo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [colaborador, setColaborador] = useState('todos');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [abierta, setAbierta] = useState<number | null>(null);
  const [bajando, setBajando] = useState<number | null>(null);

  const cargar = async () => {
    setCargando(true);
    setError(null);
    try {
      const { data } = await api.get('/consultorias-equipo');
      setConsultas(data.consultas ?? []);
    } catch {
      setError('No se pudieron cargar las consultorías del equipo. Intente de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  // Colaboradores con su número de consultas, de más a menos
  const colaboradores = useMemo(() => {
    const m = new Map<number, { nombre: string; total: number }>();
    consultas.forEach((c) => {
      const x = m.get(c.colaborador.id) ?? { nombre: c.colaborador.nombre, total: 0 };
      x.total += 1;
      m.set(c.colaborador.id, x);
    });
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total || a[1].nombre.localeCompare(b[1].nombre));
  }, [consultas]);

  const opciones = [
    { valor: 'todos', texto: `Todos los colaboradores (${consultas.length})` },
    ...colaboradores.map(([id, c]) => ({ valor: String(id), texto: `${c.nombre} (${c.total})` })),
  ];

  const delColaborador = colaborador === 'todos' ? consultas : consultas.filter((c) => String(c.colaborador.id) === colaborador);
  const cuenta = (f: Filtro) => (f === 'todas' ? delColaborador.length : delColaborador.filter((c) => c.estado === f).length);
  const texto = busqueda.trim().toLowerCase();
  const lista = delColaborador
    .filter((c) => filtro === 'todas' || c.estado === filtro)
    .filter((c) => !texto || `${c.numero} ${c.colaborador.nombre} ${c.consulta} ${c.resuelta_por ?? ''}`.toLowerCase().includes(texto));

  const descargar = async (c: ConsultaEquipo) => {
    setBajando(c.id);
    try {
      const { data } = await api.get(`/consultorias-equipo/${c.id}/documento`, { responseType: 'blob' });
      const url = URL.createObjectURL(data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Informe_Consulta_${c.numero}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(`No se pudo descargar el informe de la ${c.numero}.`);
    } finally {
      setBajando(null);
    }
  };

  const FILTROS: [Filtro, string][] = [['todas', 'Todas'], ['en_revision', 'En revisión'], ['respondida', 'Respondidas']];

  return (
    <ScrollReveal>
      <div className="max-w-350 mx-auto space-y-5 reveal-element">
        <CabeceraVista
          titulo="Consultorías del equipo"
          descripcion="Lo que cada colaborador consultó desde Mis Consultorías y quién lo resolvió. Solo la ven los administradores del sistema."
          acciones={
            <button type="button" onClick={cargar} disabled={cargando} className={BOTON_SECUNDARIO}>
              <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
            </button>
          }
        />

        {error && <Aviso>{error}</Aviso>}

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div role="group" aria-label="Estado" className="flex shrink-0 gap-1 rounded-lg border border-slate-200 bg-white p-1">
            {FILTROS.map(([f, t]) => (
              <button
                key={f}
                type="button"
                aria-pressed={filtro === f}
                onClick={() => setFiltro(f)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium transition ${filtro === f ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {t} <span className="tabular-nums text-slate-400">{cuenta(f)}</span>
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Buscar consulta"
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              placeholder="Buscar por número, colaborador o texto"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="lg:w-72">
            <ListaDesplegable opciones={opciones} value={colaborador} onChange={setColaborador} className={CAMPO} />
          </div>
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {cargando ? (
            <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />)}</div>
          ) : lista.length === 0 ? (
            <EstadoVacio
              icono={<FileText size={30} />}
              titulo={consultas.length === 0 ? 'Los colaboradores todavía no han hecho consultas' : 'Ninguna consulta coincide con los filtros'}
              texto={consultas.length === 0 ? 'Cuando alguien del equipo envíe una consulta desde Mis Consultorías, aparecerá aquí.' : 'Cambie el estado, el colaborador o lo escrito en la búsqueda.'}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left">
                <thead className={TABLA_CABECERA}>
                  <tr>
                    <th scope="col" className={TH}>N.º</th>
                    <th scope="col" className={TH}>Colaborador</th>
                    <th scope="col" className={TH}>Consulta</th>
                    <th scope="col" className={TH}>Enviada</th>
                    <th scope="col" className={TH}>Estado</th>
                    <th scope="col" className={TH}>Resuelta por</th>
                    <th scope="col" className="px-5 py-3"><span className="sr-only">Informe</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {lista.map((c) => {
                    const ver = abierta === c.id;
                    return (
                      <tr key={c.id} className="align-top transition-colors hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-4 font-semibold tabular-nums text-slate-900">{c.numero}</td>
                        <td className="px-5 py-4">
                          <span className="block whitespace-nowrap font-medium text-slate-900">{c.colaborador.nombre}</span>
                          {c.colaborador.cargo && <span className="block whitespace-nowrap text-xs text-slate-500">{c.colaborador.cargo}</span>}
                        </td>
                        <td className="px-5 py-4">
                          <p className={`max-w-xl whitespace-pre-line text-slate-800 ${ver ? '' : 'line-clamp-2'}`}>{c.consulta}</p>
                          {c.consulta.length > 90 && (
                            <button type="button" onClick={() => setAbierta(ver ? null : c.id)} aria-expanded={ver} className="mt-1 cursor-pointer text-xs font-semibold text-brand-700 hover:text-brand-600">
                              {ver ? 'Ver menos' : 'Ver la consulta completa'}
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4" title={fechaHora(c.creada)}>
                          <span className="text-[13px] tabular-nums text-slate-700">{fechaCorta(c.creada)}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          {c.estado === 'respondida'
                            ? <span className="text-[13px] font-semibold text-emerald-700" title={`Respondida el ${fechaHora(c.respondida)}`}>Respondida</span>
                            : <span className="text-[13px] font-semibold text-brand-700">En revisión</span>}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-slate-700">{c.resuelta_por ?? <span className="text-slate-400">Pendiente</span>}</td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          {c.tiene_informe && (
                            <button type="button" onClick={() => descargar(c)} disabled={bajando === c.id} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700 disabled:opacity-60">
                              {bajando === c.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Informe
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </ScrollReveal>
  );
};

export default ConsultoriasEquipo;
