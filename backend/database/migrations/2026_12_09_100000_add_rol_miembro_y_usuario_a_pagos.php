<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Rol 4: miembros (clientes que pagaron la membresía). No es personal interno.
        $rol4 = DB::table('roles')->where('id', 4)->first();
        if ($rol4 && $rol4->nombre !== 'miembro') {
            throw new RuntimeException("El rol 4 ya existe con el nombre '{$rol4->nombre}'. Elija otro número para el rol miembro.");
        }
        if (!$rol4) {
            DB::table('roles')->insert([
                'id' => 4, 'nombre' => 'miembro', 'es_interno' => false, 'nivel_acceso' => 4,
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        Schema::table('pagos_membresia', function (Blueprint $table) {
            $table->unsignedBigInteger('usuario_id')->nullable()->after('estado');
        });
    }

    public function down(): void
    {
        Schema::table('pagos_membresia', function (Blueprint $table) {
            $table->dropColumn('usuario_id');
        });
    }
};