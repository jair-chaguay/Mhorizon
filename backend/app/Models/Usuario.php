<?php

namespace App\Models;
use Illuminate\Foundation\Auth\User as Authenticatable; 
use Illuminate\Database\Eloquent\Model;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Laravel\Sanctum\HasApiTokens; 
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;



class Usuario extends Authenticatable
{
        use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    protected $table = 'usuarios';
    protected $fillable = [
        'rol_id',
        'cliente_id',
        'nombre',
        'apellido',
        'correo',
        'correo_personal',
        'password_hash',
        'cargo',
        'activo',
        'ultimo_acceso'
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected $casts = [
        'activo' => 'boolean',
        'ultimo_acceso' => 'datetime',
    ];

    public function getAuthPassword()
    {
        return $this->password_hash;
    }
    
    /**
     * Cuentas que ingresan con ese correo: el equipo, los miembros y el cliente que tiene su membresía en su cuenta.
     * El correo de los demás clientes (rol 2) es de contacto, porque ellos ingresan con su RUC, y el correo personal
     * solo recibe avisos: ninguno de los dos da acceso.
     */
    public function scopeConCorreoDeAcceso($query, string $correo)
    {
        return $query->where('correo', trim($correo))->where(fn ($q) => self::soloDeAcceso($q));
    }

    // Validación: el correo no se repite entre las cuentas que ingresan con él
    public static function correoDeAccesoLibre(?int $salvo = null): Unique
    {
        return Rule::unique('usuarios', 'correo')->ignore($salvo)->where(fn ($q) => self::soloDeAcceso($q));
    }

    private static function soloDeAcceso($query)
    {
        return $query->where('rol_id', '!=', 2)->orWhereNull('cliente_id')
            ->orWhereIn('id', Membresia::whereNotNull('usuario_id')->select('usuario_id'));
    }

    public function ingresaConCorreo(): bool
    {
        return (int) $this->rol_id !== 2 || !$this->cliente_id || Membresia::where('usuario_id', $this->id)->exists();
    }

    public function rol()
    {
        return $this->belongsTo(Rol::class, 'rol_id');
    }

    public function cliente()
    {
        return $this->belongsTo(Cliente::class, 'cliente_id');
    }

}