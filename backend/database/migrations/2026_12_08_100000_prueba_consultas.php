<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Prueba de consultoría: 5 consultas durante 7 días desde la primera consulta.
// Además se guarda el celular normalizado para reconocer a la misma persona aunque cambie de correo.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('consultantes', function (Blueprint $table) {
            $table->string('telefono_normalizado', 20)->nullable()->index()->after('telefono');
            $table->timestamp('prueba_inicia_at')->nullable()->after('limite_consultas');
            $table->timestamp('prueba_vence_at')->nullable()->after('prueba_inicia_at');
            $table->unsignedSmallInteger('limite_consultas')->default(5)->change();
        });

        // Datos que ya existían: celular normalizado, prueba contada desde su primera consulta y nuevo límite
        DB::table('consultantes')->orderBy('id')->each(function ($c) {
            $primera = DB::table('consultas_tributarias')->where('consultante_id', $c->id)->min('created_at');
            $inicio = $primera ? \Illuminate\Support\Carbon::parse($primera) : null;

            DB::table('consultantes')->where('id', $c->id)->update([
                'telefono_normalizado' => \App\Models\Consultante::normalizarTelefono((string) $c->telefono),
                'prueba_inicia_at'     => $inicio,
                'prueba_vence_at'      => $inicio?->copy()->addDays(\App\Models\Consultante::DIAS_PRUEBA),
                'limite_consultas'     => $c->limite_consultas == 2 ? \App\Models\Consultante::LIMITE_PRUEBA : $c->limite_consultas,
            ]);
        });
    }

    public function down(): void
    {
        Schema::table('consultantes', function (Blueprint $table) {
            $table->dropIndex(['telefono_normalizado']);
            $table->dropColumn(['telefono_normalizado', 'prueba_inicia_at', 'prueba_vence_at']);
            $table->unsignedSmallInteger('limite_consultas')->default(2)->change();
        });
    }
};
