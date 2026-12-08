import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEditor, useEditorState, EditorContent, type Editor } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableHeader } from '@tiptap/extension-table-header';
import { TableCell } from '@tiptap/extension-table-cell';
import { Image } from '@tiptap/extension-image';
import { TextAlign } from '@tiptap/extension-text-align';
import { Highlight } from '@tiptap/extension-highlight';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import { Placeholder, CharacterCount } from '@tiptap/extensions';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  ChevronDown,
  Columns3,
  Eraser,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Redo2,
  Rows3,
  Strikethrough,
  Table as IconoTabla,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';

import api from '../../../../api/axios';
import './EditorRichText.css';

// Editor de texto de la intranet (Gestión de informativos y respuestas de Consultorías).
// Misma API que antes (value / onChange) para no tocar a quien lo usa.
interface EditorProps {
  value: string;
  onChange: (content: string) => void;
  /** Permite subir imágenes al servidor (Informativos). En Consultorías el PDF no las usa. */
  imagenes?: boolean;
  placeholder?: string;
  /** Alto mínimo del área de escritura, en px */
  alto?: number;
  /** Alto de otra barra fija que haya arriba del área que hace scroll: la barra del editor se queda justo debajo */
  barraArriba?: number;
}

const URL_API = 'https://api.mhorizon.com.ec';
const MAX_IMAGEN_MB = 5;

const COLORES = [
  { nombre: 'Automático', valor: null },
  { nombre: 'Azul MHORIZON', valor: '#151E28' },
  { nombre: 'Naranja MHORIZON', valor: '#D4681C' },
  { nombre: 'Gris', valor: '#64748B' },
  { nombre: 'Azul', valor: '#1D4ED8' },
  { nombre: 'Verde', valor: '#047857' },
  { nombre: 'Rojo', valor: '#B91C1C' },
];

const RESALTADOS = [
  { nombre: 'Sin resaltado', valor: null },
  { nombre: 'Amarillo', valor: '#FEF08A' },
  { nombre: 'Naranja', valor: '#FED7AA' },
  { nombre: 'Verde', valor: '#BBF7D0' },
  { nombre: 'Azul', valor: '#BFDBFE' },
  { nombre: 'Rosa', valor: '#FBCFE8' },
];

const BLOQUES = [
  { id: 'p', texto: 'Párrafo', clase: 'text-sm' },
  { id: 2, texto: 'Título', clase: 'text-lg font-bold' },
  { id: 3, texto: 'Subtítulo', clase: 'text-base font-bold' },
  { id: 4, texto: 'Título menor', clase: 'text-sm font-bold' },
] as const;

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const CTRL = MAC ? '⌘' : 'Ctrl';

// ------------------------------------------------------------------ Piezas de la barra

const Boton = ({
  titulo,
  atajo,
  activo = false,
  disabled = false,
  onClick,
  children,
  peligro = false,
}: {
  titulo: string;
  atajo?: string;
  activo?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  peligro?: boolean;
}) => (
  <button
    type="button"
    title={atajo ? `${titulo} (${atajo})` : titulo}
    aria-label={titulo}
    aria-pressed={activo}
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()} // no quita la selección del texto
    onClick={onClick}
    className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
      activo
        ? 'bg-brand-600/12 text-brand-700 ring-1 ring-brand-600/30'
        : peligro
          ? 'text-rose-600 hover:bg-rose-50'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    {children}
  </button>
);

const Separador = () => <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" />;

// Menú desplegable que se cierra al hacer clic fuera o con Escape
const Desplegable = ({
  boton,
  titulo,
  abierto,
  setAbierto,
  children,
  ancho = 'w-56',
}: {
  boton: ReactNode;
  titulo: string;
  abierto: boolean;
  setAbierto: (v: boolean) => void;
  children: ReactNode;
  ancho?: string;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierto, setAbierto]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title={titulo}
        aria-label={titulo}
        aria-expanded={abierto}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setAbierto(!abierto)}
        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[13px] font-medium transition-colors ${
          abierto ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {boton}
        <ChevronDown size={13} className="text-slate-400" />
      </button>
      {abierto && (
        <div className={`absolute left-0 top-full z-30 mt-1 ${ancho} rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10`}>
          {children}
        </div>
      )}
    </div>
  );
};

// Selector de tamaño de tabla (pasar el mouse y hacer clic)
const SelectorTabla = ({ onElegir }: { onElegir: (filas: number, columnas: number) => void }) => {
  const [sobre, setSobre] = useState({ f: 3, c: 3 });
  return (
    <div>
      <div className="grid grid-cols-[repeat(6,1.25rem)] gap-1 p-1" onMouseLeave={() => setSobre({ f: 3, c: 3 })}>
        {Array.from({ length: 36 }, (_, i) => {
          const f = Math.floor(i / 6) + 1;
          const c = (i % 6) + 1;
          const dentro = f <= sobre.f && c <= sobre.c;
          return (
            <button
              key={i}
              type="button"
              aria-label={`${f} filas por ${c} columnas`}
              onMouseEnter={() => setSobre({ f, c })}
              onFocus={() => setSobre({ f, c })}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onElegir(f, c)}
              className={`h-5 w-5 cursor-pointer rounded-[3px] border transition-colors ${dentro ? 'border-brand-600 bg-brand-600/20' : 'border-slate-200 bg-white hover:border-slate-300'}`}
            />
          );
        })}
      </div>
      <p className="px-1 pt-1 text-center text-xs text-slate-500">
        {sobre.f} × {sobre.c} <span className="text-slate-400">(con fila de títulos)</span>
      </p>
    </div>
  );
};

// ------------------------------------------------------------------ Barra de herramientas

const BarraHerramientas = ({
  editor,
  imagenes,
  pantallaCompleta,
  setPantallaCompleta,
  onEnlace,
  arriba,
}: {
  editor: Editor;
  imagenes: boolean;
  pantallaCompleta: boolean;
  setPantallaCompleta: (v: boolean) => void;
  onEnlace: () => void;
  arriba: number;
}) => {
  const archivoRef = useRef<HTMLInputElement>(null);
  const barraRef = useRef<HTMLDivElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  // "sticky" se mide desde dentro del relleno del contenedor que hace scroll: se descuenta
  // para que la barra quede pegada al borde visible (o justo debajo de otra barra fija).
  const [relleno, setRelleno] = useState(0);
  useEffect(() => {
    const medir = () => {
      let el = barraRef.current?.parentElement ?? null;
      while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
      setRelleno(el ? parseFloat(getComputedStyle(el).paddingTop) || 0 : 0);
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  const [menu, setMenu] = useState<null | 'bloque' | 'color' | 'resaltado' | 'tabla'>(null);
  const abrir = (m: typeof menu) => (v: boolean) => setMenu(v ? m : null);

  // En Tiptap 3 la barra se actualiza solo con lo que lee aquí
  const e = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      bold: ed.isActive('bold'),
      italic: ed.isActive('italic'),
      underline: ed.isActive('underline'),
      strike: ed.isActive('strike'),
      h2: ed.isActive('heading', { level: 2 }),
      h3: ed.isActive('heading', { level: 3 }),
      h4: ed.isActive('heading', { level: 4 }),
      bullet: ed.isActive('bulletList'),
      ordered: ed.isActive('orderedList'),
      quote: ed.isActive('blockquote'),
      link: ed.isActive('link'),
      tabla: ed.isActive('table'),
      izquierda: ed.isActive({ textAlign: 'left' }),
      centro: ed.isActive({ textAlign: 'center' }),
      derecha: ed.isActive({ textAlign: 'right' }),
      justificado: ed.isActive({ textAlign: 'justify' }),
      color: (ed.getAttributes('textStyle').color as string | undefined) ?? null,
      resaltado: (ed.getAttributes('highlight').color as string | undefined) ?? null,
      deshacer: ed.can().undo(),
      rehacer: ed.can().redo(),
    }),
  });

  const bloque = e.h2 ? BLOQUES[1] : e.h3 ? BLOQUES[2] : e.h4 ? BLOQUES[3] : BLOQUES[0];
  const c = () => editor.chain().focus();

  const subirImagen = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGEN_MB * 1024 * 1024) {
      alert(`La imagen no debe superar los ${MAX_IMAGEN_MB} MB.`);
      return;
    }
    try {
      setSubiendo(true);
      const fd = new FormData();
      fd.append('imagen_editor', file);
      const { data } = await api.post('/informativo/upload-imagen-editor', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      c().setImage({ src: `${URL_API}${data.url}`, alt: file.name.replace(/\.[^.]+$/, '') }).run();
    } catch (err) {
      console.error('Error subiendo la imagen', err);
      alert('No se pudo subir la imagen. Revise su conexión o el peso del archivo.');
    } finally {
      setSubiendo(false);
      if (archivoRef.current) archivoRef.current.value = '';
    }
  };

  return (
    // Fija arriba mientras se baja por el texto: las herramientas siempre quedan a mano
    <div
      ref={barraRef}
      className={`mh-editor-barra sticky z-20 border-b border-slate-200 bg-white/95 backdrop-blur ${pantallaCompleta ? '' : 'rounded-t-xl shadow-[0_6px_12px_-10px_rgba(15,23,42,0.35)]'}`}
      style={{ top: pantallaCompleta ? 0 : arriba - relleno }}
    >
      <div role="toolbar" aria-label="Formato del texto" className="flex flex-wrap items-center gap-0.5 px-2 py-1.5">
        <Boton titulo="Deshacer" atajo={`${CTRL}+Z`} disabled={!e.deshacer} onClick={() => c().undo().run()}>
          <Undo2 size={16} />
        </Boton>
        <Boton titulo="Rehacer" atajo={`${CTRL}+Shift+Z`} disabled={!e.rehacer} onClick={() => c().redo().run()}>
          <Redo2 size={16} />
        </Boton>
        <Separador />

        <Desplegable
          titulo="Estilo del bloque"
          abierto={menu === 'bloque'}
          setAbierto={abrir('bloque')}
          ancho="w-48"
          boton={<span className="w-[5.6rem] truncate text-left">{bloque.texto}</span>}
        >
          {BLOQUES.map((b) => (
            <button
              key={b.id}
              type="button"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => {
                if (b.id === 'p') c().setParagraph().run();
                else c().setHeading({ level: b.id }).run();
                setMenu(null);
              }}
              className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-slate-800 hover:bg-slate-100 ${b.clase} ${bloque.id === b.id ? 'bg-brand-600/10 text-brand-700' : ''}`}
            >
              {b.texto}
            </button>
          ))}
        </Desplegable>
        <Separador />

        <Boton titulo="Negrita" atajo={`${CTRL}+B`} activo={e.bold} onClick={() => c().toggleBold().run()}>
          <Bold size={16} strokeWidth={2.5} />
        </Boton>
        <Boton titulo="Cursiva" atajo={`${CTRL}+I`} activo={e.italic} onClick={() => c().toggleItalic().run()}>
          <Italic size={16} />
        </Boton>
        <Boton titulo="Subrayado" atajo={`${CTRL}+U`} activo={e.underline} onClick={() => c().toggleUnderline().run()}>
          <Underline size={16} />
        </Boton>
        <Boton titulo="Tachado" atajo={`${CTRL}+Shift+S`} activo={e.strike} onClick={() => c().toggleStrike().run()}>
          <Strikethrough size={16} />
        </Boton>

        <Desplegable
          titulo="Color del texto"
          abierto={menu === 'color'}
          setAbierto={abrir('color')}
          boton={
            <span className="flex flex-col items-center">
              <Baseline size={16} />
              <span className="-mt-0.5 h-1 w-4 rounded-full" style={{ background: e.color ?? '#334155' }} />
            </span>
          }
        >
          <p className="px-2 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Color del texto</p>
          {COLORES.map((col) => (
            <button
              key={col.nombre}
              type="button"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => {
                if (col.valor) c().setColor(col.valor).run();
                else c().unsetColor().run();
                setMenu(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-100"
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-md border border-slate-200 text-xs font-bold"
                style={{ color: col.valor ?? '#334155' }}
              >
                A
              </span>
              {col.nombre}
              {(e.color ?? null) === col.valor && <span className="ml-auto text-brand-600">✓</span>}
            </button>
          ))}
        </Desplegable>

        <Desplegable
          titulo="Resaltar"
          abierto={menu === 'resaltado'}
          setAbierto={abrir('resaltado')}
          boton={
            <span className="flex flex-col items-center">
              <Highlighter size={16} />
              <span className="-mt-0.5 h-1 w-4 rounded-full" style={{ background: e.resaltado ?? '#FEF08A' }} />
            </span>
          }
        >
          <p className="px-2 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Resaltar texto</p>
          {RESALTADOS.map((r) => (
            <button
              key={r.nombre}
              type="button"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => {
                if (r.valor) c().setHighlight({ color: r.valor }).run();
                else c().unsetHighlight().run();
                setMenu(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-100"
            >
              <span className="h-5 w-5 rounded-md border border-slate-200" style={{ background: r.valor ?? 'repeating-linear-gradient(45deg,#fff,#fff 3px,#e2e8f0 3px,#e2e8f0 5px)' }} />
              {r.nombre}
            </button>
          ))}
        </Desplegable>
        <Separador />

        <Boton titulo="Alinear a la izquierda" atajo={`${CTRL}+Shift+L`} activo={e.izquierda} onClick={() => c().setTextAlign('left').run()}>
          <AlignLeft size={16} />
        </Boton>
        <Boton titulo="Centrar" atajo={`${CTRL}+Shift+E`} activo={e.centro} onClick={() => c().setTextAlign('center').run()}>
          <AlignCenter size={16} />
        </Boton>
        <Boton titulo="Alinear a la derecha" atajo={`${CTRL}+Shift+R`} activo={e.derecha} onClick={() => c().setTextAlign('right').run()}>
          <AlignRight size={16} />
        </Boton>
        <Boton titulo="Justificar" atajo={`${CTRL}+Shift+J`} activo={e.justificado} onClick={() => c().setTextAlign('justify').run()}>
          <AlignJustify size={16} />
        </Boton>
        <Separador />

        <Boton titulo="Lista con viñetas" atajo={`${CTRL}+Shift+8`} activo={e.bullet} onClick={() => c().toggleBulletList().run()}>
          <List size={16} />
        </Boton>
        <Boton titulo="Lista numerada" atajo={`${CTRL}+Shift+7`} activo={e.ordered} onClick={() => c().toggleOrderedList().run()}>
          <ListOrdered size={16} />
        </Boton>
        <Boton titulo="Cita o nota destacada" atajo={`${CTRL}+Shift+B`} activo={e.quote} onClick={() => c().toggleBlockquote().run()}>
          <Quote size={16} />
        </Boton>
        <Boton titulo="Línea divisoria" onClick={() => c().setHorizontalRule().run()}>
          <Minus size={16} />
        </Boton>
        <Separador />

        <Boton titulo={e.link ? 'Editar enlace' : 'Insertar enlace'} atajo={`${CTRL}+K`} activo={e.link} onClick={onEnlace}>
          <Link2 size={16} />
        </Boton>
        <Desplegable titulo="Insertar tabla" abierto={menu === 'tabla'} setAbierto={abrir('tabla')} ancho="w-auto" boton={<IconoTabla size={16} />}>
          <SelectorTabla
            onElegir={(filas, columnas) => {
              c().insertTable({ rows: filas, cols: columnas, withHeaderRow: true }).run();
              setMenu(null);
            }}
          />
        </Desplegable>
        {imagenes && (
          <>
            <input type="file" accept="image/*" ref={archivoRef} onChange={subirImagen} className="hidden" />
            <Boton titulo={subiendo ? 'Subiendo imagen…' : 'Insertar imagen'} disabled={subiendo} onClick={() => archivoRef.current?.click()}>
              {subiendo ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
            </Boton>
          </>
        )}
        <Separador />
        <Boton titulo="Quitar formato" onClick={() => c().unsetAllMarks().clearNodes().unsetTextAlign().run()}>
          <Eraser size={16} />
        </Boton>

        <button
          type="button"
          title={pantallaCompleta ? 'Volver al tamaño normal (Esc)' : 'Expandir el editor a toda la pantalla'}
          onMouseDown={(ev) => ev.preventDefault()}
          onClick={() => setPantallaCompleta(!pantallaCompleta)}
          className={`ml-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] font-semibold transition-colors ${
            pantallaCompleta ? 'bg-navy-900 text-white hover:bg-navy-800' : 'bg-brand-600/10 text-brand-700 hover:bg-brand-600/20'
          }`}
        >
          {pantallaCompleta ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          {pantallaCompleta ? 'Reducir' : 'Expandir'}
        </button>
      </div>

      {/* Herramientas de tabla: solo cuando el cursor está dentro de una */}
      {e.tabla && (
        <div className="flex flex-wrap items-center gap-0.5 border-t border-slate-100 bg-slate-50 px-2 py-1">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Tabla</span>
          <Boton titulo="Fila arriba" onClick={() => c().addRowBefore().run()}>
            <Rows3 size={15} /> <span className="text-xs">+ arriba</span>
          </Boton>
          <Boton titulo="Fila abajo" onClick={() => c().addRowAfter().run()}>
            <Rows3 size={15} /> <span className="text-xs">+ abajo</span>
          </Boton>
          <Boton titulo="Columna a la izquierda" onClick={() => c().addColumnBefore().run()}>
            <Columns3 size={15} /> <span className="text-xs">+ izq.</span>
          </Boton>
          <Boton titulo="Columna a la derecha" onClick={() => c().addColumnAfter().run()}>
            <Columns3 size={15} /> <span className="text-xs">+ der.</span>
          </Boton>
          <Separador />
          <Boton titulo="Fila de títulos" onClick={() => c().toggleHeaderRow().run()}>
            <span className="text-xs">Títulos</span>
          </Boton>
          <Boton titulo="Unir o separar celdas" onClick={() => c().mergeOrSplit().run()}>
            <span className="text-xs">Unir celdas</span>
          </Boton>
          <Separador />
          <Boton titulo="Eliminar fila" peligro onClick={() => c().deleteRow().run()}>
            <span className="text-xs">− fila</span>
          </Boton>
          <Boton titulo="Eliminar columna" peligro onClick={() => c().deleteColumn().run()}>
            <span className="text-xs">− columna</span>
          </Boton>
          <Boton titulo="Eliminar tabla" peligro onClick={() => c().deleteTable().run()}>
            <Trash2 size={15} /> <span className="text-xs">Tabla</span>
          </Boton>
        </div>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ Editor

const normalizarUrl = (v: string) => {
  const t = v.trim();
  if (!t) return '';
  if (/^(https?:|mailto:|tel:)/i.test(t)) return t;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return `mailto:${t}`;
  return `https://${t}`;
};

const EditorRichText: React.FC<EditorProps> = ({ value, onChange, imagenes = true, placeholder, alto = 320, barraArriba = 0 }) => {
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const [enlace, setEnlace] = useState<{ abierto: boolean; url: string }>({ abierto: false, url: '' });
  const enlaceRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https', HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Image,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder: placeholder ?? 'Escriba aquí. Seleccione un texto para darle formato.' }),
      CharacterCount,
    ],
    content: value,
    editorProps: {
      attributes: {
        class: 'mh-editor-contenido prose prose-sm sm:prose-base max-w-none focus:outline-none px-5 py-4 text-slate-700',
        style: `min-height:${alto}px`,
        'aria-label': 'Contenido',
        role: 'textbox',
        'aria-multiline': 'true',
      },
      handleKeyDown: (_view, ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
          ev.preventDefault();
          abrirEnlace();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => onChange(ed.isEmpty ? '' : ed.getHTML()),
  });

  // Si el valor cambia desde fuera (otra consulta, restaurar texto de la IA), se carga sin mover el historial
  useEffect(() => {
    if (!editor) return;
    const actual = editor.isEmpty ? '' : editor.getHTML();
    if (value !== actual) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [value, editor]);

  // Esc sale de pantalla completa; mientras tanto la página de atrás no se desplaza
  useEffect(() => {
    if (!pantallaCompleta) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !enlace.abierto && setPantallaCompleta(false);
    document.addEventListener('keydown', esc);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = antes;
    };
  }, [pantallaCompleta, enlace.abierto]);

  const conteo = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      palabras: ed?.storage.characterCount.words() ?? 0,
      caracteres: ed?.storage.characterCount.characters() ?? 0,
    }),
  });

  function abrirEnlace() {
    if (!editor) return;
    const previo = (editor.getAttributes('link').href as string | undefined) ?? '';
    setEnlace({ abierto: true, url: previo });
    setTimeout(() => enlaceRef.current?.select(), 0);
  }

  const aplicarEnlace = () => {
    if (!editor) return;
    const url = normalizarUrl(enlace.url);
    const cadena = editor.chain().focus().extendMarkRange('link');
    if (url) cadena.setLink({ href: url }).run();
    else cadena.unsetLink().run();
    setEnlace({ abierto: false, url: '' });
  };

  if (!editor) return null;

  const minutos = Math.max(1, Math.round((conteo?.palabras ?? 0) / 200));

  const cuerpo = (
    <div
      className={`tiptap-editor mh-editor flex flex-col border border-slate-200 bg-white transition-colors focus-within:border-brand-600/60 focus-within:ring-4 focus-within:ring-brand-600/10 ${
        pantallaCompleta ? 'fixed inset-3 z-[400] overflow-hidden rounded-2xl shadow-2xl sm:inset-6' : 'relative rounded-xl'
      }`}
    >
      {pantallaCompleta && <div aria-hidden className="fixed inset-0 -z-10 bg-slate-900/50" onClick={() => setPantallaCompleta(false)} />}

      <BarraHerramientas
        editor={editor}
        imagenes={imagenes}
        pantallaCompleta={pantallaCompleta}
        setPantallaCompleta={setPantallaCompleta}
        onEnlace={abrirEnlace}
        arriba={barraArriba}
      />

      {/* Formato rápido al seleccionar texto */}
      <BubbleMenu
        editor={editor}
        shouldShow={({ editor: ed, state }) => !state.selection.empty && !ed.isActive('image') && !ed.isActive('table')}
        className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10"
      >
        <Boton titulo="Negrita" activo={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold size={15} strokeWidth={2.5} />
        </Boton>
        <Boton titulo="Cursiva" activo={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic size={15} />
        </Boton>
        <Boton titulo="Subrayado" activo={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <Underline size={15} />
        </Boton>
        <Boton titulo="Resaltar" activo={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight({ color: '#FEF08A' }).run()}>
          <Highlighter size={15} />
        </Boton>
        <Boton titulo="Enlace" activo={editor.isActive('link')} onClick={abrirEnlace}>
          <Link2 size={15} />
        </Boton>
      </BubbleMenu>

      {/* Enlace */}
      {enlace.abierto && (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            aplicarEnlace();
          }}
          className="flex flex-wrap items-center gap-2 border-b border-brand-600/20 bg-brand-600/5 px-3 py-2"
        >
          <Link2 size={16} className="text-brand-700" />
          <input
            ref={enlaceRef}
            value={enlace.url}
            onChange={(ev) => setEnlace({ ...enlace, url: ev.target.value })}
            onKeyDown={(ev) => {
              if (ev.key === 'Escape') {
                ev.preventDefault();
                setEnlace({ abierto: false, url: '' });
                editor.commands.focus();
              }
            }}
            placeholder="Pegue la dirección: www.sri.gob.ec o correo@empresa.com"
            aria-label="Dirección del enlace"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-brand-600"
          />
          <button type="submit" className="cursor-pointer rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700">
            Aplicar
          </button>
          {editor.isActive('link') && (
            <button
              type="button"
              onClick={() => {
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
                setEnlace({ abierto: false, url: '' });
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
            >
              <Link2Off size={15} /> Quitar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEnlace({ abierto: false, url: '' });
              editor.commands.focus();
            }}
            className="cursor-pointer rounded-lg px-2 py-1.5 text-sm text-slate-500 hover:text-slate-800"
          >
            Cancelar
          </button>
        </form>
      )}

      <div className={`min-h-0 flex-1 ${pantallaCompleta ? 'overflow-y-auto bg-slate-50 py-6' : ''}`}>
        <div className={pantallaCompleta ? 'mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white shadow-sm' : ''}>
          <EditorContent editor={editor} />
        </div>
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-500 ${pantallaCompleta ? '' : 'rounded-b-xl'}`}>
        <span>
          {(conteo?.palabras ?? 0).toLocaleString('es-EC')} palabras · {(conteo?.caracteres ?? 0).toLocaleString('es-EC')} caracteres · {minutos} min de lectura
        </span>
        <span className="hidden sm:inline">Seleccione un texto para darle formato rápido · {CTRL}+K inserta un enlace</span>
      </div>
    </div>
  );

  // En pantalla completa el editor se muestra sobre toda la página (también si está dentro de un modal)
  if (pantallaCompleta && typeof document !== 'undefined') {
    return (
      <>
        <div aria-hidden className="rounded-xl border border-dashed border-slate-200 bg-slate-50" style={{ minHeight: alto }} />
        {createPortal(<div className="font-intranet">{cuerpo}</div>, document.body)}
      </>
    );
  }
  return cuerpo;
};

export default EditorRichText;
