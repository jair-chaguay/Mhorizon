<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consultante extends Model
{
    // Prueba por tiempo limitado: 5 consultas durante 7 días, contados desde la primera consulta.
    // El límite de una persona se puede subir a mano (limite_consultas) y la fecha extender (prueba_vence_at).
    public const LIMITE_PRUEBA = 5;
    public const DIAS_PRUEBA = 7;

    protected $table = 'consultantes';

    protected $fillable = [
        'nombres',
        'titulo',
        'correo',
        'telefono',
        'telefono_normalizado',
        'cargo',
        'empresa',
        'ciudad',
        'actividad_economica',
        'ingresos',
        'limite_consultas',
        'prueba_inicia_at',
        'prueba_vence_at',
    ];

    protected $casts = [
        'prueba_inicia_at' => 'datetime',
        'prueba_vence_at'  => 'datetime',
    ];

    public function consultas()
    {
        return $this->hasMany(ConsultaTributaria::class);
    }

    // Solo dígitos y en formato local: "+593 99 123 4567", "0991234567" y "593991234567" quedan iguales
    public static function normalizarTelefono(string $telefono): string
    {
        $d = preg_replace('/\D/', '', $telefono) ?? '';
        if (str_starts_with($d, '593') && strlen($d) >= 11) {
            $d = '0' . substr($d, 3);
        }
        return $d;
    }

    // "maria.lopez@gmail.com" -> "ma•••@gmail.com", para avisar sin mostrar el correo completo
    public static function ocultarCorreo(string $correo): string
    {
        [$usuario, $dominio] = array_pad(explode('@', $correo, 2), 2, '');
        return mb_substr($usuario, 0, 2) . '•••@' . $dominio;
    }

    public function pruebaVencida(): bool
    {
        return $this->prueba_vence_at !== null && now()->greaterThan($this->prueba_vence_at);
    }

    public function restantes(): int
    {
        if ($this->pruebaVencida()) {
            return 0;
        }
        return max(0, (int) $this->limite_consultas - $this->consultas()->whereNull('consulta_origen_id')->count());
    }

    // Consultas que le quedan sin mirar la fecha de la prueba. Se usa cuando MHORIZON le pidió información:
    // puede completarla aunque su prueba haya vencido, siempre que le quede al menos una consulta.
    public function cuposSinVencimiento(): int
    {
        return max(0, (int) $this->limite_consultas - $this->consultas()->whereNull('consulta_origen_id')->count());
    }

    // Arranca el mes de prueba con la primera consulta
    public function iniciarPruebaSiFalta(): void
    {
        if ($this->prueba_inicia_at === null) {
            $this->prueba_inicia_at = now();
            $this->prueba_vence_at = now()->addDays(self::DIAS_PRUEBA);
        }
    }
}
