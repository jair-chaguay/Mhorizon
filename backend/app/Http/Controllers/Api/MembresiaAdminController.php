<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\MembresiaActivadaMail;
use App\Mail\MembresiaRegistroMail;
use App\Models\Consultante;
use App\Models\Membresia;
use App\Models\Usuario;
use App\Services\CuentaMiembro;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;

// Intranet (roles 1 y 3): clientes registrados en la membresía, con su prueba, sus consultas y el botón de activar o desactivar.
class MembresiaAdminController extends Controller
{
    public static function formato(Membresia $m): array
    {
        $acceso = $m->accesoHasta();

        return [
            'id'                => $m->id,
            'ruc'               => $m->ruc,
            'empresa'           => $m->empresa,
            'nombre'            => $m->nombre,
            'correo'            => $m->correo,
            'telefono'          => $m->telefono,
            'ciudad'            => $m->ciudad,
            'perfil'            => $m->perfil,
            'estado'            => $m->estado(),
            'origen'            => $m->origen,
            'activa'            => $m->activa,
            'limite'            => $m->limite(),
            'limite_base'       => (int) $m->limite_consultas,
            'consultas_extra'   => $m->extraVigentes(),
            // Con varios meses pagados se cuentan las del mes en curso, no las de todo el período
            'usadas'            => isset($m->usadas_periodo) && $m->ciclos() === 1 ? (int) $m->usadas_periodo : $m->usadas(),
            'consultas_se_renuevan' => $m->consultasSeRenuevanAt()?->toIso8601String(),
            'consultas_total'   => isset($m->consultas_total) ? (int) $m->consultas_total : $m->consultas()->count(),
            'periodo_inicia'    => $m->periodo_inicia_at?->toIso8601String(),
            'periodo_vence'     => $m->periodo_vence_at?->toIso8601String(),
            'gracia_hasta'      => $m->gracia_hasta_at?->toIso8601String(),
            'ultimo_pago'       => $m->ultimo_pago_at?->toIso8601String(),
            // Se puede reactivar sin pago solo si todavía tiene días del período o del plazo de pago
            'puede_reactivar'   => !$m->activa && now()->lessThanOrEqualTo($acceso),
            'dias_restantes'    => now()->lessThanOrEqualTo($acceso) ? (int) ceil(now()->floatDiffInDays($acceso)) : 0,
            'dias_periodo'      => $m->diasDelPeriodo(),
            'tiene_usuario'     => (bool) $m->usuario_id,
            // Cómo entra al Portal Cliente: con su cuenta de cliente (rol 2) o como miembro (rol 4)
            'acceso'            => $m->usuario_id ? ((int) optional($m->usuario)->rol_id === CuentaMiembro::ROL_CLIENTE ? 'cliente' : 'miembro') : null,
            'notas'             => $m->notas,
            'actividad_economica' => $m->actividad_economica,
            // Pidió activar, renovar o más consultas (el pago es manual): va a "Por atender"
            'solicitud'         => $m->solicitudPendiente(),
            'creada'            => $m->created_at?->toIso8601String(),
        ];
    }

    public function index()
    {
        $membresias = Membresia::query()
            ->with('usuario:id,rol_id')
            ->withCount([
                'consultas as consultas_total',
                'consultas as usadas_periodo' => fn ($q) => $q->whereNull('consulta_origen_id')->whereColumn('consultas_tributarias.created_at', '>=', 'membresias.periodo_inicia_at'),
            ])
            ->latest('id')
            ->get();

        $lista = $membresias->map(fn ($m) => self::formato($m))->values();

        return response()->json([
            'resumen' => [
                'total'       => $lista->count(),
                'prueba'      => $lista->where('estado', 'prueba')->count(),
                'activa'      => $lista->where('estado', 'activa')->count(),
                'por_renovar' => $lista->where('estado', 'por_renovar')->count(),
                'vencida'     => $lista->where('estado', 'vencida')->count(),
                'desactivada' => $lista->where('estado', 'desactivada')->count(),
            ],
            'membresias' => $lista,
        ]);
    }

    // ------------------------------------------------------------ Añadir una membresía desde la intranet
    // Para un cliente que ya tenemos (se elige su usuario) o para alguien nuevo (se crea su usuario de miembro).
    public function crear(Request $request)
    {
        $request->merge(['ruc' => Membresia::limpiarRuc($request->input('ruc'))]);
        $data = $request->validate([
            'usuario_id' => 'nullable|integer|exists:usuarios,id',
            'ruc'        => ['required', 'string', function ($atributo, $valor, $fallar) {
                if (!Membresia::rucValido($valor)) {
                    $fallar('El RUC no es válido: debe tener 13 dígitos y terminar en 001.');
                }
            }],
            'empresa'    => 'required|string|max:255',
            'nombre'     => 'required|string|max:255',
            'perfil'     => ['required', 'string', Rule::in(MembresiaRegistroController::PERFILES)],
            'correo'     => 'required_without:usuario_id|nullable|email|max:255',
            'telefono'   => ['required', 'string', 'max:20', 'regex:/^[0-9+\s()\-]{7,20}$/'],
            'ciudad'     => 'required|string|max:100',
            'origen'     => 'required|in:prueba,pago',
            'dias'       => 'required|integer|min:1|max:' . Membresia::DIAS_MAXIMO,
            'nota'       => 'nullable|string|max:150',
            'avisar'     => 'boolean',
        ], [
            'required'                => 'Falta el campo :attribute.',
            'correo.required_without' => 'Escriba el correo del cliente.',
            'email'                   => 'El correo no es válido.',
            'telefono.regex'          => 'El celular no es válido.',
            'perfil.in'               => 'Elija el perfil de la lista.',
            'dias.min'                => 'Indique al menos 1 día.',
            'dias.max'                => 'Puede activar hasta ' . Membresia::DIAS_MAXIMO . ' días de una vez.',
        ], ['telefono' => 'celular', 'ruc' => 'RUC']);

        $existente = null;
        if (!empty($data['usuario_id'])) {
            $existente = Usuario::find($data['usuario_id']);
            if (!in_array((int) $existente->rol_id, [CuentaMiembro::ROL_CLIENTE, CuentaMiembro::ROL_MIEMBRO], true)) {
                return response()->json(['message' => 'Ese usuario es del equipo de MHORIZON: elija un cliente.'], 422);
            }
            $data['correo'] = $existente->correo;
        }
        $correo = mb_strtolower(trim($data['correo']));
        $telefono = Consultante::normalizarTelefono($data['telefono']);
        $autor = $request->user()->id;

        $resultado = DB::transaction(function () use ($data, $correo, $telefono, $existente, $autor) {
            if ($existente && Membresia::where('usuario_id', $existente->id)->exists()) {
                return ['error' => 'Este usuario ya tiene una membresía. Búsquela en la lista para activarle días.'];
            }
            // Con la membresía, el cliente también ingresa con su correo: no puede ser el de otra cuenta
            if ($existente && Usuario::conCorreoDeAcceso($correo)->whereKeyNot($existente->id)->exists()) {
                return ['error' => 'Con el correo de este cliente ya ingresa otro usuario. Cambie el correo en la ficha del cliente y vuelva a intentarlo.'];
            }
            if (Membresia::where('ruc', $data['ruc'])->exists()) {
                return ['error' => 'Este RUC ya tiene una membresía. Búsquela en la lista para activarle días.'];
            }
            if (Membresia::where('correo', $correo)->exists()) {
                return ['error' => 'Este correo ya tiene una membresía con otro RUC.'];
            }
            if ($telefono !== '' && Membresia::where('telefono_normalizado', $telefono)->exists()) {
                return ['error' => 'Este celular ya está registrado en otra membresía.'];
            }

            if ($existente) {
                $cuenta = (int) $existente->rol_id === CuentaMiembro::ROL_CLIENTE ? 'cliente' : 'existente';
                $usuario = $existente;
            } else {
                [$cuenta, $usuario] = CuentaMiembro::asegurar($data['nombre'], $correo, $data['perfil']);
                if ($cuenta === 'conflicto') {
                    return ['error' => 'Ese correo es de alguien del equipo de MHORIZON. Use el correo del cliente.'];
                }
                // Lo creó el equipo: el cliente crea su contraseña con "Recuperar credenciales"
                if ($cuenta === 'creada') {
                    $cuenta = 'creada_por_equipo';
                }
            }

            $ahora = now();
            $dias = (int) $data['dias'];
            $vence = $ahora->copy()->addDays($dias);
            $pagada = $data['origen'] === 'pago';
            $m = Membresia::create([
                'usuario_id'           => $usuario?->id,
                'ruc'                  => $data['ruc'],
                'nombre'               => trim($data['nombre']),
                'empresa'              => trim($data['empresa']),
                'correo'               => $correo,
                'telefono'             => trim($data['telefono']),
                'telefono_normalizado' => $telefono,
                'ciudad'               => $data['ciudad'],
                'perfil'               => $data['perfil'],
                'origen'               => $data['origen'],
                'activa'               => true,
                'limite_consultas'     => Membresia::LIMITE,
                'periodo_inicia_at'    => $ahora,
                'periodo_vence_at'     => $vence,
                'gracia_hasta_at'      => $pagada ? $vence->copy()->addDays(Membresia::DIAS_PLAZO_PAGO) : null,
                'ultimo_pago_at'       => $pagada ? $ahora : null,
            ]);
            $detalle = 'Añadida por el equipo: ' . $dias . ($dias === 1 ? ' día' : ' días') . ($pagada ? ' pagados' : ' de prueba sin costo');
            $m->registrar('registro', !empty($data['nota']) ? $detalle . ' · ' . $data['nota'] : $detalle, $autor);

            return ['membresia' => $m, 'cuenta' => $cuenta];
        });

        if (isset($resultado['error'])) {
            return response()->json(['message' => $resultado['error']], 409);
        }

        /** @var Membresia $m */
        $m = $resultado['membresia'];
        if ($data['avisar'] ?? true) {
            try {
                Mail::to($m->correo)->send(new MembresiaRegistroMail($m, true, $resultado['cuenta']));
            } catch (\Throwable $e) {
                Log::error('No se pudo enviar el correo de la membresía añadida', ['membresia' => $m->id, 'error' => $e->getMessage()]);
            }
        }

        return response()->json(['success' => true, 'cuenta' => $resultado['cuenta'], 'membresia' => self::formato($m->fresh())], 201);
    }

    // Clientes que ya tenemos y todavía no tienen membresía: usuarios del Portal Cliente (rol 2) y miembros (rol 4)
    public function usuarios(Request $request)
    {
        $q = trim((string) $request->query('buscar', ''));
        if (mb_strlen($q) < 2) {
            return response()->json([]);
        }
        $like = '%' . str_replace(['%', '_'], ['\\%', '\\_'], $q) . '%';

        $usuarios = Usuario::query()
            ->whereIn('rol_id', [CuentaMiembro::ROL_CLIENTE, CuentaMiembro::ROL_MIEMBRO])
            ->whereNotIn('id', Membresia::whereNotNull('usuario_id')->select('usuario_id'))
            ->where(function ($w) use ($like) {
                $w->where('nombre', 'like', $like)->orWhere('apellido', 'like', $like)->orWhere('correo', 'like', $like)
                    ->orWhereHas('cliente', fn ($c) => $c->where('razon_social_nombres', 'like', $like)->orWhere('identificacion', 'like', $like));
            })
            ->with('cliente:id,razon_social_nombres,identificacion')
            ->orderBy('nombre')
            ->limit(8)
            ->get();

        return response()->json($usuarios->map(fn (Usuario $u) => [
            'id'      => $u->id,
            'nombre'  => trim($u->nombre . ' ' . $u->apellido),
            'correo'  => $u->correo,
            'cargo'   => $u->cargo,
            'tipo'    => (int) $u->rol_id === CuentaMiembro::ROL_CLIENTE ? 'cliente' : 'miembro',
            'empresa' => $u->cliente?->razon_social_nombres,
            'ruc'     => $u->cliente && strlen((string) $u->cliente->identificacion) === 13 ? $u->cliente->identificacion : null,
        ])->values());
    }

    public function show(int $id)
    {
        $m = Membresia::with(['eventos.autor:id,nombre,apellido'])->findOrFail($id);

        $consultas = $m->consultas()->latest('id')->limit(50)->get(['id', 'tipo', 'asunto', 'consulta', 'estado', 'created_at', 'respondida_at']);

        return response()->json(self::formato($m) + [
            'eventos' => $m->eventos->map(fn ($e) => [
                'id'      => $e->id,
                'tipo'    => $e->tipo,
                'detalle' => $e->detalle,
                'por'     => $e->autor ? trim($e->autor->nombre . ' ' . $e->autor->apellido) : 'El cliente',
                'vence'   => $e->vence_at?->toIso8601String(),
                'fecha'   => $e->created_at?->toIso8601String(),
            ])->values(),
            'consultas' => $consultas->map(fn ($c) => [
                'id'         => $c->id,
                'numero'     => 'CTC-' . $c->id,
                'tipo'       => $c->tipo,
                'asunto'     => $c->asunto,
                'resumen'    => \Illuminate\Support\Str::limit($c->consulta, 140),
                'estado'     => $c->estado === 'enviada' ? 'respondida' : 'en_revision',
                'creada'     => $c->created_at?->toIso8601String(),
                'respondida' => $c->respondida_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    // modo "pago": el cliente pagó → los días que elija el equipo (30 por defecto), 10 consultas nuevas y 10 días de plazo
    //   para el siguiente pago. "desde": hoy | vencimiento (sumar a la fecha en que vence el período en curso).
    //   Se le avisa por correo, salvo que el equipo lo desmarque ("avisar").
    // modo "reactivar": solo vuelve a encender una membresía apagada a mano, sin período nuevo
    public function activar(Request $request, int $id)
    {
        $data = $request->validate([
            'modo'  => 'required|in:pago,reactivar',
            'dias'  => 'nullable|integer|min:1|max:' . Membresia::DIAS_MAXIMO,
            'desde' => 'nullable|in:hoy,vencimiento',
            'nota'  => 'nullable|string|max:150',
            'avisar' => 'nullable|boolean',
        ], [
            'dias.min' => 'Indique al menos 1 día.',
            'dias.max' => 'Puede activar hasta ' . Membresia::DIAS_MAXIMO . ' días de una vez.',
        ]);
        $m = Membresia::findOrFail($id);
        $correoEnviado = null; // null: no correspondía avisar

        if ($data['modo'] === 'reactivar') {
            if ($m->activa) {
                return response()->json(['message' => 'La membresía ya está activa.'], 409);
            }
            if (now()->greaterThan($m->accesoHasta())) {
                return response()->json(['message' => 'Esta membresía ya venció. Actívela con los días del pago.'], 422);
            }
            $m->reactivar($request->user()->id);
        } else {
            $renovacion = $m->ultimo_pago_at !== null;
            $m->activarPorPago($request->user()->id, (int) ($data['dias'] ?? Membresia::DIAS_PERIODO), $data['desde'] ?? null, $data['nota'] ?? null);

            if ($data['avisar'] ?? true) {
                try {
                    Mail::to($m->correo)->send(new MembresiaActivadaMail($m, $renovacion));
                    $correoEnviado = true;
                } catch (\Throwable $e) {
                    // La membresía queda activa igual; la intranet le dice al equipo que el aviso no salió
                    $correoEnviado = false;
                    Log::error('No se pudo avisar que la membresía está activa', ['membresia' => $m->id, 'error' => $e->getMessage()]);
                }
            }
        }

        return response()->json(['success' => true, 'membresia' => self::formato($m->fresh()), 'correo_enviado' => $correoEnviado]);
    }

    // Consultas sueltas para el período en curso. No pasan al período siguiente.
    public function agregarConsultas(Request $request, int $id)
    {
        $data = $request->validate([
            'cantidad' => 'required|integer|min:1|max:' . Membresia::EXTRA_MAXIMO,
            'motivo'   => 'nullable|string|max:150',
        ], [
            'cantidad.required' => 'Indique cuántas consultas agrega.',
            'cantidad.min'      => 'Agregue al menos 1 consulta.',
            'cantidad.max'      => 'Puede agregar hasta ' . Membresia::EXTRA_MAXIMO . ' consultas de una vez.',
        ]);
        $m = Membresia::findOrFail($id);

        if (!$m->puedeConsultar()) {
            return response()->json(['message' => 'Esta membresía no está activa. Actívela primero; las consultas se agregan al período en curso.'], 422);
        }
        $m->agregarConsultas((int) $data['cantidad'], $request->user()->id, $data['motivo'] ?? null);

        return response()->json(['success' => true, 'membresia' => self::formato($m->fresh())]);
    }

    public function desactivar(Request $request, int $id)
    {
        $data = $request->validate(['motivo' => 'nullable|string|max:200']);
        $m = Membresia::findOrFail($id);

        if (!$m->activa) {
            return response()->json(['message' => 'La membresía ya está desactivada.'], 409);
        }
        $m->desactivar($request->user()->id, $data['motivo'] ?? null);

        return response()->json(['success' => true, 'membresia' => self::formato($m->fresh())]);
    }

    public function notas(Request $request, int $id)
    {
        $data = $request->validate(['notas' => 'nullable|string|max:2000']);
        $m = Membresia::findOrFail($id);
        $m->update(['notas' => $data['notas'] ?? null]);

        return response()->json(['success' => true]);
    }
}
