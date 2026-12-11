import os
import json
import time
import html
import re
import mysql.connector
import traceback
from dotenv import load_dotenv

load_dotenv()
from modules.consultas_agent import AgenteConsultas
from modules.email_manager import EmailManager, ErrorCuentaSMTP


DB_CONFIG = {
    'host': '127.0.0.1',
    'user': 'mhorizon',
    'password': 'mhorizon2026',
    'database': 'intranetMhorizon'
}

STORAGE = os.getenv("LARAVEL_STORAGE_PATH", "")
REVISOR = os.getenv("CONSULTAS_REVISOR", "mmontece@mhorizon.com.ec").strip()
INTRANET_URL = os.getenv("INTRANET_URL", "https://mhorizon.com.ec/intranet")
ESPERA_SEGUNDOS = 15


TIPOS = {
    "tributaria": "Tributaria",
    "contable": "Contable",
    "tributaria_contable": "Tributaria y contable",
    "fuera_de_alcance": "Fuera de alcance",
}

agente = AgenteConsultas()
gestor_correo = EmailManager()


def conectar_bd():
    try:
        return mysql.connector.connect(**DB_CONFIG)
    except mysql.connector.Error as err:
        print(f"Error conectando a MySQL: {err}")
        return None


def tomar_siguiente(conexion):
    """Toma la consulta pendiente más antigua y la marca como 'procesando'.
    Si es una reestructuración, trae también lo que se le pidió al cliente y el borrador anterior."""
    cursor = conexion.cursor(dictionary=True)
    cursor.execute("""
        SELECT c.id, c.consulta, c.archivos, c.consulta_origen_id,
               o.solicitud_informacion AS origen_solicitud,
               COALESCE(o.respuesta, o.respuesta_ia) AS origen_respuesta,
               p.nombres, p.titulo, p.correo, p.telefono, p.cargo, p.empresa, p.ciudad, p.actividad_economica, p.ingresos
        FROM consultas_tributarias c
        JOIN consultantes p ON p.id = c.consultante_id
        LEFT JOIN consultas_tributarias o ON o.id = c.consulta_origen_id
        WHERE c.estado = 'pendiente'
        ORDER BY c.id
        LIMIT 1
    """)
    fila = cursor.fetchone()
    if fila:
        cursor.execute("UPDATE consultas_tributarias SET estado = 'procesando', updated_at = NOW() "
                       "WHERE id = %s AND estado = 'pendiente'", (fila['id'],))
        tomada = cursor.rowcount == 1
        conexion.commit()
        if not tomada:
            fila = None
    cursor.close()
    return fila


def tomar_aclaracion(conexion):
    """Toma la aclaración pendiente más antigua, con su consulta y la respuesta que se envió."""
    cursor = conexion.cursor(dictionary=True)
    cursor.execute("""
        SELECT a.id, a.pregunta, a.consulta_id,
               c.consulta, c.respuesta, c.asunto,
               p.nombres, p.titulo, p.correo, p.telefono, p.cargo, p.empresa, p.ciudad, p.actividad_economica, p.ingresos
        FROM consulta_aclaraciones a
        JOIN consultas_tributarias c ON c.id = a.consulta_id
        JOIN consultantes p ON p.id = c.consultante_id
        WHERE a.estado = 'pendiente'
        ORDER BY a.id
        LIMIT 1
    """)
    fila = cursor.fetchone()
    if fila:
        cursor.execute("UPDATE consulta_aclaraciones SET estado = 'procesando', updated_at = NOW() "
                       "WHERE id = %s AND estado = 'pendiente'", (fila['id'],))
        tomada = cursor.rowcount == 1
        conexion.commit()
        if tomada:
            # Las aclaraciones ya respondidas de la misma consulta, para no contradecirlas
            cursor.execute("""
                SELECT pregunta, respuesta FROM consulta_aclaraciones
                WHERE consulta_id = %s AND id <> %s AND estado = 'enviada' ORDER BY id
            """, (fila['consulta_id'], fila['id']))
            fila['anteriores'] = "\n\n".join(
                f"Pregunta: {r['pregunta']}\nRespuesta: {r['respuesta']}" for r in cursor.fetchall()
            )
        else:
            fila = None
    cursor.close()
    return fila


def actualizar(conexion, id_consulta, tabla='consultas_tributarias', **campos):
    sets = [f"{columna} = %s" for columna in campos] + ["updated_at = NOW()"]
    cursor = conexion.cursor()
    cursor.execute(f"UPDATE {tabla} SET {', '.join(sets)} WHERE id = %s",
                   (*campos.values(), id_consulta))
    conexion.commit()
    cursor.close()


def reiniciar_atascadas():
    """Si el worker se cerró a medio camino, esas consultas y aclaraciones vuelven a la cola."""
    conexion = conectar_bd()
    if conexion:
        cursor = conexion.cursor()
        cursor.execute("UPDATE consultas_tributarias SET estado = 'pendiente' WHERE estado = 'procesando'")
        cursor.execute("UPDATE consulta_aclaraciones SET estado = 'pendiente' WHERE estado = 'procesando'")
        conexion.commit()
        cursor.close()
        conexion.close()


def rutas_adjuntos(archivos_json):
    adjuntos = []
    for a in json.loads(archivos_json or "[]"):
        ruta = os.path.join(STORAGE, a['ruta'])
        if os.path.exists(ruta):
            adjuntos.append((a.get('nombre') or os.path.basename(ruta), ruta))
        else:
            print(f" [⚠️] No se encontró el archivo adjunto: {ruta}")
    return adjuntos


def enviar_aviso(asunto, intro, fila):
    e = lambda v: html.escape(str(v or ''))
    cuerpo = f"""
    {intro}<br><br>
    <b>Cliente:</b> {e(fila['nombres'])} · {e(fila['cargo'])}<br>
    <b>Empresa:</b> {e(fila['empresa'])}<br>
    <b>Correo:</b> {e(fila['correo'])} · <b>Teléfono:</b> {e(fila['telefono'])}<br><br>
    <a href="{INTRANET_URL}" style="display:inline-block;background:#D4681C;color:#ffffff;padding:10px 18px;
       border-radius:6px;text-decoration:none;font-weight:bold;">Abrir la intranet</a><br>
    <span style="font-size:12px;color:#6b7280;">En el menú, entre a <b>Consultorías</b>.</span>
    """
    try:
        gestor_correo.send_email(REVISOR, cuerpo, asunto, interno=True, nombre_remitente="Consultorías MHORIZON")
    except Exception as ex:
        # Si el aviso falla, la consulta igual queda en la intranet
        print(f"   [⚠️] No se pudo enviar el aviso a {REVISOR}: {ex}")


def avisar_revisor(fila, contenido=None, error=None):
    e = lambda v: html.escape(str(v or ''))
    origen = fila.get('consulta_origen_id')
    reestructurada = (f"<br><b>Es la reestructuración de la CT-{origen}</b>: el cliente completó la "
                      f"información que se le pidió.") if origen else ''
    if error:
        asunto = f"[Consultorías] La IA no pudo responder la consulta CT-{fila['id']}"
        intro = (f"La IA no pudo generar la respuesta de esta consulta. Puede redactarla manualmente "
                 f"desde la intranet.{reestructurada}<br><b>Motivo:</b> {e(error)}")
    else:
        prefijo = "Consulta reestructurada" if origen else "Nueva consultoría"
        asunto = f"[Consultorías] {prefijo} por revisar CT-{fila['id']}: {fila['nombres']}"
        alerta = ('<br><b style="color:#b91c1c">⚠ La IA sugiere que la revise un especialista.</b>'
                  if contenido.get('requiere_especialista') else '')
        faltante = contenido.get('informacion_faltante') or []
        faltante_html = ("<br><b>Información que le faltó a la IA:</b><br>• " + "<br>• ".join(e(f) for f in faltante)
                         if faltante else '')
        intro = (f"Hay una {prefijo.lower()} de <b>{e(fila['nombres'])}</b> ({e(fila['empresa'])}) "
                 f"lista para revisar en la intranet.{reestructurada}{alerta}<br><br>"
                 f"<b>Tipo:</b> {e(TIPOS.get(contenido.get('tipo'), contenido.get('tipo')))}<br>"
                 f"<b>Asunto:</b> {e(contenido.get('asunto'))}<br>"
                 f"<b>Nota de la IA:</b> {e(contenido.get('resumen_interno'))}{faltante_html}")
    enviar_aviso(asunto, intro, fila)


def avisar_aclaracion(fila, contenido=None, error=None):
    e = lambda v: html.escape(str(v or ''))
    consulta = f"CT-{fila['consulta_id']}"
    if error:
        asunto = f"[Consultorías] La IA no pudo responder la aclaración de la {consulta}"
        intro = (f"La IA no pudo preparar la respuesta a una aclaración. Puede redactarla desde la intranet."
                 f"<br><b>Motivo:</b> {e(error)}")
    else:
        asunto = f"[Consultorías] Aclaración por revisar en la {consulta}: {fila['nombres']}"
        alerta = ('<br><b style="color:#b91c1c">⚠ La IA cree que es un tema nuevo: debería ser una consulta nueva.</b>'
                  if not contenido.get('dentro_del_tema') else '')
        intro = (f"<b>{e(fila['nombres'])}</b> hizo una pregunta de aclaración sobre la {consulta}"
                 f"{' (' + e(fila['asunto']) + ')' if fila.get('asunto') else ''}.{alerta}<br><br>"
                 f"<b>Pregunta:</b> {e(fila['pregunta'])}<br>"
                 f"<b>Nota de la IA:</b> {e(contenido.get('resumen_interno'))}")
    enviar_aviso(asunto, intro, fila)


def texto_a_parrafos(texto):
    bloques = [b.strip() for b in re.split(r"\n\s*\n", texto or "") if b.strip()]
    return "".join(f"<p>{html.escape(b).replace(chr(10), '<br>')}</p>" for b in bloques)


def armar_respuesta(fila, c):
    """Arma el cuerpo de la carta. La sección CONSULTA la pone el worker, no la IA."""
    partes = [f"<p>{html.escape(c['saludo'].strip())}</p>"]
    if c.get('introduccion', '').strip():
        partes.append(f"<p>{html.escape(c['introduccion'].strip())}</p>")
    if c['dentro_de_alcance']:
        partes += [
            "<h2>CONSULTA</h2>", texto_a_parrafos(fila['consulta']),
            "<h2>BASE LEGAL</h2>", c['base_legal_html'],
            "<h2>OPINIÓN</h2>", c['opinion_html'],
        ]
    else:
        partes.append(c['opinion_html'])
    return "\n".join(partes)


def procesar(conexion, fila):
    print(f"Procesando consulta CT-{fila['id']} de {fila['correo']}"
          + (f" (reestructuración de CT-{fila['consulta_origen_id']})" if fila.get('consulta_origen_id') else ""))
    contenido = agente.responder(fila, rutas_adjuntos(fila['archivos']))
    respuesta_html = armar_respuesta(fila, contenido)

    # Artículos que la IA citó pero no encontró textualmente: el revisor debe completarlos
    por_verificar = [a.strip() for a in contenido.get('articulos_por_verificar') or [] if a.strip()]
    if por_verificar:
        contenido['resumen_interno'] += "\n\n⚠ Artículos por transcribir o confirmar: " + "; ".join(por_verificar)
        if "[TEXTO POR TRANSCRIBIR]" in contenido.get('base_legal_html', ''):
            contenido['requiere_especialista'] = True

    actualizar(
        conexion, fila['id'],
        estado='por_revisar',
        tipo=contenido['tipo'],
        asunto=(contenido.get('asunto') or '')[:255],
        respuesta_ia=respuesta_html,
        respuesta=respuesta_html,     # el revisor edita esta copia
        resumen_ia=contenido.get('resumen_interno'),
        informacion_faltante_ia="\n".join(contenido.get('informacion_faltante') or []) or None,
        requiere_especialista=1 if contenido.get('requiere_especialista') else 0,
    )
    avisar_revisor(fila, contenido)
    print(f"   → {contenido['tipo']} | lista para revisar en la intranet")


def procesar_aclaracion(conexion, fila):
    print(f"Procesando aclaración {fila['id']} de la CT-{fila['consulta_id']} ({fila['correo']})")
    contenido = agente.responder_aclaracion(fila)
    actualizar(
        conexion, fila['id'], tabla='consulta_aclaraciones',
        estado='por_revisar',
        respuesta_ia=contenido['respuesta_texto'],
        respuesta=contenido['respuesta_texto'],     # el revisor edita esta copia
        fuera_de_tema=0 if contenido.get('dentro_del_tema') else 1,
        resumen_ia=contenido.get('resumen_interno'),
    )
    avisar_aclaracion(fila, contenido)
    print("   → aclaración lista para revisar en la intranet")


def iniciar_worker():
    print("Iniciando Worker de Consultas Tributarias y Contables...")
    print(f"   Avisos a: {REVISOR}")
    reiniciar_atascadas()

    while True:
        conexion = conectar_bd()
        if not conexion:
            time.sleep(30)
            continue

        fila = None
        aclaracion = None
        try:
            # Primero las consultas; si no hay, las aclaraciones
            fila = tomar_siguiente(conexion)
            if fila:
                procesar(conexion, fila)
            else:
                aclaracion = tomar_aclaracion(conexion)
                if aclaracion:
                    procesar_aclaracion(conexion, aclaracion)
        except Exception as ex:
            traceback.print_exc()
            if fila:
                print(f"❌ Error en la consulta CT-{fila['id']}: {ex}")
                actualizar(conexion, fila['id'], estado='error', resumen_ia=f"Error de la IA: {ex}")
                avisar_revisor(fila, error=str(ex))
            elif aclaracion:
                print(f"❌ Error en la aclaración {aclaracion['id']}: {ex}")
                actualizar(conexion, aclaracion['id'], tabla='consulta_aclaraciones', estado='error',
                           resumen_ia=f"Error de la IA: {ex}")
                avisar_aclaracion(aclaracion, error=str(ex))
            else:
                print(f"❌ Error en el worker: {ex}")
        finally:
            conexion.close()

        if not fila and not aclaracion:
            time.sleep(ESPERA_SEGUNDOS)


if __name__ == "__main__":
    iniciar_worker()
