<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('consultantes', function (Blueprint $table) {
            if (!Schema::hasColumn('consultantes', 'actividad_economica')) {
                $table->string('actividad_economica')->nullable()->after('empresa');
            }
            if (!Schema::hasColumn('consultantes', 'ingresos')) {
                $table->string('ingresos', 40)->nullable()->after('actividad_economica');
            }
        });

        Schema::table('consultas_tributarias', function (Blueprint $table) {
            if (!Schema::hasColumn('consultas_tributarias', 'tipo')) {
                $table->string('tipo', 20)->nullable()->after('consulta');
            }
            $table->string('asunto')->nullable()->after('tipo');
            $table->longText('respuesta_ia')->nullable()->after('estado');     // texto original de la IA
            $table->text('resumen_ia')->nullable()->after('respuesta');
            $table->boolean('requiere_especialista')->default(false)->after('resumen_ia');
            if (!Schema::hasColumn('consultas_tributarias', 'documento')) {
                $table->string('documento')->nullable()->after('requiere_especialista'); // PDF enviado
            }
            $table->unsignedBigInteger('enviada_por')->nullable()->after('documento'); // usuario de la intranet
        });
    }

    public function down(): void
    {
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->dropColumn(['asunto', 'respuesta_ia', 'resumen_ia', 'requiere_especialista', 'enviada_por']);
        });
    }
};