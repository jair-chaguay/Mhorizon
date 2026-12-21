import React, { useEffect, useRef, useState } from 'react';
import { Building2, ChevronDown, ChevronLeft, ChevronRight, Download, FileSpreadsheet, FileText, Plus, Search } from 'lucide-react';
import { ScrollReveal } from '../../../ScrollReveal';
import api from '../../../../api/axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toggleEstadoUsuarioAPI } from '../hooks/usuarioService';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';



export interface Cliente {
  id: number;
  tipo_persona: 'Régimen General' | 'RIMPE' | 'Contribuyente Especial' | 'Persona Natural' | 'Entidad Pública';
  razon_social_nombres: string;
  identificacion: string;
  score_tributario: number;
  representantes?: Array<{
    nombre: string;
    correo?: string;
    cargo?: string;
    telefono?: string;
  }>;
  tipo_servicio?: string[];
  tipo_contribuyente?: string;
  regimen_tributario?: string;
  agente_retencion?: boolean;
  actividad_economica?: string;
  sector?: string;
  telefono_contacto?: string;
  usuarios?: Array<{
    id: number;
    nombre: string;
    apellido: string;
    correo: string;
    correo_personal?: string;
    cargo?: string;
    activo?: boolean;
    rol_id?: number;
  }>;
  correos?: Array<{
    id: number;
    correo: string;
  }>;
  gestores?: Array<{
    id: number;
    nombre: string;
    apellido: string;
  }>;
}

interface DirectorioProps {
  onOpenGestion: (cliente: Cliente) => void;
  onOpenAñadir: () => void;
  refreshSignal?: number;
}

const Directorio: React.FC<DirectorioProps> = ({ onOpenGestion, onOpenAñadir, refreshSignal }) => {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const menuDescarga = useRef<HTMLDivElement>(null);

  // El menú de descarga se cierra al hacer clic fuera o con Esc
  useEffect(() => {
    if (!showDownloadMenu) return;
    const fuera = (e: MouseEvent) => !menuDescarga.current?.contains(e.target as Node) && setShowDownloadMenu(false);
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setShowDownloadMenu(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [showDownloadMenu]);

  const [busqueda, setBusqueda] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const userSession = JSON.parse(localStorage.getItem('user') || '{}');
  const userRolId = userSession?.rol_id;

  const handleToggleEstadoUsuario = async (clienteId: number, usuario: NonNullable<Cliente['usuarios']>[0]) => {
    const estadoAnterior = usuario.activo !== false;
    const nuevoEstado = !estadoAnterior;

    setClientes(prevClientes => prevClientes.map(c => {
      if (c.id === clienteId && c.usuarios) {
        return {
          ...c,
          usuarios: c.usuarios.map(u => u.id === usuario.id ? { ...u, activo: nuevoEstado } : u)
        };
      }
      return c;
    }));

    try {
      await toggleEstadoUsuarioAPI(usuario.id, estadoAnterior);
    } catch (error) {
      console.error("Error al actualizar el estado del usuario desde el directorio:", error);
      setClientes(prevClientes => prevClientes.map(c => {
        if (c.id === clienteId && c.usuarios) {
          return {
            ...c,
            usuarios: c.usuarios.map(u => u.id === usuario.id ? { ...u, activo: estadoAnterior } : u)
          };
        }
        return c;
      }));
    }
  };


  const fetchClientes = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/cliente');
      setClientes(data.clientes);
    } catch (error) {
      console.error("Error al cargar clientes:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClientes();
  }, [refreshSignal]);

  const handleBusqueda = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBusqueda(e.target.value);
    setCurrentPage(1);
  };

  const extraerDatosReporte = (c: Cliente) => {
    const repPrincipal = c.representantes && c.representantes.length > 0 ? c.representantes[0] : null;

    const nombreContacto = repPrincipal?.nombre || 'N/A';
    const correoContacto = repPrincipal?.correo || 'N/A';
    const cargoContacto = repPrincipal?.cargo ? ` - ${repPrincipal.cargo}` : '';
    const telfContacto = repPrincipal?.telefono || c.telefono_contacto || 'N/A';

    const infoContacto = `${nombreContacto}${cargoContacto}\n${correoContacto}\nTel: ${telfContacto}`;

    const serviciosTexto = c.tipo_servicio && Array.isArray(c.tipo_servicio) && c.tipo_servicio.length > 0
      ? c.tipo_servicio.join(', ')
      : 'N/A';

    const responsables = c.gestores && c.gestores.length > 0
      ? c.gestores.map(g => `${g.nombre} ${g.apellido}`).join(', ')
      : 'Sin Asignar';

    return { infoContacto, serviciosTexto, responsables };
  };


  const exportarPDF = () => {
    const doc = new jsPDF('landscape', 'pt', 'a4');
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total registrados: ${clientes.length} clientes`, 40, 60);
    const tableData = clientes.map((c) => {
      const { infoContacto, serviciosTexto, responsables } = extraerDatosReporte(c);

      return [
        c.razon_social_nombres || 'N/A',
        c.identificacion || 'N/A',
        serviciosTexto,
        c.tipo_contribuyente || 'N/A',
        c.regimen_tributario || 'N/A',
        c.agente_retencion ? 'SI' : 'NO',
        c.actividad_economica ? c.actividad_economica.substring(0, 30) + '...' : 'N/A',
        c.sector || 'N/A',
        infoContacto,
        responsables
      ];
    });

    const tableHeaders = [
      'Razón Social',
      'RUC / Cédula',
      'Tipo Servicio',
      'Tipo Contrib.',
      'Régimen',
      'Retención',
      'Actividad Económica',
      'Sector',
      'Contacto Legal / Cliente',
      'Responsable Int.'
    ];

    autoTable(doc, {
      startY: 80,
      head: [tableHeaders],
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 3,
        overflow: 'linebreak',
        halign: 'center'
      },
      headStyles: {
        fillColor: [23, 30, 39],
        textColor: 255,
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { cellWidth: 80 },
        1: { cellWidth: 65 },
        2: { cellWidth: 70 },
        8: { cellWidth: 110 },
        9: { cellWidth: 70 }
      }
    });

    doc.save('Base_Datos_Clientes_Mhorizon.pdf');
  }

  const exportarExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Clientes');

    worksheet.columns = [
      { header: 'Razón Social', key: 'razonSocial', width: 35 },
      { header: 'RUC / Cédula', key: 'ruc', width: 15 },
      { header: 'Tipos de Servicio', key: 'tipoServicio', width: 25 },
      { header: 'Tipo Contrib.', key: 'tipoContrib', width: 20 },
      { header: 'Régimen', key: 'regimen', width: 20 },
      { header: 'Retención', key: 'retencion', width: 10 },
      { header: 'Actividad Económica', key: 'actividad', width: 40 },
      { header: 'Sector', key: 'sector', width: 20 },
      { header: 'Contacto Legal / Cliente', key: 'contacto', width: 45 },
      { header: 'Responsable Int.', key: 'responsable', width: 30 }
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.height = 25;

    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF171E27' }
      };
      cell.font = {
        color: { argb: 'FFFFFFFF' },
        bold: true,
        size: 11
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center'
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });

    clientes.forEach((c) => {
      const { infoContacto, serviciosTexto, responsables } = extraerDatosReporte(c);

      const row = worksheet.addRow({
        razonSocial: c.razon_social_nombres || 'N/A',
        ruc: c.identificacion || 'N/A',
        tipoServicio: serviciosTexto, // <--- Arreglo convertido a texto
        tipoContrib: c.tipo_contribuyente || 'N/A',
        regimen: c.regimen_tributario || 'N/A',
        retencion: c.agente_retencion ? 'SI' : 'NO',
        actividad: c.actividad_economica || 'N/A',
        sector: c.sector || 'N/A',
        contacto: infoContacto, // <--- Nuevo contacto extraído correctamente
        responsable: responsables
      });

      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.alignment = {
          vertical: 'middle',
          horizontal: 'left',
          wrapText: true
        };
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, 'Base_Datos_Clientes_Mhorizon.xlsx');
  };

  const clientesFiltrados = clientes.filter(c =>
    c.razon_social_nombres.toLowerCase().includes(busqueda.toLowerCase()) ||
    c.identificacion.includes(busqueda)
  );

  const totalPages = Math.ceil(clientesFiltrados.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;

  const clientesActuales = clientesFiltrados.slice(startIndex, startIndex + itemsPerPage);

  const goToNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };


  const goToPreviousPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const conAcceso = clientes.filter((c) => c.usuarios && c.usuarios.length > 0 && c.usuarios[0].activo !== false).length;
  const sinGestor = clientes.filter((c) => !c.gestores || c.gestores.length === 0).length;
  const conScore = clientes.filter((c) => typeof c.score_tributario === 'number');
  const scorePromedio = conScore.length ? Math.round(conScore.reduce((s, c) => s + Number(c.score_tributario), 0) / conScore.length) : null;

  const RESUMEN = [
    { valor: clientes.length, texto: clientes.length === 1 ? 'Cliente registrado' : 'Clientes registrados' },
    { valor: conAcceso, texto: 'Con acceso activo al portal' },
    { valor: sinGestor, texto: 'Sin gestor asignado', alerta: sinGestor > 0 },
    { valor: scorePromedio ?? '—', texto: 'Score tributario promedio' },
  ];

  if (loading) {
    return (
      <div className="mx-auto max-w-350 space-y-5" aria-busy="true" aria-label="Cargando el directorio">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200/70" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-white" />)}
        </div>
        <div className="space-y-px overflow-hidden rounded-xl border border-slate-200 bg-white">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-16 animate-pulse bg-slate-50/80" />)}
        </div>
      </div>
    );
  }

  return (
    <ScrollReveal>
      <div className="max-w-350 mx-auto space-y-5 reveal-element delay-300">
        {/* Encabezado */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">Directorio de clientes</h1>
            <p className="mt-1 text-sm text-slate-500">Empresas con servicios contratados, su acceso al Portal Cliente y quién las gestiona.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
            {userRolId === 3 && (
              <div className="relative" ref={menuDescarga}>
                <button
                  type="button"
                  onClick={() => setShowDownloadMenu(!showDownloadMenu)}
                  aria-expanded={showDownloadMenu}
                  aria-haspopup="menu"
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 transition hover:border-slate-300 hover:text-slate-900 sm:w-auto"
                >
                  <Download size={16} />
                  Descargar
                  <ChevronDown size={15} className={`transition-transform duration-200 ${showDownloadMenu ? 'rotate-180' : ''}`} />
                </button>
                {showDownloadMenu && (
                  <div role="menu" className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { exportarPDF(); setShowDownloadMenu(false); }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] text-slate-700 transition hover:bg-slate-50"
                    >
                      <FileText size={17} className="text-rose-500" />
                      <span>
                        <span className="block font-semibold">PDF</span>
                        <span className="block text-xs text-slate-500">Para imprimir o compartir</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { exportarExcel(); setShowDownloadMenu(false); }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] text-slate-700 transition hover:bg-slate-50"
                    >
                      <FileSpreadsheet size={17} className="text-emerald-600" />
                      <span>
                        <span className="block font-semibold">Excel</span>
                        <span className="block text-xs text-slate-500">Con todos los datos del cliente</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={onOpenAñadir}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-brand-700 sm:w-auto"
            >
              <Plus size={16} />
              Añadir cliente
            </button>
          </div>
        </div>

        {/* Resumen */}
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {RESUMEN.map((r) => (
            <div key={r.texto} className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
              <dt className="text-xs font-medium text-slate-500">{r.texto}</dt>
              <dd className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${r.alerta ? 'text-amber-700' : 'text-slate-900'}`}>{r.valor}</dd>
            </div>
          ))}
        </dl>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-md">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={busqueda}
                onChange={handleBusqueda}
                placeholder="Buscar por razón social o RUC"
                aria-label="Buscar clientes"
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            {busqueda.trim() && (
              <p className="text-xs text-slate-500" aria-live="polite">
                {clientesFiltrados.length} {clientesFiltrados.length === 1 ? 'resultado' : 'resultados'}
              </p>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-225 border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-400">
                  <th className="whitespace-nowrap px-5 py-3 font-medium">Empresa</th>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">Servicios</th>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">Score tributario</th>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">Gestionado por</th>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">Acceso al portal</th>
                  <th className="px-5 py-3"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {clientesActuales.map((cliente) => {
                  const usuario = cliente.usuarios && cliente.usuarios.length > 0 ? cliente.usuarios[0] : null;
                  const activo = usuario ? usuario.activo !== false : false;
                  const servicios = Array.isArray(cliente.tipo_servicio) ? cliente.tipo_servicio : [];
                  const score = Number(cliente.score_tributario ?? 0);
                  return (
                    <tr key={cliente.id} className="group align-middle transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <button type="button" onClick={() => onOpenGestion(cliente)} className="block min-w-52 cursor-pointer text-left">
                          <span className="block text-[15px] font-semibold leading-snug text-slate-900 group-hover:text-brand-700">{cliente.razon_social_nombres}</span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            <span className="tabular-nums">{cliente.identificacion}</span>
                            {cliente.tipo_persona && <> · {cliente.tipo_persona}</>}
                          </span>
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        {servicios.length > 0 ? (
                          <div className="flex max-w-64 flex-wrap gap-1">
                            {servicios.slice(0, 2).map((s) => (
                              <span key={s} className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{s}</span>
                            ))}
                            {servicios.length > 2 && (
                              <span className="rounded-md px-1.5 py-0.5 text-xs text-slate-500" title={servicios.slice(2).join(', ')}>+{servicios.length - 2}</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Sin servicios</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 text-right font-semibold tabular-nums text-slate-900">{score}</span>
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                            <div
                              className={`h-full rounded-full ${score >= 80 ? 'bg-emerald-500' : score >= 60 ? 'bg-brand-600' : 'bg-rose-500'}`}
                              style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {cliente.gestores && cliente.gestores.length > 0 ? (
                          <p className="max-w-48 text-[13px] leading-snug text-slate-700">
                            {cliente.gestores.map((g) => `${g.nombre} ${g.apellido}`).join(', ')}
                          </p>
                        ) : (
                          <span className="text-xs font-medium text-amber-700">Sin gestor</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {usuario ? (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={activo}
                            onClick={() => handleToggleEstadoUsuario(cliente.id, usuario)}
                            title={activo ? 'Desactivar el acceso al Portal Cliente' : 'Activar el acceso al Portal Cliente'}
                            className="group/sw inline-flex cursor-pointer items-center gap-2.5 rounded-lg py-1 pr-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                          >
                            <span className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${activo ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                              <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${activo ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
                            </span>
                            <span className="min-w-0">
                              <span className={`block text-[13px] font-medium ${activo ? 'text-emerald-700' : 'text-slate-500'}`}>{activo ? 'Activo' : 'Inactivo'}</span>
                              <span className="block max-w-44 truncate text-xs text-slate-400">{usuario.correo}</span>
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Sin usuario</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenGestion(cliente)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700"
                        >
                          Gestionar <ChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {clientesFiltrados.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-4 py-16 text-center">
              <Building2 size={30} className="text-slate-300" />
              <p className="text-sm font-medium text-slate-700">{busqueda.trim() ? 'Ningún cliente coincide con la búsqueda' : 'Todavía no hay clientes en el directorio'}</p>
              <p className="text-xs text-slate-500">{busqueda.trim() ? 'Revise el nombre o el RUC.' : 'Añada el primero para darle acceso al Portal Cliente.'}</p>
              {!busqueda.trim() && (
                <button type="button" onClick={onOpenAñadir} className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-brand-700">
                  <Plus size={15} /> Añadir cliente
                </button>
              )}
            </div>
          )}

          {clientesFiltrados.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
              <span className="text-xs text-slate-500">
                {startIndex + 1}–{Math.min(startIndex + itemsPerPage, clientesFiltrados.length)} de {clientesFiltrados.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={goToPreviousPage} disabled={currentPage === 1} aria-label="Página anterior" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
                  <ChevronLeft size={16} />
                </button>
                <span className="px-2 text-xs font-medium text-slate-600">
                  Página {currentPage} de {totalPages || 1}
                </span>
                <button type="button" onClick={goToNextPage} disabled={currentPage >= totalPages} aria-label="Página siguiente" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </ScrollReveal>
  );
};

export default Directorio;