<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ConsultaTributaria extends Model
{
    // Aclaraciones: preguntas puntuales sobre una respuesta ya enviada, sin descontar consultas
    public const MAX_ACLARACIONES = 2;
    public const DIAS_ACLARACION = 15;

    // Página pública de seguimiento (frontend)
    public const URL_SITIO = 'https://mhorizon.com.ec';

    protected $table = 'consultas_tributarias';

    protected $fillable = [
        'token',
        'consultante_id',
        'usuario_id',
        'membresia_id',
        'consulta_origen_id',
        'consulta',
        'tipo',
        'asunto',
        'archivos',
        'estado',
        'respuesta_ia',
        'respuesta',
        'resumen_ia',
        'informacion_faltante_ia',
        'solicitud_informacion',
        'solicitud_enviada_at',
        'solicitada_por',
        'requiere_especialista',
        'documento',
        'enviada_por',
        'respondida_at',
    ];

    protected $casts = [
        'archivos'              => 'array',
        'requiere_especialista' => 'boolean',
        'respondida_at'         => 'datetime',
        'solicitud_enviada_at'  => 'datetime',
    ];

    // El token no sale en el JSON de la intranet: solo viaja en los correos al cliente
    protected $hidden = ['token'];

    protected static function booted(): void
    {
        static::creating(function (ConsultaTributaria $c) {
            $c->token ??= Str::random(48);
        });
    }

    public function consultante()
    {
        return $this->belongsTo(Consultante::class);
    }

    // Membresía tributaria con la que se hizo la consulta (null = consulta de prueba de antes o interna)
    public function membresia()
    {
        return $this->belongsTo(Membresia::class);
    }

    // Colaborador que la hizo desde "Mis Consultorías" (null = consulta de un cliente o de la web)
    public function usuario()
    {
        return $this->belongsTo(Usuario::class, 'usuario_id');
    }

    public function enviadaPor()
    {
        return $this->belongsTo(Usuario::class, 'enviada_por');
    }

    public function solicitadaPor()
    {
        return $this->belongsTo(Usuario::class, 'solicitada_por');
    }

    public function aclaraciones()
    {
        return $this->hasMany(ConsultaAclaracion::class, 'consulta_id')->orderBy('id');
    }

    // La consulta original, cuando esta es una reestructuración
    public function origen()
    {
        return $this->belongsTo(ConsultaTributaria::class, 'consulta_origen_id');
    }

    // La consulta nueva que reemplazó a esta, cuando el cliente completó la información
    public function reestructuracion()
    {
        return $this->hasOne(ConsultaTributaria::class, 'consulta_origen_id');
    }

    public function tipoTexto(): string
    {
        return match ($this->tipo) {
            'contable'            => 'contable',
            'tributaria_contable' => 'tributaria y contable',
            'otros'               => 'de otro tema relacionado',
            default               => 'tributaria',
        };
    }

    public function urlSeguimiento(): string
    {
        return self::URL_SITIO . '/consulta-tributaria/seguimiento/' . $this->token;
    }

    // Hasta cuándo puede pedir aclaraciones (null si todavía no se envió la respuesta)
    public function aclaracionHasta(): ?\Illuminate\Support\Carbon
    {
        return $this->estado === 'enviada' && $this->respondida_at
            ? $this->respondida_at->copy()->addDays(self::DIAS_ACLARACION)
            : null;
    }

    public function aclaracionesRestantes(): int
    {
        $hasta = $this->aclaracionHasta();
        if (!$hasta || now()->greaterThan($hasta)) {
            return 0;
        }
        return max(0, self::MAX_ACLARACIONES - $this->aclaraciones()->count());
    }
}
