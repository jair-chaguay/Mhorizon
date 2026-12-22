<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

// El correo de un cliente con servicios (rol 2) es de contacto: recibe los avisos y no sirve para ingresar.
// 1. Deja de ser único en la tabla, para que otra persona pueda crear su propia cuenta con ese correo.
//    El código cuida que no se repita entre las cuentas que sí ingresan con su correo (Usuario::conCorreoDeAcceso).
// 2. Separa las membresías que quedaron dentro de la cuenta de un cliente solo porque coincidía el correo.
return new class extends Migration
{
    private const UNICO = 'usuarios_correo_unique';
    private const INDICE = 'usuarios_correo_index';

    public function up(): void
    {
        $indices = array_column(Schema::getIndexes('usuarios'), 'name');
        Schema::table('usuarios', function (Blueprint $table) use ($indices) {
            if (in_array(self::UNICO, $indices, true)) {
                $table->dropUnique(self::UNICO);
            }
            if (!in_array(self::INDICE, $indices, true)) {
                $table->index('correo', self::INDICE);
            }
        });

        // Se separa solo si la persona se registró por su cuenta (evento sin usuario del equipo) con un RUC
        // que no es el del cliente. Las que el equipo vinculó a propósito no se tocan.
        $mezcladas = DB::table('membresias as m')
            ->join('usuarios as u', 'u.id', '=', 'm.usuario_id')
            ->join('clientes as c', 'c.id', '=', 'u.cliente_id')
            ->where('u.rol_id', 2)
            ->whereColumn('m.ruc', '!=', 'c.identificacion')
            ->whereExists(fn ($q) => $q->from('membresia_eventos as e')->whereColumn('e.membresia_id', 'm.id')
                ->where('e.tipo', 'registro')->whereNull('e.usuario_id'))
            ->get(['m.id', 'm.nombre', 'm.correo', 'm.perfil']);

        foreach ($mezcladas as $m) {
            // Con ese correo ya ingresa alguien del equipo: se deja como está para revisarla a mano
            if (DB::table('usuarios')->where('correo', $m->correo)->whereIn('rol_id', [1, 3])->exists()) {
                continue;
            }
            DB::transaction(function () use ($m) {
                $partes = preg_split('/\s+/', trim($m->nombre), 2);
                $miembro = DB::table('usuarios')->where('correo', $m->correo)->where('rol_id', 4)->whereNull('deleted_at')->value('id');
                $cuenta = $miembro ?? DB::table('usuarios')->insertGetId([
                    'rol_id'        => 4,
                    'cliente_id'    => null,
                    'nombre'        => $partes[0],
                    'apellido'      => $partes[1] ?? '',
                    'correo'        => $m->correo,
                    // Nadie la conoce: la persona crea la suya con "Recuperar credenciales"
                    'password_hash' => Hash::make(Str::random(40)),
                    'cargo'         => $m->perfil,
                    'activo'        => true,
                    'created_at'    => now(),
                    'updated_at'    => now(),
                ]);
                DB::table('membresias')->where('id', $m->id)->update(['usuario_id' => $cuenta]);
            });
        }
    }

    public function down(): void
    {
        // Solo vuelve a ser único si no hay correos repetidos
        $repetidos = DB::table('usuarios')->select('correo')->groupBy('correo')->havingRaw('COUNT(*) > 1')->exists();
        Schema::table('usuarios', function (Blueprint $table) use ($repetidos) {
            if (!$repetidos) {
                $table->dropIndex(self::INDICE);
                $table->unique('correo', self::UNICO);
            }
        });
    }
};
