<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Membresia;
use Illuminate\Http\Request;

// Sesión iniciada en el sitio público: con ella la web muestra quién entró (indicador verde bajo el menú) y el chat
// de consultoría reconoce la membresía sin volver a pedir el RUC. Sirve para todos los roles.
class SesionController extends Controller
{
    private const EQUIPO = [1, 3];
    private const CLIENTE = 2;

    public function show(Request $request)
    {
        $u = $request->user();
        $rol = (int) $u->rol_id;
        $nombre = trim($u->nombre . ' ' . $u->apellido);

        $m = in_array($rol, self::EQUIPO, true) ? null : Membresia::where('usuario_id', $u->id)->first();

        $tipo = in_array($rol, self::EQUIPO, true) ? 'equipo' : ($rol === self::CLIENTE ? 'cliente' : 'miembro');
        $empresa = $tipo === 'equipo' ? 'MHORIZON' : (($u->cliente_id ? $u->cliente?->razon_social_nombres : null) ?: $m?->empresa);

        return response()->json([
            'usuario'   => [
                'nombre'  => $nombre !== '' ? $nombre : $u->correo,
                'correo'  => $u->correo,
                'rol_id'  => $rol,
            ],
            'tipo'      => $tipo,
            'empresa'   => $empresa,
            'portal'    => $tipo === 'equipo' ? '/intranet' : '/intranetClientes',
            // El perfil tributario solo se entrega con la sesión iniciada (el chat lo muestra para actualizarlo)
            'membresia' => $m ? ['ruc' => $m->ruc] + MembresiaRegistroController::estadoPublico($m) + ['perfil' => $m->perfil()] : null,
        ]);
    }
}
