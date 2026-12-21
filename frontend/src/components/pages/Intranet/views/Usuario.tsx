import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { ScrollReveal } from '../../../ScrollReveal';
import api from '../../../../api/axios';
import { toggleEstadoUsuarioAPI } from '../hooks/usuarioService';
import { BotonIcono, CabeceraVista, EstadoVacio } from '../PiezasVista';
import { BOTON_PRIMARIO, TABLA_CABECERA, TH } from '../estilos';

interface UsuarioProps {
    refreshSignal?: number;
    onOpenCrear: () => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onOpenEditar: (usuario: any) => void;
    onOpenEliminar: (endpoint: string, title: string) => void;
}


interface UsuarioData {
    id: number;
    nombre: string;
    apellido: string;
    correo: string;
    correo_personal?: string;
    cargo: string | null;
    activo: boolean;
    rol_id: number;
    cliente?: {
        razon_social_nombres: string;
    };
}

// Grupos del gestor, en el orden en que se muestran
const GRUPOS = [
    { rol: 3, titulo: 'Administradores del sistema', descripcion: 'Acceso completo a la intranet, incluido este gestor y el borrado de consultas.' },
    { rol: 1, titulo: 'Colaboradores', descripcion: 'Equipo de MHORIZON que atiende clientes, biblioteca y consultorías.' },
    { rol: 2, titulo: 'Clientes', descripcion: 'Usuarios del Portal Cliente de cada empresa.' },
] as const;

const nombreDe = (u: UsuarioData) => (u.rol_id === 2 && u.cliente ? u.cliente.razon_social_nombres : `${u.nombre} ${u.apellido}`.trim());

export const Usuario: React.FC<UsuarioProps> = ({ refreshSignal, onOpenCrear, onOpenEditar, onOpenEliminar }) => {
    const [usuarios, setUsuarios] = useState<UsuarioData[]>([]);
    const [loading, setLoading] = useState(true);
    const [busqueda, setBusqueda] = useState('');

    const fetchUsuarios = async () => {
        try {
            setLoading(true);
            const { data } = await api.get('/usuario');
            const filtrados = data.usuarios.filter((u: UsuarioData) => [1, 2, 3].includes(u.rol_id));
            setUsuarios(filtrados);
        } catch (error) {
            console.error("Error al cargar usuarios:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsuarios();
    }, [refreshSignal]);

    const handleToggleEstado = async (usuario: UsuarioData) => {
        const estadoAnterior = usuario.activo;
        const nuevoEstado = !estadoAnterior;

        setUsuarios(prev => prev.map(u =>
            u.id === usuario.id ? { ...u, activo: nuevoEstado } : u
        ));

        try {
            await toggleEstadoUsuarioAPI(usuario.id, estadoAnterior);
        } catch (error) {
            console.error("Error al actualizar el estado:", error);
            setUsuarios(prev => prev.map(u =>
                u.id === usuario.id ? { ...u, activo: estadoAnterior } : u
            ));
        }
    };

    const texto = busqueda.trim().toLowerCase();
    const coincide = (u: UsuarioData) => !texto || `${nombreDe(u)} ${u.correo} ${u.cargo ?? ''}`.toLowerCase().includes(texto);

    const tablaGrupo = (grupo: (typeof GRUPOS)[number]) => {
        const delGrupo = usuarios.filter(u => u.rol_id === grupo.rol);
        const lista = delGrupo.filter(coincide);
        const equipo = grupo.rol !== 2;
        if (texto && lista.length === 0) return null;

        return (
            <section key={grupo.rol} aria-labelledby={`usuarios-${grupo.rol}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-slate-100 px-5 py-4">
                    <div>
                        <h2 id={`usuarios-${grupo.rol}`} className="text-base font-semibold text-slate-900">{grupo.titulo}</h2>
                        <p className="mt-0.5 text-[13px] text-slate-500">{grupo.descripcion}</p>
                    </div>
                    <p className="text-xs tabular-nums text-slate-500">{texto ? `${lista.length} de ${delGrupo.length}` : delGrupo.length} usuario{delGrupo.length === 1 ? '' : 's'}</p>
                </div>
                {lista.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-slate-500">Todavía no hay usuarios en este grupo.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[860px] table-fixed text-left">
                            {/* Mismos anchos en los tres grupos: Acceso y las acciones quedan alineados */}
                            <colgroup>
                                {equipo ? <><col className="w-[24%]" /><col className="w-[30%]" /><col className="w-[22%]" /></> : <><col className="w-[34%]" /><col className="w-[42%]" /></>}
                                <col className="w-[14%]" />
                                <col className="w-[10%]" />
                            </colgroup>
                            <thead className={TABLA_CABECERA}>
                                <tr>
                                    <th scope="col" className={TH}>{equipo ? 'Nombre' : 'Empresa'}</th>
                                    <th scope="col" className={TH}>Correo de acceso</th>
                                    {equipo && <th scope="col" className={TH}>Cargo</th>}
                                    <th scope="col" className={TH}>Acceso</th>
                                    <th scope="col" className="px-5 py-3"><span className="sr-only">Acciones</span></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {lista.map((u) => (
                                    <tr key={u.id} className="transition-colors hover:bg-slate-50/70">
                                        <td className="truncate px-5 py-3 font-medium text-slate-900" title={nombreDe(u)}>{nombreDe(u) || <span className="text-slate-400">Sin nombre</span>}</td>
                                        <td className="truncate px-5 py-3 text-slate-600" title={u.correo}>{u.correo}</td>
                                        {equipo && <td className="truncate px-5 py-3 text-slate-600">{u.cargo || <span className="text-slate-400">Sin cargo</span>}</td>}
                                        <td className="px-5 py-3">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={u.activo}
                                                aria-label={`Acceso de ${nombreDe(u)}`}
                                                onClick={() => handleToggleEstado(u)}
                                                title={u.activo ? 'Desactivar el acceso' : 'Activar el acceso'}
                                                className="inline-flex cursor-pointer items-center gap-2.5 rounded-lg py-1 pr-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                                            >
                                                <span className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${u.activo ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                                    <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${u.activo ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
                                                </span>
                                                <span className={`text-[13px] font-medium ${u.activo ? 'text-emerald-700' : 'text-slate-500'}`}>{u.activo ? 'Activo' : 'Inactivo'}</span>
                                            </button>
                                        </td>
                                        <td className="px-5 py-3">
                                            <div className="flex justify-end gap-1.5">
                                                {equipo && (
                                                    <BotonIcono titulo={`Editar a ${nombreDe(u)}`} onClick={() => onOpenEditar(u)}>
                                                        <Pencil size={14} />
                                                    </BotonIcono>
                                                )}
                                                <BotonIcono titulo={`Eliminar a ${nombreDe(u)}`} tono="peligro" onClick={() => onOpenEliminar(`/usuario/${u.id}`, nombreDe(u))}>
                                                    <Trash2 size={14} />
                                                </BotonIcono>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        );
    };

    const sinResultados = texto && usuarios.filter(coincide).length === 0;

    return (
        <ScrollReveal className="max-w-350 mx-auto space-y-5">
            <div className="reveal-element space-y-5">
                <CabeceraVista
                    titulo="Gestor de usuarios"
                    descripcion="Cree los accesos del equipo y active o desactive los del Portal Cliente."
                    acciones={
                        <button type="button" onClick={onOpenCrear} className={BOTON_PRIMARIO}>
                            <Plus size={16} /> Añadir usuario
                        </button>
                    }
                />

                <div className="relative">
                    <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="search"
                        aria-label="Buscar usuario"
                        className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                        placeholder="Buscar por nombre, empresa, correo o cargo"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                    />
                </div>
            </div>

            {loading ? (
                <div className="space-y-5">
                    {[0, 1].map((i) => <div key={i} className="h-48 animate-pulse rounded-xl bg-white" />)}
                </div>
            ) : sinResultados ? (
                <div className="rounded-xl border border-slate-200 bg-white">
                    <EstadoVacio icono={<Users size={30} />} titulo="Ningún usuario coincide con la búsqueda" texto="Revise lo escrito o busque por el correo." />
                </div>
            ) : (
                GRUPOS.map(tablaGrupo)
            )}
        </ScrollReveal>
    );
};
