<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ConsultaTributaria;
use Illuminate\Support\Facades\Storage;

// Intranet → "Consultorías del equipo" (solo administradores, rol 3): todas las consultas que los
// colaboradores hicieron desde "Mis Consultorías", con quién la hizo y quién la resolvió. Solo lectura.
class ConsultoriasEquipoController extends Controller
{
    public function index()
    {
        $consultas = ConsultaTributaria::with(['usuario:id,nombre,apellido,cargo,correo', 'enviadaPor:id,nombre,apellido'])
            ->whereNotNull('usuario_id')
            ->latest('id')
            ->get();

        return response()->json([
            'consultas' => $consultas->map(function (ConsultaTributaria $c) {
                $enviada = $c->estado === 'enviada';

                return [
                    'id'            => $c->id,
                    'numero'        => 'CT-' . $c->id,
                    'colaborador'   => [
                        'id'     => $c->usuario_id,
                        'nombre' => $c->usuario ? trim($c->usuario->nombre . ' ' . $c->usuario->apellido) : 'Usuario eliminado',
                        'cargo'  => $c->usuario?->cargo,
                        'correo' => $c->usuario?->correo,
                    ],
                    'tipo'          => $c->tipo,
                    'asunto'        => $c->asunto,
                    'consulta'      => $c->consulta,
                    'estado'        => $enviada ? 'respondida' : 'en_revision',
                    'creada'        => $c->created_at?->toIso8601String(),
                    'respondida'    => $enviada ? $c->respondida_at?->toIso8601String() : null,
                    'resuelta_por'  => $enviada && $c->enviadaPor ? trim($c->enviadaPor->nombre . ' ' . $c->enviadaPor->apellido) : null,
                    'tiene_informe' => $enviada && (bool) $c->documento,
                ];
            })->values(),
        ]);
    }

    // Informe en PDF de una consulta interna ya enviada
    public function documento(int $id)
    {
        $consulta = ConsultaTributaria::whereNotNull('usuario_id')->findOrFail($id);

        if ($consulta->estado !== 'enviada' || !$consulta->documento || !Storage::disk('local')->exists($consulta->documento)) {
            return response()->json(['message' => 'El informe de esta consulta todavía no está disponible.'], 404);
        }

        return Storage::disk('local')->download($consulta->documento, basename($consulta->documento));
    }
}
