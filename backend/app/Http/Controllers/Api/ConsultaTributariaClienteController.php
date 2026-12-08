<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\ConsultaTributaria;
use App\Models\Usuario;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;

// Portal del cliente (rol 2): sus consultas de consultoría tributaria y contable.
// Una consulta es de la empresa si se hizo con el correo de alguno de sus usuarios del portal o de sus representantes.
class ConsultaTributariaClienteController extends Controller
{
    public function index(Request $request)
    {
        $consultas = $this->consultasDe($request->user())
            ->with(['consultante:id,nombres,correo,cargo', 'enviadaPor:id,nombre,apellido,cargo'])
            ->latest()
            ->get();

        return response()->json($consultas->map(fn (ConsultaTributaria $c) => $this->formato($c))->values());
    }

    // PDF con la respuesta firmada por MHORIZON (solo cuando ya se envió)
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

    private function consultasDe(Usuario $usuario)
    {
        $correos = $this->correosDe($usuario);

        return ConsultaTributaria::query()->whereHas(
            'consultante',
            fn ($q) => $q->whereIn('correo', $correos->all())
        );
    }

    private function correosDe(Usuario $usuario): Collection
    {
        $correos = collect([$usuario->correo, $usuario->correo_personal]);

        if ($usuario->cliente_id) {
            $cliente = Cliente::with(['usuarios:id,cliente_id,correo,correo_personal', 'representantes:id,cliente_id,correo'])
                ->find($usuario->cliente_id);

            if ($cliente) {
                $correos = $correos
                    ->merge($cliente->usuarios->pluck('correo'))
                    ->merge($cliente->usuarios->pluck('correo_personal'))
                    ->merge($cliente->representantes->pluck('correo'))
                    ->push($cliente->representante_correo);
            }
        }

        // El chat guarda los correos en minúsculas
        return $correos->filter()->map(fn ($c) => mb_strtolower(trim($c)))->unique()->values()
            ->whenEmpty(fn ($c) => collect(['-sin-correo-']));
    }

    private function formato(ConsultaTributaria $c): array
    {
        $enviada = $c->estado === 'enviada';
        $resolvio = $enviada && $c->enviadaPor
            ? trim($c->enviadaPor->nombre . ' ' . $c->enviadaPor->apellido)
            : null;

        return [
            'id'             => $c->id,
            'numero'         => 'CT-' . $c->id,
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
            // La respuesta solo se muestra cuando MHORIZON ya la envió (antes es un borrador interno)
            'respuesta'      => $enviada ? $c->respuesta : null,
            'tiene_informe'  => $enviada && (bool) $c->documento,
            'archivos'       => collect($c->archivos ?? [])
                ->map(fn ($a, $i) => ['indice' => $i, 'nombre' => $a['nombre'] ?? "Archivo {$i}", 'tamano' => $a['tamano'] ?? null])
                ->values(),
        ];
    }
}
