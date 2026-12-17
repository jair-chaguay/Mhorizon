export type ViewClienteID = 
  | 'dashboard-view' 
  | 'biblioteca-view' 
  | 'historial-view' 
  | 'informativos-view' 
  | 'consultas-view'
  | 'ajustes-view';

export interface DocumentoCliente {
  id: string;
  nombre: string;
  carpeta: string;
  fecha: string;
  subidoPor: string;
  tipo: 'pdf' | 'excel';
}

export interface DeclaracionCliente {
  id: string;
  periodo: string;
  impuesto: string;
  estado: 'Pagada' | 'Borrador' | 'Pendiente';
  fechaPresentacion: string;
  gestionadoPor: string;
}
// Un solo Portal Cliente para clientes (rol 2) y miembros de la membresía de consultoría (rol 4).
// Los miembros ven Mis consultas, Informativos y Configuración; los clientes, además, Panel y Biblioteca.
export const ROL_MIEMBRO = 4;
export const esMiembro = (): boolean => {
  try {
    return Number(JSON.parse(localStorage.getItem('user') || '{}').rol_id) === ROL_MIEMBRO;
  } catch {
    return false;
  }
};
export const VISTAS_MIEMBRO: ViewClienteID[] = ['consultas-view', 'informativos-view', 'ajustes-view'];
