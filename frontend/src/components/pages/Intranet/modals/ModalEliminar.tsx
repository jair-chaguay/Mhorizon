import React from 'react';
import { Trash2 } from 'lucide-react';
import { Dialogo } from '../Dialogo';
import { BOTON_PELIGRO, BOTON_SECUNDARIO } from '../estilos';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  itemTitle: string;
}

// Confirmación antes de borrar (carpetas, archivos, usuarios…)
const ModalEliminar: React.FC<Props> = ({ isOpen, onClose, onConfirm, itemTitle }) => {
  if (!isOpen) return null;

  return (
    <Dialogo
      id="modal-eliminar"
      titulo={`¿Eliminar ${itemTitle}?`}
      onClose={onClose}
      ancho="md"
      pie={
        <>
          <button type="button" onClick={onClose} className={BOTON_SECUNDARIO}>Cancelar</button>
          <button type="button" onClick={onConfirm} autoFocus className={BOTON_PELIGRO}>
            <Trash2 size={15} /> Eliminar
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-600">Se borra de forma permanente y no se puede deshacer.</p>
    </Dialogo>
  );
};

export default ModalEliminar;
