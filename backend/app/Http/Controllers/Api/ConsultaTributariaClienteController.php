<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ConsultaTributaria;
use App\Models\Membresia;
use App\Models\Usuario;
use App\Services\CuentaMiembro;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ConsultaTributariaClienteController extends Controller
{
    public function index(Request $request)
    {
        $consultas = $this->consultasDe($request->user())
            ->where('estado', '!=', 'reestructurada')
            ->with(['consultante:id,nombres,correo,cargo', 'enviadaPor:id,nombre,apellido,cargo'])
            ->latest()
            ->get();

        return response()->json($consultas->map(fn (ConsultaTributaria $c) => $this->formato($c))->values());
    }

    public function documento(Request $request, int $id)
    {
        $consulta = $this->consultasDe($request->user())->findOrFail($id);

        if ($consulta->estado !== 'enviada' || !$consulta->documento || !Storage::disk('local')->exists($consulta->documento)) {
            return response()->json(['message' => 'El informe de esta consulta todavía no está disponible.'], 404);
        }

        return Storage::disk('local')->download($consulta->documento, basename($consulta->documento));
    }

    // Documentos que la persona adjuntó al hacer la consulta
    public function archivo(Request $request, int $id, int $indice)
    {
        $consulta = $this->consultasDe($request->user())->findOrFail($id);
        $archivo = ($consulta->archivos ?? [])[$indice] ?? null;

        if (!$archivo || !Storage::disk('local')->exists($archivo['ruta'])) {
            return response()->json(['message' => 'Archivo no encontrado.'], 404);
        }

        return Storage::disk('local')->download($archivo['ruta'], $archivo['nombre'] ?? null);
    }

    // Cada persona ve solo sus propias consultas: las de su membresía y las hechas con el correo de su cuenta.
    // El correo personal, los representantes y los otros usuarios de la empresa no cuentan.
    // Por correo nunca entra una consulta de una membresía ajena, y un miembro, que se registra por su cuenta,
    // tampoco ve las que ya existían con ese correo antes de crear su usuario.
    private function consultasDe(Usuario $usuario)
    {
        // El chat guarda los correos en minúsculas
        $correo = mb_strtolower(trim((string) $usuario->correo));
        $desde = (int) $usuario->rol_id === CuentaMiembro::ROL_MIEMBRO ? $usuario->created_at : null;
        $membresias = Membresia::where('usuario_id', $usuario->id)->pluck('id')->all();

        return ConsultaTributaria::query()->where(function ($q) use ($correo, $desde, $membresias) {
            $q->where(function ($w) use ($correo, $desde, $membresias) {
                $w->whereHas('consultante', fn ($c) => $c->where('correo', $correo))
                  ->when($desde, fn ($d) => $d->where('created_at', '>=', $desde))
                  ->where(function ($m) use ($membresias) {
                      $m->whereNull('membresia_id');
                      if ($membresias) {
                          $m->orWhereIn('membresia_id', $membresias);
                      }
                  });
            });
            if ($membresias) {
                $q->orWhereIn('membresia_id', $membresias);
            }
        });
    }

    private function formato(ConsultaTributaria $c): array
    {
        $enviada = $c->estado === 'enviada';
        $resolvio = $enviada && $c->enviadaPor
            ? trim($c->enviadaPor->nombre . ' ' . $c->enviadaPor->apellido)
            : null;

        return [
            'id'             => $c->id,
            'numero'         => 'CTC-' . $c->id,
            'tipo'           => $c->tipo,
            'asunto'         => $c->asunto,
            'consulta'       => $c->consulta,
            // Para el cliente solo hay dos estados: en revisión o respondida
            'estado'         => $enviada ? 'respondida' : 'en_revision',
            'creada'         => $c->created_at?->toIso8601String(),
            'respondida'     => $enviada ? $c->respondida_at?->toIso8601String() : null,
            'solicitante'    => $c->consultante ? [
                'nombres' => $c->consultante->nombres,
                'correo'  => $c->consultante->correo,
                'cargo'   => $c->consultante->cargo,
            ] : null,
            'resuelta_por'   => $resolvio ? ['nombre' => $resolvio, 'cargo' => $c->enviadaPor->cargo] : null,
            'tiene_informe'  => $enviada && (bool) $c->documento,
            'archivos'       => collect($c->archivos ?? [])
                ->map(fn ($a, $i) => ['indice' => $i, 'nombre' => $a['nombre'] ?? "Archivo {$i}", 'tamano' => $a['tamano'] ?? null])
                ->values(),
        ];
    }
}
