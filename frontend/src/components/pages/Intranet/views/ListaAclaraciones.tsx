import { Inbox } from 'lucide-react';
import { ESTADO_ACLARACION, fechaHora, hace, type AclaracionPendiente, type RefAclaracion } from '../aclaraciones';
import { BOTON_SECUNDARIO, TABLA_CABECERA, TH } from '../estilos';
import { EstadoVacio } from '../PiezasVista';

// Aclaraciones por responder, de la más antigua a la más reciente
export const ListaAclaraciones = ({ pendientes, error, onAbrir, onReintentar }: { pendientes: AclaracionPendiente[] | null; error: boolean; onAbrir: (a: RefAclaracion) => void; onReintentar: () => void }) => {
  if (!pendientes) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white">
        {error ? (
          <EstadoVacio titulo="No se pudieron cargar las aclaraciones." accion={<button type="button" onClick={onReintentar} className={BOTON_SECUNDARIO}>Reintentar</button>} />
        ) : (
          <p className="px-4 py-14 text-center text-sm text-slate-500" role="status">Cargando las aclaraciones…</p>
        )}
      </div>
    );
  }
  if (pendientes.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white">
        <EstadoVacio icono={<Inbox size={32} />} titulo="No hay aclaraciones por responder" texto="Cuando un cliente pida una, aparecerá aquí y llegará un aviso." />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="block w-full text-left md:table">
        <thead className={`${TABLA_CABECERA} hidden md:table-header-group`}>
          <tr>
            <th scope="col" className={`${TH} w-[26%]`}>Cliente</th>
            <th scope="col" className={TH}>Pregunta</th>
            <th scope="col" className={TH}>Recibida</th>
            <th scope="col" className={TH}>Estado</th>
            <th scope="col" className="px-5 py-3"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody className="block divide-y divide-slate-100 text-sm md:table-row-group">
          {pendientes.map((a) => (
            <tr key={a.id} className="block space-y-3 p-5 transition-colors hover:bg-slate-50/70 md:table-row md:space-y-0 md:p-0">
              <td className="block md:table-cell md:px-5 md:py-5 md:align-middle">
                <p className="font-semibold text-slate-900">{a.cliente}</p>
                <p className="mt-0.5 text-[13px] text-slate-500">{a.empresa}</p>
              </td>
              <td className="block md:table-cell md:px-5 md:py-5 md:align-middle">
                <p className="line-clamp-3 max-w-xl leading-relaxed text-slate-700 md:line-clamp-2">{a.pregunta}</p>
              </td>
              <td className="inline-block whitespace-nowrap pr-4 text-[13px] text-slate-500 md:table-cell md:px-5 md:py-5 md:align-middle" title={fechaHora(a.creada)}>{hace(a.creada)}</td>
              <td className={`inline-block whitespace-nowrap text-[13px] font-semibold md:table-cell md:px-5 md:py-5 md:align-middle ${ESTADO_ACLARACION[a.estado].clase}`}>{ESTADO_ACLARACION[a.estado].texto}</td>
              <td className="block md:table-cell md:px-5 md:py-5 md:text-right md:align-middle">
                <button type="button" onClick={() => onAbrir(a)} aria-label={`Revisar la aclaración de ${a.cliente}`} className={`${BOTON_SECUNDARIO} w-full md:w-auto`}>
                  Revisar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
