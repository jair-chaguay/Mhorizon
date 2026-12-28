<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ConsultaTributaria extends Model
{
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
        'por_firmar_at',
        'firmado_at',
        'firmado_por',
    ];

    protected $casts = [
        'archivos'              => 'array',
        'requiere_especialista' => 'boolean',
        'respondida_at'         => 'datetime',
        'solicitud_enviada_at'  => 'datetime',
        'por_firmar_at' => 'datetime',
        'firmado_at' => 'datetime',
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

    // De qué trata la consulta, en una línea, para citarla en los correos: el tema que resume el sistema o, si no hay,
    // el comienzo de lo que escribió la persona (sin el perfil de la empresa que se agrega al final)
    public function extracto(): string
    {
        $texto = trim((string) $this->asunto)
            ?: preg_split('/\R+(Perfil de la empresa|Información adicional):/u', (string) $this->consulta)[0];

        return rtrim(Str::limit(Str::squish($texto), 120, '…', preserveWords: true), ' .');
    }

    // "consulta tributaria", "consulta contable"… o solo "consulta" si es de otro tema
    public function descripcion(): string
    {
        return $this->tipo === 'otros' ? 'consulta' : 'consulta ' . $this->tipoTexto();
    }

    // Asunto del correo con el que se envía la respuesta. Las aclaraciones lo repiten con "Re:" para quedar en el mismo correo
    public function asuntoRespuesta(): string
    {
        return 'Respuesta a su ' . $this->descripcion() . ' N.º CTC-' . $this->id;
    }

    // Identificador (Message-ID) del correo de la respuesta: las aclaraciones lo citan y el programa de correo las muestra ahí mismo.
    // Se calcula siempre igual a partir de la consulta, sin guardarlo; el token no se puede obtener a partir de él.
    public function idCorreo(): string
    {
        return "ctc-{$this->id}." . substr(hash('sha256', "respuesta-{$this->token}"), 0, 20) . '@mhorizon.com.ec';
    }

    public function urlSeguimiento(): string
    {
        return self::URL_SITIO . '/consulta-tributaria/seguimiento/' . $this->token;
    }

    // Con la respuesta enviada, el cliente puede pedir las aclaraciones que necesite
    public function admiteAclaraciones(): bool
    {
        return $this->estado === 'enviada';
    }
}
