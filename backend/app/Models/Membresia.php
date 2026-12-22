<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

// Reglas de la membresía tributaria (una por RUC):
//  - Al registrarse: 30 días de prueba gratis y 10 consultas, desde ese momento.
//  - Pasados los 30 días de prueba se desactiva sola.
//  - Cuando el cliente paga, el equipo la activa a mano por los días que elija (30 por defecto) con 10 consultas,
//    y 10 días de plazo para el siguiente pago.
//  - El equipo puede agregar consultas sueltas al período en curso.
//  - Las consultas no se acumulan: cada período empieza de cero (también las extra).
class Membresia extends Model
{
    public const LIMITE = 10;
    public const DIAS_PRUEBA = 30;
    public const DIAS_PERIODO = 30;
    public const DIAS_PLAZO_PAGO = 10;
    public const DIAS_AVISO_PAGO = 5;
    public const DIAS_MAXIMO = 730;
    public const EXTRA_MAXIMO = 50;

    protected $table = 'membresias';

    protected $fillable = [
        'usuario_id', 'ruc', 'nombre', 'empresa', 'correo', 'telefono', 'telefono_normalizado', 'ciudad', 'perfil',
        'origen', 'activa', 'limite_consultas', 'consultas_extra', 'periodo_inicia_at', 'periodo_vence_at', 'gracia_hasta_at',
        'ultimo_pago_at', 'notas', 'solicitud_tipo', 'solicitud_at', 'aviso_fin_at', 'aviso_vence_at', 'actividad_economica', 'ingresos', 'info_adicional',
        'tipo_contribuyente', 'regimen_tributario', 'condiciones',
    ];

    // Perfil tributario que se pide en el chat. "Otros" y "Otros regímenes especiales" se guardan con lo que
    // escribió la persona (por ejemplo "Otros: cooperativa de ahorro").
    public const TIPOS_CONTRIBUYENTE = [
        'Persona natural obligada a llevar contabilidad',
        'Persona natural no obligada a llevar contabilidad',
        'Sociedad nacional',
        'Sucursal de sociedad extranjera',
        'Entidad del sector público',
        'Institución privada sin fines de lucro',
        'Fideicomiso mercantil',
        'Consorcio o asociación de empresas',
        'Otros',
    ];

    public const REGIMENES = [
        'Régimen general',
        'RIMPE – Emprendedor',
        'RIMPE – Negocio Popular',
        'Régimen de impuesto a la renta único',
        'Otros regímenes especiales',
    ];

    public const CONDICIONES = [
        'Contribuyente especial',
        'Gran contribuyente',
        'Agente de retención designado por el SRI',
        'Artesano calificado',
        'Exportador habitual',
        'Realiza importaciones',
        'Realiza pagos al exterior',
        'Acogido al régimen de zonas francas',
        'Sujeto al ICE',
        'Aplica NIIF completas',
        'Aplica NIIF para PYMES',
    ];

    // Lo que el cliente puede pedir desde el Portal Cliente o el chat (el pago es manual por ahora)
    public const SOLICITUDES = ['activacion', 'renovacion', 'consultas'];

    protected $casts = [
        'activa'            => 'boolean',
        'periodo_inicia_at' => 'datetime',
        'periodo_vence_at'  => 'datetime',
        'gracia_hasta_at'   => 'datetime',
        'ultimo_pago_at'    => 'datetime',
        'solicitud_at'      => 'datetime',
        'aviso_fin_at'      => 'datetime',
        'aviso_vence_at'    => 'datetime',
        'condiciones'       => 'array',
    ];

    public function eventos()
    {
        return $this->hasMany(MembresiaEvento::class)->orderByDesc('id');
    }

    public function consultas()
    {
        return $this->hasMany(ConsultaTributaria::class, 'membresia_id');
    }

    public function usuario()
    {
        return $this->belongsTo(Usuario::class, 'usuario_id');
    }

    // ---------------------------------------------------------------- Estado

    // prueba | activa | por_renovar (venció y está en los 10 días para pagar) | vencida | desactivada
    public function estado(): string
    {
        if (!$this->activa) {
            return 'desactivada';
        }
        $ahora = now();
        if ($ahora->lessThanOrEqualTo($this->periodo_vence_at)) {
            return $this->origen === 'prueba' ? 'prueba' : 'activa';
        }
        if ($this->gracia_hasta_at && $ahora->lessThanOrEqualTo($this->gracia_hasta_at)) {
            return 'por_renovar';
        }
        return 'vencida';
    }

    public function datosCompletos(): bool {
        // Los ingresos anuales ya no se piden (dato sensible); si alguien los dio antes, se conservan
        return filled($this->actividad_economica)
            && filled($this->tipo_contribuyente) && filled($this->regimen_tributario);
    }

    // Perfil de la empresa tal como lo lee el especialista, al final de cada consulta
    public function perfilTexto(): string
    {
        $lineas = array_filter([
            $this->actividad_economica ? 'Actividad económica: ' . $this->actividad_economica : null,
            $this->ingresos ? 'Ingresos anuales: ' . $this->ingresos : null,
            $this->tipo_contribuyente ? 'Tipo de contribuyente: ' . $this->tipo_contribuyente : null,
            $this->regimen_tributario ? 'Régimen tributario: ' . $this->regimen_tributario : null,
            $this->condiciones ? 'Condiciones: ' . implode(', ', $this->condiciones) : null,
            $this->info_adicional ? 'Información adicional: ' . $this->info_adicional : null,
        ]);
        return implode("\n", $lineas);
    }

    // Para que el chat muestre lo guardado cuando la persona quiere actualizarlo (solo con la sesión iniciada)
    public function perfil(): array
    {
        return [
            'actividad_economica' => $this->actividad_economica,
            'ingresos'            => $this->ingresos,
            'tipo_contribuyente'  => $this->tipo_contribuyente,
            'regimen_tributario'  => $this->regimen_tributario,
            'condiciones'         => $this->condiciones ?? [],
            'info_adicional'      => $this->info_adicional,
        ];
    }
    
    public function puedeConsultar(): bool
    {
        return in_array($this->estado(), ['prueba', 'activa', 'por_renovar'], true);
    }

    // Consultas hechas en el período en curso (al renovar el período empieza de cero: no se acumulan)
    public function usadas(): int
    {
        return $this->consultas()->whereNull('consulta_origen_id')->where('created_at', '>=', $this->periodo_inicia_at)->count();
    }

    // Consultas del período en curso: las 10 de la membresía más las que el equipo agregó
    public function limite(): int
    {
        return (int) $this->limite_consultas + (int) $this->consultas_extra;
    }

    public function restantes(): int
    {
        return max(0, $this->limite() - $this->usadas());
    }

    // Días que le quedan al período en curso (sin el plazo para pagar)
    public function diasDelPeriodo(): int
    {
        return now()->lessThan($this->periodo_vence_at) ? (int) ceil(now()->floatDiffInDays($this->periodo_vence_at)) : 0;
    }

    // Fecha hasta la que puede usar la membresía (con el plazo de pago si lo tiene)
    public function accesoHasta(): Carbon
    {
        return ($this->gracia_hasta_at && $this->gracia_hasta_at->greaterThan($this->periodo_vence_at))
            ? $this->gracia_hasta_at
            : $this->periodo_vence_at;
    }

    // ---------------------------------------------------------------- Cambios que hace el equipo

    // El cliente pagó: el equipo elige los días (30 por defecto). Las consultas vuelven a 10 (sin acumular) y hay
    // 10 días de plazo para el siguiente pago. $desde: "hoy" cuenta desde ahora; "vencimiento" suma los días a la
    // fecha en que vence el período en curso (para no perder los días que le quedaban). Sin $desde: suma solo si
    // ya era un período pagado y vigente; una prueba que pasa a pago empieza hoy.
    public function activarPorPago(?int $porUsuarioId = null, int $dias = self::DIAS_PERIODO, ?string $desde = null, ?string $nota = null): void
    {
        $ahora = now();
        $dias = max(1, min(self::DIAS_MAXIMO, $dias));
        $vigente = $this->activa && $ahora->lessThan($this->periodo_vence_at);
        $desde ??= ($this->origen === 'pago' && $vigente) ? 'vencimiento' : 'hoy';
        $base = ($desde === 'vencimiento' && $ahora->lessThan($this->periodo_vence_at)) ? $this->periodo_vence_at->copy() : $ahora->copy();

        $vence = $base->addDays($dias);

        $this->forceFill([
            'activa'            => true,
            'origen'            => 'pago',
            'consultas_extra'   => 0,
            'periodo_inicia_at' => $ahora,
            'periodo_vence_at'  => $vence,
            'gracia_hasta_at'   => $vence->copy()->addDays(self::DIAS_PLAZO_PAGO),
            'ultimo_pago_at'    => $ahora,
            'solicitud_tipo'    => null,
            'solicitud_at'      => null,
        ])->save();

        $detalle = 'Pago registrado: ' . $dias . ($dias === 1 ? ' día' : ' días') . ' y ' . $this->limite_consultas . ' consultas';
        $this->registrar('pago', $nota ? $detalle . ' · ' . $nota : $detalle, $porUsuarioId);
    }

    // Consultas sueltas para el período en curso (cuando el cliente se queda sin consultas y pide más)
    public function agregarConsultas(int $cantidad, ?int $porUsuarioId = null, ?string $motivo = null): void
    {
        $cantidad = max(1, min(self::EXTRA_MAXIMO, $cantidad));
        $this->forceFill([
            'consultas_extra' => (int) $this->consultas_extra + $cantidad,
            'solicitud_tipo'  => $this->solicitud_tipo === 'consultas' ? null : $this->solicitud_tipo,
            'solicitud_at'    => $this->solicitud_tipo === 'consultas' ? null : $this->solicitud_at,
        ])->save();

        $detalle = '+' . $cantidad . ($cantidad === 1 ? ' consulta' : ' consultas') . ' en este período';
        $this->registrar('consultas', $motivo ? $detalle . ' · ' . $motivo : $detalle, $porUsuarioId);
    }

    // Vuelve a encender una membresía apagada a mano, sin darle un período nuevo
    public function reactivar(?int $porUsuarioId = null): void
    {
        $this->forceFill(['activa' => true])->save();
        $this->registrar('reactivacion', 'Reactivada sin nuevo período', $porUsuarioId);
    }

    public function desactivar(?int $porUsuarioId = null, ?string $motivo = null): void
    {
        $this->forceFill(['activa' => false, 'solicitud_tipo' => null, 'solicitud_at' => null])->save();
        $this->registrar('desactivacion', $motivo ?: 'Desactivada por el equipo', $porUsuarioId);
    }

    // El cliente pide activar, renovar o más consultas. Devuelve false si ya lo había pedido hace menos de 3 días
    // (así no se repite el correo al equipo cada vez que vuelve a tocar el botón).
    public function solicitar(string $tipo): bool
    {
        if ($this->solicitud_tipo === $tipo && $this->solicitud_at && $this->solicitud_at->greaterThan(now()->subDays(3))) {
            return false;
        }
        $this->forceFill(['solicitud_tipo' => $tipo, 'solicitud_at' => now()])->save();
        $this->registrar('solicitud', match ($tipo) {
            'activacion' => 'Pidió activar la membresía',
            'renovacion' => 'Pidió renovar la membresía',
            default      => 'Pidió más consultas para este período',
        });

        return true;
    }

    public function solicitudPendiente(): ?array
    {
        return $this->solicitud_tipo
            ? ['tipo' => $this->solicitud_tipo, 'fecha' => $this->solicitud_at?->toIso8601String()]
            : null;
    }

    public function registrar(string $tipo, ?string $detalle = null, ?int $porUsuarioId = null): MembresiaEvento
    {
        return $this->eventos()->create([
            'tipo'       => $tipo,
            'detalle'    => $detalle,
            'usuario_id' => $porUsuarioId,
            'vence_at'   => $this->periodo_vence_at,
            'created_at' => now(),
        ]);
    }

    // ---------------------------------------------------------------- Utilidades

    // RUC ecuatoriano: 13 dígitos, provincia 01–24 o 30, tercer dígito 0–6 o 9 y establecimiento distinto de 000.
    // No se calcula el dígito verificador: hay RUC antiguos válidos que no lo cumplen y el cliente no debería quedar fuera.
    public static function rucValido(string $ruc): bool
    {
        if (!preg_match('/^\d{13}$/', $ruc)) {
            return false;
        }
        $provincia = (int) substr($ruc, 0, 2);
        $tercero = (int) $ruc[2];
        return (($provincia >= 1 && $provincia <= 24) || $provincia === 30)
            && ($tercero <= 6 || $tercero === 9)
            && substr($ruc, 10) !== '000';
    }

    public static function limpiarRuc(?string $ruc): string
    {
        return preg_replace('/\D/', '', (string) $ruc) ?? '';
    }
}
