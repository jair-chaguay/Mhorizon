import type { Precio } from '../../Membresia/plazo';
import { usePendientes } from './pendientes';

// Compra directa de la membresía desde la web. No existe ningún usuario hasta que alguien del equipo acepta la solicitud.
export interface SolicitudMembresia {
  id: number;
  ruc: string;
  empresa: string;
  ciudad: string;
  nombre: string;
  perfil: string;
  correo: string;
  telefono: string;
  meses: number;
  precio: Precio;
  creada: string;
}

export const useSolicitudesMembresia = () => usePendientes<SolicitudMembresia>('/membresias/solicitudes');
