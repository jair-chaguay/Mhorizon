<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\MembresiaContratarMail;
use App\Mail\MembresiaRegistroMail;
use App\Models\Consultante;
use App\Models\Membresia;
use App\Models\SolicitudMembresia;
use App\Models\Usuario;
use App\Services\CorreoMilton;
use App\Services\CuentaMiembro;
use App\Services\PrecioMembresia;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

// Compra directa de la membresía, sin la prueba de 30 días:
//  1. La persona elige los meses, ve el total y deja los datos de su usuario (contratar). Se guarda la solicitud y salen dos
//     correos; todavía no existe ningún usuario.
//  2. El equipo la acepta en la intranet (aceptar): ahí se crea el usuario, se activa la membresía y se avisa al cliente.
class SolicitudMembresiaController extends Controller
{
    // ---------------------------------------------------------------- Sitio web

    public function contratar(Request $request)
    {
        $data = MembresiaRegistroController::validarDatos($request, [
            'meses' => 'required|integer|min:1|max:' . PrecioMembresia::MESES_MAXIMO,
        ]);
        $correo = mb_strtolower(trim($data['correo']));
        $telefono = Consultante::normalizarTelefono($data['telefono']);

        if ($repetido = MembresiaRegistroController::repetido($data['ruc'], $correo, $telefono)) {
            if ($repetido['codigo'] === 'RUC_REGISTRADO') {
                $repetido['message'] = 'Esta empresa ya tiene un usuario. Ingrese a su Portal Cliente y solicite ahí la activación.';
            }

            return response()->json(['success' => false, 'codigo' => $repetido['codigo'], 'message' => $repetido['message']], 409);
        }
        if (Usuario::withTrashed()->conCorreoDeAcceso($correo)->where('rol_id', '!=', CuentaMiembro::ROL_MIEMBRO)->exists()) {
            return response()->json(['success' => false, 'codigo' => 'CORREO_EN_USO',
                'message' => 'Este correo ya pertenece a un usuario de MHORIZON. Use otro correo o escríbanos y lo resolvemos.'], 409);
        }

        // Una solicitud a la vez por empresa. El bloqueo evita que dos clics seguidos la guarden dos veces
        $s = DB::transaction(function () use ($data, $correo, $telefono) {
            if (SolicitudMembresia::where('ruc', $data['ruc'])->where('estado', 'pendiente')->lockForUpdate()->exists()) {
                return null;
            }

            return SolicitudMembresia::create([
                'ruc'                  => $data['ruc'],
                'empresa'              => trim($data['empresa']),
                'ciudad'               => $data['ciudad'],
                'nombre'               => trim($data['nombre']),
                'perfil'               => $data['perfil'],
                'correo'               => $correo,
                'telefono'             => trim($data['telefono']),
                'telefono_normalizado' => $telefono,
                'password_hash'        => Hash::make($data['password']),
                'meses'                => (int) $data['meses'],
                'precio'               => PrecioMembresia::calcular((int) $data['meses']),
                'estado'               => 'pendiente',
            ]);
        });

        if (!$s) {
            return response()->json(['success' => false, 'codigo' => 'SOLICITUD_PENDIENTE',
                'message' => 'Ya recibimos una solicitud de esta empresa y un asesor la está revisando. Si necesita cambiar algo, escríbanos.'], 409);
        }

        try {
            CorreoMilton::avisarMembresia(new MembresiaContratarMail($s, false));
        } catch (\Throwable $e) {
            // La solicitud queda guardada: el equipo la ve en la intranet aunque el correo falle
            Log::error('No se pudo avisar al equipo de la solicitud de compra', ['solicitud' => $s->id, 'error' => $e->getMessage()]);
        }
        try {
            Mail::to($s->correo)->send(new MembresiaContratarMail($s, true));
        } catch (\Throwable $e) {
            Log::error('No se pudo confirmar la solicitud de compra al cliente', ['solicitud' => $s->id, 'error' => $e->getMessage()]);
        }

        return response()->json(['success' => true, 'correo' => $s->correo, 'precio' => $s->precio], 201);
    }

    // ---------------------------------------------------------------- Intranet (roles 1 y 3)

    public function index()
    {
        return response()->json(SolicitudMembresia::where('estado', 'pendiente')->oldest('id')->get()->map(fn (SolicitudMembresia $s) => [
            'id'       => $s->id,
            'ruc'      => $s->ruc,
            'empresa'  => $s->empresa,
            'ciudad'   => $s->ciudad,
            'nombre'   => $s->nombre,
            'perfil'   => $s->perfil,
            'correo'   => $s->correo,
            'telefono' => $s->telefono,
            'meses'    => $s->meses,
            'precio'   => $s->precio,
            'creada'   => $s->created_at?->toIso8601String(),
        ])->values());
    }

    public function aceptar(Request $request, int $id)
    {
        $data = $request->validate([
            // Por si al final el cliente paga otro plazo
            'meses' => 'nullable|integer|min:1|max:' . PrecioMembresia::MESES_MAXIMO,
            'nota'  => 'nullable|string|max:150',
        ]);
        $autor = $request->user()->id;

        $resultado = DB::transaction(function () use ($id, $data, $autor) {
            $s = SolicitudMembresia::lockForUpdate()->findOrFail($id);
            if ($s->estado !== 'pendiente') {
                return ['error' => $this->yaAtendida($s)];
            }

            $meses = (int) ($data['meses'] ?? $s->meses);
            $nota = 'Compra directa por ' . PrecioMembresia::plazo($meses) . (!empty($data['nota']) ? ' · ' . $data['nota'] : '');
            $dias = PrecioMembresia::dias($meses);

            $m = Membresia::where('ruc', $s->ruc)->first();
            if ($m && $m->correo !== $s->correo) {
                return ['error' => 'Este RUC ya tiene una membresía con el correo ' . $m->correo . '. Búsquela en la lista y actívele los días.'];
            }
            if ($m) {
                // Mientras esperaba la respuesta empezó la prueba con los mismos datos: se activa esa, con el usuario que ya tiene
                $cuenta = 'existente';
                $m->activarPorPago($autor, $dias, null, $nota);
            } else {
                if ($repetido = MembresiaRegistroController::repetido($s->ruc, $s->correo, (string) $s->telefono_normalizado)) {
                    return ['error' => $repetido['codigo'] === 'CELULAR_REGISTRADO'
                        ? 'El celular ' . $s->telefono . ' ya está registrado en otra membresía.'
                        : 'El correo ' . $s->correo . ' ya tiene una membresía con otro RUC.'];
                }
                [$cuenta, $usuario] = CuentaMiembro::asegurar($s->nombre, $s->correo, $s->perfil, null, $s->password_hash);
                if ($cuenta === 'conflicto') {
                    return ['error' => 'Con el correo ' . $s->correo . ' ya ingresa otro usuario de MHORIZON. Pídale al cliente otro correo.'];
                }

                $m = Membresia::create([
                    'usuario_id'           => $usuario->id,
                    'ruc'                  => $s->ruc,
                    'nombre'               => $s->nombre,
                    'empresa'              => $s->empresa,
                    'correo'               => $s->correo,
                    'telefono'             => $s->telefono,
                    'telefono_normalizado' => $s->telefono_normalizado,
                    'ciudad'               => $s->ciudad,
                    'perfil'               => $s->perfil,
                    'origen'               => 'pago',
                    'activa'               => true,
                    'limite_consultas'     => Membresia::LIMITE,
                    'periodo_inicia_at'    => now(),
                    'periodo_vence_at'     => now(),
                ]);
                $m->registrar('registro', 'Solicitó la membresía desde la web, sin prueba');
                $m->activarPorPago($autor, $dias, 'hoy', $nota);
            }

            $s->atender('aceptada', $autor, ['membresia_id' => $m->id, 'meses' => $meses, 'precio' => $meses === $s->meses ? $s->precio : PrecioMembresia::calcular($meses)]);

            return ['membresia' => $m, 'cuenta' => $cuenta];
        });

        if (isset($resultado['error'])) {
            return response()->json(['message' => $resultado['error']], 409);
        }

        /** @var Membresia $m */
        $m = $resultado['membresia'];
        $correoEnviado = true;
        try {
            Mail::to($m->correo)->send(new MembresiaRegistroMail($m, true, $resultado['cuenta']));
        } catch (\Throwable $e) {
            // El usuario queda creado igual; la intranet le dice al equipo que el aviso no salió
            $correoEnviado = false;
            Log::error('No se pudo avisar al cliente que su membresía está activa', ['membresia' => $m->id, 'error' => $e->getMessage()]);
        }

        return response()->json(['success' => true, 'membresia' => MembresiaAdminController::formato($m->fresh()), 'correo_enviado' => $correoEnviado]);
    }

    public function rechazar(Request $request, int $id)
    {
        $data = $request->validate(['motivo' => 'nullable|string|max:200']);
        $s = SolicitudMembresia::findOrFail($id);
        if ($s->estado !== 'pendiente') {
            return response()->json(['message' => $this->yaAtendida($s)], 409);
        }
        $s->atender('rechazada', $request->user()->id, ['motivo' => $data['motivo'] ?? null]);

        return response()->json(['success' => true]);
    }

    private function yaAtendida(SolicitudMembresia $s): string
    {
        $por = $s->atendidaPor ? ' por ' . trim($s->atendidaPor->nombre . ' ' . $s->atendidaPor->apellido) : '';

        return 'Esta solicitud ya fue ' . $s->estado . $por . '.';
    }
}
